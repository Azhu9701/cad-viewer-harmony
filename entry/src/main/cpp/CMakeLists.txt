cmake_minimum_required(VERSION 3.20)
project(cadconvert C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(OPENSWX_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../../../../openswx" CACHE PATH "Path to openswx")
set(CADVIEWER_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../../../../cad-viewer" CACHE PATH "Path to cad-viewer")
set(PUGIXML_ROOT "${CMAKE_CURRENT_SOURCE_DIR}/../../../../third_party/pugixml/pugixml-1.14/src")

file(GLOB_RECURSE PARASOLID_SRC ${OPENSWX_ROOT}/libopenparasolid/src/*.cc)
file(GLOB_RECURSE OPENSWX_SRC ${OPENSWX_ROOT}/libopenswx/src/*.cc)
file(GLOB_RECURSE STEP_SRC ${OPENSWX_ROOT}/libopenswstep/src/*.cc)

include("${CMAKE_CURRENT_SOURCE_DIR}/../../../../third_party/libredwg/libredwg.cmake")

add_library(cadconvert SHARED
  napi_init.cpp
  project_zip.cpp
  drawing_dxf.cpp
  drawing_dwg.cpp
  ${CADVIEWER_ROOT}/native/step_writer.cpp
  ${PUGIXML_ROOT}/pugixml.cpp
  ${PARASOLID_SRC}
  ${OPENSWX_SRC}
  ${STEP_SRC}
)

target_include_directories(cadconvert PRIVATE
  ${LIBREDWG_INCLUDE_DIR}
  ${CADVIEWER_ROOT}/native
  ${OPENSWX_ROOT}/libopenparasolid/include
  ${OPENSWX_ROOT}/libopenparasolid/src
  ${OPENSWX_ROOT}/libopenswx/include
  ${OPENSWX_ROOT}/libopenswx/src
  ${OPENSWX_ROOT}/libopenswstep/include
  ${OPENSWX_ROOT}/libopenswstep/src
  ${PUGIXML_ROOT}
  ${CMAKE_CURRENT_SOURCE_DIR}/generated
  ${CADVIEWER_ROOT}/native
)

target_compile_definitions(cadconvert PRIVATE PUGIXML_HEADER_ONLY=0)
target_compile_options(cadconvert PRIVATE -O2 -Wno-deprecated-declarations)

target_link_libraries(cadconvert
  PUBLIC libace_napi.z.so libhilog_ndk.z.so z
  PRIVATE libredwg m
)
