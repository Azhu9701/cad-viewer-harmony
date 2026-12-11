#include <napi/native_api.h>
#include <cstdio>
#include <map>
#include <string>
#include "step_writer.h"
#include <openswx/container.h>
#include <openswx/document.h>
#include <openswx/drawing_geometry.h>
#include <openswx/assembly_mesh.h>

static napi_value ConvertToStep(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2] = {nullptr};
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 2) {
    napi_throw_error(env, nullptr, "expected input and output paths");
    return nullptr;
  }
  char input[1024] = {0};
  char output[1024] = {0};
  size_t inputLen = 0;
  size_t outputLen = 0;
  napi_get_value_string_utf8(env, args[0], input, sizeof(input) - 1, &inputLen);
  napi_get_value_string_utf8(env, args[1], output, sizeof(output) - 1, &outputLen);
  cadviewer::StepConversion result = cadviewer::ConvertPartToStep(input, output);
  std::string report = std::string("{\"ok\":") + (result.ok ? "true" : "false") +
      ",\"faces\":" + std::to_string(result.faces) +
      ",\"missingSurfaces\":" + std::to_string(result.missingSurfaces) +
      ",\"missingCurves\":" + std::to_string(result.missingCurves) +
      ",\"error\":\"" + result.error + "\"}";
  napi_value out = nullptr;
  napi_create_string_utf8(env, report.c_str(), report.size(), &out);
  return out;
}

static napi_value ConvertToMesh(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2] = {nullptr};
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 2) {
    napi_throw_error(env, nullptr, "expected input and output paths");
    return nullptr;
  }
  char input[1024] = {0};
  char output[1024] = {0};
  size_t inputLen = 0;
  size_t outputLen = 0;
  napi_get_value_string_utf8(env, args[0], input, sizeof(input) - 1, &inputLen);
  napi_get_value_string_utf8(env, args[1], output, sizeof(output) - 1, &outputLen);
  cadviewer::MeshConversion result = cadviewer::ConvertPartToMesh(input, output);
  std::string report = std::string("{\"ok\":") + (result.ok ? "true" : "false") +
      ",\"faces\":" + std::to_string(result.faces) +
      ",\"skipped\":" + std::to_string(result.skipped) +
      ",\"triangles\":" + std::to_string(result.triangles) +
      ",\"error\":\"" + result.error + "\"}";
  napi_value out = nullptr;
  napi_create_string_utf8(env, report.c_str(), report.size(), &out);
  return out;
}

static napi_value ConvertToPreview(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2] = {nullptr};
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 2) {
    napi_throw_error(env, nullptr, "expected input and output paths");
    return nullptr;
  }
  char input[1024] = {0};
  char output[1024] = {0};
  size_t inputLen = 0;
  size_t outputLen = 0;
  napi_get_value_string_utf8(env, args[0], input, sizeof(input) - 1, &inputLen);
  napi_get_value_string_utf8(env, args[1], output, sizeof(output) - 1, &outputLen);
  std::size_t written = 0;
  const auto opened = openswx::SwxDocument::Open(input);
  if (opened.ok()) {
    const auto& png = opened.value().doc().preview_png;
    FILE* file = std::fopen(output, "wb");
    if (file != nullptr) {
      written = std::fwrite(png.data(), 1, png.size(), file);
      std::fclose(file);
    }
  }
  napi_value out = nullptr;
  napi_create_int32(env, static_cast<int32_t>(written), &out);
  return out;
}

// Extracts the mesh SolidWorks itself displays (Contents/DisplayLists) and
// writes it as CVM1 triangles. Returns the triangle count.
struct VertexKey {
  int32_t x, y, z, nx, ny, nz;
  bool operator==(const VertexKey& other) const {
    return x == other.x && y == other.y && z == other.z && nx == other.nx && ny == other.ny && nz == other.nz;
  }
};
struct VertexKeyHash {
  std::size_t operator()(const VertexKey& key) const {
    std::size_t h = 1469598103934665603ull;
    for (int32_t value : {key.x, key.y, key.z, key.nx, key.ny, key.nz}) {
      h ^= static_cast<std::size_t>(static_cast<uint32_t>(value));
      h *= 1099511628211ull;
    }
    return h;
  }
};
// SolidWorks stores the part colour after the moVisualProperties_c marker in
// ThirdPtyStore/VisualStates, as a COLORREF (0x00BBGGRR).
static uint32_t VisualStatesColor(const openswx::ContainerInspection& inspected) {
  const std::string marker = "moVisualProperties_c";
  for (const auto& stream : inspected.streams) {
    if (stream.name.find("VisualStates") == std::string::npos) continue;
    const auto& d = stream.decoded_data;
    for (std::size_t i = 0; i + marker.size() + 4 <= d.size(); ++i) {
      if (std::memcmp(d.data() + i, marker.data(), marker.size()) != 0) continue;
      uint32_t colorref = 0;
      std::memcpy(&colorref, d.data() + i + marker.size(), 4);
      const uint32_t r = colorref & 0xff;
      const uint32_t g = (colorref >> 8) & 0xff;
      const uint32_t b = (colorref >> 16) & 0xff;
      return (r << 16) | (g << 8) | b;
    }
  }
  return 0;
}

