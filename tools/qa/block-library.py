# SPDX-License-Identifier: GPL-3.0-or-later
"""Run against the integrated viewer. Uses only a synthetic DXF and temporary Chromium storage."""
import io
import math
import os
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

VIEW=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"


def example():
    data=[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",9,"$INSUNITS",70,4,0,"ENDSEC",0,"SECTION",2,"ENTITIES"]
    for y,x,m in [(0,30,1),(8,40,1),(15,10,3)]:
        data += [0,"LINE",8,"管道",62,m,10,0,20,y,11,x,21,y]
    data += [0,"CIRCLE",8,"管道",62,1,10,10,20,21,40,2]
    data += [0,"TEXT",8,"说明",10,0,20,30,40,2,1,"R-009-A",0,"ENDSEC",0,"EOF"]
    return (chr(10).join(map(str,data))+chr(10)).encode()


def dxf_records(payload):
    # Independent check of group codes and entity locations, outside KantuDxf.
    data=payload.decode("utf-8").splitlines()
    rows=[]
    for group,value in zip(data[::2],data[1::2]):
        if int(group)==0:
            rows.append({0:value})
        elif rows:
            rows[-1][int(group)]=value
    return rows


def workbook(data):
    with ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() is None
        sheet=ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
        assert not list(sheet.iterfind(".//{*}f"))
        return [["".join(c.itertext()) for c in row] for row in sheet.findall(".//{*}row")]


def screen(browser,width,height,mode):
    page=browser.new_page(viewport={"width":width,"height":height},has_touch=True,accept_downloads=True,color_scheme=mode)
    page.set_default_timeout(5000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def serve(route):
        url=urlsplit(route.request.url)
        if url.hostname!="cadviewer.local":
            return route.abort()
        path=(VIEW/unquote(url.path.lstrip("/"))).resolve()
        if path.is_relative_to(VIEW) and path.is_file():
            return route.fulfill(path=path)
        if "/studio/" in url.path:
            errors.append("404 "+url.path)
        return route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html")
    page.wait_for_function("!!window.KantuBlocks")
    def shot(tag):
        if os.getenv("KANTU_BLOCK_QA_SCREENSHOTS"):
            page.screenshot(path=str(Path(os.environ["KANTU_BLOCK_QA_SCREENSHOTS"])/f"{width}-{mode}-{tag}.png"))
    def dialog(): return page.locator("dialog[open]").last
    def button(name): dialog().get_by_role("button",name=name,exact=True).click()
    def item(title): dialog().get_by_text(title,exact=True).first.click()
    def fill(label,value): dialog().get_by_label(label,exact=True).fill(str(value))
    def check_width():
        assert dialog().evaluate("d=>d.scrollWidth<=d.clientWidth+1 && d.querySelector('.kt-body').scrollWidth<=d.clientWidth+1"),width
    def focus(ids):
        assert page.evaluate("idx=>KantuDrawing.focus(idx.map(i=>KantuDrawing.getDocument().entities[i]))",ids)
    def more(name):
        page.locator('[data-kd="more"]').click()
        item("图块库与批量工具")
        check_width();item(name)
    def close(): page.evaluate("KantuUI.closeAll()")
    def undo(): page.locator('[data-kd="undo"]').click()
    def count(): return page.evaluate("KantuDrawing.getDocument().inserts.length")
    def home(): page.locator('#kt-launch [data-kt="drawing"]').tap()
    def ui(): return page.evaluate("KantuDrawing.getDocument().entities.map(e=>e.text).filter(Boolean)")
    home()
    with page.expect_file_chooser() as ct: item("打开图纸副本")
    ct.value.set_files({"name":"公开测试.dxf","mimeType":"application/dxf","buffer":example()})
    page.locator(".kd-editor").wait_for()
    assert ui()==["R-009-A"]
    more("创建图块")
    expect(page.locator("#kt-feedback")).to_contain_text("先选择")
    close();focus([0,1]);more("创建图块")
    fill("新块名称","支架");fill("基点 X",0);fill("基点 Y",0);button("原位成块")
    assert count()==1
    assert page.evaluate("KantuDrawing.getDocument().entities.length")==5
    more("当前图纸的图块");button("存入图库");button("确认入库")
    close();undo();assert count()==0
    focus([0]);more("按条件批量测线")
    dialog().get_by_label("颜色相同").check();dialog().get_by_label("类型相同").check()
    expect(dialog().locator(".kbl-summary")).to_contain_text("70.00")
    check_width();shot("measure")
    with page.expect_download() as excel: button("导出 Excel")
    rows=workbook(excel.value.path().read_bytes());assert len(rows)==4 and float(rows[-1][5])==70,rows
    button("图上框选");area=page.locator(".kbl-area").bounding_box()
    page.mouse.move(area["x"]+12,area["y"]+12);page.mouse.down()
    page.mouse.move(area["x"]+area["width"]-12,area["y"]+area["height"]-12);page.mouse.up()
    button("采用位置");expect(dialog().locator(".kbl-hint")).to_contain_text("窗口")
    button("恢复全图");button("标注总长");button("写入图纸");assert "70.00" in ui()[-1];undo()
    focus([4]);more("文字递增");fill("生成数量",3);check_width();button("添加递增文字")
    assert ui()[-3:]==["R-010-A","R-011-A","R-012-A"];undo()
    focus([0,1]);more("自动编号");fill("编号前缀","支-");fill("最少位数",3);button("生成编号")
    assert ui()[-2:]==["支-001","支-002"];undo()
    page.evaluate("()=>{const e=KantuDrawing.getDocument().entities;KantuBlocks.numberSelection([[e[0].id,e[1].id],[e[2].id,e[3].id]])}")
    button("生成编号");assert ui()[-2:]==["01","02"];undo()
    more("常用词");fill("新增词句","焊接处复核");button("保存词句");button("编辑");fill("编辑词句","安装后复核");button("应用修改")
    button("插入文字");button("图上取点")
    area=page.locator(".kbl-area").bounding_box();page.touchscreen.tap(area["x"]+area["width"]*.4,area["y"]+area["height"]*.45)
    button("采用位置");button("确定放置");assert ui()[-1]=="安装后复核";undo()
    page.reload();page.wait_for_function("!!window.KantuBlocks");home();item("新建图纸")
    more("本机图库");expect(dialog()).to_contain_text("支架")
    with page.expect_download() as capture:button("导出块 DXF")
    payload=capture.value.path().read_bytes();records=dxf_records(payload)
    for k in ["BLOCK","ENDBLK","INSERT"]: assert any(r[0]==k for r in records),k
    assert next(r for r in records if r[0]=="INSERT")[2]=="支架"
    button("预览并插入");fill("插入点 X",100);fill("插入点 Y",80);fill("插入比例",2);fill("旋转角度（°）",90);check_width();shot("insert")
    button("确认插入");assert count()==1
    p=page.evaluate("KantuDrawing.getDocument().entities[0].points")
    assert math.dist(p[0],[100,80])<1e-6 and math.dist(p[1],[100,140])<1e-6,p
    more("本机图库");button("预览并插入");button("确认插入")
    expect(page.locator("#kt-feedback")).to_contain_text("同名块")
    dialog().get_by_label("复用当前图纸的同名定义").check();button("确认插入");assert count()==2
    with page.expect_download() as saved: page.locator('[data-kd="save"]').click()
    dxf=saved.value.path().read_bytes();references=[r for r in dxf_records(dxf) if r[0]=="INSERT"]
    assert len(references)==2 and float(references[0][50])==90 and float(references[0][41])==2
    assert page.evaluate("b=>KantuDxf.parse(new Uint8Array(b)).inserts.length",list(dxf))==2
    undo();assert count()==1
    with page.expect_file_chooser() as other:more("从文件导入图块")
    other.value.set_files({"name":"外来图块.dxf","buffer":payload,"mimeType":"application/dxf"})
    expect(dialog()).to_contain_text("支架");button("预览并插入");fill("插入块名","第二块");button("确认插入");assert count()==2
    more("常用词");expect(dialog()).to_contain_text("安装后复核")
    button("移除");button("取消");expect(dialog()).to_contain_text("安装后复核")
    button("移除");button("确认移除");expect(dialog()).not_to_contain_text("安装后复核")
    assert not errors,errors;print(width,height,mode,"PASS blocks, duplicate protection, cross-file storage, insert/reload, words, numbering, measure Excel, undo",flush=True);page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch()
        try:
            screen(browser,375,734,"dark")
            screen(browser,890,968,"light")
        finally:
            browser.close()
