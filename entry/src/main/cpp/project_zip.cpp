#include "project_zip.h"

#include <algorithm>
#include <array>
#include <cerrno>
#include <cstdint>
#include <dirent.h>
#include <fcntl.h>
#include <map>
#include <memory>
#include <stdexcept>
#include <string_view>
#include <sys/file.h>
#include <sys/stat.h>
#include <unistd.h>
#include <utility>
#include <vector>
#include <zlib.h>

namespace {

constexpr uint64_t kMiB = 1024 * 1024;
constexpr uint64_t kMaxArchive = 2048 * kMiB;
constexpr uint64_t kMaxFile = 1024 * kMiB;
constexpr uint64_t kMaxOutput = 4096 * kMiB;
constexpr size_t kMaxEntries = 20000;
constexpr size_t kMaxPaths = 50000;
constexpr size_t kMaxPathBytes = 1024;
constexpr int kDirectoryFlags = O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC;

void Require(bool ok, const char* reason) {
  if (!ok) throw std::runtime_error(reason);
}

class Fd {
 public:
  Fd(int fd, const char* error) : fd_(fd) { Require(fd_ >= 0, error); }
  Fd(const Fd&) = delete;
  Fd& operator=(const Fd&) = delete;
  Fd(Fd&& other) noexcept : fd_(std::exchange(other.fd_, -1)) {}
  Fd& operator=(Fd&& other) noexcept {
    if (fd_ >= 0) close(fd_);
    fd_ = std::exchange(other.fd_, -1);
    return *this;
  }
  ~Fd() { if (fd_ >= 0) close(fd_); }
  int Get() const { return fd_; }
  int Release() { return std::exchange(fd_, -1); }

