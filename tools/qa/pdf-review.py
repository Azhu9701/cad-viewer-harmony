#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""Exercise LinkedDocs + PDF review offline with PyMuPDF and Python Playwright + Chromium.

Run with --output DIR to retain synthetic-scan.pdf. Reuse it with --scan DIR/synthetic-scan.pdf.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse

import pymupdf as pdf
from playwright.sync_api import sync_playwright

VIEWER = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer"
ORIGINAL = VIEWER / "assets/review/r19.pdf"
ORIGIN = "https://cadviewer.local"
# KT101 A, landscape A4. PDF points from the top left, independent of the review overlay.
LABEL_START, LABEL_END = (175, 185), (260, 232)
TIP, CORRECTED_TIP = (273, 236), (269, 264)


def rasterize(folder):
    # Keep the real vector page. Re-open its raster-only twin as a second PDF page.
    drawing = folder / "drawing-and-scan.pdf"
    with pdf.open(ORIGINAL) as doc:
        page = doc[0]
        assert page.search_for("KT101") and page.search_for("R19±0.05"), "Expected the KT101 radius tolerance"
        image = page.get_pixmap(matrix=pdf.Matrix(2, 2)).tobytes("png")
        scan = doc.new_page(width=page.rect.width, height=page.rect.height)
        scan.insert_image(scan.rect, stream=image)
        doc.save(drawing, no_new_id=True)
    with pdf.open(drawing) as doc:
        assert len(doc) == 2 and not doc[1].get_text().strip() and len(doc[1].get_images()) == 1
        for page in doc:
            page.get_pixmap(matrix=pdf.Matrix(2, 2)).save(folder / f"page-{page.number + 1}.png")
        return doc[0].rect.width, doc[0].rect.height


def synthetic_scan(path):
    """Print independent callouts, then store just their pixels on a fresh PDF page."""
    width, height = 720, 509
    with pdf.open() as doc:
        page = doc.new_page(width=width, height=height)

        def mark(x, y, text, start, end, *, angle=0, upper="", lower="", two=False, cross=False):
            pivot, rotation = pdf.Point(x, y), pdf.Matrix(angle)
            morph = (pivot, rotation)

            def stroke(*points):
                page.draw_polyline([(x+u, y+v) for u, v in points], width=.42, morph=morph)

            # Helvetica covers decimal digits. Draw engineering symbols as independent strokes.
            def letters(value, u=0, v=-1.4):
                for c in value:
                    if c == "⌀":
                        page.draw_circle((x+u+1.65, y+v-2), 1.4, width=.38, morph=morph)
                        stroke((u+.7, v), (u+2.6, v-4))
                        u += 4
                    elif c == "↧":
                        stroke((u, v-4), (u+4, v-4))
                        stroke((u+2, v-4), (u+2, v))
                        stroke((u, v-2.15), (u+2, v), (u+4, v-2.15))
                        u += 5
                    elif c == "×":
                        stroke((u, v-3.8), (u+2.8, v-.2))
                        stroke((u, v-.2), (u+2.8, v-3.8))
                        u += 4.0
                    elif c == "1" and angle == 90:
                        # A thin vertical-dimension digit becomes a dense stroke after resampling.
                        stroke((u+1.58, v-4), (u+1.58, v))
                        u += 3.0
                    elif c == "−":
                        stroke((u, v-2), (u+2.45, v-2))
                        u += 3.2
                    else:
                        page.insert_text((x+u,y+v), c, fontsize=5.7, fontname="helv", morph=morph)
                        u += pdf.get_text_length(c, fontsize=5.7, fontname="helv") + (.04 if v < -5 else .35)
                return u

            u = letters(text)
            if upper:
                letters(upper, u+.4, -6.5)
                letters(lower, u+1.7 if lower == "0" else u+.4)
            if cross:
                stroke((u-1.9, -12), (u-1.9, 7))
            page.draw_line((x+start,y), (x+end,y), width=.23, morph=morph)
            for tip, s in [(end, -1)] + ([(start, 1)] if two else []):
                page.draw_polyline([(x+tip, y), (x+tip+s*6.1, y-.9), (x+tip+s*6.1, y+.9)],
                                   color=None, fill=(0,), closePath=True, morph=morph)

        mark(158, 135, "3×⌀5", -12, 85, upper="+0.10", lower="0")
        mark(451, 359, "⌀120", -59, 87, angle=90, upper="0", lower="−0.05", two=True)
        mark(610, 197, "⌀8.70↧4", -15, 84)
        # A control and a crossed 0 catch truncated depth readings.
        mark(370, 240, "⌀5↧10", -15, 72, cross=True)
        mark(148, 310, "⌀5↧10", -15, 72)
        mark(540, 450, "4×M3", -10, 70)
        mark(290, 490, "R19", -10, 75, angle=24, upper="+0.50", lower="+0.25")
        pixels = page.get_pixmap(matrix=pdf.Matrix(5, 5), colorspace=pdf.csGRAY).tobytes("png")
    with pdf.open() as doc:
        scan = doc.new_page(width=width, height=height)
        scan.insert_image(scan.rect, stream=pixels)
        doc.save(path, deflate=True, no_new_id=True)


