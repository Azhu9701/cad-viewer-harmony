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

}  // namespace drawing
