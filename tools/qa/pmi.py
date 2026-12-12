"""Run python3 tools/qa/pmi.py. The source CAD asset is never modified."""
from pathlib import Path
from urllib.parse import urlparse, unquote

from playwright.sync_api import sync_playwright

ROOT = (Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer").resolve()


# Synthetic PMI records refer to an actual face (#17), representation (#10), and model
# length unit (#294) in the existing unannotated AP214 pin. They are QA data only.
TEST_PMI = b"""
#9001=SHAPE_ASPECT('QA BOUNDARY','',#4,.T.);
#9002=GEOMETRIC_ITEM_SPECIFIC_USAGE('','',#9001,#10,#17);
#9003=DIMENSIONAL_SIZE(#9001,'QA diameter');
#9004=DIMENSIONAL_CHARACTERISTIC_REPRESENTATION(#9003,#9005);
#9005=SHAPE_DIMENSION_REPRESENTATION('',(#9006),#293);
#9006=(LENGTH_MEASURE_WITH_UNIT() MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(LENGTH_MEASURE(8.),#294) REPRESENTATION_ITEM('nominal value'));
#9007=LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(.03),#294);
#9008=FLATNESS_TOLERANCE('QA','',#9007,#9001);
#9009=SHAPE_ASPECT('NO LINK','',#4,.T.);
#9010=FLATNESS_TOLERANCE('QA UNLOCATED','',#9007,#9009);
"""


def test(page):
    raw = (ROOT / "assets/review/pin.step").read_bytes()
    end = raw.rindex(b"ENDSEC;")
    marked = raw[:end] + TEST_PMI + raw[end:]

    def serve(route):
        url = urlparse(route.request.url)
        if url.netloc != "cadviewer.local":
            return route.abort()
        if url.path == "/marked.step":
            return route.fulfill(body=marked, content_type="application/octet-stream")
        path = (ROOT / unquote(url.path).lstrip("/")).resolve()
        if path.is_relative_to(ROOT) and path.is_file():
            return route.fulfill(path=path)
        return route.fulfill(status=404)

    page.route("**/*", serve)
    page.goto("https://cadviewer.local/index.html")
    assert page.evaluate("!!window.KantuPMI && !!window.KantuModelLab")
    page.evaluate("""() => {
      const original=window.readCadStep; window.cadReads=0;
      window.readCadStep=(...args)=>{window.cadReads++;return original(...args);};
    }""")

    def open_file(path):
        page.evaluate("path=>openStep(path,'pin.step','pmi-cache')",path)
        assert page.evaluate("KantuModelLab.open()")
        page.locator("#kml nav [data-do=tab-pmi]").click()

    open_file("marked.step")
    rows = page.locator("#kml .kml-pmi")
    assert rows.count()==3, page.locator("#kml .kml-body").inner_text()
    assert "8 mm" in rows.nth(0).inner_text() and "0.03 mm" in rows.nth(1).inner_text()
    assert rows.nth(2).locator("[data-do^=pmiLocate]").is_disabled()
    rows.nth(0).locator("summary").click()
    assert "#17" in rows.nth(0).inner_text() and "#18" in rows.nth(0).inner_text()
    rows.nth(0).locator("[data-do=pmiLocate-0]").click()
    assert page.evaluate("""()=>{
      const p=KantuPMI.current().items[0].point;
      return p.every((v,k)=>Math.abs(v-KantuScene.controls().target.toArray()[k])<1e-6);
    }""")
    rows.nth(0).locator("[data-do=pmiShow-0]").click()
    assert rows.nth(0).locator("[data-do=pmiShow-0]").inner_text()=="显示"
    page.locator("#kml .kml-body [data-do=togglePmi]").click()
    assert page.locator("#kml .kml-body [data-do=togglePmi]").inner_text()=="整体显示"
    for w,h in [(360,640),(884,1104)]:
        page.set_viewport_size({"width":w,"height":h})
        assert page.locator("#kml .kml-scroll").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    page.evaluate("KantuModelLab.close(); KantuPMI.clear()")
    open_file("marked.step")
    assert rows.count()==3 and page.evaluate("cadReads===1"), page.evaluate("cadReads")
    page.evaluate("KantuModelLab.close()")
    open_file("assets/review/pin.step")
    assert rows.count()==0 and page.evaluate("KantuPMI.current().items.length===0")
    assert "未识别到" in page.locator("#kml .kml-body").inner_text()
    page.evaluate("KantuModelLab.close()")
    print("AP214 真实销轴网格关联测试记录、源编号、定位、显隐、无锚点禁用、缓存命中和同名无标注对照通过")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        page.set_default_timeout(6500)
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        try:
            test(page)
            assert not errors, errors
        finally:
            browser.close()
