#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Load actual model files. Check the standalone, offline viewer and filtered exports."""
import json, struct, sys, tempfile, math
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright
APP=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"
OBJ=b"o VisiblePart\nv 0 0 0\nv 20 0 0\nv 0 10 0\nv 0 0 30\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\no RedactedPart\nv 60 0 0\nv 70 2 0\nv 80 0 20\nf 5 6 7\n"
with tempfile.TemporaryDirectory() as sandbox, sync_playwright() as pw:
    dest=Path(sandbox); browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":390,"height":844},accept_downloads=True)
    page.set_default_timeout(8000);errors=[];outside=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def serve(route):
        u=urlparse(route.request.url)
        if u.hostname!="cadviewer.local":outside.append(u.hostname);return route.abort()
        p=(APP/unquote(u.path.lstrip("/"))).resolve()
        if not p.is_relative_to(APP) or not p.is_file():return route.fulfill(status=404)
        return route.fulfill(path=p)
    page.route("**/*",serve);page.goto("https://cadviewer.local/index.html")
    page.wait_for_function("window.KantuScene && window.KantuExchange")
    def menu():
        page.locator('[data-kt="tools"]:visible').first.click()
        page.locator("dialog[open] .kt-row").filter(has_text="模型与文件交换").last.click()
    menu()
    with page.expect_file_chooser() as c:page.locator("dialog[open] .kt-row").filter(has_text="打开三维文件").last.click()
    c.value.set_files({"name":"demo.obj","mimeType":"model/obj","buffer":OBJ})
    page.wait_for_function("KantuScene.model.children.length===2")
    info=page.evaluate("""async()=>{
      const parts=KantuModelLab.modelParts(),engine=await KantuExchange.engine();
      const stl=KantuModelLab.exportMesh(parts,"stl"), load=await engine.ingest("sample.stl",stl);
      KantuScene.setVisibility([true,false]);const glb=KantuExchange.currentModel();
      const view=new DataView(glb.buffer);const text=new TextDecoder().decode(glb.subarray(20,20+view.getUint32(12,true)));
      const meshes=await engine.ingest("sample.glb",glb);
      return [parts.length,load[0].index.array.length/3,JSON.parse(text).meshes.map(m=>m.name),Math.max(...meshes[0].attributes.position.array)];
    }""")
    print("verified geometry",info,flush=True)
    assert info[:3]==[2,5,["VisiblePart"]] and math.isclose(info[3],30,abs_tol=.001),info
    menu()
    with page.expect_download() as downloaded:page.locator("dialog[open] .kt-row").filter(has_text="导出离线三维网页").last.click()
    doc=dest/"view.html";downloaded.value.save_as(doc)
    assert b"RedactedPart" not in doc.read_bytes()
    view=browser.new_page(viewport={"width":780,"height":550});view.set_default_timeout(7000)
    view.on("pageerror",lambda e:errors.append(str(e)))
    view.on("request",lambda req:outside.append(req.url) if req.url.startswith(("http:","https:")) else None)
    view.goto(doc.as_uri());view.wait_for_selector('body[data-ready="true"]',state="attached")
    canvas=view.locator("main canvas");before=canvas.screenshot();view.mouse.move(315,220);view.mouse.down();view.mouse.move(508,300,steps=9);view.mouse.up()
    assert canvas.screenshot()!=before;view.locator("#reset").click()
    assert not outside and not errors,(outside,errors)
    print("offline page rotated, reset, no network; hidden part absent")
    browser.close()