def fixtures(folder, source):
    # Independent print with a different typeface and a double line crossing. Only page pixels reach JS.
    with pdf.open() as doc:
        page = doc.new_page(width=800, height=350)
        page.insert_text((300, 120), '38±0.12', fontsize=21, fontname='helv')
        page.draw_line((265, 126), (590, 126), width=.8)
        page.draw_polyline([(590, 126), (567, 123), (567, 129)], color=None, fill=(0, 0, 0), closePath=True)
        page.draw_line((590, 104), (590, 146), width=.75)
        page.get_pixmap(matrix=pdf.Matrix(2, 2)).save(folder / 'control.png')
        false = doc.new_page(width=800, height=350)
        false.insert_text((120, 116), '2026', fontsize=21, fontname='helv')
        for x in [245, 248]:
            false.draw_line((x, 80), (x, 160), width=1)
        false.draw_line((104, 122), (302, 122), width=.8)
        false.get_pixmap(matrix=pdf.Matrix(2, 2)).save(folder / 'negative.png')
    with pdf.open(source) as doc:
        assert len(doc) == 1 and not doc[0].get_text().strip() and len(doc[0].get_images()) == 1, 'Expected raster scan'
        pixels = doc.extract_image(doc[0].get_images()[0][0])['image']
        pdf.Pixmap(pixels).save(folder / 'connector.png')
        doc[0].get_pixmap(matrix=pdf.Matrix(4, 4)).save(folder / 'resampled.png')
        doc[0].get_pixmap(matrix=pdf.Matrix(2, 2)).save(folder / 'low.png')


# Only the native integration boundaries are simulated. Use the project DOM, layout and page controller.
BRIDGES = """() => {
  document.body.classList.remove("kantu-home");
  window.partClicks = 0;
  window.RobotoRepo = { locatePart: () => { window.partClicks++; } };
  window.model = {name:"KT101.step", signature:"KT101-A"};
  window.feature = {model, kind:"diameter", text:"中心孔 ⌀37.4 mm", parts:[{index:0,name:"关节检具"}],
    source:"native", details:"STEP 原生几何", value:37.4, unit:"mm", entities:["#782"], anchors:[{point:[0,0,12]}]};
  window.view = {version:1, model, camera:{zoom:1.25, position:[1,3,6], target:[0,0,0], up:[0,1,0],
    near:0.1, far:100, orthographic:false, view:"iso"}, visibility:[true,false], wireframe:false, explode:0,
    section:{x:{enabled:true,offset:6}, y:{enabled:false,offset:0}, z:{enabled:false,offset:0}},
    notes:[{text:"测试视点", point:[0,1,2], partIndex:0}], feature};
  window.lastCadFeature = () => feature;
  window.captureCadView = () => view;
  window.restoreCadView = snapshot => {
    if (view?.model.signature !== snapshot.model.signature) return false;
    window.restored = snapshot; return true;
  };
  window.Harmony = {
    renderLocalPdf(file, number, request) {
      if (file !== 17) throw Error("wrong file");
      LinkedDocs.showDrawing(request, window.caseURL || `/page-${number}.png`, "", 2);
    },
    exportCad(request, name, text) {
      const ok = window.exportMode === "ok" || !window.exportMode;
      if (ok) window.handoff = {name, text};
      CadExport.done(request, ok, window.exportMode === "fail" ? "disk" : "");
    },
  };
  window.ProjectLibrary = {current: () => ({snapshot:window.projectId})};
  window.openSheet = (project = "A/KT101", dock = true) => {
    window.projectId = project;
    const part = project === "A/KT101" ? {index:0, name:"关节检具", code:"KT101"} : null;
    const entry = {id:17, path:"P/关节检具 KT101.pdf", kind:"pdf"};
    return LocalProjectPreview.open(entry, [entry], dock, part?.code, part);
  };
}"""


