#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline plot regression tests. --independent-dxf also fetches one pinned QA-only reader."""
import argparse
import base64
import hashlib
import io
from pathlib import Path
import tarfile
import urllib.request

import pymupdf as fitz
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
STUDIO = ROOT / "entry/src/main/resources/rawfile/viewer/linked/studio"
PT = 72 / 25.4


def external_reader():
    # No document data is sent. The browser never loads remote code or remote files.
    url = "https://registry.npmjs.org/dxf-parser/-/dxf-parser-1.1.2.tgz"
    checksum = "GPTumUvRkounlIazLIyJMmTWt+nlg+ksS0Hdm8jWvejmZKBTz6gvHTam76wRm4PQMma5sgKLThblQyeIJcH79Q=="
    with urllib.request.urlopen(url, timeout=15) as response:
        data = response.read()
    if base64.b64encode(hashlib.sha512(data).digest()).decode() != checksum:
        raise RuntimeError("Unexpected dxf-parser checksum")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as pkg:
        return pkg.extractfile("package/dist/dxf-parser.js").read().decode()


def sample():
    doc = fitz.open()
    first = doc.new_page(width=380, height=460)
    first.draw_line((10, 40), (360, 400), color=(1, 0, 0))
    first.draw_rect((30, 55, 260, 230), color=(0, 0, 1), fill=(0, 1, 0))
    first.draw_circle((85, 85), 20)
    first.insert_text((30, 45), "图纸中文 123", fontsize=16, fontname="china-s", color=(.4, .3, 1))
    pix = first.get_pixmap(matrix=fitz.Matrix(.3, .3))
    for i in range(2):
        scan = doc.new_page(width=380, height=460)
        scan.insert_image(scan.rect, pixmap=pix)
        if i:
            scan.draw_line((10, 10), (20, 20))
    rotated = doc.new_page(width=200, height=300)
    rotated.draw_line((10, 20), (80, 90))
    rotated.set_rotation(90)
    doc.new_page()
    for angle in (180, 270):
        other = doc.new_page(width=200, height=300)
        other.draw_line((10, 20), (80, 90))
        other.set_rotation(angle)
    return base64.b64encode(doc.tobytes()).decode()


def install(page, parser):
    page.goto((STUDIO / "plot-vendor/LICENSE").as_uri())
    page.set_content("<html><body></body></html>")
    page.add_style_tag(content="""* {box-sizing:border-box} :root { --primary:#2054ed; --on-primary:white; --accent:#2054ed; --bg:#eef1f6; --panel:white; --muted:#5c6371; --text:#172033; --line:#cbd0da; --selected:#dce5ff } @media(prefers-color-scheme:dark){:root {--bg:#242833; --panel:#171a21; --text:white; --muted:#ccd6e5; --line:#465162; --accent:#aac5ff; --selected:#34497b}}""")
    for filename in ("studio.css", "plot.css"):
        page.add_style_tag(content=(STUDIO / filename).read_text(encoding="utf-8"))
    page.evaluate("""()=>{window.messages=[];window.saved=[];window.printed=[];
        window.KantuFiles={current:()=>null,toast:s=>messages.push(s),
          save:async(name,bytes)=>saved.push({name,bytes}),
          dxf:async file=>{window.converted=file.name;return {name:"test.dxf",bytes:file.bytes}},
          pick:async types=>types.includes("pdf")?{name:"多页.pdf",bytes:sampleBytes}:
            {name:"测试.dwg",bytes:new TextEncoder().encode(inputDXF)}};
        window.KantuDrawing={getDocument:()=>testDoc,getSelection:()=>testDoc.entities.slice(0,1),
          getView:()=>({layout:"Model"}),open:(doc,name)=>window.editor={doc,name}};
    }""")
    for filename in ("dxf.js", "studio.js", "plot.js"):
        page.evaluate("""src=>new Promise((resolve,reject)=>{
          const s=document.createElement("script");s.charset="utf-8";s.src=src;
          s.onload=()=>resolve();s.onerror=reject;document.head.append(s);
        })""", (STUDIO / filename).as_uri())
    if parser:
        page.add_script_tag(content=parser)


