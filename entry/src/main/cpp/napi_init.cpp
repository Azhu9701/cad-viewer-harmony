#include <napi/native_api.h>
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
      std::vector<float> tris;
      std::vector<float> normals;
      for (const auto& face : faces.value()) {
        for (const auto& t : face.triangles) {
          for (int k = 0; k < 3; ++k) {
            const auto& v = face.vertices[t[k]];
            tris.push_back(static_cast<float>(v.x * 1000.0));
            tris.push_back(static_cast<float>(v.y * 1000.0));
            tris.push_back(static_cast<float>(v.z * 1000.0));
            if (t[k] < face.normals.size()) {
              const auto& n = face.normals[t[k]];
              normals.push_back(static_cast<float>(n.x));
              normals.push_back(static_cast<float>(n.y));
              normals.push_back(static_cast<float>(n.z));
            } else {
              normals.push_back(0.0f);
              normals.push_back(0.0f);
              normals.push_back(0.0f);
            }
          }
        }
      }
      triangles = tris.size() / 9;
      FILE* file = std::fopen(output, "wb");
      if (file != nullptr) {
        const uint32_t count = static_cast<uint32_t>(triangles);
        std::fwrite("CVM2", 1, 4, file);
        std::fwrite(&count, sizeof(count), 1, file);
        std::fwrite(tris.data(), sizeof(float), tris.size(), file);
        std::fwrite(normals.data(), sizeof(float), normals.size(), file);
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
