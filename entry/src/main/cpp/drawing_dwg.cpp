#include "drawing_dwg.h"

#include <bitset>
#include <cerrno>
#include <charconv>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <mutex>
#include <string_view>
#include <unordered_map>
#include <vector>
#include <system_error>
#include <utility>

#include <sys/stat.h>
#include <unistd.h>

#include <dwg.h>

#include "drawing_dxf.h"

namespace drawing {
namespace {

// LibreDWG keeps shared state during decoding, encoding, export and cleanup.
std::mutex libredwgMutex;

struct DwgDocument {
  Dwg_Data data{};
  ~DwgDocument() { dwg_free(&data); }
};

struct TemporaryDrawing {
  std::string directory;
  std::string path;

  ~TemporaryDrawing() {
    std::error_code ignored;
    if (!path.empty()) std::filesystem::remove(path, ignored);
    if (!directory.empty()) std::filesystem::remove(directory, ignored);
  }
};

// The editor emits a flat text DXF. Verify its framing and entity fields first:
// LibreDWG can recover from truncated DXF and still return a success status.
std::string_view TrimDxf(std::string_view value) {
  const auto begin = value.find_first_not_of(" \t\r");
  if (begin == std::string_view::npos) return {};
  return value.substr(begin, value.find_last_not_of(" \t\r") - begin + 1);
}

bool CheckDxf(const std::string& path, size_t& count, std::string& error) {
  std::ifstream file(path, std::ios::binary);
  std::string codeLine, value, section, type;
  bool nextSection = false, entities = false, eof = false;
  size_t xs = 0, ys = 0, vertices = 0;
  bool hasText = false, size = false;
  std::bitset<60> fields;
  auto complete = [&] {
    if (type.empty()) return true;
    if (!xs || xs != ys) return false;
    if (type == "LWPOLYLINE") return xs == vertices && vertices >= 2;
    if (xs != 1) return false;
    if (type == "LINE") return fields[11] && fields[21];
    if (type == "ELLIPSE") return size && fields[11] && fields[21];
    if (type == "CIRCLE") return size;
    if (type == "ARC") return size && fields[50] && fields[51];
    if (type == "TEXT" || type == "MTEXT") return size && hasText;
    if (type == "SOLID") return fields[11] && fields[21] && fields[12] && fields[22] && fields[13] && fields[23];
    return type == "POINT";
  };
  count = 0;
  while (std::getline(file, codeLine)) {
    auto key = TrimDxf(codeLine);
    if (key.empty()) continue;
    if (eof || key.size() > 4 || !std::getline(file, value) || value.find('\0') != std::string::npos) return false;
    int code = 0;
    const auto end = key.data() + key.size();
    const auto parsed = std::from_chars(key.data(), end, code);
    if (parsed.ec != std::errc{} || parsed.ptr != end || code < 0 || code > 1071) return false;
    if (code == 999) continue;
    const auto v = TrimDxf(value);
    if (nextSection) {
      if (code != 2 || v.empty()) return false;
      section = v; nextSection = false;
      if (section == "ENTITIES") {
        if (entities) return false;
        entities = true;
      }
      continue;
    }
    if (code == 0) {
      if (!complete()) return false;
      type.clear(); xs = ys = vertices = 0; fields.reset(); hasText = size = false;
      if (v == "SECTION" && section.empty()) nextSection = true;
      else if (v == "ENDSEC" && !section.empty()) section.clear();
      else if (v == "EOF" && section.empty()) eof = true;
      else if (section.empty() || v == "SECTION" || v == "EOF") return false;
      else if (section == "ENTITIES") {
        if (v != "LINE" && v != "POINT" && v != "CIRCLE" && v != "ARC" && v != "ELLIPSE" &&
            v != "LWPOLYLINE" && v != "TEXT" && v != "MTEXT" && v != "SOLID") {
          error = "DWG 另存遇到不支持的图元，请先转成基础图元。";
          return false;
        }
        type = v; ++count;
      }
      continue;
    }
    if (section.empty()) return false;
    if (type.empty()) continue;
    if (code == 1) hasText = true;
    if (code == 90 && type == "LWPOLYLINE") {
      if (v.empty()) return false;
      const auto n = std::from_chars(v.data(), v.data() + v.size(), vertices);
      if (n.ec != std::errc{} || n.ptr != v.data() + v.size() || vertices > 4000000) return false;
    }
    if (code >= 10 && code <= 59) {
      char* tail = nullptr;
      const double n = std::strtod(value.c_str(), &tail);
      if (!std::isfinite(n) || tail == value.c_str() || !TrimDxf(tail).empty()) return false;
      if (code == 10) ++xs;
      if (code == 20) ++ys;
      if (code == 40) size = n > 0;
      fields.set(static_cast<size_t>(code));
    }
  }
  return file.eof() && !file.bad() && eof && entities && count != 0;
}

// DXF input and decoded DWG may have different object ordering and bookkeeping
// counts. Compare supported entities and layer records by persistent handle.
struct DrawingRecord {
  int type = 0;
  uint64_t layer = 0;
  std::string value;
  std::vector<double> numbers;

