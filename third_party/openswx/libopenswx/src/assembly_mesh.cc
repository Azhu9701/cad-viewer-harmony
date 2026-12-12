// SPDX-License-Identifier: MIT
// Copyright (c) 2026 openswx contributors

#include "openswx/assembly_mesh.h"

#include <algorithm>
#include <cctype>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <functional>
#include <atomic>
#include <functional>
#include <map>
#include <mutex>
#include <set>
#include <thread>
#include <future>
#include <string>

#include "openswx/assembly.h"
#include "openswx/container.h"
#include "openswx/drawing_geometry.h"

namespace openswx {
namespace {

struct PartMesh {
  std::vector<float> vertices;
  std::vector<float> normals;
  std::vector<uint32_t> indices;
  bool ok = false;
  uint32_t color = 0;
};

uint32_t ReadVisualStatesColor(const std::vector<uint8_t>& data);
uint32_t ReadMaterialSwatchColor(const std::vector<openswx::StreamInfo>& streams);
uint32_t MaterialColor(const std::string& name);
std::string ReadVisualStatesMaterial(const std::vector<uint8_t>& data);

bool IsAssemblyFile(const std::string& name) {
  std::string lower;
  lower.reserve(name.size());
  for (char c : name) lower.push_back(static_cast<char>(std::tolower(static_cast<unsigned char>(c))));
  return lower.size() > 7 && lower.compare(lower.size() - 7, 7, ".sldasm") == 0;
}

// Row-vector composition: the combined matrix applies b first, then a.
void MultiplyRowVector(const double* a, const double* b, double* out) {
  for (int i = 0; i < 4; ++i) {
    for (int j = 0; j < 4; ++j) {
      double sum = 0.0;
      for (int k = 0; k < 4; ++k) sum += a[i * 4 + k] * b[k * 4 + j];
      out[i * 4 + j] = sum;
    }
  }
}

std::array<double, 16> IdentityTransform() {
  std::array<double, 16> identity{};
  identity[0] = identity[5] = identity[10] = identity[15] = 1.0;
  return identity;
}

// Reads the display mesh of one part file (metres, indexed).
PartMesh LoadPartMesh(const std::filesystem::path& path) {
  PartMesh mesh;
  const auto inspected = InspectContainer(path.string());
  if (!inspected.ok()) return mesh;
  // Many parts carry no appearance in DisplayLists but do have one in the
  // document's visual states; that colour is still what SolidWorks shows.
  for (const auto& stream : inspected.value().streams) {
    if (stream.name.find("VisualStates") == std::string::npos) continue;
    mesh.color = ReadVisualStatesColor(stream.decoded_data);
    if (mesh.color == 0) {
      // Texture-based appearances carry no colour; infer one from the material.
      mesh.color = MaterialColor(ReadVisualStatesMaterial(stream.decoded_data));
    }
    break;
  }
  // The material's swatch colour wins: SolidWorks shades a part by its material.
  const uint32_t swatch = ReadMaterialSwatchColor(inspected.value().streams);
  if (swatch != 0) mesh.color = swatch;
  for (const auto& stream : inspected.value().streams) {
    if (stream.name != "Contents/DisplayLists") continue;
    const auto faces = DrawingGeometryReader::ReadFaceTessellations(stream.decoded_data);
    if (!faces.ok()) continue;
    for (const auto& face : faces.value()) {
      const uint32_t base = static_cast<uint32_t>(mesh.vertices.size() / 3);
      for (std::size_t v = 0; v < face.vertices.size(); ++v) {
        mesh.vertices.push_back(static_cast<float>(face.vertices[v].x));
        mesh.vertices.push_back(static_cast<float>(face.vertices[v].y));
        mesh.vertices.push_back(static_cast<float>(face.vertices[v].z));
        if (v < face.normals.size()) {
          mesh.normals.push_back(static_cast<float>(face.normals[v].x));
          mesh.normals.push_back(static_cast<float>(face.normals[v].y));
          mesh.normals.push_back(static_cast<float>(face.normals[v].z));
        } else {
          mesh.normals.push_back(0.0f);
          mesh.normals.push_back(0.0f);
          mesh.normals.push_back(0.0f);
        }
      }
      for (const auto& triangle : face.triangles) {
        mesh.indices.push_back(base + triangle[0]);
        mesh.indices.push_back(base + triangle[1]);
        mesh.indices.push_back(base + triangle[2]);
      }
    }
    // Each part file carries its own document-level appearance.
    const auto appearances = DrawingGeometryReader::ReadAppearances(stream.decoded_data);
    if (!appearances.empty()) mesh.color = appearances.front().rgb & 0xffffffu;
    mesh.ok = !mesh.indices.empty();
    break;
  }
  return mesh;
}

// Reads the first material colour from ThirdPtyStore/VisualStates. The record
// that follows the moVisualProperties_c marker starts with a COLORREF
// (0x00BBGGRR); the rest is specular colour and texture parameters.
// The material tree is plain XML and carries a swatch colour per material,
// which is what SolidWorks shows for a part with a material assigned.
uint32_t ReadMaterialSwatchColor(const std::vector<openswx::StreamInfo>& streams) {
  for (const auto& stream : streams) {
    if (stream.name.find("MATERIALTREE") == std::string::npos) continue;
    // The material tree is UTF-16LE; drop NUL bytes to search it as ASCII.
    std::string text;
    text.reserve(stream.decoded_data.size() / 2);
    for (std::size_t i = 0; i + 1 < stream.decoded_data.size(); i += 2) {
      text.push_back(static_cast<char>(stream.decoded_data[i]));
    }
    const std::string marker = "swatchcolor";
    for (std::size_t at = 0; (at = text.find(marker, at)) != std::string::npos; at += marker.size()) {
      const std::size_t rgbAt = text.find("RGB=\"", at);
      if (rgbAt == std::string::npos) continue;
      const std::size_t start = rgbAt + 5;
      if (start + 6 > text.size()) continue;
      return static_cast<uint32_t>(std::strtoul(text.substr(start, 6).c_str(), nullptr, 16));
    }
  }
  return 0;
}

// SolidWorks material names imply a typical appearance when the record carries
// no explicit colour (texture-based appearances).
uint32_t MaterialColor(const std::string& name) {
  if (name.find("alumin") != std::string::npos) return 0xC8CCD0;   // aluminium
  if (name.find("steel") != std::string::npos) return 0xCAD1EE;    // steel
  if (name.find("brass") != std::string::npos) return 0xB5A642;
  if (name.find("copper") != std::string::npos) return 0xB87333;
  if (name.find("glass") != std::string::npos) return 0xDDEEFF;
  if (name.find("rubber") != std::string::npos) return 0x2B2B2B;
  return 0;
}

// Reads the first material name (UTF-16LE MFC string) from the stream.
std::string ReadVisualStatesMaterial(const std::vector<uint8_t>& data) {
  for (std::size_t i = 0; i + 4 < data.size(); ++i) {
    if (data[i] != 0xFF || data[i + 1] != 0xFE || data[i + 2] != 0xFF) continue;
    const std::size_t length = data[i + 3];
    const std::size_t start = i + 4;
    if (length < 3 || length > 40 || start + length * 2 > data.size()) continue;
    std::string text;
    for (std::size_t k = 0; k < length; ++k) {
      const char c = static_cast<char>(data[start + k * 2]);
      if (c < 32 || c >= 127) { text.clear(); break; }
      text.push_back(c);
    }
    if (text.size() < 3) continue;
    // Material names are lower-case library entries such as defaultplastic.
    bool looksLikeMaterial = true;
    for (char c : text) {
      if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9'))) {
        looksLikeMaterial = false;
        break;
      }
    }
    if (looksLikeMaterial) return text;
  }
  return std::string();
}

uint32_t ReadVisualStatesColor(const std::vector<uint8_t>& data) {
  const std::string marker = "moVisualProperties_c";
  for (std::size_t i = 0; i + marker.size() + 4 <= data.size(); ++i) {
    bool match = true;
    for (std::size_t k = 0; k < marker.size(); ++k) {
      if (data[i + k] != static_cast<uint8_t>(marker[k])) {
        match = false;
        break;
      }
    }
    if (!match) continue;
    uint32_t colorref = 0;
    std::memcpy(&colorref, data.data() + i + marker.size(), 4);
    const uint32_t r = colorref & 0xff;
    const uint32_t g = (colorref >> 8) & 0xff;
    const uint32_t b = (colorref >> 16) & 0xff;
    return (r << 16) | (g << 8) | b;
  }
  return 0;
}

}  // namespace

