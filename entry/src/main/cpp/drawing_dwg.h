#pragma once

#include <string>

namespace drawing {

bool DwgToCvm5(const std::string& inputPath, const std::string& outputPath,
               std::string& error);

// Create a separate ASCII DXF. The destination must not exist.
bool DwgToDxf(const std::string& inputPath, const std::string& outputPath,
              std::string& error);

// Export the editable DXF subset as R2000. Publish only a validated new file.
bool DxfToDwg(const std::string& inputPath, const std::string& outputPath,
              std::string& error);

// Same checked, create-only export for older AutoCAD releases.
bool DxfToDwgR14(const std::string& input, const std::string& output, std::string& error);
bool DxfToDwgR13(const std::string& input, const std::string& output, std::string& error);

}  // namespace drawing
