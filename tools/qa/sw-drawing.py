"""Offline Chromium checks for original SLDDRW streams, selection and fallback.

Pass --multi for each real multi-sheet file. The pinned 2- and 6-sheet files
UpperEndcap.SLDDRW and Lower Endcap.SLDDRW are MIT licensed, available from
https://github.com/SIOJaffeLab/VOLT_Mechanical/tree/1c03dd8f40d866876e4d4dcf7c4af6db93c91e8c/VOLT/ProductionParts
"""
import argparse
import base64
import hashlib
import json
import re
import struct
import zlib
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


RAW = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile"
INDEX = RAW / "viewer/linked/roboto-v2-index.json"
REPO = RAW / "roboto/files"
URL = "https://cadviewer.local/viewer/index.html"


def serve(route, local, reads):
    url = urlsplit(route.request.url)
    path = unquote(url.path)
    if url.hostname != "cadviewer.local":
        return route.abort()
    if path.startswith("/project/file/"):
        reads.append(path)
        return route.fulfill(body=local[int(path.rsplit("/", 1)[1])])
    if path.startswith("/roboto/file/"):
        reads.append(path)
        source = REPO / Path(path).name
    elif path == "/roboto/index.json":
        source = INDEX
    elif path.startswith("/viewer/"):
        source = (RAW / path.lstrip("/")).resolve()
        if RAW not in source.parents:
            return route.abort()
    else:
        return route.fulfill(status=404)
    if not source.is_file():
        return route.fulfill(status=404)
    return route.fulfill(path=source)


def setup(page, local, reads):
    page.route("**/*", lambda route: serve(route, local, reads))
    page.set_default_timeout(4000)
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_function("window.SwDrawing && window.RobotoPreview && window.LocalProjectPreview")
    page.evaluate("""() => {
      window.fallback = [];
      const inflate = fflate.inflateSync;
      window.swInflates = 0;
      fflate.inflateSync = (...args) => { swInflates++; return inflate(...args); };
      window.Harmony = {
        renderLocalSwDrawing: id => fallback.push(id),
        renderRobotoSwDrawing: id => fallback.push(id)
      };
      const mount = SwDrawing.mount;
      SwDrawing.mount = (...args) => { window.drawing = mount(...args); return drawing; };
    }""")


def open_file(page, entry, reads, companion=None):
    reads.clear()
    page.evaluate("""([file, companion]) => {
      window.drawing = null;
      const api = file.id === undefined ? RobotoPreview : LocalProjectPreview;
      return api.open(file, companion ? [file, companion] : [file]);
    }""", [entry, companion])
    expected = ("/project/file/" + str(entry["id"]) if "id" in entry else "/roboto/file/" + entry["sha"])
    assert reads == [expected], reads
    return page.evaluate("window.drawing?.sheets[0] || null")


def local_entry(i, path):
    return {"id": i, "kind": "slddrw", "path": str(path)}


def check_layout(page):
    info = page.evaluate("""() => {
      const body = document.querySelector("#linked-body");
      const root = body.querySelector(".sw-drawing");
      const buttons = [...root.querySelectorAll("button")];
      const frame = root.querySelector(".swd-frame");
      return {overflow: body.scrollWidth - body.clientWidth,
        minHeight: Math.min(...buttons.map(b => b.offsetHeight)), paper: frame.clientWidth,
        zoom: frame.scrollWidth / frame.clientWidth};
    }""")
    assert info["overflow"] <= 1 and info["minHeight"] >= 44 and info["paper"] >= 220, info
    return info


def select_all(page, sheet_index=0):
    return page.evaluate("""sheetIndex => {
      const root = document.querySelector(".sw-drawing");
      const sheet = drawing.sheets[sheetIndex];
      let clicked = 0;
      for (const [kind,items] of Object.entries({view:sheet.views, dimension:sheet.dimensions, annotation:sheet.annotations})) {
        if (!items.length) continue;
        root.querySelector(`[data-sw-tab="${kind}"]`).click();
        const buttons = root.querySelectorAll(".swd-list button");
        if (buttons.length !== items.length) throw Error("missing rows");
        for (const [i,item] of items.entries()) {
          buttons[i].click();
          const selected = root.querySelectorAll("rect.swd-selected");
          const box = item.box;
          if (selected.length !== 1 || selected[0].dataset.swId !== String(item.id ?? item.offset) ||
              selected[0].dataset.swHit !== kind || buttons[i].getAttribute("aria-pressed") !== "true" ||
              root.querySelector(".swd-label").textContent !== item.label ||
              !(0 <= box[0] && box[0] < box[2] && box[2] <= sheet.width &&
                0 <= box[1] && box[1] < box[3] && box[3] <= sheet.height)) throw Error("selection " + item.label);
          clicked++;
        }
      }
      return clicked;
    }""", sheet_index)


