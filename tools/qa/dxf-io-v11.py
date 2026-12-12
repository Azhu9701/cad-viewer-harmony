# SPDX-License-Identifier: GPL-3.0-or-later
"""Actual application entry, native file chooser, reference relink, undo and downloads."""
from pathlib import Path
from urllib.parse import unquote, urlparse
import json
from playwright.sync_api import sync_playwright, expect

VIEW = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer"

def g(*pairs):
    return "\n".join(map(str,pairs))+"\n"

def source(body, blocks=""):
    return (g(0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",9,"$INSUNITS",70,4,0,"ENDSEC")+blocks
            +g(0,"SECTION",2,"ENTITIES")+body+g(0,"ENDSEC",0,"EOF")).encode()

def test(browser,w,h,theme):
    page=browser.new_page(viewport={"width":w,"height":h},color_scheme=theme,has_touch=True,accept_downloads=True)
    errors=[]
    page.set_default_timeout(5500)
    page.on("pageerror",lambda e:errors.append(str(e)))
    def local(route):
        url=urlparse(route.request.url)
        path=(VIEW/unquote(url.path).lstrip("/")).resolve()
        if url.hostname=="cadviewer.local" and VIEW in path.parents and path.is_file():
            route.fulfill(path=str(path))
        else:
            route.abort()
    page.route("**/*",local)
    page.goto("https://cadviewer.local/index.html",timeout=30000)
    page.wait_for_function("window.KantuLayout && window.KantuDxf && window.KantuStudio")
    def top(): return page.locator("dialog[open]").last
    def button(name): top().get_by_role("button",name=name).tap()
    def more(name):
        page.locator('[data-kd="more"]').tap()
        button(name)
    def fits():
        assert top().evaluate("d=>d.scrollWidth<=d.clientWidth+1 && [...d.querySelectorAll('select,button')].every(e=>e.scrollWidth<=e.clientWidth+1)"),w
    host=source(g(0,"INSERT",2,"A",10,4,20,3,0,"VENDOR",5,"FE",8,"专有"),
        g(0,"SECTION",2,"BLOCKS",0,"BLOCK",2,"A",70,4,1,"old.dxf",10,0,20,0,0,"ENDBLK",0,"ENDSEC"))
    ref=source(g(0,"LINE",8,"标线",10,2,20,1,11,8,21,9))
    page.locator('[data-kt="drawing"]').tap()
    with page.expect_file_chooser() as file: button("打开图纸副本")
    file.value.set_files({"name":"主图.dxf","mimeType":"application/dxf","buffer":host})
    page.locator(".kd-editor").wait_for()
    more("外部参照")
    button("A · 附着")
    with page.expect_file_chooser() as choose: button("选择文件并重连")
    choose.value.set_files({"name":"新图.dxf","mimeType":"application/dxf","buffer":ref})
    fits(); button("重连并保留外链")
    expect(page.locator("dialog[open]")).to_have_count(0)
    status="[KantuDrawing.getDocument().xrefs[0]?.path,KantuDrawing.getDocument().entities.length]"
    assert page.evaluate(status)==["新图.dxf",1]
    assert page.evaluate("KantuDrawing.getDocument().entities[0].points")==[[6,4],[12,12]]
    page.locator('[data-kd="undo"]').tap();assert page.evaluate(status)==["old.dxf",0]
    page.locator('[data-kd="redo"]').tap();assert page.evaluate(status)==["新图.dxf",1]
    more("DXF / DWG 另存")
    for key in ("dwg-r13","dwg-r14","dwg"):
        top().get_by_label("目标格式").select_option(key)
        fits();expect(top()).to_contain_text("VENDOR")
    button("查看转换损失清单");fits()
    with page.expect_download() as download:button("另存完整清单 JSON")
    report=json.loads(download.value.path().read_text())
    assert report["version"]=="2000" and any(item["handle"]=="FE" for item in report["items"]),report
    button("关闭"); top().get_by_label("目标格式").select_option("original")
    with page.expect_download() as saved:button("另存 DXF 副本")
    output=saved.value.path().read_bytes()
    assert b"VENDOR" in output and "新图.dxf".encode() in output
    assert not errors,errors
    print("PASS relink, undo, redo, R13/R14/2000 review, loss report and original DXF",w,h,theme)
    page.close()

if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch()
        try:
            test(browser,375,667,"light")
            test(browser,880,960,"dark")
        finally:
            browser.close()
