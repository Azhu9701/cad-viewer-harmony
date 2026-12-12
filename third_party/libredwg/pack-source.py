"""Create the offline LibreDWG build input from the verified GNU 0.15 release."""
# SPDX-License-Identifier: GPL-3.0-or-later
import argparse
import hashlib
from io import BytesIO
from pathlib import Path, PurePosixPath
import re
import tarfile

UPSTREAM = "0be320387464f1ef272cd0fdfe89ef3cebe2f9e01de53371a98e4baf6e7784ac"


def repack(source, target):
    data = source.read_bytes()
    if hashlib.sha256(data).hexdigest() != UPSTREAM:
        raise ValueError("Not the expected GNU LibreDWG release")
    output = BytesIO()
    files = 0
    redactions = 0
    with tarfile.open(fileobj=BytesIO(data), mode="r:xz") as archive, \
            tarfile.open(fileobj=output, mode="w:xz", format=tarfile.GNU_FORMAT, preset=6) as result:
        for item in sorted(archive, key=lambda f: f.name):
            if item.isdir():
                continue
            path = PurePosixPath(item.name)
            if not item.isfile() or path.parts[0] != "libredwg-0.15" or ".." in path.parts:
                raise ValueError(item.name)
            # configure emits makefiles here even for the library-only build.
            if path.parts[1] in {"test", "examples", "doc"} and not (
                    path.name == "Makefile.am" or path.suffix in {".in", ".m4", ".ac"}):
                continue
            body = archive.extractfile(item).read()
            if path.name == "ChangeLog":
                body, count = re.subn(rb"/Users/[^/\s]+/", b"~/", body)
                redactions += count
            if b"\x00" in body or path.suffix.lower() in {".dwg", ".dxf", ".pdf", ".jpg", ".png"}:
                raise ValueError(f"Unexpected binary or drawing in {path}")
            entry = tarfile.TarInfo(item.name)
            entry.size = len(body)
            entry.mode = 0o755 if item.mode & 0o111 else 0o644
            result.addfile(entry, BytesIO(body))
            files += 1
    with target.open("xb") as stream:
        stream.write(output.getvalue())
    print(files, "build files,", redactions, "home paths shortened in ChangeLog")
    print(hashlib.sha256(output.getvalue()).hexdigest())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path, help="new archive, must not already exist")
    args = parser.parse_args()
    repack(args.source, args.target)
