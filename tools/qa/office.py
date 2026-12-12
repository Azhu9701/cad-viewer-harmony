#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Test generated Office documents through the real browser menu and optional local LibreOffice."""
from pathlib import Path
import argparse
import base64
import io
import runpy
import subprocess
import sys
import tempfile
import zipfile
import xml.etree.ElementTree as ET
from urllib.parse import urlparse, unquote
from PIL import Image
from docx import Document
from pptx import Presentation
from pptx.util import Inches
import pymupdf as fitz
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
VIEWER=ROOT/"entry/src/main/resources/rawfile/viewer"
REL="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG="http://schemas.openxmlformats.org/package/2006/relationships"
SS="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
CT="http://schemas.openxmlformats.org/package/2006/content-types"


def pack(parts):
    f=io.BytesIO()
    with zipfile.ZipFile(f,"w",zipfile.ZIP_DEFLATED) as z:
        for k,v in parts.items():z.writestr(k,v)
    return f.getvalue()


def png():
    f=io.BytesIO();Image.new("RGB",(160,100),(46,160,116)).save(f,format="PNG");return f.getvalue()


def generate():
    d=Document();d.add_paragraph("First sheet 工程尺寸")
    table=d.add_table(rows=2,cols=2);table.cell(0,0).text="工序"; table.cell(1,0).text="=not_a_formula"
    d.add_picture(io.BytesIO(png()));d.add_page_break();d.add_paragraph("Second sheet 复核结论")
    f=io.BytesIO();d.save(f);docx=f.getvalue()
    slides=Presentation()
    for i in range(2):
        slide=slides.slides.add_slide(slides.slide_layouts[6])
        slide.shapes.add_textbox(Inches(1),Inches(1),Inches(6), Inches(1)).text=f"Slide {i+1} 装配图"
        slide.shapes.add_picture(io.BytesIO(png()),Inches(1),Inches(3))
        shape=slide.shapes.add_table(2,2,Inches(4),Inches(2),Inches(3),Inches(2))
        shape.table.cell(0,0).text="编号";shape.table.cell(1,0).text="CA-20"
    f=io.BytesIO();slides.save(f);pptx=f.getvalue()
    x={"[Content_Types].xml":f'<Types xmlns="{CT}"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
       "_rels/.rels":f'<Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>',
       "xl/workbook.xml":f'<workbook xmlns="{SS}" xmlns:r="{REL}"><sheets>',
       "xl/_rels/workbook.xml.rels":f'<Relationships xmlns="{PKG}">'}
    for i,title in enumerate(["清单","尺寸","不可见"],1):
        hidden=' state="hidden"' if i==3 else ""
        x["[Content_Types].xml"]+=f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        x["xl/workbook.xml"]+=f'<sheet name="{title}" sheetId="{i}" r:id="rId{i}"{hidden}/>'
        x["xl/_rels/workbook.xml.rels"]+=f'<Relationship Id="rId{i}" Type="{REL}/worksheet" Target="worksheets/sheet{i}.xml"/>'
        x[f"xl/worksheets/sheet{i}.xml"]=f'<worksheet xmlns="{SS}"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>{title}</t></is></c></row><row r="2"><c r="A2"><v>42</v></c><c r="B2"><f>40+2</f><v>42</v></c></row></sheetData><mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells></worksheet>'
    x["[Content_Types].xml"]+="</Types>";x["xl/workbook.xml"]+="</sheets></workbook>"
    x["xl/_rels/workbook.xml.rels"]+="</Relationships>"
    return {"docx":docx,"pptx":pptx,"xlsx":pack(x)}


