"""Offline Chromium regression checks for the SolidWorks drawing viewer.

Run with an output directory for self-contained tests. The generated cache
fragments test the parser and UI only. They are not real SLDDRW files.
Supply your own originals explicitly with --drawing, --notes-only, --multi or
--legacy. Repeat the flags for more files. All mutations stay in memory.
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


VIEWER = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer"
URL = "https://cadviewer.local/viewer/index.html"
PHONE = {"width": 390, "height": 844}
FOLD = {"width": 862, "height": 805}
DEFINITION = b"Contents/Definition"
DISPLAY = b"Contents/DisplayLists"
NAMES = b"SheetPreviews/SheetNames"
KEYWORDS = b"swXmlContents/KeyWords"
MARKER = bytes.fromhex("140006000800")
SYNTHETIC_HEADER = b"QA-UNIT\x03"


def stream_name(name, key):
    return bytes(((c >> key) | (c << (8 - key))) & 255 for c in name)


def verified_streams(data, stream):
    # Directory entries may repeat a header. Check the payload independently
    # of the browser and ignore truncated, oversized or corrupt copies.
    name = stream_name(stream, data[7] & 7)
    for match in re.finditer(re.escape(name), data):
        pos = match.start() - 26
        if pos < 0 or data[pos:pos + len(MARKER)] != MARKER:
            continue
        crc, packed, size, length = struct.unpack_from("<4I", data, pos + 10)
        if length != len(name) or not (0 < max(size, packed) <= 64 * 1024 * 1024) or match.end() + packed > len(data):
            continue
        decoder = zlib.decompressobj(-15)
        try:
            payload = decoder.decompress(data[match.end():match.end() + packed], size + 1)
        except zlib.error:
            continue
        if decoder.eof and len(payload) == size and zlib.crc32(payload) == crc:
            yield pos, payload


def read_stream(data, stream):
    result = None
    for _, payload in verified_streams(data, stream):
        result = payload
    assert result is not None, f"No verified stream {stream!r}"
    return result


def with_invalid_crc(data, stream=DEFINITION):
    bad = bytearray(data)
    for pos, _ in verified_streams(data, stream):
        bad[pos + 10] ^= 1
    assert bad != data, f"No verified stream {stream!r}"
    return bytes(bad)


def cstring(text):
    raw = text.encode("utf-16le")
    n = len(raw) // 2
    length = bytes([n]) if n < 255 else struct.pack("<BH", 255, n)
    return b"\xff\xfe\xff" + length + raw


def test_png(gray):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    header = struct.pack(">IIBBBBB", 1, 1, 8, 0, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) +
            chunk(b"IDAT", zlib.compress(bytes([0, gray]))) + chunk(b"IEND", b""))


def synthetic_cache(names, *, dimensions=True):
    """Minimal in-memory cache records, deliberately not a SolidWorks file."""
    def header(label, number):
        return cstring(label) + struct.pack("<dIII", 2, number, 0, 0xfffeff)

    def glyph(text, x, y):
        return struct.pack("<IIdd12xd4x", 156, 18, x, y, 0) + cstring(text)

    def add_object(number, text, y, raw=None):
        definition.extend(struct.pack("<fII14xI", -1, 0, number, 0x80080 if raw else 0x80082))
        if raw:
            definition.extend(cstring("RD1") + bytes(4) + cstring(f" {raw} ") + struct.pack("<II", 1, 1))
        display.extend(cstring(f"<objID={number}>") + glyph(text, 0.04, y))
        display.extend(struct.pack("<HI", 1, len(text)) + struct.pack("<f", 0.003) * len(text))

    definition, display = bytearray(), bytearray()
    xml = []
    streams = {NAMES: struct.pack("<H", len(names)) + b"".join(map(cstring, names)),
               b"PreviewPNG": test_png(247)}
    for i, name in enumerate(names):
        # The second sheet has notes but no dimensions. XML order deliberately
        # differs from the preview table. Each image has its own pixel value.
        base = 100 * (i + 1)
        xml.append(f'<Sheet Name="{name}" id="{base}" Type="1">'
                   f'<View Name="Front">parts/demo.sldprt</View></Sheet>'
                   f'<Sheet Name="Border{i}" id="{base + 1}" Type="2"/>')
        definition.extend(header(name, base) + header("Front", base + 2))
        if i == 0 and dimensions:
            add_object(base + 3, "12", 0.15, "<MOD-DIAM>12 <STACK>+<OVER>-</STACK><STACK>0.3<OVER>0.1</STACK>")
            add_object(base + 4, "9", 0.12, "9")
            add_object(base + 5, "9", 0.09, "9")
            add_object(base + 6, "6", 0.06, "M4<HOLE-DEPTH>6")
        definition.extend(struct.pack("<11d", -1, -1, -1, 1, 1, 1, -2, 0.02, 0.02, 0.28, 0.18))
        add_object(base + 7, "测试标注", 0.04)
        letter = chr(ord("A") + i)
        definition.extend(struct.pack("<I2x13s2x", 0x1ffff, b"moViewArrow_c") + cstring("视图箭头") + cstring(letter))
        display.extend(glyph(letter, 0.20, 0.10))
        definition.extend(header(f"Border{i}", base + 1))
        add_object(base + 8, f"Page {i + 1}/{len(names)}", 0.01)
        definition.extend(struct.pack("<dd8x", 0.2, 0.3) + cstring("test.slddrt"))
        streams[f"Images/Sheet_{i}".encode()] = test_png(220 + i)
    streams[KEYWORDS] = ('<?xml version="1.0"?><Keywords>' + "".join(reversed(xml)) + "</Keywords>").encode()
    streams[DEFINITION], streams[DISPLAY] = definition, display
    cache = bytearray(SYNTHETIC_HEADER)
    for name, payload in streams.items():
        compressor = zlib.compressobj(wbits=-15)
        packed = compressor.compress(payload) + compressor.flush()
        cache.extend(MARKER + struct.pack("<4x4I", zlib.crc32(payload), len(packed), len(payload), len(name)))
        cache.extend(stream_name(name, cache[7]) + packed)
    return bytes(cache)


def serve(route, reads):
    url = urlsplit(route.request.url)
    path = unquote(url.path)
    if url.hostname != "cadviewer.local":
        return route.abort()
    if path.startswith(("/project/file/", "/roboto/file/")):
        # Unexpected requests (including rereads) cannot use any local files.
        reads.append(path)
    if not path.startswith("/viewer/"):
        return route.fulfill(status=404)
    source = (VIEWER / path[len("/viewer/"):]).resolve()
    if VIEWER not in source.parents or not source.is_file():
        return route.fulfill(status=404)
    return route.fulfill(path=source)


def setup(page, reads):
    page.route("**/*", lambda route: serve(route, reads))
    page.set_default_timeout(4000)
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_function("window.SwDrawing && window.RobotoPreview && window.LocalProjectPreview")
    page.evaluate("""() => {
      window.fallback = [];
      window.localId = 0;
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


def open_file(page, reads, data, name, *, library=False, companion=False, fallback=False):
    entry = {"kind": "slddrw", "path": name}
    if library:
        key = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
        entry["sha"] = key
        path = "/roboto/file/" + key
    else:
        key = page.evaluate("++window.localId")
        entry["id"] = key
        path = f"/project/file/{key}"

    def respond(route):
        reads.append(path)
        return route.fulfill(body=data)

    reads.clear()
    page.route("https://cadviewer.local" + path, respond, times=1)
    page.evaluate(r"""([file, companion]) => {
      window.drawing = null;
      window.fallback.length = 0;
      const api = file.id === undefined ? RobotoPreview : LocalProjectPreview;
      const files = [file];
      if (companion) files.push({kind: "pdf", path: file.path.replace(/\.[^.]+$/, ".pdf"), id: file.id + 1});
      return api.open(file, files);
    }""", [entry, companion])
    assert reads == [path], reads
    sheets = page.evaluate("window.drawing?.sheets || []")
    assert page.evaluate("window.fallback") == ([key] if fallback else []), name
    assert bool(sheets) == (not fallback) and page.locator(".sw-drawing").count() == int(not fallback), name
    return sheets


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
      const total = sheet.views.length + sheet.dimensions.length + sheet.annotations.length;
      if (root.dataset.swSheet !== String(sheetIndex + 1) || root.querySelectorAll("rect").length !== total) {
        throw Error("unexpected page or object count");
      }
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


def string_at(data, offset):
    assert data[offset:offset + 3] == b"\xff\xfe\xff"
    length, offset = data[offset + 3], offset + 4
    if length == 255:
        length, = struct.unpack_from("<H", data, offset)
        offset += 2
    end = offset + 2 * length
    assert end <= len(data)
    return data[offset:end].decode("utf-16le"), end


def verify_objects(sheet, definition, display, ids):
    # Check source offsets against the actual cache bytes, not just the UI.
    start, end = sheet["offset"], sheet["endOffset"]
    assert 0 <= start < end <= len(definition)
    name, after = string_at(definition, start)
    assert name == sheet["name"] and struct.unpack_from("<I", definition, after + 8)[0] == sheet["id"]
    for view in sheet["views"]:
        assert "/" not in view["reference"] and "\\" not in view["reference"]
        assert string_at(definition, view["offset"])[0] == view["label"]
        assert list(struct.unpack_from("<4d", definition, view["boxOffset"])) == view["box"]
    for dim in sheet["dimensions"]:
        assert dim["raw"] and string_at(definition, dim["textOffset"])[0] == dim["raw"]
        owner = next((v["label"] for v in sheet["views"] if v["offset"] < dim["offset"] < v["boxOffset"]), "")
        assert dim["view"] == owner
    for obj in sheet["views"] + sheet["dimensions"] + sheet["annotations"]:
        pos = obj["offset"]
        assert start <= pos < end
        for key in ("boxOffset", "textOffset"):
            if key in obj:
                assert pos < obj[key] < end
        if "id" in obj:
            tag, _ = string_at(display, obj["displayOffset"])
            match = re.fullmatch(r"<objID=([0-9]+)>", tag)
            assert match and int(match[1]) == struct.unpack_from("<I", definition, pos)[0] == obj["id"]
            assert obj["id"] not in ids
            ids.add(obj["id"])


def check_single(page, reads, data, name, *, notes_only=False, companion=False):
    sheets = open_file(page, reads, data, name, companion=companion)
    assert len(sheets) == 1, "Use --multi for drawings with multiple sheets"
    sheet = sheets[0]
    verify_objects(sheet, read_stream(data, DEFINITION), read_stream(data, DISPLAY), set())
    notes = sum(not item["format"] for item in sheet["annotations"])
    if notes_only:
        assert notes and not sheet["dimensions"], name
    selected = select_all(page)
    assert selected == len(sheet["views"]) + len(sheet["dimensions"]) + len(sheet["annotations"]) > 0
    assert len(reads) == 1
    return dict(file=name, sha256=hashlib.sha256(data).hexdigest(), views=len(sheet["views"]),
                dimensions=len(sheet["dimensions"]), notes=notes, frame=len(sheet["annotations"]) - notes,
                selected=selected, unplaced=sheet["unplacedViews"])


def image_hash(root):
    uri = root.locator("svg image").get_attribute("href")
    assert uri.startswith("data:image/png;base64,")
    return hashlib.sha256(base64.b64decode(uri.split(",", 1)[1], validate=True)).hexdigest()


def check_multi(page, reads, data, name, output):
    digest = hashlib.sha256(data).hexdigest()
    root = page.locator(".sw-drawing")
    previous, following = [root.get_by_role("button", name=name, exact=True) for name in ("上一页", "下一页")]
    field = root.get_by_label("图纸页码")

    def load(payload):
        return open_file(page, reads, payload, name)

    def jump(n):
        field.fill(str(n))
        field.press("Enter")

    start = page.evaluate("window.swInflates")
    sheets = load(data)
    first = page.evaluate("window.swInflates")
    assert first > start
    count = len(sheets)
    table = read_stream(data, NAMES)
    assert count >= 2 and count == struct.unpack_from("<H", table)[0]
    assert len({s["id"] for s in sheets}) == count
    cursor = 2
    has_objects = any(s["views"] or s["dimensions"] or s["annotations"] for s in sheets)
    if has_objects:
        definition, display = read_stream(data, DEFINITION), read_stream(data, DISPLAY)
    report, ids = [], set()
    for i, sheet in enumerate(sheets):
        expected_name, cursor = string_at(table, cursor)
        assert expected_name == sheet["name"]
        if i:
            following.tap()
        assert field.input_value() == str(i + 1)
        assert previous.is_disabled() == (i == 0) and following.is_disabled() == (i + 1 == count)
        assert root.locator(".swd-selected, .swd-label").count() == 0
        assert check_layout(page)["zoom"] <= 1.01
        assert root.locator(".swd-list").evaluate("list => list.scrollTop") == 0
        assert root.locator(".swd-tools").evaluate("bar => bar.scrollWidth <= bar.clientWidth + 1")
        image = image_hash(root)
        assert image == hashlib.sha256(read_stream(data, f"Images/Sheet_{i}".encode())).hexdigest()
        dims = sheet["dimensions"]
        items = sheet["views"] + dims + sheet["annotations"]
        if items:
            verify_objects(sheet, definition, display, ids)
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
        assert field.input_value() == str(target) and image_hash(root) == report[target - 1]["png"]
    assert len(reads) == 1 and page.evaluate("window.swInflates") == first, reads

    # Multi-page drawings must never substitute a global thumbnail for a
    # damaged page. If the object streams exist, test both partial failures.
    load(with_invalid_crc(data, b"Images/Sheet_1"))
    following.tap()
    assert root.locator("svg image").count() == 0
    if report[1]["selected"]:
        assert "仅显示原件对象坐标框" in root.inner_text()
        assert select_all(page, 1) == report[1]["selected"]
    else:
        assert "本页缺少可核验的预览和对象缓存" in root.inner_text()
    previous.tap()
    assert image_hash(root) == report[0]["png"]
    if has_objects:
        load(with_invalid_crc(data, DISPLAY))
        jump(count)
        assert image_hash(root) == report[-1]["png"] and root.locator("rect").count() == 0
        assert "仅可查看预览" in root.inner_text()
        load(with_invalid_crc(with_invalid_crc(data), b"Images/Sheet_0"))
        assert root.locator("svg").count() == 0
        assert "本页缺少可核验的预览和对象缓存" in root.inner_text()
        following.tap()
        assert image_hash(root) == report[1]["png"] and root.locator("rect").count() == 0
    open_file(page, reads, with_invalid_crc(data, NAMES), name, fallback=True)
    return dict(file=name, sha256=digest, sheets=report, inflateOnOpen=first - start, inflateOnSwitch=0,
                checkedDamagedStreams=4 if has_objects else 2)


def check_synthetic(page, reads, out):
    out.mkdir(parents=True, exist_ok=True)
    data = synthetic_cache(["Demo"])
    name = "synthetic-cache.bin"
    single = check_single(page, reads, data, name, companion=True)
    assert (single["views"], single["dimensions"], single["notes"], single["frame"], single["selected"]) == (1, 4, 2, 1, 8)
    sheet = page.evaluate("drawing.sheets[0]")
    assert not sheet["unplacedViews"] and sheet["views"][0]["reference"] == "demo.sldprt"
    assert [d["view"] for d in sheet["dimensions"]] == ["Front"] * 4
    tolerance = "⌀12 （上偏差 +0.3，下偏差 -0.1）"
    assert [d["label"] for d in sheet["dimensions"]] == [tolerance, "9", "9", "M4 深 6"]
    root = page.locator(".sw-drawing")
    assert image_hash(root) == hashlib.sha256(read_stream(data, b"PreviewPNG")).hexdigest()
    assert page.get_by_text("查看同编号 PDF 工程图", exact=True).is_visible()
    root.locator('[data-sw-tab="dimension"]').tap()
    root.locator('rect[data-sw-hit="dimension"]').first.tap()
    assert root.locator(".swd-label").inner_text() == tolerance
    phone = check_layout(page)
    assert phone["zoom"] > 2
    page.screenshot(path=out / "sw-drawing-phone.png")
    for dim in sheet["dimensions"][1:3]:
        root.get_by_text("下一项", exact=True).tap()
        assert root.locator(".swd-label").inner_text() == "9"
        assert root.locator(".swd-selected").get_attribute("data-sw-id") == str(dim["id"])
    page.locator('[data-sw-tab="view"]').tap()
    page.locator('rect[data-sw-hit="view"]').first.tap()
    assert root.locator(".swd-label").inner_text() == "Front"
    page.locator(".swd-tools").get_by_text("全图", exact=True).tap()
    assert page.locator(".swd-selected").count() == 0 and check_layout(page)["zoom"] <= 1.01
    page.set_viewport_size(FOLD)
    sheet, = open_file(page, reads, data, name, library=True)
    assert [a["label"] for a in sheet["annotations"] if not a["format"]] == ["测试标注", "A"]
    page.locator('[data-sw-tab="annotation"]').tap()
    root.locator('rect[data-sw-hit="annotation"]').first.tap()
    assert root.locator(".swd-label").inner_text() == "测试标注"
    fold = check_layout(page)
    page.screenshot(path=out / "sw-drawing-fold.png")
    page.get_by_text("下一项", exact=True).tap()
    assert "视图箭头" in page.locator(".swd-meta").inner_text()
    previous_style = page.evaluate("""() => {
      const css = document.documentElement.style;
      const previous = css.cssText;
      for (const [k,v] of Object.entries({bg:"#f6faf9", panel:"#fff", text:"#142421", muted:"#50615e",
          line:"#b6ccc7", accent:"#00685a"})) css.setProperty("--"+k,v);
      return previous;
    }""")
    root.locator('[data-sw-tab="dimension"]').tap()
    page.locator('[data-sw-type="dimension"]').first.tap()
    page.screenshot(path=out / "sw-drawing-light.png")
    assert not page.evaluate("fallback")
    page.evaluate("style => document.documentElement.style.cssText = style", previous_style)
    multi = check_multi(page, reads, synthetic_cache(["Beta", "Alpha"]), name, out)
    assert [(s["sheet"], s["selected"]) for s in multi["sheets"]] == [("Beta", 8), ("Alpha", 4)]
    page.set_viewport_size(PHONE)
    notes = check_single(page, reads, synthetic_cache(["Notes"], dimensions=False), name, notes_only=True)
    bad = [with_invalid_crc(data), data[:150], b"invalid"]
    for damaged in bad:
        open_file(page, reads, damaged, name, fallback=True)
    open_file(page, reads, with_invalid_crc(data, KEYWORDS), name, library=True, fallback=True)
    return dict(single=single, notesOnly=notes, multi=multi, phone=phone, fold=fold,
                localFallbacks=len(bad), libraryFallbacks=1)


def external_sample(value):
    path = Path(value)
    if not path.is_file():
        raise argparse.ArgumentTypeError(f"No such drawing file: {path}")
    with path.open("rb") as source:
        if source.read(len(SYNTHETIC_HEADER)) == SYNTHETIC_HEADER:
            raise argparse.ArgumentTypeError("Synthetic cache fragments cannot be used as originals")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--drawing", action="append", default=[], type=external_sample, metavar="FILE",
                        help="modern single-sheet drawing with located objects")
    parser.add_argument("--notes-only", action="append", default=[], type=external_sample, metavar="FILE",
                        help="additional real file with notes and no dimensions")
    parser.add_argument("--multi", action="append", default=[], type=external_sample, metavar="FILE",
                        help="real drawing with indexed page previews")
    parser.add_argument("--legacy", action="append", default=[], type=external_sample, metavar="FILE",
                        help="older OLE drawing for native fallback")
    args = parser.parse_args()
    if not __debug__:
        parser.error("Run without -O or PYTHONOPTIMIZE so assertions remain enabled")
    args.output.mkdir(parents=True, exist_ok=True)
    reads, errors = [], []
    drawings, extra, multi = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport=PHONE, has_touch=True)
        page.on("pageerror", lambda e: errors.append(str(e)))
        setup(page, reads)
        synthetic = check_synthetic(page, reads, args.output / "synthetic")
        for path in args.drawing:
            drawings.append(check_single(page, reads, path.read_bytes(), path.name))
        for path in args.notes_only:
            extra.append(check_single(page, reads, path.read_bytes(), path.name, notes_only=True))
        for i, path in enumerate(args.multi):
            page.set_viewport_size(FOLD if i % 2 else PHONE)
            multi.append(check_multi(page, reads, path.read_bytes(), path.name, args.output))
        for path in args.legacy:
            data = path.read_bytes()
            assert len(data) >= 512 and data.startswith(bytes.fromhex("d0cf11e0a1b11ae1")), path.name
            open_file(page, reads, data, path.name, fallback=True)
        assert not errors, errors
        browser.close()
    counts = {key: sum(row[key] for row in drawings) for key in ("views", "dimensions", "notes", "frame", "selected")}
    report = dict(synthetic=synthetic, counts=counts, drawings=drawings, extra=extra, multi=multi, legacy=len(args.legacy))
    (args.output / "sw-drawing-results.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(dict(synthetic="passed", drawings=len(drawings), notesOnly=len(extra),
                          multi=len(multi), legacy=len(args.legacy)), ensure_ascii=False))


if __name__ == "__main__":
    main()