 private:
  int fd_;
};

void ReadAt(int fd, uint64_t offset, void* buffer, size_t size) {
  auto* bytes = static_cast<uint8_t*>(buffer);
  while (size != 0) {
    ssize_t count = pread(fd, bytes, size, static_cast<off_t>(offset));
    if (count < 0 && errno == EINTR) continue;
    Require(count > 0, "ZIP read failed or archive is truncated");
    bytes += count;
    offset += count;
    size -= count;
  }
}

uint16_t U16(const uint8_t* bytes) {
  return uint16_t(bytes[0]) | (uint16_t(bytes[1]) << 8);
}

uint32_t U32(const uint8_t* bytes) {
  return uint32_t(U16(bytes)) | (uint32_t(U16(bytes + 2)) << 16);
}

bool IsUtf8(std::string_view text) {
  for (size_t i = 0; i < text.size();) {
    auto lead = static_cast<uint8_t>(text[i++]);
    if (lead < 0x80) continue;
    if (lead < 0xc2 || lead > 0xf4) return false;
    unsigned count = lead < 0xe0 ? 1 : (lead < 0xf0 ? 2 : 3);
    if (count > text.size() - i) return false;
    auto next = static_cast<uint8_t>(text[i]);
    if ((lead == 0xe0 && next < 0xa0) || (lead == 0xed && next >= 0xa0) ||
        (lead == 0xf0 && next < 0x90) || (lead == 0xf4 && next >= 0x90)) return false;
    for (unsigned j = 0; j < count; ++j) {
      if ((static_cast<uint8_t>(text[i++]) & 0xc0) != 0x80) return false;
    }
  }
  return true;
}

void ValidatePath(std::string_view path) {
  Require(!path.empty() && path.size() <= kMaxPathBytes && IsUtf8(path), "Invalid ZIP path");
  for (unsigned char ch : path) {
    Require(ch >= 0x20 && ch != 0x7f && ch != '\\' && ch != ':', "Unsafe ZIP path");
  }
  size_t depth = 0;
  size_t start = 0;
  for (;;) {
    auto slash = path.find('/', start);
    auto part = path.substr(start, slash == path.npos ? path.size() - start : slash - start);
    Require(!part.empty() && part.size() <= 255 && part != "." && part != ".." && ++depth <= 64,
            "Unsafe ZIP path component");
    if (slash == path.npos) break;
    start = slash + 1;
  }
}

void ValidateExtras(const uint8_t* bytes, size_t length) {
  while (length != 0) {
    Require(length >= 4, "Malformed ZIP extra field");
    const auto id = U16(bytes);
    const size_t dataLength = U16(bytes + 2);
    Require(dataLength <= length - 4, "Malformed ZIP extra field");
    // ZIP64 and Unix extra fields that can store link targets are unsupported.
    Require(id != 0x0001 && id != 0x756e && (id != 0x000d || dataLength == 12),
            "Unsupported ZIP extra field");
    bytes += 4 + dataLength;
    length -= 4 + dataLength;
  }
}

struct Entry {
  std::string name;
  bool directory;
  uint16_t flags;
  uint16_t method;
  uint32_t crc;
  uint32_t compressed;
  uint32_t size;
  uint32_t offset;
  uint64_t dataOffset = 0;
};

void ValidateLocal(int fd, Entry& entry, uint64_t end) {
  std::array<uint8_t, 30> header;
  Require(end >= uint64_t(entry.offset) + header.size(), "Overlapping or truncated ZIP entries");
  ReadAt(fd, entry.offset, header.data(), header.size());
  Require(U32(header.data()) == 0x04034b50 && U16(header.data() + 6) == entry.flags &&
          U16(header.data() + 8) == entry.method, "ZIP local header mismatch");
  const auto nameLength = U16(header.data() + 26);
  const auto extraLength = U16(header.data() + 28);
  const uint64_t fieldsOffset = uint64_t(entry.offset) + header.size();
  entry.dataOffset = fieldsOffset + nameLength + extraLength;
  const uint64_t dataEnd = entry.dataOffset + entry.compressed;
  Require(nameLength == entry.name.size() && dataEnd <= end, "Invalid ZIP entry bounds");
  std::vector<uint8_t> fields(size_t(nameLength) + extraLength);
  ReadAt(fd, fieldsOffset, fields.data(), fields.size());
  Require(std::string_view(reinterpret_cast<const char*>(fields.data()), nameLength) == entry.name,
          "ZIP local name mismatch");
  ValidateExtras(fields.data() + nameLength, extraLength);

  const bool usesDescriptor = (entry.flags & 8) != 0;
  const auto matches = [usesDescriptor](uint32_t actual, uint32_t expected) {
    return actual == expected || (usesDescriptor && actual == 0);
  };
  Require(matches(U32(header.data() + 14), entry.crc) &&
          matches(U32(header.data() + 18), entry.compressed) &&
          matches(U32(header.data() + 22), entry.size), "ZIP local size or checksum mismatch");
  const auto descriptorSize = end - dataEnd;
  if (!usesDescriptor) {
    Require(descriptorSize == 0, "Unexpected data between ZIP entries");
    return;
  }
  Require(descriptorSize == 12 || descriptorSize == 16, "Invalid ZIP data descriptor size");
  std::array<uint8_t, 16> descriptor;
  ReadAt(fd, dataEnd, descriptor.data(), descriptorSize);
  const auto* data = descriptor.data();
  if (descriptorSize == 16) {
    Require(U32(data) == 0x08074b50, "Invalid ZIP data descriptor signature");
    data += 4;
  }
  Require(U32(data) == entry.crc && U32(data + 4) == entry.compressed && U32(data + 8) == entry.size,
          "ZIP data descriptor mismatch");
}

std::vector<Entry> ReadDirectory(int fd, uint64_t size) {
  constexpr size_t kEocdSize = 22;
  Require(size >= kEocdSize && size <= kMaxArchive, "ZIP archive size is out of range");
  std::vector<uint8_t> tail(std::min<uint64_t>(size, kEocdSize + 65535));
  ReadAt(fd, size - tail.size(), tail.data(), tail.size());
  size_t eocd = tail.size() - kEocdSize;
  for (;;) {
    if (U32(tail.data() + eocd) == 0x06054b50 &&
        U16(tail.data() + eocd + 20) == tail.size() - eocd - kEocdSize) break;
    Require(eocd != 0, "ZIP end of central directory not found");
    --eocd;
  }
  const auto* footer = tail.data() + eocd;
  const auto count = U16(footer + 10);
  Require(U16(footer + 4) == 0 && U16(footer + 6) == 0 && U16(footer + 8) == count &&
          count <= kMaxEntries, "Unsupported split ZIP or too many entries");
  const auto directorySize = U32(footer + 12);
  const uint64_t directoryOffset = U32(footer + 16);
  Require(directorySize <= 16 * kMiB && directoryOffset + directorySize == size - tail.size() + eocd,
          "Invalid ZIP central directory bounds");
  std::vector<uint8_t> directory(directorySize);
  ReadAt(fd, directoryOffset, directory.data(), directory.size());

  std::vector<Entry> entries;
  entries.reserve(count);
  size_t cursor = 0;
  uint64_t totalOutput = 0;
  for (size_t i = 0; i < count; ++i) {
    constexpr size_t kHeaderSize = 46;
    Require(directory.size() - cursor >= kHeaderSize, "Truncated ZIP central entry");
    const auto* header = directory.data() + cursor;
    Require(U32(header) == 0x02014b50 && U16(header + 34) == 0, "Invalid ZIP central entry");
    const auto nameLength = U16(header + 28);
    const auto extraLength = U16(header + 30);
    const size_t fieldSize = size_t(nameLength) + extraLength + U16(header + 32);
    Require(fieldSize <= directory.size() - cursor - kHeaderSize && nameLength != 0 &&
            nameLength <= kMaxPathBytes + 1, "Invalid ZIP central entry fields");
    const auto* fields = header + kHeaderSize;
    std::string name(reinterpret_cast<const char*>(fields), nameLength);
    const bool isDirectory = name.back() == '/';
    ValidatePath(std::string_view(name).substr(0, name.size() - isDirectory));
    ValidateExtras(fields + nameLength, extraLength);

    const auto attributes = U32(header + 38);
    const unsigned fileType = (attributes >> 16) & 0170000;
    Require((fileType == 0 || fileType == (isDirectory ? 0040000u : 0100000u)) &&
            (attributes & 0x0408) == 0 && (isDirectory || (attributes & 0x10) == 0),
            "ZIP entry is a link, special file, or invalid directory");
    Entry entry{std::move(name), isDirectory, U16(header + 8), U16(header + 10),
                U32(header + 16), U32(header + 20), U32(header + 24), U32(header + 42)};
    Require((entry.method == 0 || entry.method == 8) &&
            (entry.flags & ~(entry.method == 8 ? 0x080e : 0x0808)) == 0,
            "Unsupported ZIP compression or flags");
    totalOutput += entry.size;
    Require(entry.size <= kMaxFile && totalOutput <= kMaxOutput &&
            uint64_t(entry.size) <= 16 * kMiB + uint64_t(entry.compressed) * 1000,
            "ZIP expansion limit exceeded");
    Require((!entry.directory || entry.size == 0) && (entry.method != 0 || entry.compressed == entry.size),
            "Invalid ZIP entry size");
    entries.push_back(std::move(entry));
    cursor += kHeaderSize + fieldSize;
  }
  Require(cursor == directory.size(), "Unexpected data in ZIP central directory");
  std::sort(entries.begin(), entries.end(), [](const Entry& a, const Entry& b) { return a.offset < b.offset; });
  Require((entries.empty() ? directoryOffset : entries.front().offset) == 0, "Unexpected data before ZIP entries");
  for (size_t i = 0; i < entries.size(); ++i) {
    ValidateLocal(fd, entries[i], i + 1 == entries.size() ? directoryOffset : entries[i + 1].offset);
  }
  return entries;
}

struct Node {
  const Entry* entry;
  bool directory;
};

std::map<std::string, Node> BuildPaths(const std::vector<Entry>& entries) {
  std::map<std::string, Node> paths;
  for (const auto& entry : entries) {
    std::string path = entry.name.substr(0, entry.name.size() - entry.directory);
    for (size_t slash = path.find('/'); slash != path.npos; slash = path.find('/', slash + 1)) {
      auto parent = paths.try_emplace(path.substr(0, slash), Node{nullptr, true}).first;
      Require(parent->second.directory, "ZIP file and directory paths conflict");
      Require(paths.size() <= kMaxPaths, "Too many ZIP output paths");
    }
    auto [node, inserted] = paths.try_emplace(std::move(path), Node{&entry, entry.directory});
    if (!inserted) {
      Require(node->second.directory && entry.directory && node->second.entry == nullptr,
              "Duplicate or conflicting ZIP path");
      node->second.entry = &entry;
    }
    Require(paths.size() <= kMaxPaths, "Too many ZIP output paths");
  }
  return paths;
}

Fd OpenParent(int root, const std::string& path, size_t& leafStart) {
  Fd parent(openat(root, ".", kDirectoryFlags), "Cannot reopen ZIP destination");
  leafStart = 0;
  for (size_t slash = path.find('/'); slash != path.npos; slash = path.find('/', leafStart)) {
    std::string component = path.substr(leafStart, slash - leafStart);
    parent = Fd(openat(parent.Get(), component.c_str(), kDirectoryFlags), "Cannot open ZIP output directory");
    leafStart = slash + 1;
  }
  return parent;
}

void WriteBlock(int fd, const uint8_t* bytes, size_t size) {
  while (size != 0) {
    ssize_t count = write(fd, bytes, size);
    if (count < 0 && errno == EINTR) continue;
    Require(count > 0, "Cannot write ZIP output file");
    bytes += count;
    size -= count;
  }
}

class Inflater {
 public:
  Inflater() { Require(inflateInit2(&stream, -MAX_WBITS) == Z_OK, "Cannot initialize ZIP decompression"); }
  ~Inflater() { inflateEnd(&stream); }
  z_stream stream{};
};

void Extract(int archive, const Entry& entry, int output) {
  std::array<uint8_t, 32768> input, expanded;
  uint64_t written = 0;
  uint64_t consumed = 0;
  uLong checksum = crc32(0, Z_NULL, 0);
  auto emit = [&](const uint8_t* bytes, size_t count) {
    written += count;
    Require(written <= entry.size, "ZIP entry expands beyond its declared size");
    checksum = crc32(checksum, bytes, count);
    if (output >= 0) WriteBlock(output, bytes, count);
  };
  auto readBlock = [&]() {
    const size_t count = std::min<uint64_t>(input.size(), entry.compressed - consumed);
    ReadAt(archive, entry.dataOffset + consumed, input.data(), count);
    consumed += count;
    return count;
  };
  if (entry.method == 0) {
    while (consumed < entry.compressed) emit(input.data(), readBlock());
  } else {
    Inflater inflater;
    auto& stream = inflater.stream;
    for (;;) {
      if (stream.avail_in == 0 && consumed < entry.compressed) {
        stream.avail_in = readBlock();
        stream.next_in = input.data();
      }
      stream.next_out = expanded.data();
      stream.avail_out = expanded.size();
      const auto status = inflate(&stream, Z_NO_FLUSH);
      Require(status == Z_OK || status == Z_STREAM_END, "Invalid or truncated ZIP deflate stream");
      emit(expanded.data(), expanded.size() - stream.avail_out);
      if (status == Z_STREAM_END) break;
    }
    Require(stream.avail_in == 0 && consumed == entry.compressed, "Unexpected bytes after ZIP deflate stream");
  }
  Require(written == entry.size && checksum == entry.crc, "ZIP size or checksum verification failed");
}

void RequireEmpty(int root) {
  Fd reader(openat(root, ".", kDirectoryFlags), "Cannot reopen ZIP destination");
  std::unique_ptr<DIR, decltype(&closedir)> listing(fdopendir(reader.Get()), closedir);
  Require(listing != nullptr, "Cannot list ZIP destination");
  reader.Release();
  for (;;) {
    errno = 0;
    const auto* item = readdir(listing.get());
    if (!item) {
      Require(errno == 0, "Cannot list ZIP destination");
      return;
    }
    const std::string_view name(item->d_name);
    Require(name == "." || name == "..", "ZIP destination must be empty");
  }
}

}  // namespace

