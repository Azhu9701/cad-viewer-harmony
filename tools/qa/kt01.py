"""Check the packaged KT-01 and its cross-links in Chromium. PDF callbacks use PyMuPDF."""
# SPDX-License-Identifier: GPL-3.0-or-later
import argparse
import base64
import hashlib
import json
from collections import Counter
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile
import xml.etree.ElementTree as ET

import pymupdf as fitz
from playwright.sync_api import sync_playwright, expect

RAW = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile"
BOOK = RAW / "roboto/cnc-bom.xlsx"
INDEX = RAW / "viewer/linked/roboto-v2-index.json"
STORE = RAW / "roboto/files"
START = "https://cadviewer.local/viewer/index.html"


def check_files():
    files = json.loads(INDEX.read_bytes())["files"]
    assert len(files) == len({f["path"] for f in files}) == 55
    assert Counter(f["kind"] for f in files) == {"urdf":1,"stl":24,"pdf":26,"xlsx":1,"step":2,"zip":1}
    assert {p.name for p in STORE.iterdir()} == {f["sha"] for f in files}
    pdfs, codes = {}, set()
    for item in files:
        data = (STORE / item["sha"]).read_bytes()
        assert len(data) == item["size"] and hashlib.sha1(f"blob {len(data)}\0".encode()+data).hexdigest()==item["sha"]
        name = Path(item["path"]).name
        if item["kind"] == "xlsx":
            assert data == BOOK.read_bytes()
            with ZipFile(BytesIO(data)) as sheets:
                assert sheets.testzip() is None
                rows = ET.fromstring(sheets.read("xl/worksheets/sheet1.xml")).findall(".//{*}row")
                assert len(rows)==25
                for i, row in enumerate(rows[1:],1):
                    values = ["".join(c.itertext()) for c in row]
                    assert values[1] == f"KT{i:03}" and values[3]=="1" and "网格估算" in values[-1]
                    codes.add(values[1])
        if item["kind"] == "zip":
            with ZipFile(BytesIO(data)) as board:
                assert board.testzip() is None and len(board.namelist())==5
        if item["kind"] == "pdf":
            code = name.split("_")[0]
            with fitz.open(stream=data,filetype="pdf") as doc:
                assert doc.page_count==1
                if code.startswith("KT0"):
                    text=doc[0].get_text()
                    assert code in text and "MESH ESTIMATE" in text and len(doc[0].get_images()) == 4
                    assert all(title in text for title in ("TOP","RIGHT","FRONT","ISOMETRIC"))
                    pdfs[code] = item["sha"]
                    if code == "KT006":
                        assert data == (RAW/"roboto/arm-drawing.pdf").read_bytes()
    assert codes == set(pdfs) == {f"KT{i:03}" for i in range(1,25)}
    print("55/55 objects, 24 links, 24 sheets, 24 rows, 4 board layers", flush=True)
    return pdfs


