# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
cmake_minimum_required(VERSION 3.20)
project(kantu_dwg_smoke C CXX)

get_filename_component(ROOT "${CMAKE_CURRENT_LIST_DIR}/../../.." ABSOLUTE)
set(ADAPTER "${ROOT}/entry/src/main/cpp")
include("${ROOT}/third_party/libredwg/libredwg.cmake")
find_package(Threads REQUIRED)

add_executable(dwg-smoke
  main.cpp
  "${ADAPTER}/drawing_dwg.cpp"
  "${ADAPTER}/drawing_dxf.cpp"
)
target_compile_features(dwg-smoke PRIVATE cxx_std_20)
target_include_directories(dwg-smoke PRIVATE "${ADAPTER}" "${LIBREDWG_INCLUDE_DIR}")
target_link_libraries(dwg-smoke PRIVATE libredwg Threads::Threads m)

enable_testing()
add_test(NAME dwg-to-cvm5 COMMAND dwg-smoke)