def modify(data,kind,mode):
    with zipfile.ZipFile(io.BytesIO(data)) as z:parts={k:z.read(k) for k in z.namelist()}
    root={"docx":"word/document.xml","xlsx":"xl/workbook.xml","pptx":"ppt/presentation.xml"}[kind]
    if mode=="macro":
        top,main=root.split("/")
        types=ET.fromstring(parts["[Content_Types].xml"])
        mimes={"docx":"application/vnd.ms-word.document.macroEnabled.main+xml",
               "pptx":"application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml",
               "xlsx":"application/vnd.ms-excel.sheet.macroEnabled.main+xml"}
        for elem in types:
            if elem.get("PartName")=="/"+root:elem.set("ContentType",mimes[kind])
        ET.SubElement(types,"{"+CT+"}Override",PartName="/"+top+"/vbaProject.bin",ContentType="application/vnd.ms-office.vbaProject")
        parts["[Content_Types].xml"]=ET.tostring(types,encoding="utf-8")
        parts[top+"/vbaProject.bin"]=b"INERT_MACRO_FIXTURE_NOT_EXECUTABLE"
        path=top+"/_rels/"+main+".rels"
        extra=(f'<Relationship Id="external1" Target="https://office.invalid/remote.jpg" Type="{REL}/image" TargetMode="External"/>'
               f'<Relationship Id="macro1" Target="vbaProject.bin" Type="{REL}/vbaProject"/>')
        parts[path]=parts[path].replace(b"</Relationships>",extra.encode()+b"</Relationships>")
        if kind=="docx":
            parts[root]=parts[root].replace(b"</w:body>",b'<w:p><a:blip xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" r:link="external1"/></w:p></w:body>')
    elif mode=="missing":del parts[root]
    elif mode=="traversal":parts["../unexpected"]="data"
    elif mode=="entity":parts[root]=b"<!DOCTYPE x><x/>"
    return pack(parts)


def convert_legacy(samples,work):
    helper=runpy.run_path(str(ROOT/"tools/office-convert/convert.py"))
    binary=helper["executable"]()
    work.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=work,prefix="generated-") as folder:
        stage=Path(folder);dest=stage/"results"
        for kind,data in samples.items():
            modern=stage/("example."+kind);modern.write_bytes(data)
            old=kind[:3];source=stage/("example."+old);dest=stage/"results"/old
            cmd=[binary,"-env:UserInstallation="+(stage/"generator").as_uri(),"--headless","--norestore","--convert-to",old,"--outdir",str(stage),str(modern)]
            subprocess.run(cmd,stdin=subprocess.DEVNULL,check=True,capture_output=True,timeout=90)
            assert source.exists(),old
            before=source.read_bytes()
            converted=helper["convert"](source,dest)
            pdf=helper["convert"](source,dest,pdf=True)
            assert source.read_bytes()==before and converted.suffix=="."+kind
            with zipfile.ZipFile(converted) as z:assert z.testzip() is None
            with fitz.open(pdf) as pages:
                assert len(pages)>=2,(old,len(pages))
                print("PASS  LibreOffice",old,"to",kind,"and",len(pages),"PDF pages")
            try: helper["convert"](source,dest)
            except FileExistsError: pass
            else:raise AssertionError("unexpected overwrite")
        bad=stage/"broken.doc";bad.write_bytes(b"BAD")
        try: helper["convert"](bad,dest)
        except ValueError: pass
        else:raise AssertionError("unexpected legacy format acceptance")

def start(browser,requests,errors):
    p=browser.new_page(viewport={"width":390,"height":844},has_touch=True,accept_downloads=True)
    p.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        u=urlparse(r.request.url)
        path=(VIEWER/unquote(u.path).lstrip("/")).resolve()
        if u.netloc!="cadviewer.local" or not path.is_relative_to(VIEWER):
            requests.append(u.hostname);return r.abort()
        return r.fulfill(path=path) if path.is_file() else r.fulfill(status=404)
    p.route("**/*",route);p.goto("https://cadviewer.local/index.html");p.set_default_timeout(6000)
    assert p.evaluate("!!window.KantuSheets && !!window.KantuOffice && !!window.KantuTable")
    return p


def inspect_package(page,name,data):
    return page.evaluate("""([name,s])=>{
      try {const book=KantuOffice.read({name,bytes:Uint8Array.from(atob(s),c=>c.charCodeAt(0))});
        return {n:book.pages.length,images:book.images.length,macro:book.macros,
          texts:book.pages.map(p=>KantuOffice.textOf(p)),tables:book.pages.map(p=>p.blocks.filter(b=>b.kind==="table").length)};
      }catch(e){return {error:e.message,stack:e.stack.slice(0,350)};}
    }""",[name,base64.b64encode(data).decode()])


def dialog(p):return p.locator("dialog[open]").last


def press(p,label):dialog(p).get_by_role("button",name=label,exact=True).click()


def save(p,label):
    with p.expect_download() as result:press(p,label)
    return result.value.path().read_bytes()


