#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (c) Azhu9701
"""Assemble the OCCT WebAssembly build sources from two pinned upstream archives."""

import argparse
import gzip
import hashlib
import io
import re
import tarfile
from pathlib import Path, PurePosixPath

IMPORTER = "c2148e54b456b571238d35cac037d304053d64b2"
OCCT = "d2abb6d844231cb8f29be6894440874a4700e4a5"
IMPORTER_SHA256 = "2bd3799b2ac56cbf3f0df6300a51c8890e137bd001462702b356f621e33ff192"
OCCT_SHA256 = "2715d89a1bc44dfd34dab88f729c445ea93f6b57d6539b0c89614a80ae144a6c"
ROOT = "occt-import-js-0.0.23"


def verify(path, expected):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != expected:
        raise SystemExit(f"Archive SHA-256 mismatch: {path}")


def read_sources(path, prefix, select):
    files = {}
    with tarfile.open(path, "r:gz") as archive:
        for member in archive:
            if not member.isfile():
                continue
            name = PurePosixPath(member.name).relative_to(prefix)
            if ".." in name.parts or not select(name):
                continue
            files[str(name)] = archive.extractfile(member).read()
    return files


def importer_file(name):
    if name in map(PurePosixPath, ("CMakeLists.txt", "LICENSE.md",
                                  "tools/setup_emscripten_win.bat",
                                  "tools/build_wasm_win.bat",
                                  "tools/build_wasm_win_release.bat")):
        return True
    return str(name.parent) == "occt-import-js/src" and name.suffix in {".cpp", ".hpp"}


def sources(importer, occt):
    verify(importer, IMPORTER_SHA256)
    verify(occt, OCCT_SHA256)
    files = read_sources(importer, f"occt-import-js-{IMPORTER}", importer_file)
    # Use the exact module list compiled by the pinned WebAssembly target.
    cmake = files["CMakeLists.txt"].decode("utf-8")
    modules = set(re.findall(r"^AddOcctModule [(]([A-Za-z0-9_]+)[)]", cmake, re.MULTILINE))

    def occt_file(name):
        if str(name) in {"LICENSE_LGPL_21.txt", "OCCT_LGPL_EXCEPTION.txt"}:
            return True
        return len(name.parts) == 3 and name.parts[0] == "src" and name.parts[1] in modules

    upstream = read_sources(occt, f"OCCT-{OCCT}", occt_file)
    if len(files) != 19 or len(modules) != 276 or len(upstream) != 12181:
        raise SystemExit("The pinned WebAssembly source set is incomplete")
    files.update({"occt/" + name: data for name, data in upstream.items()})
    files["BUILD.md"] = Path(__file__).with_name("occt-build.md").read_bytes()
    return files


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("importer", type=Path, help="occt-import-js source tar.gz")
    parser.add_argument("occt", type=Path, help="OCCT source tar.gz")
    parser.add_argument("output", type=Path, help="new .tar.gz file for redistribution")
    args = parser.parse_args()
    files = sources(args.importer, args.occt)
    # Avoid host paths, owner names and timestamps in release archives.
    with args.output.open("xb") as dest:
        with gzip.GzipFile(filename="", fileobj=dest, mode="wb", mtime=0) as zipped:
            with tarfile.open(fileobj=zipped, mode="w|") as bundle:
                for name, data in sorted(files.items()):
                    info = tarfile.TarInfo(f"{ROOT}/{name}")
                    info.size = len(data)
                    bundle.addfile(info, io.BytesIO(data))
    print(f"{len(files)} files, SHA-256 {hashlib.sha256(args.output.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
