#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
set -eu

qa=$(CDPATH= cd -P "$(dirname "$0")" && pwd)
tmp=$(CDPATH= cd -P "${TMPDIR:-/tmp}" && pwd)
build=$(mktemp -d "$tmp/kantu-dwg.XXXXXXXX")
case "$build" in
  "$tmp"/kantu-dwg.????????) trap 'rm -rf -- "${build:?}"' EXIT ;;
  *) exit 1 ;;
esac
trap 'exit 1' HUP INT TERM
export TMPDIR="$build"

cmake -S "$qa/dwg-smoke" -B "$build" -DCMAKE_BUILD_TYPE=Release
cmake --build "$build" --target dwg-smoke --parallel 2
ctest --test-dir "$build" --verbose