def pick(p,name,data):
    p.locator('[data-kt="tools"]').first.click()
    with p.expect_file_chooser() as result:p.get_by_text("办公文档与转换",exact=True).click()
    result.value.set_files({"name":name,"mimeType":"application/octet-stream","buffer":data})


def test_browser(samples):
    requests=[];errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            for kind,data in samples.items():
                p=start(browser,requests,errors)
                standard=inspect_package(p,"sample."+kind,data)
                assert standard.get("n")==2 and not standard["macro"],standard
                assert "不可见" not in "".join(standard["texts"])
                for bad in ("traversal","missing","entity"):
                    assert "error" in inspect_package(p,"sample."+kind,modify(data,kind,bad))
                assert "error" in inspect_package(p,"sample."+kind,data[:100])
                macro=kind[:-1]+"m";marked=modify(data,kind,"macro")
                result=inspect_package(p,"test."+macro,marked)
                assert result.get("n")==2 and result["macro"] and result["texts"]==standard["texts"],result
                assert result["tables"][0]==1 and result["images"]==(0 if kind=="xlsx" else 1),result
                pick(p,"标准."+kind,data)
                p.locator(".ko-body").wait_for()
                assert save(p,"另存原件")==data
                standard_text=save(p,"保存全部文字")
                press(p,"关闭");press(p,"关闭")
                pick(p,"表单."+macro,marked)
                p.locator(".ko-body").wait_for()
                for w,h,theme in [(320,650,"light"),(390,844,"dark"),(820,970,"light")]:
                    p.set_viewport_size({"width":w,"height":h});p.emulate_media(color_scheme=theme)
                    assert p.locator(".ko-sheet .kt-body").evaluate("e=>e.scrollWidth<=e.clientWidth+1"),w
                assert p.locator(".ko-sheet a,.ko-sheet iframe,.ko-sheet script,.ko-sheet object").count()==0
                assert save(p,"另存原件")==marked
                macro_text=save(p,"保存全部文字")
                assert macro_text==standard_text
                raw=macro_text.decode()
                assert "INERT_MACRO_FIXTURE" not in raw and "office.invalid" not in raw
                if kind!="xlsx":
                    images=zipfile.ZipFile(io.BytesIO(save(p,"提取全部图片")))
                    assert images.namelist()==["image-1.png"] and images.read("image-1.png")==png()
                if kind=="docx":assert "'=" in save(p,"导出 CSV").decode()
                if kind=="xlsx":
                    assert p.locator(".ko-body td[colspan='2']").count()==1
                    assert "42" in save(p,"导出 CSV").decode() and "40+2" not in raw
                xlsx=save(p,"另存 Excel")
                with zipfile.ZipFile(io.BytesIO(xlsx)) as z:
                    assert z.testzip() is None and "xl/workbook.xml" in z.namelist()
                    assert not any(b"<f>" in z.read(n) for n in z.namelist())
                    if kind=="xlsx":assert b'<mergeCell ref="A1:B1"' in z.read("xl/worksheets/sheet1.xml")
                pdf=save(p,"全部文字转 PDF")
                with fitz.open(stream=pdf,filetype="pdf") as parsed:
                    assert not parsed.is_repaired and len(parsed)==2
                    assert any(x in parsed[0].get_text() for x in ["工程尺寸","装配图","清单"])
                query={"docx":"复核结论","pptx":"Slide 2","xlsx":"尺寸"}[kind]
                dialog(p).get_by_label("全文查找").fill(query)
                p.locator(".ko-results button").first.click()
                expect(dialog(p).get_by_label("当前页或工作表")).to_have_value("1")
                press(p,"上一页");press(p,"下一页")
                print("PASS  generated",kind,"and",macro,"2 pages, text, tables, images, macro ignored, rejected malformed files, UI, original, XLSX, CSV, PDF")
                p.close()
            assert requests==[] and errors==[],(requests,errors)
            print("PASS  zero nonlocal viewer requests and no JS errors")
        finally:browser.close()


def main():
    ap=argparse.ArgumentParser();ap.add_argument("--legacy-output",type=Path,help="Also exercise installed LibreOffice in a generated temporary directory.")
    args=ap.parse_args();samples=generate();test_browser(samples)
    if args.legacy_output:convert_legacy(samples,args.legacy_output)


if __name__=="__main__":main()