AssemblyMesh BuildAssemblyMesh(const std::string& assemblyPath) {
  AssemblyMesh result;
  std::map<std::string, PartMesh> cache;

  // Phase 1: walk the component tree (assembly + sub-assemblies) and collect
  // every referenced document path.
  std::vector<std::filesystem::path> documentPaths;
  std::set<std::string> seenPaths;
  std::function<void(const std::filesystem::path&, int)> collectDocuments;
  collectDocuments = [&](const std::filesystem::path& file, int depth) {
    if (depth > 8) return;
    const std::string key = file.string();
    if (seenPaths.count(key)) return;
    seenPaths.insert(key);
    documentPaths.push_back(file);
    if (!IsAssemblyFile(file.filename().string())) return;
    const auto inspected = InspectContainer(file.string());
    if (!inspected.ok()) return;
    std::vector<AssemblyComponent> components;
    for (const auto& stream : inspected.value().streams) {
      if (stream.name.find("COMPINSTANCETREE") == std::string::npos) continue;
      components = ReadAssemblyComponents(stream.decoded_data);
      break;
    }
    if (components.empty()) return;
    const std::filesystem::path folder = file.parent_path();
    for (const auto& component : components) {
      if (!component.file_name.empty()) collectDocuments(folder / component.file_name, depth + 1);
    }
  };
  collectDocuments(assemblyPath, 0);

  // Phase 2: load every document in parallel. Each document is independent
  // (InspectContainer reads its own file), so a simple worker pool is safe.
  std::map<std::string, std::vector<uint8_t>> rawStreams;
  std::map<std::string, PartMesh> partMeshes;
  std::map<std::string, std::vector<AssemblyComponent>> assemblies;
  std::mutex resultMutex;
  const unsigned workers = std::min<unsigned>(8, std::max(1u, std::thread::hardware_concurrency()));
  std::atomic<std::size_t> nextPath(0);
  std::vector<std::future<void>> futures;
  for (unsigned t = 0; t < workers; ++t) {
    futures.push_back(std::async(std::launch::async, [&]() {
      for (;;) {
        const std::size_t i = nextPath.fetch_add(1);
        if (i >= documentPaths.size()) break;
        const std::filesystem::path& file = documentPaths[i];
        const auto inspected = InspectContainer(file.string());
        if (!inspected.ok()) continue;
        bool isAssembly = false;
        std::vector<AssemblyComponent> components;
        for (const auto& stream : inspected.value().streams) {
          if (stream.name.find("COMPINSTANCETREE") != std::string::npos) {
            components = ReadAssemblyComponents(stream.decoded_data);
            isAssembly = !components.empty();
            break;
          }
        }
        {
          std::lock_guard<std::mutex> lock(resultMutex);
          assemblies[file.string()] = components;
        }
        if (isAssembly) continue;
        PartMesh mesh;
        for (const auto& stream : inspected.value().streams) {
          if (stream.name != "Contents/DisplayLists") continue;
          const auto faces = DrawingGeometryReader::ReadFaceTessellations(stream.decoded_data);
          if (!faces.ok()) continue;
          uint32_t color = ReadVisualStatesColor(stream.decoded_data);
          if (color == 0) color = MaterialColor(ReadVisualStatesMaterial(stream.decoded_data));
          for (const auto& face : faces.value()) {
            const uint32_t base = static_cast<uint32_t>(mesh.vertices.size() / 3);
            for (std::size_t v = 0; v < face.vertices.size(); ++v) {
              mesh.vertices.push_back(static_cast<float>(face.vertices[v].x));
              mesh.vertices.push_back(static_cast<float>(face.vertices[v].y));
              mesh.vertices.push_back(static_cast<float>(face.vertices[v].z));
              if (v < face.normals.size()) {
                mesh.normals.push_back(static_cast<float>(face.normals[v].x));
                mesh.normals.push_back(static_cast<float>(face.normals[v].y));
                mesh.normals.push_back(static_cast<float>(face.normals[v].z));
              } else {
                mesh.normals.push_back(0.0f);
                mesh.normals.push_back(0.0f);
                mesh.normals.push_back(0.0f);
              }
            }
            for (const auto& triangle : face.triangles) {
              mesh.indices.push_back(base + triangle[0]);
              mesh.indices.push_back(base + triangle[1]);
              mesh.indices.push_back(base + triangle[2]);
            }
          }
          mesh.color = color;
          break;
        }
        mesh.ok = !mesh.indices.empty();
        {
          std::lock_guard<std::mutex> lock(resultMutex);
          partMeshes[file.string()] = std::move(mesh);
        }
      }
    }));
  }
  for (auto& f : futures) f.get();

  // Phase 3: place the meshes in the order the component tree defines.
  std::function<void(const std::filesystem::path&, const std::array<double, 16>&, int)> expand;
  std::set<std::string> expanded;
  expand = [&](const std::filesystem::path& file, const std::array<double, 16>& parent, int depth) {
    if (depth > 8) return;
    const std::string key = file.string();
    if (expanded.count(key)) return;
    expanded.insert(key);
    const auto inspected = InspectContainer(file.string());
    if (!inspected.ok()) return;
    std::vector<AssemblyComponent> components;
    for (const auto& stream : inspected.value().streams) {
      if (stream.name.find("COMPINSTANCETREE") == std::string::npos) continue;
      components = ReadAssemblyComponents(stream.decoded_data);
      break;
    }
    if (components.empty()) return;
    const std::filesystem::path folder = file.parent_path();
    for (const auto& component : components) {
      double composed[16];
      MultiplyRowVector(component.transform.data(), parent.data(), composed);
      std::array<double, 16> xf{};
      std::copy(composed, composed + 16, xf.begin());
      AssemblyPartMesh part;
      part.name = component.name;
      part.file_name = component.file_name;
      part.transform = xf;
      part.hidden = component.hidden;
      part.suppressed = component.suppressed;
      part.excluded_from_bom = component.excluded_from_bom;
      part.first_index = static_cast<uint32_t>(result.indices.size());
      part.first_vertex = static_cast<uint32_t>(result.vertices.size() / 3);
      part.color = 0;
      if (IsAssemblyFile(component.file_name)) {
        expand(folder / component.file_name, xf, depth + 1);
        result.parts.push_back(std::move(part));
        continue;
      }
      const auto meshIt = partMeshes.find((folder / component.file_name).string());
      if (meshIt != partMeshes.end() && meshIt->second.ok) {
        const PartMesh& mesh = meshIt->second;
        const uint32_t base = static_cast<uint32_t>(result.vertices.size() / 3);
        const double* m = xf.data();
        for (std::size_t v = 0; v + 2 < mesh.vertices.size(); v += 3) {
          const double x = mesh.vertices[v];
          const double y = mesh.vertices[v + 1];
          const double z = mesh.vertices[v + 2];
          result.vertices.push_back(static_cast<float>((x * m[0] + y * m[4] + z * m[8] + m[12]) * 1000.0));
          result.vertices.push_back(static_cast<float>((x * m[1] + y * m[5] + z * m[9] + m[13]) * 1000.0));
          result.vertices.push_back(static_cast<float>((x * m[2] + y * m[6] + z * m[10] + m[14]) * 1000.0));
          const double nx = mesh.normals[v];
          const double ny = mesh.normals[v + 1];
          const double nz = mesh.normals[v + 2];
          result.normals.push_back(static_cast<float>(nx * m[0] + ny * m[4] + nz * m[8]));
          result.normals.push_back(static_cast<float>(nx * m[1] + ny * m[5] + nz * m[9]));
          result.normals.push_back(static_cast<float>(nx * m[2] + ny * m[6] + nz * m[10]));
        }
        for (uint32_t index : mesh.indices) result.indices.push_back(base + index);
        part.resolved = true;
        part.color = mesh.color;
      }
      part.index_count = static_cast<uint32_t>(result.indices.size()) - part.first_index;
      part.vertex_count = static_cast<uint32_t>(result.vertices.size() / 3) - part.first_vertex;
      result.parts.push_back(std::move(part));
    }
  };
  expand(assemblyPath, IdentityTransform(), 0);
  return result;
}
}  // namespace openswx
