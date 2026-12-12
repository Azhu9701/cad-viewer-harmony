#ifndef DRAWING_DXF_H
#define DRAWING_DXF_H

#include <string>

namespace drawing {

// Converts ASCII DXF model-space entities to a single-colour CVM5 line drawing.
// Supports LINE, LWPOLYLINE, POLYLINE (2D/3D, mesh and polyface), CIRCLE, ARC,
// 3DFACE and basic stroke TEXT. TEXT uses a built-in Latin font and placeholder
// glyphs. Block inserts, paper-space entities, thickness and styles are ignored.
// Returns false with an error if the input is malformed, has no supported line
// geometry, or the output cannot be written. A failed conversion leaves any
// existing destination intact.
bool DxfToCvm5(const std::string& inputPath, const std::string& outputPath,
               std::string& error);

}  // namespace drawing

#endif