  bool Matches(const DrawingRecord& other) const {
    if (type != other.type || layer != other.layer || value != other.value ||
        numbers.size() != other.numbers.size()) return false;
    for (size_t i = 0; i < numbers.size(); ++i) {
      if (!std::isfinite(numbers[i]) || !std::isfinite(other.numbers[i]) ||
          std::abs(numbers[i] - other.numbers[i]) > 1e-9 * (1 + std::abs(numbers[i]))) return false;
    }
    return true;
  }
};

using DrawingRecords = std::unordered_map<uint64_t, DrawingRecord>;

bool GetGeometry(const Dwg_Object_Entity& entity, DrawingRecord& record) {
  const auto& t = entity.tio;
  auto& n = record.numbers;
  switch (record.type) {
    case DWG_TYPE_LINE: {
      if (!t.LINE) return false;
      const auto& a = t.LINE->start; const auto& b = t.LINE->end;
      n = {a.x,a.y,a.z,b.x,b.y,b.z}; break;
    }
    case DWG_TYPE_POINT: {
      if (!t.POINT) return false;
      const auto& p = *t.POINT; n = {p.x,p.y,p.z}; break;
    }
    case DWG_TYPE_CIRCLE: {
      if (!t.CIRCLE) return false;
      const auto& p = *t.CIRCLE; n = {p.center.x,p.center.y,p.center.z,p.radius}; break;
    }
    case DWG_TYPE_ARC: {
      if (!t.ARC) return false;
      const auto& p = *t.ARC;
      n = {p.center.x,p.center.y,p.center.z,p.radius,p.start_angle,p.end_angle}; break;
    }
    case DWG_TYPE_ELLIPSE: {
      if (!t.ELLIPSE) return false;
      const auto& p = *t.ELLIPSE;
      n = {p.center.x,p.center.y,p.center.z,p.sm_axis.x,p.sm_axis.y,p.sm_axis.z,
           p.axis_ratio,p.start_angle,p.end_angle}; break;
    }
    case DWG_TYPE_LWPOLYLINE: {
      if (!t.LWPOLYLINE) return false;
      const auto& p = *t.LWPOLYLINE;
      if (!p.points || p.num_points < 2 || p.num_points > 4000000 ||
          (p.num_bulges && !p.bulges) || p.num_bulges > p.num_points ||
          (p.num_widths && !p.widths) || p.num_widths > p.num_points) return false;
      n = {double(p.flag & 512),p.elevation,double(p.num_points),p.const_width};
      for (unsigned i = 0; i < p.num_points; ++i) {
        n.push_back(p.points[i].x); n.push_back(p.points[i].y);
        n.push_back(i < p.num_bulges ? p.bulges[i] : 0);
        n.push_back(i < p.num_widths ? p.widths[i].start : 0);
        n.push_back(i < p.num_widths ? p.widths[i].end : 0);
      }
      break;
    }
    case DWG_TYPE_SOLID: {
      if (!t.SOLID) return false;
      const auto& p = *t.SOLID;
      n = {p.corner1.x,p.corner1.y,p.corner2.x,p.corner2.y,p.corner3.x,p.corner3.y,
           p.corner4.x,p.corner4.y,p.elevation}; break;
    }
    case DWG_TYPE_TEXT: {
      if (!t.TEXT) return false;
      const auto& p = *t.TEXT; if (!p.text_value) return false;
      record.value = p.text_value; n = {p.ins_pt.x,p.ins_pt.y,p.height,p.rotation}; break;
    }
    case DWG_TYPE_MTEXT: {
      if (!t.MTEXT) return false;
      const auto& p = *t.MTEXT; if (!p.text) return false;
      record.value = p.text;
      n = {p.ins_pt.x,p.ins_pt.y,p.ins_pt.z,p.text_height,p.x_axis_dir.x,p.x_axis_dir.y}; break;
    }
    default: return false;
  }
  return true;
}

bool InspectDrawing(const Dwg_Data& data, size_t count, DrawingRecords& expected, bool verify,
                    Dwg_Version_Type target) {
  if (!data.object || data.header.version != target) return false;
  size_t actual = 0;
  for (unsigned i = 0; i < data.num_objects; ++i) {
    const auto& obj = data.object[i];
    DrawingRecord record;
    record.type = obj.fixedtype;
    if (obj.fixedtype == DWG_TYPE_LAYER) {
      if (!obj.tio.object || !obj.tio.object->tio.LAYER || !obj.tio.object->tio.LAYER->name) return false;
      record.value = obj.tio.object->tio.LAYER->name;
    } else if (obj.supertype == DWG_SUPERTYPE_ENTITY && obj.fixedtype != DWG_TYPE_BLOCK &&
               obj.fixedtype != DWG_TYPE_ENDBLK) {
      const auto* entity = obj.tio.entity;
      if (!entity || !entity->layer || !entity->layer->absolute_ref || !GetGeometry(*entity,record)) return false;
      record.layer = entity->layer->absolute_ref;
      ++actual;
    } else continue;
    const uint64_t handle = obj.handle.value;
    if (!handle) return false;
    if (verify) {
      auto found = expected.find(handle);
      if (found == expected.end() || !found->second.Matches(record)) return false;
      expected.erase(found);
    } else if (!expected.emplace(handle,std::move(record)).second) return false;
  }
  if (actual != count) return false;
  if (verify) return expected.empty();
  for (const auto& entry : expected) {
    if (!entry.second.layer) continue;
    const auto layer = expected.find(entry.second.layer);
    if (layer == expected.end() || layer->second.type != DWG_TYPE_LAYER) return false;
  }
  return true;
}

}  // namespace

static bool ConvertDwg(const std::string& inputPath, const std::string& outputPath,
                       std::string& error, bool keepDxf) {
  error.clear();
  if (inputPath.empty() || inputPath == "-" || outputPath.empty()) {
    error = "Expected local DWG input and output paths";
    return false;
  }

  std::error_code ignored;
  if (std::filesystem::equivalent(inputPath, outputPath, ignored)) {
    error = "DWG input and output paths refer to the same file";
    return false;
  }

  // dxf_write_file requires a new path. Reserve a private directory beside the
  // output so simultaneous conversions use distinct paths on the writable volume.
  std::string directory =
      (std::filesystem::path(outputPath).parent_path() / ".dwg-to-dxf-XXXXXX").string();
  if (mkdtemp(directory.data()) == nullptr) {
    const std::error_code cause(errno, std::generic_category());
    error = "Could not create temporary directory for DWG conversion: " + cause.message();
    return false;
  }
  TemporaryDrawing temporary{std::move(directory), {}};
  temporary.path = temporary.directory + "/drawing.dxf";

  {
    const std::lock_guard lock(libredwgMutex);
    DwgDocument dwg;
    const int readStatus = dwg_read_file(inputPath.c_str(), &dwg.data);
    if (readStatus >= DWG_ERR_CRITICAL) {
      error = "LibreDWG could not read the DWG file (status " + std::to_string(readStatus) + ")";
      return false;
    }
    const int writeStatus = dxf_write_file(temporary.path.c_str(), &dwg.data, 0);
    if (writeStatus >= DWG_ERR_CRITICAL) {
      error = "LibreDWG could not export the DWG as DXF (status " + std::to_string(writeStatus) + ")";
      return false;
    }
  }

  if (!keepDxf) return DxfToCvm5(temporary.path, outputPath, error);
  std::error_code ec;
  if (!std::filesystem::copy_file(temporary.path, outputPath, std::filesystem::copy_options::none, ec)) {
    error = "Cannot create separate DXF: " + ec.message();
    return false;
  }
  return true;
}

bool DwgToCvm5(const std::string& inputPath, const std::string& outputPath, std::string& error) {
  return ConvertDwg(inputPath, outputPath, error, false);
}

bool DwgToDxf(const std::string& inputPath, const std::string& outputPath, std::string& error) {
  return ConvertDwg(inputPath, outputPath, error, true);
}

static bool ExportDwg(const std::string& inputPath, const std::string& outputPath,
                      std::string& error, Dwg_Version_Type target) {
  error.clear();
  struct stat input{}, destination{};
  if (inputPath.empty() || inputPath == "-" || outputPath.empty() || outputPath == "-" ||
      inputPath.find('\0') != std::string::npos || outputPath.find('\0') != std::string::npos ||
      stat(inputPath.c_str(), &input) != 0 || !S_ISREG(input.st_mode) || input.st_size <= 0) {
    error = "无法读取要另存的 DXF 文件。";
    return false;
  }
  // lstat also catches broken symbolic links. The final link is the authoritative
  // no-replace operation, including when another writer races this check.
  if (lstat(outputPath.c_str(), &destination) == 0 || errno != ENOENT) {
    error = "DWG 目标已存在或不可访问，请换用新文件名。";
    return false;
  }
  size_t count = 0;
  if (!CheckDxf(inputPath, count, error)) {
    if (error.empty()) error = "DXF 文件损坏、内容不完整或没有可导出的图元。";
    return false;
  }
  std::string directory =
      (std::filesystem::path(outputPath).parent_path() / ".dxf-to-dwg-XXXXXX").string();
  if (!mkdtemp(directory.data())) {
    error = "不能创建 DWG 临时目录，请检查目标位置的权限和空间。";
    return false;
  }
  TemporaryDrawing temporary{std::move(directory), {}};
  temporary.path = temporary.directory + "/drawing.dwg";
  {
    const std::lock_guard lock(libredwgMutex);
    DrawingRecords expected;
    {
      DwgDocument source;
      source.data.header.version = R_2000;
      const int read = dxf_read_file(inputPath.c_str(), &source.data);
      if (read != 0) {
        error = "DXF 解析未通过校验，状态码 " + std::to_string(read);
        return false;
      }
      // The bridge always supplies a normalized R2000 DXF; the encoder selects
      // the actual binary release. Never retag the bytes of an encoded drawing.
      source.data.header.version = target;
      if (source.data.header.from_version == R_INVALID) source.data.header.from_version = R_2000;
      if (!InspectDrawing(source.data, count, expected, false, target)) {
        error = "DXF 含未支持的图元、无效图层或不完整数据，未写出 DWG。";
        return false;
      }
      const int written = dwg_write_file(temporary.path.c_str(), &source.data);
      if (written != 0) {
        error = "DWG 编码未通过校验，状态码 " + std::to_string(written);
        return false;
      }
    }
    DwgDocument result;
    const int decoded = dwg_read_file(temporary.path.c_str(), &result.data);
    if (decoded != 0 || !InspectDrawing(result.data, count, expected, true, target)) {
      error = "DWG 回读校验失败，未保存文件。请改用 DXF 另存。";
      return false;
    }
  }
  // The private directory is on the destination filesystem. A hard link makes
  // the already validated bytes visible in one step, without replacing any path.
  if (link(temporary.path.c_str(), outputPath.c_str()) != 0) {
    error = errno == EEXIST ? "DWG 目标已存在，请换用新文件名。" : "无法安全创建 DWG 副本，请检查保存位置。";
    return false;
  }
  return true;
}

bool DxfToDwg(const std::string& input, const std::string& output, std::string& error) {
  return ExportDwg(input, output, error, R_2000);
}

bool DxfToDwgR14(const std::string& input, const std::string& output, std::string& error) {
  return ExportDwg(input, output, error, R_14);
}

bool DxfToDwgR13(const std::string& input, const std::string& output, std::string& error) {
  return ExportDwg(input, output, error, R_13);
}

}  // namespace drawing