static napi_value ExtractDisplayMesh(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2] = {nullptr};
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 2) {
    napi_throw_error(env, nullptr, "expected input and output paths");
    return nullptr;
  }
  char input[1024] = {0};
  char output[1024] = {0};
  size_t inputLen = 0;
  size_t outputLen = 0;
  napi_get_value_string_utf8(env, args[0], input, sizeof(input) - 1, &inputLen);
  napi_get_value_string_utf8(env, args[1], output, sizeof(output) - 1, &outputLen);
  std::size_t triangles = 0;
  const auto inspected = openswx::InspectContainer(input);
  if (inspected.ok()) {
    for (const auto& stream : inspected.value().streams) {
      if (stream.name != "Contents/DisplayLists") continue;
      const auto faces = openswx::DrawingGeometryReader::ReadFaceTessellations(stream.decoded_data);
      if (!faces.ok()) break;
      uint32_t materialRgb = 0x8EC8C3u;
      const auto appearances = openswx::DrawingGeometryReader::ReadAppearances(stream.decoded_data);
      if (!appearances.empty()) materialRgb = appearances.front().rgb & 0xffffffu;
      else materialRgb = VisualStatesColor(inspected.value());
      std::vector<float> vertices;
      std::vector<float> normals;
      std::vector<uint32_t> indices;
      std::unordered_map<VertexKey, uint32_t, VertexKeyHash> lookup;
      for (const auto& face : faces.value()) {
        for (const auto& t : face.triangles) {
          for (int k = 0; k < 3; ++k) {
            const auto& v = face.vertices[t[k]];
            float nx = 0.0f, ny = 0.0f, nz = 0.0f;
            if (t[k] < face.normals.size()) {
              const auto& n = face.normals[t[k]];
              nx = static_cast<float>(n.x);
              ny = static_cast<float>(n.y);
              nz = static_cast<float>(n.z);
            }
            // Integer key instead of a formatted string: formatting 500k
            // vertices dominated the import time.
            VertexKey key;
            key.x = static_cast<int32_t>(std::lround(v.x * 100000.0));
            key.y = static_cast<int32_t>(std::lround(v.y * 100000.0));
            key.z = static_cast<int32_t>(std::lround(v.z * 100000.0));
            key.nx = static_cast<int32_t>(std::lround(nx * 1000.0f));
            key.ny = static_cast<int32_t>(std::lround(ny * 1000.0f));
            key.nz = static_cast<int32_t>(std::lround(nz * 1000.0f));
            auto found = lookup.find(key);
            if (found == lookup.end()) {
              const uint32_t index = static_cast<uint32_t>(vertices.size() / 3);
              lookup.emplace(key, index);
              vertices.push_back(static_cast<float>(v.x * 1000.0));
              vertices.push_back(static_cast<float>(v.y * 1000.0));
              vertices.push_back(static_cast<float>(v.z * 1000.0));
              normals.push_back(nx);
              normals.push_back(ny);
              normals.push_back(nz);
              indices.push_back(index);
            } else {
              indices.push_back(found->second);
            }
          }
        }
      }
      triangles = indices.size() / 3;
      FILE* file = std::fopen(output, "wb");
      if (file != nullptr) {
        const uint32_t triCount = static_cast<uint32_t>(triangles);
        const uint32_t vertexCount = static_cast<uint32_t>(vertices.size() / 3);
        std::fwrite("CVM4", 1, 4, file);
        std::fwrite(&triCount, sizeof(triCount), 1, file);
        std::fwrite(&vertexCount, sizeof(vertexCount), 1, file);
        std::fwrite(&materialRgb, sizeof(materialRgb), 1, file);
        std::fwrite(vertices.data(), sizeof(float), vertices.size(), file);
        std::fwrite(normals.data(), sizeof(float), normals.size(), file);
        std::fwrite(indices.data(), sizeof(uint32_t), indices.size(), file);
        std::fclose(file);
      }
      break;
    }
  }
  napi_value out = nullptr;
  napi_create_int32(env, static_cast<int32_t>(triangles), &out);
  return out;
}

