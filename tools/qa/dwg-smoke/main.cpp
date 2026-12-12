// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Azhu9701
#include "drawing_dwg.h"

#include <array>
#include <bit>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <iterator>
#include <numbers>
#include <stdexcept>
#include <string>

#include <unistd.h>
#include <dwg_api.h>

namespace {
namespace fs = std::filesystem;

void Check(bool ok, const std::string& message) {
  if (!ok) throw std::runtime_error(message);
}

std::string Read(const char* path) {
  std::ifstream file(path, std::ios::binary);
  Check(file.good(), std::string("Cannot read ") + path);
  return {std::istreambuf_iterator<char>(file), {}};
}

// Use a new, metric R2000 document. All coordinates are synthetic.
void WriteDrawing() {
  struct Document {
    Dwg_Data data{};
    ~Document() { dwg_free(&data); }
  } document;
  auto& dwg = document.data;
  dwg.header.version = R_2000;
  Check(dwg_add_Document(&dwg, 0) == 0, "Cannot initialize DWG");
  auto* model = dwg_model_space_object(&dwg);
  Check(model && model->tio.object, "Missing model space");
  auto* block = model->tio.object->tio.BLOCK_HEADER;
  const dwg_point_3d a{-3, 4, 0}, b{17, 9, 0}, center{30, 20, 0};
  Check(block && dwg_add_LINE(block, &a, &b), "Cannot add LINE");
  Check(dwg_add_CIRCLE(block, &center, 4), "Cannot add CIRCLE");
  Check(dwg_write_file("geometry.dwg", &dwg) < DWG_ERR_CRITICAL, "Cannot encode DWG");
}

uint32_t LittleEndian(const std::string& bytes, size_t offset) {
  const auto* p = reinterpret_cast<const unsigned char*>(bytes.data() + offset);
  return uint32_t(p[0]) | uint32_t(p[1]) << 8 | uint32_t(p[2]) << 16 | uint32_t(p[3]) << 24;
}

void CheckGeometry(const std::string& bytes) {
  Check(bytes.size() >= 12 && bytes.starts_with("CVM5"), "Invalid CVM5 header");
  const uint32_t count = LittleEndian(bytes, 4);
  Check(count > 1 && bytes.size() == 12 + 24ULL * count, "Incorrect CVM5 segment count");
  size_t lines = 0;
  double circumference = 0;
  for (size_t offset = 12; offset < bytes.size(); offset += 24) {
    std::array<float, 6> p{};
    for (size_t i = 0; i < p.size(); ++i) {
      p[i] = std::bit_cast<float>(LittleEndian(bytes, offset + 4 * i));
      Check(std::isfinite(p[i]), "Non-finite coordinate");
    }
    if (p == std::array<float, 6>{-3, 4, 0, 17, 9, 0}) {
      ++lines;
      continue;
    }
    for (size_t i : {0, 3}) {
      const double radius = std::hypot(p[i] - 30.0, p[i + 1] - 20.0);
      Check(std::abs(radius - 4) < 1e-4 && p[i + 2] == 0, "Unexpected circle point");
    }
    const double chord = std::hypot(p[3] - p[0], p[4] - p[1]);
    Check(chord > 0, "Degenerate segment");
    circumference += chord;
  }
  Check(lines == 1, "Expected one exact LINE");
  Check(std::abs(circumference - 8 * std::numbers::pi) < 0.02, "Incomplete CIRCLE");
  std::cout << "AC1015 -> CVM5: 1 line + " << count - 1 << " circle segments, "
            << bytes.size() << " bytes" << std::endl;
}

void Run() {
  WriteDrawing();
  const auto dwg = Read("geometry.dwg");
  Check(dwg.starts_with("AC1015"), "Expected a real R2000 DWG");
  std::string error;
  if (!drawing::DwgToCvm5("geometry.dwg", "geometry.cvm5", error)) throw std::runtime_error(error);
  const auto cvm = Read("geometry.cvm5");
  CheckGeometry(cvm);
  Check(drawing::DwgToDxf("geometry.dwg", "copy.dxf", error), error);
  const auto dxf = Read("copy.dxf");
  Check(dxf.find("ENTITIES") != std::string::npos && dxf.find("LINE") != std::string::npos,
        "DXF missing original entities");
  Check(!drawing::DwgToDxf("geometry.dwg", "copy.dxf", error), "Overwrote DXF");
  Check(!drawing::DwgToDxf("geometry.dwg", "geometry.dwg", error), "Replaced source");
  Check(Read("copy.dxf") == dxf && Read("geometry.dwg") == dwg, "Source or copy changed");
  std::cout << "Editable DXF exported, original and existing copy preserved" << std::endl;

  std::ofstream("bad.dwg", std::ios::binary) << "invalid DWG";
  Check(Read("bad.dwg") == "invalid DWG", "Cannot create malformed file");
  for (const char* output : {"bad.cvm5", "geometry.cvm5"}) {
    error.clear();
    Check(!drawing::DwgToCvm5("bad.dwg", output, error) && !error.empty(), "Expected DWG error");
  }
  Check(!fs::exists("bad.cvm5") && Read("geometry.cvm5") == cvm, "Failure modified output");
  Check(!drawing::DwgToCvm5("geometry.dwg", "geometry.dwg", error), "Same path accepted");
  Check(Read("geometry.dwg") == dwg, "Source changed");
  for (const auto& entry : fs::directory_iterator(".")) {
    const auto name = entry.path().filename();
    Check(name == "geometry.dwg" || name == "geometry.cvm5" || name == "bad.dwg" || name == "copy.dxf",
          "Unexpected conversion residue: " + name.string());
  }
  std::cout << "Invalid DWG rejected, source and destination preserved, no residual DXF" << std::endl;
}
}  // namespace

int main() try {
  char dir[] = "test-XXXXXX";
  Check(mkdtemp(dir) != nullptr, "Cannot create private test directory");
  std::filesystem::current_path(dir);
  Run();
  return 0;
} catch (const std::exception& e) {
  std::cerr << e.what() << std::endl;
  return 1;
}
