# SPDX-License-Identifier: GPL-3.0-or-later
"""Optional viewer integration. The host interpreter supplies Playwright and Pillow."""
import argparse
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
VIEWER = ROOT / "entry/src/main/resources/rawfile/viewer"
HELPER = ROOT / "tools/qa/cad-import.py"


def check(python, folder):
    fixture = Path(__file__).with_name("test_convert.py")
    subprocess.run([python, "-B", fixture, "--samples", folder], check=True)
    spec = importlib.util.spec_from_file_location("viewer_cad_check", HELPER)
    helper = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helper)
    observations = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
            errors = []
            page.on("pageerror", lambda exc: errors.append(exc.name))
            helper.install(page, VIEWER)
            for name in ("hole.step", "hole.iges", "hole.brep", "via-xbf.stp"):
                info = helper.open_file(page, name, (folder/name).read_bytes())
                assert info["active"] == info["name"] == name, info
                assert all(abs(actual-expected) < 1e-4 for actual, expected in zip(info["size"], [40, 25, 10])), info
                assert info["view"] > 0 and info["meshes"] >= 1, info
                assert info["triangles"] > 12 and info["drawn"] >= info["triangles"], info
                assert sum(abs(x-y) for x,y in zip(info["pixel"],info["corner"])) > 24, info
                observations.append(info)
            assert not errors, errors
        finally:
            browser.close()
    return observations


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Open OCCT output via the actual KantuStudio file handler.")
    parser.add_argument("--python", default=sys.executable, help="Python with the optional OCP dependency")
    arguments = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="shape-app-") as tmp:
        results = check(arguments.python, Path(tmp) / "examples")
    print(json.dumps({"status": "passed", "viewer": results}, ensure_ascii=False))
