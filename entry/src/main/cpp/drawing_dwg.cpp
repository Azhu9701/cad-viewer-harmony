#include "drawing_dwg.h"

#include <cerrno>
#include <cstdlib>
#include <filesystem>
#include <mutex>
#include <system_error>
#include <utility>

#include <unistd.h>

#include <dwg.h>

#include "drawing_dxf.h"

namespace drawing {
namespace {

// LibreDWG keeps shared state during decoding, DXF export and cleanup.
std::mutex libredwgMutex;

struct DwgDocument {
  Dwg_Data data{};
  ~DwgDocument() { dwg_free(&data); }
};

struct TemporaryDxf {
  std::string directory;
  std::string path;

  ~TemporaryDxf() {
    std::error_code ignored;
    if (!path.empty()) std::filesystem::remove(path, ignored);
    if (!directory.empty()) std::filesystem::remove(directory, ignored);
  }
};

}  // namespace

bool DwgToCvm5(const std::string& inputPath, const std::string& outputPath,
               std::string& error) {
  error.clear();
  if (inputPath.empty() || inputPath == "-" || outputPath.empty()) {
    error = "Expected local DWG input and CVM5 output paths";
    return false;
  }

  std::error_code ignored;
  if (std::filesystem::equivalent(inputPath, outputPath, ignored)) {
    error = "DWG input and CVM5 output paths refer to the same file";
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
  TemporaryDxf temporary{std::move(directory), {}};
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

  return DxfToCvm5(temporary.path, outputPath, error);
}

}  // namespace drawing
