// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Azhu9701

// Exact-surface STEP writer and fast display-mesh exporter for SolidWorks
// sheet and solid bodies. Uses MIT-licensed openswx/openparasolid for parsing
// and typed geometry.
#ifndef CADVIEWER_STEP_WRITER_H_
#define CADVIEWER_STEP_WRITER_H_
#include <string>
namespace cadviewer {
struct StepConversion {
  bool ok = false;
  int faces = 0;
  int missingSurfaces = 0;
  int approximatedSurfaces = 0;
  int missingCurves = 0;
  std::string error;
};

struct MeshConversion {
  bool ok = false;
  int faces = 0;
  int skipped = 0;
  int triangles = 0;
  std::string error;
};

// Converts one SolidWorks part file into STEP AP214 surface/solid geometry.
StepConversion ConvertPartToStep(const std::string& inputPath, const std::string& outputPath);

// Writes the same part as a compact triangle soup (magic CVM1, triangle count,
// then float32 xyz triplets in millimetres) for instant display.
MeshConversion ConvertPartToMesh(const std::string& inputPath, const std::string& outputPath);
}  // namespace cadviewer
#endif  // CADVIEWER_STEP_WRITER_H_