void ImportProjectArchive(const std::string& archivePath, const std::string& destination) {
  Fd archive(open(archivePath.c_str(), O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK), "Cannot open ZIP archive");
  struct stat info{};
  Require(fstat(archive.Get(), &info) == 0 && S_ISREG(info.st_mode) && info.st_size >= 0,
          "ZIP archive must be a regular file");
  // Strip trailing slashes so the final component is checked by O_NOFOLLOW.
  const auto last = destination.find_last_not_of('/');
  Require(last != std::string::npos, "Invalid ZIP destination directory");
  const std::string target = destination.substr(0, last + 1);
  Fd root(open(target.c_str(), kDirectoryFlags), "Cannot open ZIP destination directory");
  Require(flock(root.Get(), LOCK_EX | LOCK_NB) == 0, "Cannot lock ZIP destination directory");
  RequireEmpty(root.Get());

  const auto entries = ReadDirectory(archive.Get(), info.st_size);
  const auto paths = BuildPaths(entries);
  std::vector<const std::map<std::string, Node>::value_type*> created;
  created.reserve(paths.size());
  try {
    for (const auto& item : paths) {
      const auto& [path, node] = item;
      size_t leafStart;
      Fd parent = OpenParent(root.Get(), path, leafStart);
      const char* leaf = path.c_str() + leafStart;
      if (node.directory) {
        if (node.entry) Extract(archive.Get(), *node.entry, -1);
        Require(mkdirat(parent.Get(), leaf, 0700) == 0, "Cannot create ZIP output directory");
        created.push_back(&item);
      } else {
        Fd file(openat(parent.Get(), leaf, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600),
                "Cannot create ZIP output file");
        created.push_back(&item);
        Extract(archive.Get(), *node.entry, file.Get());
        Require(close(file.Release()) == 0, "Cannot close ZIP output file");
      }
    }
  } catch (...) {
    for (auto item = created.rbegin(); item != created.rend(); ++item) {
      try {
        const auto& [path, node] = **item;
        size_t leafStart;
        Fd parent = OpenParent(root.Get(), path, leafStart);
        unlinkat(parent.Get(), path.c_str() + leafStart, node.directory ? AT_REMOVEDIR : 0);
      } catch (...) {
        // Continue rolling back other paths if the filesystem no longer permits access.
      }
    }
    throw;
  }
}
