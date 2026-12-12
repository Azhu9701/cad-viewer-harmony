# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline Chromium touch tests for the real HATCH, measurement and studio modules."""
from argparse import ArgumentParser
from hashlib import sha1
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]


def groups(*items):
    return "\n".join(str(n) for n in items) + "\n"


def box(x, y, width):
    return groups(92, 3, 72, 0, 73, 1, 93, 4, 10, x, 20, y, 10, x+width, 20, y,
                  10, x+width, 20, y+width, 10, x, 20, y+width, 97, 0)


def hatch(handle, layout, *paths):
    return (groups(0, "HATCH", 5, handle, 8, "零件", 410, layout, 2, "SOLID", 70, 1, 71, 0, 91, len(paths))
            + "".join(paths) + groups(75, 0, 76, 1, 98, 0))


def fixture():
    return (groups(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1021", 9, "$INSUNITS", 70, 4,
                   0, "ENDSEC", 0, "SECTION", 2, "ENTITIES")
            + hatch("F1", "Model", box(0, 0, 10), box(3, 3, 4))
            + hatch("F2", "Model", groups(92, 1, 93, 1, 72, 9))
            + hatch("F3", "A4", box(50, 52, 8)) + groups(0, "ENDSEC", 0, "EOF"))


def top(page):
    return page.locator("dialog[open]").last


def menu(page):
    page.locator('[data-kd="more"]').tap()
    top(page).get_by_role("button", name="填充面积与孔洞").tap()
    expect(top(page)).to_contain_text("可计量 1 个，未计量 1 个")


def fits(page):
    assert top(page).evaluate("""dialog => {
      const nodes = [dialog, ...dialog.querySelectorAll('.kt-body,button,table,select')];
      return nodes.every(n => n.scrollWidth <= n.clientWidth + 1);
    }"""), page.viewport_size


def load_page(page, root, source=None):
    viewer = (root / "entry/src/main/resources/rawfile/viewer").resolve()
    assert (viewer / "index.html").is_file(), viewer

    def local(route):
        parsed = urlparse(route.request.url)
        path = (viewer / unquote(parsed.path).lstrip("/")).resolve()
        if parsed.hostname == "cadviewer.local" and viewer in path.parents and path.is_file():
            route.fulfill(path=str(path))
        else:
            route.abort()

    page.route("**/*",local)
    page.goto("https://cadviewer.local/index.html",timeout=30000)
    page.wait_for_function("window.KantuHatch && window.KantuStudio && window.KantuDrawing")
    page.locator('[data-kt="drawing"]').tap()
    with page.expect_file_chooser() as choose:
        top(page).get_by_role("button",name="打开图纸副本").tap()
    choose.value.set_files({"name":"填充面板.dxf","mimeType":"application/dxf","buffer":source or fixture().encode()})
    page.locator(".kd-editor").wait_for()
    page.wait_for_function("KantuDrawing.getDocument()?.hatches.length === 3")


def drawing_pixels(page):
    # The sparse grid is transparent between grid lines. Compare fill with the unfilled central hole.
    page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    value=page.evaluate("""()=>{
      const c=document.querySelector('[data-kantu-surface="drawing"] canvas'),v=KantuDrawing.getView();
      const ctx=c.getContext("2d"),pixelScale=c.width/c.clientWidth;
      const alpha=(u,vv)=>{
        const x=Math.round(c.width/2+u*v.scale*pixelScale),y=Math.round(c.height/2-vv*v.scale*pixelScale);
        const a=ctx.getImageData(x-3,y-3,7,7).data;
        let min=255;for(let i=3;i<a.length;i+=4)min=Math.min(min,a[i]);return min;
      };
      return {center:v.center,inside:alpha(3.3,.63),hole:alpha(.36,.63),scale:v.scale};
    }""")
    assert value["center"]==[5,5], value
    assert value["inside"]>25 and value["hole"]==0, value
    print("PASS actual viewer fit and main canvas pixels",value)


