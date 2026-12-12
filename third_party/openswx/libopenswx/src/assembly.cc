// SPDX-License-Identifier: MIT
// Copyright (c) 2026 openswx contributors

#include "openswx/assembly.h"

#include <cstdlib>
#include <map>
#include <sstream>

#include <pugixml.hpp>

namespace openswx {
namespace {

std::string Basename(const std::string& path) {
  const std::size_t slash = path.find_last_of("\\/");
  return slash == std::string::npos ? path : path.substr(slash + 1);
}

std::array<double, 16> ParseTransform(const char* text) {
  std::array<double, 16> values{};
  if (text == nullptr) return values;
  std::istringstream stream(text);
  for (std::size_t i = 0; i < values.size(); ++i) {
    if (!(stream >> values[i])) break;
  }
  return values;
}

std::array<double, 6> ParseBounds(const char* text) {
  std::array<double, 6> values{};
  if (text == nullptr) return values;
  std::istringstream stream(text);
  for (std::size_t i = 0; i < values.size(); ++i) {
    if (!(stream >> values[i])) break;
  }
  return values;
}

bool IsYes(const char* text) {
  return text != nullptr && (std::string(text) == "YES" || std::string(text) == "yes");
}

}  // namespace

std::vector<AssemblyComponent> ReadAssemblyComponents(
    const std::vector<uint8_t>& comp_instance_tree) {
  std::vector<AssemblyComponent> components;
  if (comp_instance_tree.empty()) return components;
  pugi::xml_document document;
  const pugi::xml_parse_result result =
      document.load_buffer(comp_instance_tree.data(), comp_instance_tree.size());
  if (!result) return components;

  // file id -> full source path
  std::map<std::string, std::string> files;
  // model id -> (name, file reference, bounds)
  struct Model {
    std::string name;
    std::string file_ref;
    std::array<double, 6> bounds{};
  };
  std::map<std::string, Model> models;

  for (pugi::xml_node node : document.child("swSolidWorks").children()) {
    if (std::string(node.name()) == "swHeader") {
      for (pugi::xml_node file : node.children("swFile")) {
        files[file.attribute("id").as_string()] = file.attribute("swPath").as_string();
      }
    } else if (std::string(node.name()) == "swModelList") {
      for (pugi::xml_node model : node.children("swModel")) {
        Model entry;
        entry.name = model.attribute("swName").as_string();
        entry.file_ref = model.attribute("swFileRef").as_string();
        entry.bounds = ParseBounds(model.attribute("swBoundingBox").as_string());
        models[model.attribute("id").as_string()] = entry;
      }
    }
  }

  for (pugi::xml_node node : document.child("swSolidWorks").children()) {
    if (std::string(node.name()) != "swModelList") continue;
    for (pugi::xml_node model : node.children("swModel")) {
      // Components are listed as swReference children of the assembly model.
      for (pugi::xml_node reference : model.children("swReference")) {
        AssemblyComponent component;
        component.name = reference.attribute("swName").as_string();
        component.transform = ParseTransform(reference.attribute("swTransform").as_string());
        component.hidden = IsYes(reference.attribute("swHidden").as_string());
        component.suppressed = IsYes(reference.attribute("swSuppressed").as_string());
        component.excluded_from_bom = IsYes(reference.attribute("swExcludeFromBOM").as_string());
        const std::string model_ref = reference.attribute("swModelRef").as_string();
        const auto found = models.find(model_ref);
        if (found != models.end()) {
          component.bounds = found->second.bounds;
          if (component.name.empty()) component.name = found->second.name;
          const auto file = files.find(found->second.file_ref);
          if (file != files.end()) {
            component.source_path = file->second;
            component.file_name = Basename(file->second);
          }
        }
        components.push_back(std::move(component));
      }
    }
  }
  return components;
}

}  // namespace openswx