def snapshots(page, official, local, reads, out, files):
    arm = official["DEMO0001"]
    ref = next(e for e in files if e["kind"] == "pdf" and e["path"].rsplit(".", 1)[0] == arm["path"].rsplit(".", 1)[0])
    sheet = open_file(page, local_entry(0, arm["path"]), reads, ref)
    assert sheet["views"][0]["reference"].lower().endswith(".sldprt")
    assert len(sheet["dimensions"]) == 16 and len(sheet["views"]) == 3
    assert page.get_by_text("查看同编号 PDF 工程图", exact=True).is_visible()
    page.locator('rect[data-sw-id="241"]').tap()
    text = page.locator(".swd-label").inner_text()
    assert "37.50" in text and "上偏差 -0.10" in text and "下偏差 -0.20" in text, text
    phone = check_layout(page)
    assert phone["zoom"] > 2
    page.screenshot(path=out / "sw-drawing-phone.png")
    page.get_by_text("下一项", exact=True).tap()
    assert page.locator(".swd-label").inner_text() == "23"
    assert page.locator(".swd-selected").get_attribute("data-sw-id") == "242"
    page.get_by_text("下一项", exact=True).tap()
    assert page.locator(".swd-label").inner_text() == "23"
    assert page.locator(".swd-selected").get_attribute("data-sw-id") == "249"
    page.locator('[data-sw-tab="view"]').tap()
    page.locator('rect[data-sw-hit="view"]').first.tap()
    assert "工程图视图1" in page.locator(".swd-detail").inner_text()
    page.locator(".swd-tools").get_by_text("全图", exact=True).tap()
    assert page.locator(".swd-selected").count() == 0 and check_layout(page)["zoom"] <= 1.01
    page.set_viewport_size({"width": 862, "height": 805})
    sheet = open_file(page, official["DEMO0009"], reads)
    assert [a["label"] for a in sheet["annotations"] if not a["format"]] == ["视图 A", "A"]
    assert [d["label"] for d in sheet["dimensions"]] == ["3 x M3 深 10", "39", "34", "7 x M3 深 7.5"]
    assert [d["view"] for d in sheet["dimensions"]] == ["工程图视图1"] * 3 + ["工程图视图3"]
    page.locator('[data-sw-tab="annotation"]').tap()
    page.locator('rect[data-sw-id="331"]').tap()
    assert page.locator(".swd-label").inner_text() == "视图 A"
    fold = check_layout(page)
    page.screenshot(path=out / "sw-drawing-fold.png")
    page.get_by_text("下一项", exact=True).tap()
    assert "视图箭头" in page.locator(".swd-meta").inner_text()
    pin = open_file(page, official["DEMO0002"], reads)
    assert len(pin["views"]) == len(pin["dimensions"]) == 1
    assert pin["dimensions"][0]["label"] == "⌀8 （上偏差 0，下偏差 -0.10）"
    page.evaluate("""() => {
      const css = document.documentElement.style;
      for (const [k,v] of Object.entries({bg:"#f6faf9", panel:"#fff", text:"#142421", muted:"#50615e",
          line:"#b6ccc7", accent:"#00685a"})) css.setProperty("--"+k,v);
    }""")
    page.locator('[data-sw-type="dimension"]').first.tap()
    page.screenshot(path=out / "sw-drawing-light.png")
    assert not page.evaluate("fallback")
    return {"phone": phone, "fold": fold}


def with_invalid_crc(data, stream=b"Contents/Definition"):
    # Modify the selected stream CRC in memory. Never edit the original file.
    bad = bytearray(data)
    key = data[7] & 7
    name = bytes(((c >> key) | (c << (8 - key))) & 255 for c in stream)
    marker = bytes.fromhex("140006000800")
    for match in re.finditer(re.escape(name), data):
        pos = match.start() - 26
        if pos < 0 or data[pos:pos + len(marker)] != marker:
            continue
        # Directory entries can contain an earlier copy of the marker.
        crc, packed, size, length = struct.unpack_from("<4I", data, pos + 10)
        if length != len(name):
            continue
        try:
            payload = zlib.decompress(data[match.end():match.end() + packed], -15)
        except zlib.error:
            continue
        if len(payload) == size and zlib.crc32(payload) == crc:
            bad[pos + 10] ^= 1
            return bytes(bad)
    raise AssertionError(f"No verified stream {stream!r}")