def test_core(page, use_extra_reader):
    result = page.evaluate("""async src=>{
      const bytes=window.sampleBytes=Uint8Array.from(atob(src),c=>c.charCodeAt(0));
      const handle=await KantuPlot.openPdf(bytes);
      try {if(handle.numPages!==7 || !(await handle.getPage(1)).view) throw Error("No full PDF document");}
      finally {await handle.destroy();}
      const pages=await KantuPlot.importPdf(bytes);window.imports=pages;
      const d=window.testDoc=pages[0].doc;
      const text=window.inputDXF=KantuDxf.write(d);
      const rt=KantuDxf.parse(text), joined=KantuPlot.combine(pages);
      const independent=window.DxfParser ? new DxfParser().parseSync(text).entities : [];
      const hidden={...d,entities:d.entities.concat([{...d.entities.find(e=>e.type==="text"),text:"DO_NOT_PRINT_HIDDEN",hidden:true}])};
      const built=KantuPlot.exportPdf([hidden,hidden],{paper:"A4",orientation:"landscape",ratio:1});
      const converted=await KantuPlot.importPdf(built,"2");
      let invalid=0;for(const test of ["0","4-2","1x","1-99"]) try{KantuPlot.pageRange(test,5)}catch(_){invalid++}
      return {kinds:pages.map(p=>p.kind), shapes:d.entities, read:rt.entities.length,
        external:independent.map(e=>[e.type,e.text,e.color]), combined:joined.entities.length,
        rotated:[3,5,6].map(i=>pages[i].doc.entities[0].points[0]),invalid,
        ranges:KantuPlot.pageRange("1-2,2,4",5),page:converted[0].page,
        words:converted[0].doc.entities.filter(e=>e.type==="text").map(e=>e.text),bytes:Array.from(built)};
    }""", sample())
    assert result["kinds"] == ["vector", "scan", "mixed", "vector", "empty", "vector", "vector"], result["kinds"]
    assert result["invalid"] == 4 and result["ranges"] == [1, 2, 4]
    assert result["page"] == 2 and "图纸中文" in result["words"], result["words"]
    assert not any("DO_NOT_PRINT_HIDDEN" in s for s in result["words"])
    shapes = result["shapes"]
    assert result["read"] == len(shapes) == 6 and result["combined"] == 10
    assert abs(shapes[0]["points"][0][0] - 10 / PT) < 1e-4
    assert abs(shapes[0]["points"][0][1] - 420 / PT) < 1e-4
    assert shapes[0]["color"] == "#ff0000" and shapes[1]["color"] == "#00ff00"
    assert shapes[2]["color"] == "#0000ff" and shapes[4]["color"] == "#664cff"
    assert shapes[3]["type"] == "circle" and abs(shapes[3]["r"] - 20 / PT) < 1e-4
    for (x, y), (a, b) in zip(result["rotated"], [(280,190), (190,20), (20,10)]):
        assert abs(x-a/PT) < .001 and abs(y-b/PT) < .001, result["rotated"]
    if use_extra_reader:
        assert len(result["external"]) == 6 and any(e[1] == "图纸中文" for e in result["external"]), result["external"]
        print("PASS  independent DXF reader", [r[0] for r in result["external"]])
    doc = fitz.open(stream=bytes(result["bytes"]), filetype="pdf")
    assert not doc.is_repaired and doc.page_count == 2
    for sheet in doc:
        assert abs(sheet.rect.width / PT - 297) < .001 and abs(sheet.rect.height / PT - 210) < .001
        assert "图纸中文" in sheet.get_text() and not sheet.get_images()
        paths = sheet.get_drawings()
        edge = next(p for p in paths if p["color"] == (1, 0, 0))
        assert abs(edge["rect"].width - 350) < .001 and abs(edge["rect"].height - 360) < .001
        assert any(p["fill"] == (0, 1, 0) for p in paths)
        assert any(p["items"][0][0] == "c" for p in paths)
        assert sheet.get_pixmap().width > 0
    print("PASS  PyMuPDF reads two A4 sheets with Chinese text, colored vectors and correct scale")
    print("PASS  CAD roundtrip, 7 pages including 90/180/270 degree rotations, page ranges and combining")


