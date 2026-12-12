include(ExternalProject)

# Repacking fixes all timestamps to the same instant. Preserve them on extraction
# so Make never mistakes configure.ac for a change to the generated aclocal.m4.
set(libredwg_extract_args)
if(POLICY CMP0135)
  list(APPEND libredwg_extract_args DOWNLOAD_EXTRACT_TIMESTAMP TRUE)
endif()

find_program(LIBREDWG_MAKE NAMES gmake make REQUIRED NO_CMAKE_FIND_ROOT_PATH)

set(libredwg_cc "${CMAKE_C_COMPILER}")
set(libredwg_host_arg)
if(CMAKE_CROSSCOMPILING)
  if(NOT CMAKE_C_COMPILER_TARGET OR NOT CMAKE_SYSROOT)
    message(FATAL_ERROR "LibreDWG cross build requires a C compiler target and SDK sysroot")
  endif()
  string(APPEND libredwg_cc " --target=${CMAKE_C_COMPILER_TARGET} --sysroot=${CMAKE_SYSROOT}")
  set(libredwg_host_arg "--host=${CMAKE_C_COMPILER_TARGET}")
endif()

set(libredwg_archive "<BINARY_DIR>/src/.libs/libredwg.a")
ExternalProject_Add(libredwg_build
  URL "${CMAKE_CURRENT_LIST_DIR}/libredwg-0.15-build.tar.xz"
  URL_HASH "SHA256=dd43a53b42f6bd3f62aaaec61705004ab898430026bfaa7be8be8ebe843f442f"
  ${libredwg_extract_args}
  CONFIGURE_COMMAND ${CMAKE_COMMAND} -E env
    "CC=${libredwg_cc}" "AR=${CMAKE_AR}" "RANLIB=${CMAKE_RANLIB}"
    "CFLAGS=-O2"
    <SOURCE_DIR>/configure ${libredwg_host_arg}
    --disable-shared --enable-static --with-pic
    --disable-json --disable-bindings --disable-python --disable-docs --disable-werror
  BUILD_COMMAND "${LIBREDWG_MAKE}" -j4 -C src libredwg.la
  BUILD_BYPRODUCTS "${libredwg_archive}"
  INSTALL_COMMAND ""
  LOG_CONFIGURE ON
  LOG_BUILD ON
  LOG_OUTPUT_ON_FAILURE ON
)

ExternalProject_Get_Property(libredwg_build BINARY_DIR SOURCE_DIR)
add_library(libredwg STATIC IMPORTED)
set_target_properties(libredwg PROPERTIES
  IMPORTED_LOCATION "${BINARY_DIR}/src/.libs/libredwg.a"
)
add_dependencies(libredwg libredwg_build)
set(LIBREDWG_INCLUDE_DIR "${SOURCE_DIR}/include")
