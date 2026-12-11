#include <napi/native_api.h>
#include <cstdio>
#include <map>
#include <string>
#include "step_writer.h"
#include <openswx/container.h>
#include <openswx/document.h>
#include <openswx/drawing_geometry.h>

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
      std::vector<float> vertices;
      std::vector<float> normals;
      std::vector<uint32_t> indices;
      std::map<std::string, uint32_t> lookup;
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
            char key[128];
            std::snprintf(key, sizeof key, "%.5f,%.5f,%.5f,%.3f,%.3f,%.3f",
                          v.x * 1000.0, v.y * 1000.0, v.z * 1000.0, nx, ny, nz);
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

EXTERN_C_START
static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor desc[] = {
    {"convertToStep", nullptr, ConvertToStep, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"convertToMesh", nullptr, ConvertToMesh, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"convertToPreview", nullptr, ConvertToPreview, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"extractDisplayMesh", nullptr, ExtractDisplayMesh, nullptr, nullptr, nullptr, napi_default, nullptr}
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