def test_bitmap(page):
    for fmt,expected in (("png","PNG"),("jpeg","JPEG")):
        payload=page.evaluate("""async fmt=>{
          const doc={unit:"mm",layers:[],entities:[
            {type:"line",points:[[10,10],[90,40]],color:"#ff0000"},
            {type:"line",points:[[110,10],[190,40]],color:"#0000ff"}]};
          const blob=await KantuPlot.exportImage({doc,window:[0,0,100,50]},
            {format:fmt,trim:true,pixels:1024});
          return Array.from(new Uint8Array(await blob.arrayBuffer()));
        }""",fmt)
        with Image.open(io.BytesIO(bytes(payload))) as image:
            assert image.format==expected and image.size==(1024,512)
            colors=image.convert("RGB").getcolors(maxcolors=image.width*image.height)
            pixels=[value for count,value in colors]
            assert any(r>140 and r-g>40 and r-b>40 for r,g,b in pixels)
            assert not any(b-r>60 and b-g>60 for r,g,b in pixels)
    print("PASS  PNG and JPEG exact crop dimensions, inside red stroke retained, outside blue stroke removed")


def test_ui(page):
    page.set_default_timeout(3500)
    def click(label):
        page.locator("dialog[open]").last.get_by_role("button", name=label, exact=True).click()

    page.evaluate("KantuPlot.open(testDoc,'现场图.dxf')")
    for w, h, theme in [(320, 640, "light"), (390, 844, "dark"), (800, 920, "light"), (860, 390, "dark")]:
        page.set_viewport_size({"width": w, "height": h})
        page.emulate_media(color_scheme=theme)
        overflow = page.evaluate("""()=>{const box=document.querySelector('.kp-sheet .kt-body');
           return box.scrollWidth - box.clientWidth;}""")
        assert overflow <= 1, (w, h, overflow)
    page.set_viewport_size({"width":390,"height":844})
    click("已选 1 项")
    click("保存后打印")
    selected = fitz.open(stream=bytes(page.evaluate("Array.from(saved[0].bytes)")), filetype="pdf")
    assert len(selected[0].get_drawings()) == 1 and not selected[0].get_text()
    click("整图")
    click("框选窗口")
    fields = page.locator("dialog[open]").last.locator("input")
    for i, value in enumerate(["0", "0", "15", "15"]):
        fields.nth(i).fill(value)
    click("应用窗口")
    click("复制此页")
    click("整图")
    click("添加图纸")
    assert page.evaluate("converted") == "测试.dwg"
    page.locator(".kp-job").last.get_by_text("上移").click()
    page.locator(".kp-job").last.get_by_text("移除").click()
    click("保存 PDF")
    batch = fitz.open(stream=bytes(page.evaluate("Array.from(saved[1].bytes)")), filetype="pdf")
    assert len(batch) == 2 and not batch[0].get_text() and "图纸中文" in batch[1].get_text()
    page.evaluate("KantuPlot.back()")
    page.evaluate("""()=>{KantuFiles.print=async(name,bytes)=>{printed.push([name,bytes.length]);return true};
      KantuPlot.open(testDoc,'现场图.dxf')}""")
    click("系统打印")
    assert page.evaluate("printed[0][1]>900 && messages.at(-1).includes('已打开系统打印界面')")
    page.evaluate("()=>{KantuFiles.print=async()=>{throw new Error('test')}}")
    click("系统打印")
    assert page.evaluate("messages.at(-1).includes('请保存 PDF')")
    click("保存 PDF")
    assert page.evaluate("saved.length") == 3
    page.evaluate("KantuPlot.back(); KantuPlot.open()")
    page.locator("dialog[open]").last.get_by_text("PDF 转可编辑 DXF", exact=True).click()
    page.locator("dialog[open]").last.locator("input").fill("1,2")
    click("开始转换")
    page.get_by_text("第 2 页 · 扫描或纯图片").wait_for()
    click("保存 DXF")
    assert page.evaluate("KantuDxf.parse(saved.at(-1).bytes).entities.length") == 6
    click("进入编辑")
    assert page.evaluate("editor.doc.entities.length === 6 && editor.name.endsWith('.dxf')")
    print("PASS  selection, print window, page order, simulated native print success/failure, save fallback, editor handoff, four viewports")


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("--independent-dxf", action="store_true")
    args=cli.parse_args()
    independent=external_reader() if args.independent_dxf else None
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        try:
            page=browser.new_page()
            errors=[]
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: errors.append("Network request") if r.url.startswith(("http:", "https:")) else None)
            install(page,independent)
            test_core(page,args.independent_dxf)
            test_bitmap(page)
            test_ui(page)
            assert not errors,errors
            print("PASS  no network requests from viewer, no unhandled JS errors")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
