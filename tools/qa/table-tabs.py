#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Check the complete application entry against generated public fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,base64,json,struct,io,zipfile
from urllib.parse import urlsplit,unquote
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
VIEW=ROOT/"entry/src/main/resources/rawfile/viewer"
def page_at(browser,viewport,scheme):
    page=browser.new_page(viewport=viewport,color_scheme=scheme,has_touch=True,accept_downloads=True)
    errors=[]; requests=[]; page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    def respond(route):
        u=urlsplit(route.request.url)
        if u.scheme in ("blob","data"):return route.continue_()
        if u.netloc!="cadviewer.local":requests.append(u.netloc);return route.abort()
        p=(VIEW/unquote(u.path.lstrip("/"))).resolve()
        if p.is_relative_to(VIEW) and p.is_file():return route.fulfill(path=p)
        if "/studio/" in u.path: errors.append("missing "+u.path)
        return route.fulfill(status=404)
    page.route("**/*",respond)
    page.goto("https://cadviewer.local/index.html",wait_until="load")
    page.wait_for_function("!!(window.KantuStudio && window.KantuScene && window.KantuTable && window.KantuTabs)")
    return page,errors,requests
from openpyxl import Workbook,load_workbook
def craft(title):
    wb=Workbook();sheet=wb.active;sheet.title="规格";sheet.merge_cells("A1:C1");sheet["A1"]=title
    sheet.append(["编号",None,"孔径"]);sheet.append(["P-1","测试","10"]);sheet["C3"]="=10+5";sheet["C3"].data_type="s"
    stream=io.BytesIO();wb.save(stream);return {"name":"测件.xlsx","mimeType":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","buffer":stream.getvalue()}
def run(browser,out,width,height,theme):
    page,errors,requests=page_at(browser,{"width":width,"height":height},theme)
    def tap(label):page.get_by_role("button",name=label,exact=True).last.click()
    def item(label):page.locator(".kt-sheet[open] .kt-row").filter(has_text=label).last.click()
    def action(label):page.locator('[data-kd="more"]').click();item(label)
    def dialogs():page.evaluate("KantuUI.closeAll()")
    page.locator('[data-kt="drawing"]').click();item("新建图纸")
    page.wait_for_selector(".kd-editor")
    action("坐标与精确绘图")
    page.get_by_label("指令，换行可一次绘制多组").fill("L 0,0 @30,0 @20<90\nPOL 0,0 6 5\nEL 15,8 5 2")
    tap("预览坐标");tap("绘制并定位")
    assert page.evaluate("KantuDrawing.getDocument().entities.length")==4
    action("坐标与精确绘图")
    with page.expect_download() as download:tap("导出选区坐标")
    book=out/f"{width}-points.xlsx";download.value.save_as(book);rows=list(load_workbook(book).active.values)
    assert len(rows)==12 and tuple(rows[4][3:5])==(30,20),rows
    dialogs();page.locator('[data-kd="undo"]').click()
    assert page.evaluate("KantuDrawing.getDocument().entities.length")==0
    page.evaluate("KantuDrawing.addEntities([1,2].map(x=>({type:'text',height:3,text:'校对',points:[[x,8]]})))")
    action("数据与测量");item("文字查找")
    page.get_by_label("查找内容").fill("校对");page.get_by_label("替换为").fill("已核")
    tap("逐条选择");page.locator(".kt-sheet[open] input[type=checkbox]").last.check();tap("应用已选替换（1）")
    assert page.evaluate("KantuDrawing.getDocument().entities.map(e=>e.text)")==["校对","已核"]
    for i in range(2):page.locator('[data-kd="undo"]').click()
    assert page.evaluate("KantuDrawing.getDocument().entities.length")==0
    print(width,"精确坐标、回读及选择性替换完成",flush=True)
    def wbook(label,title):
        action("Excel 表格管理")
        with page.expect_file_chooser() as req:item(label)
        req.value.set_files(craft(title))
        page.get_by_text(title,exact=True).last.wait_for()
        assert page.evaluate("[...document.querySelectorAll('.kt-sheet[open]')].every(d=>d.scrollWidth<=d.clientWidth+1)")
    wbook("插入 Excel 表","轴承孔尺寸")
    page.screenshot(path=out/f"{width}-insert.png");tap("确认插入")
    assert page.evaluate("KantuDrawing.isDirty()")
    action("数据与测量");item("提取表格")
    assert "1 处合并" in page.locator(".kt-sheet[open]").last.inner_text()
    with page.expect_download() as job:tap("导出 Excel")
    file=out/f"{width}-table.xlsx";job.value.save_as(file);s=load_workbook(file).active
    assert str(s.merged_cells)=="A1:C1" and s["A1"].value=="轴承孔尺寸" and s["B2"].value in [None,""] and s["C3"].value=="=10+5" and s["C3"].data_type!="f"
    dialogs();wbook("刷新 · 测件.xlsx","修改版本")
    tap("替换所选表格");assert page.evaluate("KantuDrawing.getDocument().entities.some(e=>e.text==='修改版本')")
    page.locator('[data-kd="undo"]').click();assert page.evaluate("KantuDrawing.getDocument().entities.some(e=>e.text==='轴承孔尺寸')")
    action("Excel 表格管理");item("刷新全部关联表")
    with page.expect_file_chooser() as req:item("测件.xlsx")
    req.value.set_files({"name":"bad.xlsx","mimeType":"application/zip","buffer":b"not a workbook"})
    page.wait_for_function("document.getElementById('kt-feedback')!=null")
    assert page.get_by_role("button",name="一次刷新全部").is_disabled()
    assert page.evaluate("KantuDrawing.getDocument().entities.some(e=>e.text==='轴承孔尺寸')")
    with page.expect_file_chooser() as req:item("测件.xlsx")
    req.value.set_files(craft("整批更新"));tap("一次刷新全部")
    assert page.evaluate("KantuDrawing.getDocument().entities.some(e=>e.text==='整批更新')")
    page.locator('[data-kd="undo"]').click();assert page.evaluate("KantuDrawing.getDocument().entities.some(e=>e.text==='轴承孔尺寸')")
    page.evaluate("KantuDrawing.addEntities([{type:'circle',points:[[10,15]],r:5}]);KantuFiles.remember({name:'原件一.dxf',bytes:new Uint8Array([1])})")
    action("多图切换");tap("复制选中图元");tap("新建空图")
    assert not page.evaluate("KantuDrawing.isDirty()") and page.evaluate("KantuFiles.current()===null")
    page.evaluate("KantuDrawing.replaceDocument({...KantuDrawing.getDocument(),unit:'in'})")
    action("多图切换");tap("粘贴");tap("粘贴并定位")
    assert abs(page.evaluate("KantuDrawing.getDocument().entities[0].r")-5/25.4)<1e-9
    page.evaluate("KantuDrawing.replaceDocument({...KantuDrawing.getDocument(),layers:KantuDrawing.getDocument().layers.map(l=>({...l,locked:true}))})")
    assert page.evaluate("()=>{try{KantuTabs.paste(2,0,0);return false}catch(e){return /锁定/.test(String(e))&&KantuDrawing.getDocument().entities.length===1;}}")
    action("多图切换");page.screenshot(path=out/f"{width}-tabs.png");item("未命名.dxf #1")
    assert page.evaluate("KantuFiles.current().name") == "原件一.dxf"
    assert page.evaluate("KantuDrawing.getDocument().entities.find(e=>e.type==='circle').r") == 5
    page.locator('[data-kd="undo"]').click()
    assert not page.evaluate("KantuDrawing.getDocument().entities.some(e=>e.type==='circle')")
    action("多图切换");tap("多图预览")
    assert page.locator(".kt-board canvas").count()==2
    for mode in ["上下","层叠","并排"]:
        tap(mode);assert page.locator(".kt-board canvas").count()==2
    dialogs();action("多图切换");tap("关闭全部")
    assert "尚未另存" in page.locator(".kt-sheet[open]").last.inner_text();dialogs()
    assert page.evaluate("KantuTabs.list().length")==1
    assert not errors and not requests,(errors,requests);page.close();print(width,theme,"Excel 合并/空白/非公式/刷新撤销、同名多图与跨单位粘贴通过",flush=True)
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--output",type=Path,required=True);args=parser.parse_args();args.output.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        for w,h,t in [(360,740,"light"),(920,680,"dark"),(1280,800,"light")]:run(browser,args.output,w,h,t)
        browser.close()