def run(browser, out, width, height, pdfs):
    page = browser.new_page(viewport=dict(width=width,height=height), has_touch=True)
    page.set_default_timeout(12000)
    page.set_default_navigation_timeout(20000)
    requests, errors = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    def route(r):
        url = urlsplit(r.request.url)
        path = unquote(url.path)
        if url.hostname != "cadviewer.local":
            errors.append("External request: "+str(url.hostname))
            return r.abort()
        if path == "/roboto/index.json":
            src = INDEX
        elif path.startswith("/roboto/file/"):
            src = STORE / Path(path).name
        elif path in ("/roboto/kt01.cvm", "/roboto/kt01.json", "/roboto/arm-01.cvm"):
            src = RAW / "demo" / Path(path).name
        else:
            src = RAW / path.lstrip("/")
        if not src.resolve().is_relative_to(RAW) or not src.is_file():
            if path != "/favicon.ico": errors.append("Missing "+path)
            return r.fulfill(status=404)
        requests.append(path)
        r.fulfill(path=src)
    def render(digest):
        assert digest in pdfs.values()
        with fitz.open(STORE/digest, filetype="pdf") as doc:
            img = doc[0].get_pixmap().tobytes("png")
        return "data:image/png;base64," + base64.b64encode(img).decode()
    page.route("**/*", route)
    page.expose_function("renderPdf", render)
    page.add_init_script("""
    window.Harmony = {
      renderRobotoDrawing(p, id) { this.renderRobotoPdf('%s', p, id); },
      async renderRobotoPdf(sha,p,id) {
        if (p!==1) throw Error("unexpected page");
        const image=await window.renderPdf(sha);
        window.lastPdf=sha; LinkedDocs.showDrawing(id,image,"",1);
      }
    };""" % pdfs["KT006"])
    el=page.locator
    def tab(kind): el(f"#linked-dock-tabs [data-document={kind}]").click()
    def document_for(code):
        page.wait_for_function("document.querySelector('.linked-page img')?.naturalWidth > 0")
        el(".linked-page img").wait_for(state="visible")
        assert page.evaluate("window.lastPdf")==pdfs[code], (code, page.evaluate("window.lastPdf"), errors)
        expect(el("#linked-dock-part")).to_contain_text(code)
        if width >= 600:
            expect(el("#arm-doc-name")).to_contain_text(code)
            expect(el("#arm-doc-name")).to_contain_text("网格投影图")
        assert el("#linked-review").is_hidden()
    try:
        page.goto(START)
        assert not any(url.endswith("kt01.cvm") for url in requests)
        el("#home-arm").click()
        page.wait_for_function("window.RobotoRepo?.assemblyReady()")
        assert page.evaluate("RobotoRepo.context().part.code")=="KT006"
        if width<600:
            assert not page.evaluate("document.querySelector('#linked-doc').open")
            el("#workspace-part").click()
        document_for("KT006")
        if width>=600:
            stage, doc=el("#stage").bounding_box(),el("#linked-doc").bounding_box()
            assert 150 < stage["width"] and 210 < doc["width"] and stage["x"]+stage["width"]<=doc["x"]+2,(stage,doc)
        page.screenshot(path=out/f"kt01-{width}.png")
        tab("bom")
        expect(el(".linked-target")).to_contain_text("KT006")
        el(".linked-table tr:nth-child(22) td:nth-child(3) button").click()
        assert page.evaluate("RobotoRepo.context().part.code")=="KT021"
        if width<600:
            assert not page.evaluate("document.querySelector('#linked-doc').open")
            el("#workspace-part").click()
        else:
            expect(el(".linked-target")).to_contain_text("KT021")
            tab("drawing")
        document_for("KT021")
        page.screenshot(path=out/f"left-shin-{width}.png")
        tab("files")
        expect(el("#linked-body")).to_contain_text("KT021.stl")
        assert "KT006.stl" not in el("#linked-body").inner_text()
        if width>=600:
            el("#arm-widen").click()
            assert el("#linked-doc.arm-wide-doc").count()==1
            el("#arm-full").click()
            el("#arm-exit-full").click()
        el("#linked-close").evaluate("node=>node.click()")
        el("#workspace-home").click()
        el('[data-open="roboto-open"]').click()
        expect(el("#roboto-results>li")).to_have_count(55)
        el("#roboto-search").fill("KT-CHECK")
        el("#roboto-results summary").click()
        el("#roboto-results button").first.click()
        select=el('select[aria-label="PCB 图层或数据文件"]')
        for i in range(4):
            select.select_option(str(i))
            page.wait_for_function("i=>{const n=document.querySelector('#linked-body img');return n?.naturalWidth>0 && n.src.endsWith(`layer-0${i+1}.svg`)}",arg=i)
        el("#linked-close").click()
        el("#home-review").click()
        el("#review-screen").wait_for(state="visible")
        el('[data-review-case="pin"]').click()
        expect(el("#review-image")).to_have_attribute("src","assets/review/pin.png")
        el("#review-close").click()
        assert not errors,errors
        assert requests.count("/roboto/kt01.cvm")==1
        print(width,height,"KT006 > BOM > KT021 > PDF, PCB and review passed",flush=True)
    except Exception:
        print("errors",errors,"requests",requests[-8:],"status",el("#linked-title").text_content(),flush=True)
        page.screenshot(path=out/f"failure-{width}.png")
        raise
    finally:
        page.close()


if __name__=="__main__":
    cmd=argparse.ArgumentParser(description=__doc__)
    cmd.add_argument("output",type=Path)
    output=cmd.parse_args().output
    output.mkdir(exist_ok=True,parents=True)
    hashes=check_files()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        for window in [(884,1104),(920,680),(390,844)]:
            run(browser,output,*window,hashes)
        browser.close()