def run(folder, source):
    if source is None:
        source = folder / "synthetic-scan.pdf"
        synthetic_scan(source)
    before_scan = hashlib.sha256(source.read_bytes()).hexdigest()
    fixtures(folder, source)
    before = hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()
    width, height = rasterize(folder)
    template = (VIEWER / "index.html").read_text(encoding="utf-8")
    scripts = ("pdf-ocr.js", "pdf-review.js", "docs.js", "roboto-preview.js", "reading.js", "workspace-ui.js")
    assert all(f'src="linked/{file}"' in template for file in scripts) and 'href="linked/pdf-review.css"' in template
    template = re.sub(r"<script\b[^>]*>.*?</script>",
                      lambda m: m[0] if any(f'src="linked/{f}"' in m[0] for f in scripts) else "",
                      template, flags=re.S)
    errors = []

    def route(request):
        url = urlparse(request.request.url)
        if url.netloc != "cadviewer.local":
            errors.append(request.request.url)
            return request.abort()
        if url.path == "/":
            return request.fulfill(body=template, content_type="text/html; charset=utf-8")
        if url.path in ('/page-1.png', '/page-2.png', '/control.png', '/negative.png', '/connector.png', '/resampled.png', '/low.png'):
            return request.fulfill(path=folder / url.path[1:])
        resource = (VIEWER / url.path[1:]).resolve()
        if resource.is_relative_to(VIEWER.resolve()) and resource.is_file():
            return request.fulfill(path=resource)
        return request.fulfill(status=404)

    with sync_playwright() as browser_api:
        browser = browser_api.chromium.launch()
        page = browser.new_page(viewport={"width": 375, "height": 812}, has_touch=True, is_mobile=True)
        page.set_default_timeout(3500)
        page.route("**/*", route)
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        cdp = page.context.new_cdp_session(page)

        def boot():
            page.goto(ORIGIN + "/")
            page.evaluate(BRIDGES)

        def control(name):
            return page.locator(f'[data-pr="{name}"]')

        def ready(number):
            page.wait_for_function("n => document.querySelector('.pdf-review img')?.naturalWidth > 0 && "
                                   "document.querySelector('#linked-title').textContent.includes(`第 ${n} 页`)", arg=number)
            assert page.locator(".pdf-review").count() == 1

        def status(text):
            assert text in control("status").inner_text(), control("status").inner_text()

        def gesture(start, end=None, touch=False):
            # The known coordinates are in the unscaled PDF, independent of the browser overlay.
            viewport = control("viewport")
            viewport.scroll_into_view_if_needed()
            viewport.evaluate("(v, p) => {v.scrollLeft=v.scrollWidth*p[0]-v.clientWidth/2; "
                              "v.scrollTop=v.scrollHeight*p[1]-v.clientHeight/2}",
                              [(a+b)/(2*n) for a, b, n in zip(start, end or start, (width, height))])
            image = page.locator(".pr-surface img").bounding_box()

            def screen(pos):
                return (image["x"] + image["width"] * pos[0] / width,
                        image["y"] + image["height"] * pos[1] / height)

            if touch:
                for kind, pos in [("touchStart", start), ("touchMove", end), ("touchEnd", None)]:
                    if kind == "touchMove" and not pos:
                        continue
                    points = [] if not pos else [dict(zip(("x", "y"), screen(pos)))]
                    cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
            else:
                page.mouse.move(*screen(start))
                page.mouse.down()
                if end:
                    page.mouse.move(*screen(end), steps=5)
                page.mouse.up()

        def within_screen():
            assert page.evaluate("() => [document.body,document.querySelector('#linked-body'),"
                                 "document.querySelector('.pdf-review')].every(e => e.scrollWidth <= e.clientWidth+1)")

        def expect_position():
            # Read image and both SVG shapes in one layout snapshot.
            image, box, dot = page.locator('.pr-surface').evaluate(
                "surface => ['img', 'rect', 'circle'].map(s => surface.querySelector(s).getBoundingClientRect().toJSON())")
            assert box and dot
            for axis, size, start, stop, target in zip(("x", "y"), ("width", "height"),
                                                        LABEL_START, LABEL_END, TIP):
                n = width if axis == "x" else height
                assert abs((box[axis] - image[axis]) / image[size] - start / n) < 0.004
                assert abs(box[size] / image[size] - (stop - start) / n) < 0.004, (axis, box, image, dot, (stop-start)/n)
                assert abs((dot[axis] + dot[size] / 2 - image[axis]) / image[size] - target / n) < 0.004

        boot()
        page.evaluate("openSheet()")
        ready(1)
        page.locator(".pr-surface img").click()
        assert page.evaluate("partClicks") == 1
        control("open").click()
        control("save").click()
        status("框选")
        for _ in range(3):
            control("plus").click()
        assert control("fit").inner_text() == "300%"
        gesture((205, 209))
        assert control("target").is_disabled() and "太小" in control("hint").inner_text()
        gesture(LABEL_END, LABEL_START, touch=True)
        control("target").click()
        gesture(TIP, touch=True)
        expect_position()
        within_screen()
        assert page.evaluate("partClicks") == 1
        control("open").click()
        page.locator(".pr-surface img").click()
        assert page.evaluate("partClicks") == 2
        control("open").click()
        control("save").click()
        status("录入")
        control("dimension").fill("R19±0.05 mm")
        page.evaluate("feature.parts[0].index = 1")
        control("link").click()
        status("其他零件")
        page.evaluate("feature.parts[0].index = 0")
        control("link").click()
        assert "⌀37.4" in control("feature").inner_text()
        control("verdict").select_option("不一致")
        control("issue").fill('需复测 <img src=x onerror="window.unsafe=true">')
        page.evaluate("view.model={signature:'other'}")
        control("save").click()
        status("不匹配")
        page.evaluate("view.model=model; view.feature={...feature, text:'其他量测'}")
        page.get_by_role("button", name="下一页", exact=True).click()
        ready(2)
        page.get_by_role("button", name="上一页", exact=True).click()
        ready(1)
        assert control("dimension").input_value().startswith("R19")
        assert control("fit").inner_text() == "300%"
        expect_position()
        control("save").click()
        status("已保存")
        assert control("save").is_disabled() and control("records").locator("img").count() == 0
        control("viewport").scroll_into_view_if_needed()
        page.screenshot(path=folder / "phone.png")

        page.get_by_role("button", name="下一页", exact=True).click()
        ready(2)
        control("open").click()
        control("plus").click()
        gesture(LABEL_START, LABEL_END)
        control("target").click()
        gesture(TIP)
        expect_position()
        control("clear").click()
        assert not page.locator(".pr-surface circle").is_visible()
        control("target").click()
        gesture(TIP)
        control("dimension").fill("R19 手录")
        control("note").fill("主视图中央孔")
        page.evaluate("window.view=null; window.feature=null")
        control("link").click()
        status("先在 3D")
        page.evaluate("() => {window.realWrite=Storage.prototype.setItem; Storage.prototype.setItem=()=>{throw Error('full')}}")
        control("save").click()
        status("写入失败")
        assert control("records").locator("button").count() == 1
        page.evaluate("() => {Storage.prototype.setItem=window.realWrite}")
        control("save").click()
        status("未记录模型视点")
        assert control("records").locator("button").count() == 2
        control("records").get_by_text("第 1 页", exact=False).click()
        ready(1)
        expect_position()
        assert control("verdict").input_value() == "不一致"
        control("restore").click()
        status("原模型")
        page.evaluate("window.view={model}")
        control("restore").click()
        status("已恢复")
        assert page.evaluate("restored.visibility[1]===false && restored.notes[0].text==='测试视点' && restored.section.x.offset===6")
        assert page.evaluate("restored.feature.text === '中心孔 ⌀37.4 mm'")
        control("verdict").select_option("待复核")
        control("issue").fill("补充复测")
        control("save").click()
        assert control("records").locator("button").count() == 3
        for mode, result in [("cancel", "取消导出"), ("fail", "导出失败"), ("ok", "已导出 3 条")]:
            page.evaluate("m => window.exportMode=m", mode)
            control("export").click()
            status(result)
        handoff = page.evaluate("window.handoff")
        assert handoff["name"].endswith("-复核.json") and "data:image" not in handoff["text"]
        data = json.loads(handoff["text"])
        first, scan, updated = data["records"]
        assert json.loads(data["document"]["key"]) == ["A/KT101", "P/关节检具 KT101.pdf"]
        assert first["verdict"] == "不一致"
        assert first["part"]["index"] == 0 and first["feature"]["entities"] == ["#782"]
        assert first["feature"]["value"] == 37.4 and first["dimension"] == "R19±0.05 mm"
        assert first["view"]["section"]["x"]["enabled"] and first["zoom"] == 3
        assert "feature" not in first["view"] and first["feature"]["text"] == "中心孔 ⌀37.4 mm"
        assert updated["previousId"] == first["id"] and updated["issue"] == "补充复测"
        assert scan["page"] == 2 and scan["view"] is None and scan["feature"] is None
        assert scan["note"] == "主视图中央孔" and scan["source"] == "manual" and scan["target"]
        assert abs(scan["box"]["x"] - LABEL_START[0] / width) < .004 and abs(scan["target"]["x"] - TIP[0] / width) < .004
        assert not page.evaluate("Boolean(window.unsafe)")
        (folder / "handoff.json").write_text(handoff["text"], encoding="utf-8")

        boot()
        page.evaluate("openSheet('B/KT101', false)")
        ready(1)
        control("open").click()
        assert control("records").locator("button").count() == 0 and control("export").is_disabled()
        gesture(LABEL_START, LABEL_END)
        control("dimension").fill("R19")
        control("save").click()
        control("export").click()
        assert page.evaluate("JSON.parse(handoff.text).records[0].part") is None
        page.evaluate("openSheet()")
        ready(1)
        control("open").click()
        assert control("records").locator("button").count() == 3
        control("records").locator("button").nth(1).click()
        ready(2)
        assert control("dimension").input_value() == "R19 手录"
        for screen in (320, 600, 840, 1152):
            page.set_viewport_size({"width": screen, "height": 900})
            expect_position()
            within_screen()
        page.evaluate("document.body.style.cssText='--bg:#fff;--panel:#fafafa;--line:#abb;--text:#142422;--accent:#126552;--muted:#465b50'")
        control("fit").click()
        expect_position()
        page.screenshot(path=folder / "foldable.png")
        page.evaluate("window.badKey = Object.keys(localStorage).find(k => k.includes('B/KT101')); "
                      "localStorage.setItem(badKey,'broken'); openSheet('B/KT101')")
        ready(1)
        control("open").click()
        status("保护原有数据")
        assert control("save").is_disabled()
        assert page.evaluate("localStorage.getItem(badKey)") == "broken"
        # OCR is the shipped module. Track calls without replacing its results or supplying labels to the reader.
        boot()
        page.evaluate('''() => {
          const recognize = PdfOcr.recognize; window.scans = 0;
          PdfOcr.recognize = img => { window.scans++; return window.found = recognize(img); };
        }''')
        evidence = {}

        def open_case(case):
            start = page.evaluate('scans')
            page.evaluate('name => { window.caseURL=`/${name}.png`; openSheet(name); }', case)
            ready(1)
            control('open').click()
            page.wait_for_function('n => scans > n', arg=start)
            assert page.locator('.pdf-review [data-kantu-gesture]').count() == 1
            evidence[case] = page.evaluate('found')
            return evidence[case]

        def choose(label):
            candidates = page.evaluate('found')
            indexes = [i for i, item in enumerate(candidates) if item['text'] == label]
            assert len(indexes) == 1, (label, candidates)
            control('candidates').click()
            control('options').locator('button').nth(indexes[0]).click()
            assert control('options').is_hidden()
            assert '待确认' in control('scan').inner_text()
            assert not control('dimension').input_value() and control('verdict').input_value() == '待复核'
            assert control('records').locator('button').count() == 0
            within_screen()
            return candidates[indexes[0]]

        def near(point, x, y, limit=.003):
            assert abs(point['x'] - x) < limit and abs(point['y'] - y) < limit, (point, x, y)

        def handoff_records():
            control('export').click()
            result = page.evaluate('handoff.text')
            assert 'data:image' not in result
            return json.loads(result)['records']

        page.set_viewport_size({'width': 375, 'height': 812})
        open_case('page-2')
        callout = choose('R19±0.05')
        assert len(callout['targets']) == 1
        # Arrow triangle apex in the original vector page. The scanned test page has no text layer.
        near(callout['targets'][0], 272.962 / width, 235.743 / height)
        box = callout['box']
        assert box['x'] < 215 / width < box['x'] + box['width'] and box['y'] < 209 / height < box['y'] + box['height']
        control('candidates').scroll_into_view_if_needed()
        page.screenshot(path=folder / 'candidate.png')
        control('adopt').get_by_text('用尺寸和落点①', exact=True).click()
        assert control('dimension').input_value() == callout['text'] and control('verdict').input_value() == '待复核'
        assert control('viewport').evaluate('''v => {
          const view = v.getBoundingClientRect(), point = v.querySelector('circle').getBoundingClientRect();
          return point.left > view.left && point.right < view.right && point.top > view.top && point.bottom < view.bottom;
        }''')
        control('save').click()
        confirmed, = handoff_records()
        assert confirmed['source'] == 'ocr-confirmed' and confirmed['targetSource'] == 'leader-confirmed'
        assert confirmed['evidence'] == callout and confirmed['verdict'] == '待复核'
        control('fit').click()
        control('target').click()
        gesture(CORRECTED_TIP, touch=True)
        control('dimension').fill('R19 复核改写')
        control('verdict').select_option('无法判断')
        control('save').click()
        first, revised = handoff_records()
        assert first == confirmed and revised['previousId'] == first['id']
        assert revised['source'] == 'ocr-corrected' and revised['targetSource'] == 'manual'
        assert revised['evidence'] == callout and revised['verdict'] == '无法判断'
        near(revised['target'], CORRECTED_TIP[0] / width, CORRECTED_TIP[1] / height, .006)
        assert page.evaluate('scans') == 1, 'Reused current page should not be re-read'
        control('records').locator('button').last.click()
        assert control('dimension').input_value() == callout['text']
        (folder / 'ocr-records.json').write_text(json.dumps([first, revised], ensure_ascii=False, indent=2), encoding='utf-8')

        open_case('control')
        control_mark = choose('38±0.12')
        assert len(control_mark['targets']) == 1
        near(control_mark['targets'][0], 590 / 800, 126 / 350, .01)
        control('adopt').get_by_text('取消预览', exact=True).click()
        control('dimension').fill('原草稿')
        control('verdict').select_option('不一致')
        control('candidates').click()
        control('options').locator('button').first.click()
        control('adopt').get_by_text('只用尺寸', exact=True).click()
        assert control('replace').is_visible() and control('dimension').input_value() == '原草稿'
        page.screenshot(path=folder / 'replace.png')
        control('keep').click()
        assert control('dimension').input_value() == '原草稿' and control('verdict').input_value() == '不一致'
        control('new').click()
        control('keep').click()
        assert control('dimension').input_value() == '原草稿' and control('verdict').input_value() == '不一致'
        control('candidates').click()
        control('options').locator('button').first.click()
        control('adopt').get_by_text('只用尺寸', exact=True).click()
        control('proceed').click()
        assert control('dimension').input_value() == '38±0.12' and control('verdict').input_value() == '待复核'
        control('new').click()
        control('proceed').click()
        assert not control('dimension').input_value() and control('replace').is_hidden()
        for name in ('negative', 'low'):
            assert not open_case(name)
            assert '手填' in control('scan').inner_text() and control('candidates').is_hidden()
            gesture(LABEL_START, LABEL_END)
            control('dimension').fill('手工复核')
            control('save').click()
            fallback, = handoff_records()
            assert fallback['source'] == 'manual' and fallback['target'] is None and 'evidence' not in fallback

        for case in ('connector', 'resampled'):
            readings = open_case(case)
            assert not any(item["text"].endswith("↧1") for item in readings), "Depth 10 had a stroke crossing the 0"
            depth = choose("⌀5 ↧10")
            assert len(depth["targets"]) == 1
            near(depth["targets"][0], 220 / 720, 310 / 509)
            oblique = choose("R19 +0.50/+0.25")
            assert len(oblique["targets"]) == 1
            near(oblique["targets"][0], 358.516 / 720, 459.495 / 509)
            assert any(obj["text"] == "4×M3" for obj in readings), readings
            assert not any(obj["text"].startswith("4×143") for obj in evidence[case]), evidence[case]
            hole = choose('3×⌀5 +0.10/0')
            assert len(hole['targets']) == 1
            near(hole['targets'][0], 243 / 720, 135 / 509)
            diameter = choose('⌀120 0/−0.05')
            assert len(diameter['targets']) == 2 and '多个箭头' in control('scan').inner_text()
            ends = sorted(diameter['targets'], key=lambda pt: pt['y'])
            near(ends[0], 451 / 720, 272 / 509)
            near(ends[1], 451 / 720, 418 / 509)
            use_point = case == 'resampled'
            if not use_point:
                control('viewport').scroll_into_view_if_needed()
                page.screenshot(path=folder / 'two-tips.png')
            control('adopt').get_by_text('用尺寸和落点②' if use_point else '只用尺寸', exact=True).click()
            control('save').click()
            single, = handoff_records()
            assert single['target'] == (diameter['targets'][1] if use_point else None)
            assert single['evidence'] == diameter and single['verdict'] == '待复核'
            if case == "connector":
                # The native PDF rasterizer can collapse a narrow 1 to a dense, two-pixel stroke.
                shifted = page.evaluate("""async () => {
                  const image = new Image(); image.src = "/connector.png"; await image.decode();
                  const output = [];
                  for (const [w,h,dx,dy] of [[2572,1819,-.25,.25],[2568,1816,0,0],[2573,1819,0,0],[2380,1684,0,0]]) {
                    const cv=document.createElement("canvas"); cv.width=w; cv.height=h;
                    cv.getContext("2d").drawImage(image,dx,dy,w,h);
                    const img=new Image(); img.src=cv.toDataURL(); await img.decode();
                    output.push(PdfOcr.recognize(img));
                  }
                  return output;
                }""")
                for index, items in enumerate(shifted):
                    assert not any(obj["text"].startswith(("⌀20 ", "⌀6.70")) for obj in items), items
                    if index == 0:
                        assert any(obj["text"] == "⌀8.70 ↧4" for obj in items), items
                    assert any(obj["text"] == "⌀120 0/−0.05" and len(obj["targets"])==2 for obj in items), items
                    assert not any(obj["text"].startswith(("4.143", "4×143")) for obj in items), items
                    evidence[f"thin-digit-{index}"] = items
        assert before_scan == hashlib.sha256(source.read_bytes()).hexdigest()
        print('PASS  synthetic image-only scan and resampling, horizontal and vertical tolerances, 1/2 tips, ambiguous selection')
        page.evaluate("window.savedReader = PdfOcr; window.PdfOcr = undefined; window.caseURL = '/negative.png'; openSheet('unavailable')")
        ready(1)
        control("open").click()
        page.wait_for_function("document.querySelector('[data-pr=scan]').textContent.includes('无法自动识别')")
        assert control("candidates").is_hidden() and control("dimension").is_editable()
        page.evaluate("window.PdfOcr = savedReader")
        (folder / 'ocr-results.json').write_text(json.dumps(evidence, ensure_ascii=False, indent=2), encoding='utf-8')
        print('PASS  raster-only KT101 R19±0.05, stacked tolerances, independent ±, negative crossing, manual fallback, immutable edits')
        assert not errors, errors
        browser.close()
    assert hashlib.sha256(ORIGINAL.read_bytes()).hexdigest() == before
    print(f"PASS  R19 original SHA-256 {before}, image-only PDF page verified, no external requests")
    print("PASS  touch/mouse, zoom, target, draft, page jump, reload, project isolation, storage errors, 320–1152 px")
    print("PASS  3 handoff records, immutable history, model mismatch, native save callback and model (simulated)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Retain the generated fixture, PNGs and handoff evidence here")
    parser.add_argument('--scan', type=Path, help='Reuse an image-only scan PDF generated by this test')
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
        run(args.output, args.scan)
    else:
        with TemporaryDirectory() as temp:
            run(Path(temp), args.scan)