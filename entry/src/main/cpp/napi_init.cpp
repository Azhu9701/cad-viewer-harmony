#include <napi/native_api.h>
#include <string>
#include "step_writer.h"
#include <openswx/document.h>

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

EXTERN_C_START
static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor desc[] = {
    {"convertToStep", nullptr, ConvertToStep, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"convertToMesh", nullptr, ConvertToMesh, nullptr, nullptr, nullptr, napi_default, nullptr},
    {"convertToPreview", nullptr, ConvertToPreview, nullptr, nullptr, nullptr, napi_default, nullptr}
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
