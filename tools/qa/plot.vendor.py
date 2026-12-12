#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Reproduce local PDF.js classic scripts. Network access is only needed for this build."""
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import tarfile
import urllib.request

VERSION = "6.5.438"
SHA512 = "vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=="
SOURCE = f"https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-{VERSION}.tgz"
DEST = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer/linked/studio/plot-vendor"


def build():
    with urllib.request.urlopen(SOURCE, timeout=45) as response:
        source = response.read()
    if base64.b64encode(hashlib.sha512(source).digest()).decode() != SHA512:
        raise ValueError("Unexpected pdfjs-dist archive digest")
    with tarfile.open(fileobj=io.BytesIO(source), mode="r:gz") as package:
        def read(path):
            return package.extractfile("package/" + path).read()

        DEST.mkdir(parents=True, exist_ok=True)
        for doc in ("LICENSE", "cmaps/LICENSE"):
            (DEST / doc.replace("/", "-")).write_bytes(read(doc))
        # Mozilla already assigns pdfjsLib / pdfjsWorker on globalThis. Strip only
        # the trailing ESM export and rewrite module URLs for file:// WebViews.
        for module in ("pdf", "pdf.worker"):
            text = read(f"legacy/build/{module}.min.mjs").decode()
            body, count = re.subn(r"export\{[^{}]*\};\s*\Z", "", text)
            if count != 1 or body.count("import.meta.url") != 2:
                raise ValueError("Unexpected PDF.js module layout")
            body = body.replace("import.meta.url", "document.currentScript.src")
            notice = f"/* Modified pdfjs-dist {VERSION}, Apache-2.0. Classic wrapper by tools/qa/plot.vendor.py. */\n"
            (DEST / (module + ".js")).write_text(notice + "(() => {\n\"use strict\";\n" + body + "\n})();\n", encoding="utf-8")
        tables = {}
        for member in package.getnames():
            if not member.startswith("package/cmaps/") or not member.endswith(".bcmap"):
                continue
            name = member.rsplit("/", 1)[-1]
            if re.search(r"GB|B5|CNS|^HK|^ETen", name):
                tables[name] = base64.b64encode(package.extractfile(member).read()).decode()
        data = json.dumps(tables, sort_keys=True, separators=(",", ":"))
        (DEST / "cmaps.js").write_text("/* Adobe CMaps. See cmaps-LICENSE. Base64 package by tools/qa/plot.vendor.py. */\nwindow.KantuPlotCMaps=" + data + ";\n", encoding="utf-8")
        print(f"pdfjs-dist {VERSION}, {len(tables)} Chinese CMaps, SHA512 verified")


if __name__ == "__main__":
    build()
