# SPDX-License-Identifier: GPL-3.0-or-later
"""Optional full-application check. No injected scripts, no network service."""
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit
import argparse

from playwright.sync_api import sync_playwright

from convert import convert
from examples import generate


def inspect_model(browser, viewer, target, dark, screenshot):
    page = browser.new_page(viewport={"width":820 if dark else 390, "height":880},
                            has_touch=True, color_scheme="dark" if dark else "light")
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(12000)
    def serve(route):
        url=urlsplit(route.request.url)
        if url.scheme in {"blob", "data"}:
            route.continue_()
            return
        path=(viewer/unquote(url.path).lstrip("/")).resolve()
        if url.hostname != "kantu.local":
            errors.append("unexpected request outside local viewer")
            route.abort()
        elif viewer in path.parents and path.is_file():
            route.fulfill(path=str(path))
        else:
            route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://kantu.local/index.html",timeout=30000)
    page.wait_for_function("window.KantuStudio && window.KantuScene && window.KantuExchange")
    page.locator('#kt-launch [data-kt="tools"]').tap()
    page.get_by_role("button",name="模型与文件交换").last.tap()
    with page.expect_file_chooser() as chooser:
        page.get_by_role("button",name="打开三维文件").last.tap()
    chooser.value.set_files(str(target))
    page.wait_for_function("KantuScene.model.children.length===2")
    parts=page.evaluate("""()=> KantuScene.model.children.map(o=>{
      const g=o.geometry;g.computeBoundingBox();
      return {name:o.name,triangles:(g.index?.count || g.attributes.position.count)/3,
        size:g.boundingBox.getSize(new KantuScene.THREE.Vector3()).toArray(),
        center:g.boundingBox.getCenter(new KantuScene.THREE.Vector3()).toArray()};
    })""")
    if screenshot:
        page.screenshot(path=str(screenshot/(target.stem+".png")))
    page.close()
    assert not errors,errors
    assert all(part["triangles"]==12 for part in parts),parts
    for part in parts:
        assert [round(x,2) for x in sorted(part["size"])] == [250,400,1000],parts
    if target.stem.startswith("station"):
        assert abs(abs(parts[1]["center"][2]-parts[0]["center"][2])-1500)<.02,parts
    print("PASS",target.name,parts,flush=True)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[2])
    parser.add_argument("--screenshots",type=Path,help="Optional existing proof directory")
    args=parser.parse_args()
    viewer=args.root.resolve()/"entry/src/main/resources/rawfile/viewer"
    with TemporaryDirectory() as scratch, sync_playwright() as playwright:
        browser=playwright.chromium.launch()
        try:
            for i,path in enumerate(generate(scratch)):
                target=path.with_suffix(".glb")
                convert(path,target)
                inspect_model(browser,viewer,target,i%2,args.screenshots)
        finally:
            browser.close()


if __name__=="__main__":
    main()
