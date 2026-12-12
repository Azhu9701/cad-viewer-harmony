# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
cmake_minimum_required(VERSION 3.20)
project(cadconvert C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

get_filename_component(THIRD_PARTY "${CMAKE_CURRENT_SOURCE_DIR}/../../../../third_party" ABSOLUTE)
set(OPENSWX_ROOT "${THIRD_PARTY}/openswx")
set(STEP_WRITER_ROOT "${THIRD_PARTY}/step_writer")
set(PUGIXML_ROOT "${THIRD_PARTY}/pugixml/pugixml-1.14/src")
include("${THIRD_PARTY}/libredwg/libredwg.cmake")

# Keep the vendored subset explicit. See docs/native-dependencies.md.
set(OPENSWX_SRC
  "${OPENSWX_ROOT}/libopenparasolid/src/analytic_model.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/base_catalog.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/chart_parameterize.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/delta_packets.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/geometry_catalog.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/header.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/intersection_chart.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/intersection_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/intersection_model.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/model.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/model_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/normal_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/nurbs_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/nurbs_invert.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/nurbs_projection.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/offset_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/procedural_catalog.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/schema.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/spline_catalog.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/spline_model.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/spun_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/spun_invert.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/surface_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/surface_invert.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/swept_evaluate.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/swept_invert.cc"
  "${OPENSWX_ROOT}/libopenparasolid/src/topology.cc"
  "${OPENSWX_ROOT}/libopenswx/src/assembly.cc"
  "${OPENSWX_ROOT}/libopenswx/src/assembly_mesh.cc"
  "${OPENSWX_ROOT}/libopenswx/src/container.cc"
  "${OPENSWX_ROOT}/libopenswx/src/document.cc"
  "${OPENSWX_ROOT}/libopenswx/src/drawing_appearance.cc"
  "${OPENSWX_ROOT}/libopenswx/src/drawing_face_tessellation.cc"
  "${OPENSWX_ROOT}/libopenswx/src/internal/decompressor.cc"
  "${OPENSWX_ROOT}/libopenswx/src/internal/modern_parser.cc"
  "${OPENSWX_ROOT}/libopenswx/src/internal/ole2_parser.cc"
  "${OPENSWX_ROOT}/libopenswx/src/internal/reference_reader.cc"
  "${OPENSWX_ROOT}/libopenswx/src/internal/sheet_name_reader.cc"
  "${OPENSWX_ROOT}/libopenswx/src/internal/xml_readers.cc"
)

add_library(cadconvert SHARED
  napi_init.cpp
  project_zip.cpp
  drawing_dxf.cpp
  drawing_dwg.cpp
  "${STEP_WRITER_ROOT}/step_writer.cpp"
  "${PUGIXML_ROOT}/pugixml.cpp"
  ${OPENSWX_SRC}
)

target_include_directories(cadconvert PRIVATE
  "${LIBREDWG_INCLUDE_DIR}"
  "${STEP_WRITER_ROOT}"
  "${OPENSWX_ROOT}/libopenparasolid/include"
  "${OPENSWX_ROOT}/libopenparasolid/src"
  "${OPENSWX_ROOT}/libopenswx/include"
  "${OPENSWX_ROOT}/libopenswx/src"
  "${PUGIXML_ROOT}"
  "${CMAKE_CURRENT_SOURCE_DIR}/generated"
)

target_compile_options(cadconvert PRIVATE -O2 -Wno-deprecated-declarations)

target_link_libraries(cadconvert
  PUBLIC libace_napi.z.so libhilog_ndk.z.so z
  PRIVATE libredwg m
)