# Independent checks against each original image stream, the sheet numbering in
# the title block, and the first displayed dimension object on each page.
VOLT = {
    "6a359f12bfcfcfa9fe5dfff1f98378cdb17b6705049801c25b117f9db058a323": [
        ("aab146a2675a6acf", 30, 57, "⌀5.375"), ("28a89173a63386bb", 11, 217, "4X ⌀ .089 THRU ALL")],
    "3147606f9a77c7c1db13973331a9f99279d77b37388dad3a68a4b8f783bb82e2": [
        ("7cdf31a37bf5b272", 11, 348, "⌀5.375"), ("aafeeca7543c5bfb", 13, 493, "8X ⌀ .116 THRU ALL"),
        ("d71447b6e64799c5", 9, 625, "⌀1.925"), ("a253ba08ab67f1da", 22, 713, "⌀ .826 THRU"),
        ("54f93bf650975b11", 6, 986, "[1.500]"), ("50ece134437a37e0", 4, 1168, "⌀.970")],
}


def check_multi(page, local, reads, path, output):
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    expected = VOLT.get(digest)
    root = page.locator(".sw-drawing")
    previous, following = [root.get_by_role("button", name=name, exact=True) for name in ("上一页", "下一页")]
    field = root.get_by_label("图纸页码")

    def load(payload):
        local.append(payload)
        return open_file(page, local_entry(len(local) - 1, path.name), reads)

    def jump(n):
        field.fill(str(n))
        field.press("Enter")

    def image_hash():
        uri = root.locator("svg image").get_attribute("href")
        return hashlib.sha256(base64.b64decode(uri.split(",", 1)[1])).hexdigest()

    start = page.evaluate("window.swInflates")
    assert load(data), path
    first = page.evaluate("window.swInflates")
    assert first > start
    sheets = page.evaluate("drawing.sheets")
    count = len(sheets)
    assert count >= 2 and (not expected or count == len(expected))
    report, ids = [], set()
    for i, sheet in enumerate(sheets):
        if i:
            following.tap()
        assert field.input_value() == str(i + 1)
        assert previous.is_disabled() == (i == 0) and following.is_disabled() == (i + 1 == count)
        assert root.locator(".swd-selected, .swd-label").count() == 0
        assert check_layout(page)["zoom"] <= 1.01
        assert root.locator(".swd-list").evaluate("list => list.scrollTop") == 0
        assert root.locator(".swd-tools").evaluate("bar => bar.scrollWidth <= bar.clientWidth + 1")
        image = image_hash()
        dims = sheet["dimensions"]
        if expected:
            prefix, size, first_id, text = expected[i]
            assert image.startswith(prefix) and sheet["name"] == f"Sheet{i+1}"
            assert all("/" not in v["reference"] and "\\" not in v["reference"] for v in sheet["views"])
            assert len(dims) == size and dims[0]["id"] == first_id and dims[0]["label"].startswith(text)
            assert f"SHEET {i+1} OF {count}" in [a["label"] for a in sheet["annotations"] if a["format"]]
        items = sheet["views"] + dims + sheet["annotations"]
        for obj in items:
            assert sheet["offset"] <= obj["offset"] < sheet["endOffset"]
            for key in ("boxOffset", "textOffset"):
                if key in obj:
                    assert obj["offset"] < obj[key] < sheet["endOffset"]
            if "id" in obj:
                assert obj["id"] not in ids
                ids.add(obj["id"])
        if dims:
            root.locator('.swd-list [data-sw-type="dimension"]').first.tap()
            assert root.locator(".swd-selected").get_attribute("data-sw-id") == str(dims[0]["id"])
            assert root.locator(".swd-label").text_content() == dims[0]["label"]
            if i in (0, count - 1):
                page.screenshot(path=output / f"sheets-{digest[:8]}-{i+1}.png")
        selected = select_all(page, i)
        assert selected == len(items)
        report.append(dict(sheet=sheet["name"], id=sheet["id"], png=image, views=len(sheet["views"]),
                           dimensions=len(dims), notes=len(sheet["annotations"]), selected=selected,
                           unplaced=sheet["unplacedViews"], firstDimension=dims[0]["id"] if dims else None))
    previous.tap()
    assert field.input_value() == str(count - 1)
    for n, target in [(count, count), (0, count), (count + 1, count), (1, 1)]:
        jump(n)
        assert field.input_value() == str(target) and image_hash() == report[target - 1]["png"]
    assert len(reads) == 1 and page.evaluate("window.swInflates") == first, reads
    if expected:
        assert load(with_invalid_crc(data, b"Images/Sheet_1"))
        following.tap()
        assert root.locator("svg image").count() == 0 and "仅显示原件对象坐标框" in root.inner_text()
        assert select_all(page, 1) == report[1]["selected"]
        previous.tap()
        assert image_hash() == report[0]["png"]
        assert load(with_invalid_crc(data, b"Contents/DisplayLists"))
        jump(count)
        assert image_hash() == report[-1]["png"] and root.locator("rect").count() == 0
        assert "仅可查看预览" in root.inner_text()
        damaged = with_invalid_crc(with_invalid_crc(data), b"Images/Sheet_0")
        assert load(damaged) and root.locator("svg").count() == 0
        assert "本页缺少可核验的预览和对象缓存" in root.inner_text()
        following.tap()
        assert image_hash() == report[1]["png"] and root.locator("rect").count() == 0
        assert not load(with_invalid_crc(data, b"SheetPreviews/SheetNames"))
        assert root.count() == 0 and page.evaluate("fallback.pop()") == len(local) - 1
    return dict(file=path.name, sha256=digest, sheets=report, inflateOnOpen=first - start, inflateOnSwitch=0,
                checkedDamagedStreams=4 if expected else 0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--notes-only", action="append", default=[], type=Path, help="additional real file with notes and no dimensions")
    parser.add_argument("--multi", action="append", default=[], type=Path, help="real drawing with indexed page previews")
    parser.add_argument("--legacy", action="append", default=[], type=Path, help="older OLE drawing for native fallback")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    files = json.loads(INDEX.read_text())["files"]
    official = {Path(e["path"]).name.split("_")[0]:e for e in files if e["kind"] == "slddrw"}
    assert len(official) == 27
    arm = (REPO / official["DEMO0001"]["sha"]).read_bytes()
    local = [arm, with_invalid_crc(arm), arm[:150], b"invalid"]
    reads, errors, results = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
        page.on("pageerror", lambda e: errors.append(str(e)))
        setup(page, local, reads)
        for code, entry in official.items():
            data = (REPO / entry["sha"]).read_bytes()
            assert len(data) == entry["size"]
            assert hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() == entry["sha"]
            sheet = open_file(page, entry, reads)
            assert sheet and not sheet["unplacedViews"], code
            assert all(d["view"] and d["raw"] and d["textOffset"] for d in sheet["dimensions"])
            results.append(dict(code=code, sha=entry["sha"], views=len(sheet["views"]), dimensions=len(sheet["dimensions"]),
                                notes=sum(not a["format"] for a in sheet["annotations"]),
                                frame=sum(a["format"] for a in sheet["annotations"]), selected=select_all(page)))
        counts = {k:sum(row[k] for row in results) for k in ("views", "dimensions", "notes", "frame", "selected")}
        assert counts == dict(views=70, dimensions=255, notes=2, frame=1654, selected=1981), counts
        multi = []
        for i, path in enumerate(args.multi):
            page.set_viewport_size({"width": 862, "height": 805} if i % 2 else {"width": 390, "height": 844})
            multi.append(check_multi(page, local, reads, path, args.output))
        page.set_viewport_size({"width": 390, "height": 844})
        layout = snapshots(page, official, local, reads, args.output, files)
        extra = []
        for path in args.notes_only:
            local.append(path.read_bytes())
            sheet = open_file(page, local_entry(len(local) - 1, path.name), reads)
            notes = [a for a in sheet["annotations"] if not a["format"]]
            assert notes and not sheet["dimensions"], path
            extra.append(dict(file=path.name, views=len(sheet["views"]), notes=len(notes), selected=select_all(page)))
        for bad in range(1, 4):
            assert open_file(page, local_entry(bad, "damaged.slddrw"), reads) is None
            assert page.locator(".sw-drawing").count() == 0
        assert page.evaluate("fallback") == [1, 2, 3]
        for path in args.legacy:
            data = path.read_bytes()
            assert data.startswith(bytes.fromhex("d0cf11e0a1b11ae1"))
            local.append(data)
            assert open_file(page, local_entry(len(local) - 1, path.name), reads) is None
            assert page.locator(".sw-drawing").count() == 0
            assert page.evaluate("fallback.pop()") == len(local) - 1
        assert not errors, errors
        browser.close()
    report = dict(counts=counts, layout=layout, drawings=results, extra=extra, multi=multi, legacy=len(args.legacy), fallback=3)
    (args.output / "sw-drawing-results.json").write_text(json.dumps(report, indent=2, ensure_ascii=False))
    print(json.dumps({k: v for k, v in report.items() if k != "drawings"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
