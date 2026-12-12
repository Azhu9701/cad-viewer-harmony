// SPDX-License-Identifier: MIT
// Copyright (c) 2026 openswx contributors

/// @file
/// @brief Assembly component tree recovered from Contents/COMPINSTANCETREE.
#pragma once

#include <array>
#include <cstdint>
#include <string>
#include <vector>

namespace openswx {

/// One placed component of an assembly.
struct AssemblyComponent {
  std::string name;
  /// Referenced part file name (basename, no directory).
  std::string file_name;
  /// Full Windows path stored in the file (for diagnostics only).
  std::string source_path;
  /// 4x4 placement matrix, row-major, metres.
  std::array<double, 16> transform{};
  /// Local bounding box: min xyz, max xyz (metres).
  std::array<double, 6> bounds{};
  bool hidden = false;
  bool suppressed = false;
  bool excluded_from_bom = false;
};

/// Parses the component tree stream. Returns an empty vector when the stream
/// holds no models (i.e. it is not an assembly).
std::vector<AssemblyComponent> ReadAssemblyComponents(const std::vector<uint8_t>& comp_instance_tree);

}  // namespace openswx
