#pragma once

#include <string>

namespace drawing {

bool DwgToCvm5(const std::string& inputPath, const std::string& outputPath,
               std::string& error);

}  // namespace drawing
