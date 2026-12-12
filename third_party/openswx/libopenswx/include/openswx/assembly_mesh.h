// SPDX-License-Identifier: MIT
// Copyright (c) 2026 openswx contributors

/// @file
/// @brief Builds a merged display mesh for an assembly by combining the
///        display meshes of the part files stored next to it.
#pragma once

#include <array>
#include <cstdint>
#include <string>
#include <vector>

namespace openswx {

/// One component of the merged assembly mesh.
struct AssemblyPartMesh {
  std::string name;
  std::string file_name;
  std::array<double, 16> transform{};
  bool hidden = false;
  bool suppressed = false;
  bool excluded_from_bom = false;
  /// Material colour of the part file (0xRRGGBB), or 0 when unknown.
  uint32_t color = 0;
  /// True when the referenced part file was found and tessellated.
  bool resolved = false;
  uint32_t first_index = 0;
  uint32_t index_count = 0;
  /// Vertex range in the merged buffer (three floats per vertex).
  uint32_t first_vertex = 0;
  uint32_t vertex_count = 0;
};

/// Merged mesh of an assembly (positions/normals in millimetres).
struct AssemblyMesh {
  std::vector<float> vertices;
  std::vector<float> normals;
  std::vector<uint32_t> indices;
  std::vector<AssemblyPartMesh> parts;
};

/// Reads `assemblyPath`, locates each referenced part next to it and merges
/// their display meshes. Parts that cannot be found are reported as unresolved.
AssemblyMesh BuildAssemblyMesh(const std::string& assemblyPath);

}  // namespace openswx
