"""Standalone browser check for member-only drawing preview and archive controls."""

import base64
import json
import os
import struct
import zlib
from pathlib import Path
from unittest.mock import patch

from playwright.sync_api import expect, sync_playwright

import server
from browser_smoke import click, ready, width_ok
from test_voice import local_service


def dxf(circle=False):
    lines = [0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1021", 0, "ENDSEC",
             0, "SECTION", 2, "ENTITIES",
             0, "LINE", 8, 0, 10, 0, 20, 0, 11, 100, 21, 60]
    if circle:
        lines.extend([0, "CIRCLE", 8, 0, 10, 60, 20, 40, 40, 17])
    return "\n".join(map(str, lines + [0, "ENDSEC", 0, "EOF", ""]))


def review():
    def note(key, value, hidden=False):
        return {"id": key, "kind": "leader", "points": [[12, 5], [18, 40]], "layout": "Model",
                "note": value, "size": 4, "width": 2, "hidden": hidden, "color": "#c80000",
                "category": "复核", "asset": ""}

    events = [{"put": [note("old", "撤回"), note("hidden", "隐藏", True)], "drop": []},
              {"put": [note("active", "复核孔径 <img src=x onerror=alert(1)>")], "drop": ["old"]},
              {"put": [note("future", "撤销后未恢复")], "drop": []}]
    for event in events:
        event.update(title="复核", at="2026-01-01T00:00:00Z")
    return json.dumps({"format": "org.kantu.review", "version": 1, "name": "plate.dxf",
                       "layout": "Model", "dxf": dxf(),
                       "review": {"events": events, "cursor": 2, "assets": []}}).encode()


def two_page_pdf():
    # A red page followed by blue. Generate a real cross-reference table without extra packages.
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>",
               b"<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>"]
    for stream in (5, 6):
        objects.append((f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] "
                        f"/Resources << >> /Contents {stream} 0 R >>").encode())
    for color in ("1 0 0", "0 0 1"):
        paint = f"{color} rg 0 0 200 100 re f\n".encode()
        objects.append(f"<< /Length {len(paint)} >>\nstream\n".encode() + paint + b"endstream")
    output = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(output))
        output.extend(f"{i} 0 obj\n".encode() + obj + b"\nendobj\n")
    start = len(output)
    output.extend(b"xref\n0 7\n0000000000 65535 f \n")
    for offset in offsets:
        output.extend(f"{offset:010d} 00000 n \n".encode())
    output.extend(f"trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n".encode())
    return bytes(output)


def green_png():
    def block(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag+data))
    header = block(b"IHDR", struct.pack(">IIBBBBB", 40, 32, 8, 2, 0, 0, 0))
    pixels = (b"\0" + bytes([0, 255, 0]) * 40) * 32
    return b"\x89PNG\r\n\x1a\n" + header + block(b"IDAT", zlib.compress(pixels)) + block(b"IEND", b"")