// Loads an assembly: merges the display meshes of the parts stored next to it
// and reports the component list. Writes CVM4 to `output`.
static napi_value LoadAssembly(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value args[2] = {nullptr};
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
  if (argc < 2) {
    napi_throw_error(env, nullptr, "expected assembly and output paths");
    return nullptr;
  }
  char input[1024] = {0};
  char output[1024] = {0};
  size_t len = 0;
  napi_get_value_string_utf8(env, args[0], input, sizeof(input) - 1, &len);
  napi_get_value_string_utf8(env, args[1], output, sizeof(output) - 1, &len);

  const auto mesh = openswx::BuildAssemblyMesh(input);
  const uint32_t triangles = static_cast<uint32_t>(mesh.indices.size() / 3);
  const uint32_t vertices = static_cast<uint32_t>(mesh.vertices.size() / 3);
  std::string report = "{\"triangles\":" + std::to_string(triangles) +
                      ",\"vertices\":" + std::to_string(vertices) + ",\"parts\":[";
  for (std::size_t i = 0; i < mesh.parts.size(); ++i) {
    const auto& part = mesh.parts[i];
    if (i > 0) report += ",";
    std::string name;
    for (unsigned char c : part.name) {
      if (c == '"' || c == '\\') { name.push_back('\\'); name.push_back(static_cast<char>(c)); }
      else if (c < 0x20) { name.push_back(' '); }
      else name.push_back(static_cast<char>(c));
    }
    report += "{\"name\":\"" + name + "\",\"hidden\":" + (part.hidden ? "true" : "false") +
              ",\"bom\":" + (part.excluded_from_bom ? "false" : "true") +
              ",\"resolved\":" + (part.resolved ? "true" : "false") +
              ",\"color\":" + std::to_string(part.color) +
              ",\"first\":" + std::to_string(part.first_index) +
              ",\"count\":" + std::to_string(part.index_count) +
              ",\"vfirst\":" + std::to_string(part.first_vertex) +
              ",\"vcount\":" + std::to_string(part.vertex_count) + "}";
  }
  report += "]}";

  if (!mesh.indices.empty()) {
    std::vector<float> verticesOut(mesh.vertices);
    const uint32_t rgb = 0xCAD1EEu;
    FILE* file = std::fopen(output, "wb");
    if (file != nullptr) {
      std::fwrite("CVM4", 1, 4, file);
      std::fwrite(&triangles, sizeof(triangles), 1, file);
      std::fwrite(&vertices, sizeof(vertices), 1, file);
      std::fwrite(&rgb, sizeof(rgb), 1, file);
      std::fwrite(verticesOut.data(), sizeof(float), verticesOut.size(), file);
      std::fwrite(mesh.normals.data(), sizeof(float), mesh.normals.size(), file);
      std::fwrite(mesh.indices.data(), sizeof(uint32_t), mesh.indices.size(), file);
      std::fclose(file);
    }
  }

  napi_value result = nullptr;
  napi_create_string_utf8(env, report.c_str(), report.size(), &result);
  return result;
}

EXTERN_C_START
static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor desc[] = {
    {"convertToStep", nullptr, ConvertToStep, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"convertToMesh", nullptr, ConvertToMesh, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"convertToPreview", nullptr, ConvertToPreview, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"extractDisplayMesh", nullptr, ExtractDisplayMesh, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"loadAssembly", nullptr, LoadAssembly, nullptr, nullptr, nullptr, napi_default, nullptr}
  };
  napi_define_properties(env, exports, sizeof(desc) / sizeof(desc[0]), desc);
  return exports;
}
EXTERN_C_END

static napi_module cadconvertModule = {
  .nm_version = 1,
  .nm_flags = 0,
  .nm_filename = nullptr,
  .nm_register_func = Init,
  .nm_modname = "cadconvert",
  .nm_priv = nullptr,
  .reserved = {nullptr, nullptr, nullptr, nullptr}
};

extern "C" __attribute__((constructor)) void RegisterCadconvertModule(void) {
  napi_module_register(&cadconvertModule);
}