def test(browser,root):
    errors = []
    page = browser.new_page(viewport={"width": 375, "height": 667}, has_touch=True)
    page.set_default_timeout(4000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    load_page(page,root)
    drawing_pixels(page)
    page.locator('[data-kd="measure"]').tap()
    page.get_by_role("button",name="比例与精度",exact=True).tap()
    page.locator('.kd-sheet input[name="ratio"]').fill("2")
    page.locator('.kd-sheet select[name="precision"]').select_option("2")
    page.locator('.kd-sheet button[type="submit"]').tap()
    assert page.evaluate("KantuDrawing.measurementOptions().ratio") == 2
    themes = {}
    for width, height, dark in [(350,585,False),(375,667,True),(820,960,False),(1280,760,True)]:
        page.emulate_media(color_scheme="dark" if dark else "light")
        page.set_viewport_size({"width":width,"height":height})
        menu(page)
        themes[dark] = top(page).evaluate("n=>getComputedStyle(n).backgroundColor")
        expect(top(page)).to_contain_text("净面积 336.00 mm²")
        expect(top(page)).to_contain_text("外周长 80.00 mm，内周长 32.00 mm")
        fits(page)
        top(page).get_by_role("button",name="填充 1").tap()
        expect(top(page)).to_contain_text("112.00 mm")
        expect(top(page)).to_contain_text("1 个区域，1 个孔洞")
        fits(page)
        alpha = page.locator("canvas.kh-preview").evaluate("""c=>{
          const ctx=c.getContext("2d"), at=y=>ctx.getImageData(c.width/2,y,1,1).data[3];
          return [at(c.height/2),at(c.height*.24)];
        }""")
        assert alpha[0] == 0 and alpha[1] > 25, alpha
        top(page).get_by_role("button",name="定位到图纸").tap()
        expect(page.locator("dialog[open]")).to_have_count(0)
        assert page.evaluate("KantuDrawing.getView().center") == [5,5]
    menu(page)
    top(page).get_by_role("button",name="填充 2").tap()
    expect(top(page)).to_contain_text("未计量。未知边界类型 9")
    expect(top(page).locator("table")).to_have_count(0)
    top(page).get_by_role("button",name="关闭").tap()
    top(page).get_by_label("图纸空间").select_option("A4")
    expect(top(page)).to_contain_text("净面积 256.00 mm²")
    top(page).get_by_role("button",name="填充 1").tap()
    top(page).get_by_role("button",name="定位到图纸").tap()
    view = page.evaluate("KantuDrawing.getView()")
    assert view["layout"] == "A4" and view["center"] == [54,56], view
    assert page.evaluate("KantuDrawing.getDocument().entities.length") == 0
    with page.expect_download() as pending:
        page.locator('[data-kd="save"]').tap()
    download = pending.value
    assert download.suggested_filename.lower().endswith(".dxf")
    assert download.path().read_bytes() == fixture().encode()
    assert themes[True] != themes[False], themes
    print("Actual sheet theme colors",themes)
    assert not errors, errors
    page.close()
    print("PASS 4 touch viewports, light/dark, scale, area, hole pixels, invalid loop, layout, location, preservation")


def real_drawing(browser, root, source):
    checksum = sha1(f"blob {len(source)}\0".encode()+source).hexdigest()
    assert checksum == "cac443beb248817a343594a43e81ce868c5f1a68", checksum
    original = source
    for step in ("import", "reopen"):
        errors = []
        page = browser.new_page(viewport={"width":375,"height":667},has_touch=True)
        page.set_default_timeout(5000)
        page.on("pageerror",lambda error:errors.append(str(error)))
        load_page(page,root,source)
        areas=page.evaluate("KantuDrawing.getDocument().hatches.map(h=>h.area)")
        assert all(abs(a-b)<1e-10 for a,b in zip(areas,[2.5707963267948966,2.5707963267948966,.5])), areas
        page.locator('[data-kd="more"]').tap()
        top(page).get_by_role("button",name="填充面积与孔洞").tap()
        expect(top(page)).to_contain_text("可计量 3 个，未计量 0 个")
        expect(top(page)).to_contain_text("净面积 2.57 图纸单位²")
        for _ in range(2):
            top(page).get_by_role("button",name="关闭").tap()
        with page.expect_download() as pending:
            page.locator('[data-kd="save"]').tap()
        source = pending.value.path().read_bytes()
        assert source == original and not errors, errors
        print("PASS GDAL",step,len(source),"bytes",areas)
        page.close()


if __name__ == "__main__":
    parser=ArgumentParser()
    parser.add_argument("--root",type=Path,default=ROOT,help="Checkout containing the complete viewer entry")
    parser.add_argument("--gdal-stdin",action="store_true",help="Also import and reopen GDAL hatch.dxf from stdin")
    args=parser.parse_args()
    with sync_playwright() as driver:
        browser = driver.chromium.launch()
        try:
            test(browser,args.root)
            if args.gdal_stdin:
                real_drawing(browser,args.root,sys.stdin.buffer.read())
        finally:
            browser.close()