def check(browser, site):
    def upload(name, contents):
        return site.post(site.room + "/files?name=" + name, "caller", contents)

    main = upload("01.dxf", dxf().encode())
    base = "/v1/files/" + main["id"]
    site.post(base + "/versions?baseVersion=1", "caller", dxf(True).encode())
    upload("02.kantureview", review())
    upload("03.pdf", two_page_pdf())
    upload("04.png", green_png())
    unsafe = b'<svg onload="alert(1)"><image href="https://invalid.example/external"/></svg>'
    upload("05.svg", unsafe)
    upload("06.png", unsafe)
    upload("07.html", b"<script>alert(1)</script>")
    upload("08.png", green_png()[:16] + struct.pack(">II", 60000, 60000) + green_png()[24:])
    # Encode two valid rasters with the browser. GIF/BMP fixtures contain one green pixel.
    encoder = browser.new_page()
    for ext in ("jpeg", "webp"):
        encoded = encoder.evaluate("""ext => {
          const c = document.createElement("canvas"); c.width = 20; c.height = 15;
          const ctx = c.getContext("2d"); ctx.fillStyle = "#00ff00"; ctx.fillRect(0,0,20,15);
          return c.toDataURL("image/" + ext).split(",")[1];
        }""", ext)
        upload("09." + ext, base64.b64decode(encoded))
    encoder.close()
    upload("09.gif", bytes.fromhex("4749463839610100010080000000ff000000002c00000000010001000002024401003b"))
    bitmap = b"BM" + struct.pack("<IHHI", 58, 0, 0, 54)
    bitmap += struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 24, 0, 4, 0, 0, 0, 0) + bytes([0,255,0,0])
    upload("09.bmp", bitmap)
    errors = []
    outside = []

    def session(username, width, theme):
        page = browser.new_page(viewport={"width": width, "height": 850}, color_scheme=theme)
        page.set_default_timeout(7000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda req: outside.append(True) if not req.url.startswith(site.base + "/") else None)
        page.on("dialog", lambda dialog: dialog.accept() if dialog.type == "confirm" and
                "归档不撤销已有分享" in dialog.message else (errors.append("unexpected dialog"), dialog.dismiss()))
        page.goto(site.base)
        page.get_by_label("用户名", exact=True).fill(username)
        page.get_by_label("密码", exact=True).fill(site.password)
        click(page, "登录")
        return page

    def raster(page, channel):
        page.wait_for_function("""channel => {
          const c = document.getElementById("ksp-canvas");
          return c.width > 50 && c.getContext("2d").getImageData(c.width/2, c.height/2, 1, 1).data[channel] > 245;
        }""", arg=channel)

    def geometry(page, count):
        expect(page.locator("#ksp-status")).to_contain_text(f"{count} 个图元")
        page.wait_for_function("""() => {
          const c = document.getElementById("ksp-canvas");
          return c.width > 50 && c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some(v => v > 0);
        }""")
        width_ok(page)

    owner = session("caller", 1280, "light")
    viewer = session("reviewer", 375, "dark")
    geometry(owner, 2)
    geometry(viewer, 2)
    expect(viewer.locator("#archive-file")).to_be_hidden()
    click(viewer, "预览 V1")
    geometry(viewer, 1)
    expect(viewer.locator("#ksp-history")).to_be_visible()
    viewer.get_by_label("预览版本").select_option("2")
    geometry(viewer, 2)
    click(owner, "归档图纸")
    expect(owner.locator("#file-state")).to_contain_text("归档不撤销已有分享")
    expect(owner.locator("#revise")).to_be_hidden()
    click(viewer, "刷新")
    viewer.get_by_label("归档状态").select_option("1")
    ready(viewer)
    expect(viewer.locator("#file-state")).to_contain_text("已归档")
    geometry(viewer, 2)
    click(owner, "恢复图纸")
    expect(owner.locator("#revise")).to_be_visible()
    click(owner, "02.kantureview · V1")
    geometry(owner, 1)
    expect(owner.locator("#ksp-notes p")).to_have_count(1)
    expect(owner.locator("#ksp-notes")).to_contain_text("复核孔径 <img")
    expect(owner.locator("#ksp-notes img")).to_have_count(0)
    if os.environ.get("KANTU_TEST_SNAPSHOTS") == "1":
        snapshots = Path(__file__).resolve().parent / ".test-preview"
        snapshots.mkdir(exist_ok=True)
        owner.locator("#drawing-preview").screenshot(path=snapshots / "review.png")
        viewer.locator("#drawing-preview").screenshot(path=snapshots / "mobile.png")
    click(owner, "03.pdf · V1")
    expect(owner.locator("#ksp-status")).to_contain_text("PDF · 第 1 / 2 页")
    raster(owner, 0)
    owner.get_by_label("PDF 页码").select_option("2")
    expect(owner.locator("#ksp-status")).to_contain_text("PDF · 第 2 / 2 页")
    raster(owner, 2)
    click(owner, "04.png · V1")
    expect(owner.locator("#ksp-status")).to_contain_text("40 × 32")
    raster(owner, 1)
    for ext in ("jpeg", "webp", "gif", "bmp"):
        click(owner, "09." + ext + " · V1")
        expect(owner.locator("#ksp-status")).to_contain_text(ext.upper())
        raster(owner, 1)
    for name in ("05.svg", "06.png", "07.html"):
        click(owner, name + " · V1")
        expect(owner.locator("#ksp-status")).to_contain_text("无法预览")
        expect(owner.locator("#ksp-screen")).to_be_hidden()
    click(owner, "08.png · V1")
    expect(owner.locator("#ksp-status")).to_contain_text("2500 万像素")
    # A substituted response of the same length must fail digest verification before rendering.
    route = "**" + base + "/download?version=2"
    owner.route(route, lambda intercepted: intercepted.fulfill(body=b"!" * len(dxf(True).encode()),
                                                              content_type="application/octet-stream"))
    click(owner, "01.dxf · V2")
    expect(owner.locator("#ksp-status")).to_contain_text("文件摘要与所选版本不一致")
    owner.unroute(route)
    site.post(site.room + "/members/" + site.reviewer, "caller", {}, method="DELETE")
    viewer.get_by_label("预览版本").select_option("1")
    expect(viewer.locator("#ksp-status")).to_contain_text("无法预览")
    expect(viewer.locator("#ksp-screen")).to_be_hidden()
    outsider = session("outsider", 375, "light")
    expect(outsider.locator("#drawings")).to_be_hidden()
    assert outsider.request.get(site.base + base + "/download?version=1").status == 401
    assert viewer.locator("#ksp-canvas").evaluate("c => c.width") == 1
    with patch.object(server, "PREVIEW_ROOT", site.config.database.parent / "missing"):
        detached = session("caller", 375, "light")
        expect(detached.locator("#ksp-status")).to_contain_text("未安装所需预览组件")
        click(detached, "04.png · V1")
        raster(detached, 1)
    assert not errors and not outside, (errors, outside)
    print("PASS preview: DXF V2/V1, review cursor, PDF pages, 5 bitmaps, SHA-256, SVG/HTML blocked, member removal, archive, no libs")


if __name__ == "__main__":
    with local_service() as site, sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            check(browser, site)
        finally:
            browser.close()
