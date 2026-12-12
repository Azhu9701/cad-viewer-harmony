#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Exercise the actual staged app. No private sample or cloud connection is required."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from zipfile import ZipFile
import argparse, io, json, math, re, xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[2]
VIEW = ROOT / "entry/src/main/resources/rawfile/viewer"

def fixture():
    rows = [0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",9,"$INSUNITS",70,4,0,"ENDSEC",0,"SECTION",2,"ENTITIES"]
    rows += [0,"LWPOLYLINE",8,"外框",90,4,70,1,10,0,20,0,10,80,20,0,10,80,20,40,10,0,20,40]
    rows += [0,"CIRCLE",8,"开孔",10,10,20,15,40,5,0,"ARC",8,"开孔",10,40,20,18,40,10,50,0,51,90]
    for x,y,title in [(1,60,"编码"),(34,60,"规格"),(1,53,"销轴"),(34,53,"=10+5")]:
        rows += [0,"TEXT",8,"标签",10,x,20,y,40,3,1,title]
    rows += [0,"ENDSEC",0,"EOF"]
    return ("\n".join(str(v) for v in rows)+"\n").encode()

def workbook(path):
    with ZipFile(path) as z:
        assert z.testzip() is None
        root=ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
        assert not list(root.iterfind(".//{*}f"))
        data=[["".join(cell.itertext()) for cell in row] for row in root.findall(".//{*}row")]
    try:
        import openpyxl
    except ImportError:
        return data
    book=openpyxl.load_workbook(path,read_only=True);rows=list(book.active.values);book.close()
    assert len(rows)==len(data) and len(rows[0])==len(data[0]);return data

def run(browser,out,w,h,theme):
    page=browser.new_page(viewport={"width":w,"height":h}, color_scheme=theme, has_touch=True,accept_downloads=True)
    page.set_default_timeout(6500);errs=[];resource_errors=[]
    page.on("pageerror",lambda e:errs.append(str(e)))
    def serve(route):
        from urllib.parse import urlsplit, unquote
        u=urlsplit(route.request.url)
        if u.hostname!="cadviewer.local":return route.abort()
        p=(VIEW/unquote(u.path.lstrip("/"))).resolve()
        if p.is_relative_to(VIEW) and p.is_file():return route.fulfill(path=p)
        if "/studio/" in u.path:resource_errors.append(u.path)
        return route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html");page.wait_for_function("!!window.KantuData")
    def tap(name):page.get_by_role("button",name=name,exact=True).last.click()
    def item(text):page.locator(".kt-sheet[open] .kt-row").filter(has_text=text).last.click()
    def actions():page.locator('[data-kd="more"]').click();item("数据与测量")
    def close_dialogs():page.evaluate("KantuUI.closeAll()")
    def shot(s):page.screenshot(path=out/f"{w}-{theme}-{s}.png")
    def download(button,label):
        with page.expect_download() as job:tap(button)
        dst=out/f"{w}-{label}.xlsx";job.value.save_as(dst);return workbook(dst)
    try:
        page.locator('[data-kt="drawing"]').click();item("新建图纸");page.locator(".kd-editor").wait_for()
        assert page.evaluate("KantuDrawing.getDocument().entities.length") == 0
        page.locator('[data-kd="back"]').click();page.locator(".kd-editor").wait_for(state="detached")
        page.locator('[data-kt="drawing"]').click()
        with page.expect_file_chooser() as choose:item("打开图纸副本")
        choose.value.set_files({"name":"套筒-复核.dxf","mimeType":"application/dxf","buffer":fixture()})
        page.locator(".kd-editor").wait_for();page.wait_for_function("KantuDrawing.getDocument().entities.length === 7")
        shot("editor")
        assert not resource_errors and not errs,(resource_errors,errs)
        actions();item("提取表格");shot("table");cells=download("导出 Excel","table")
        assert cells==[["编码","规格"],["销轴","=10+5"]],cells;close_dialogs()
        actions();item("文字查找");page.get_by_label("查找内容").fill("销轴");page.get_by_label("替换为").fill("定位轴")
        tap("替换全部");tap("替换并返回图纸")
        assert page.evaluate('KantuDrawing.getDocument().entities.some(e=>e.text==="定位轴")')
        page.locator('[data-kd="undo"]').click()
        assert page.evaluate('KantuDrawing.getDocument().entities.some(e=>e.text==="销轴")')
        actions();item("批量测量");shot("stats");data=download("导出汇总","stats");last=data[-1]
        assert abs(float(last[3])-(240+15*math.pi))<1e-6,last
        assert abs(float(last[4])-(3200+25*math.pi))<1e-6,last;close_dialogs()
        actions();item("同步比例")
        with page.expect_download() as event: item("导出到本机")
        scale=json.loads(event.value.path().read_bytes());assert scale["ratio"]==1 and scale["precision"]==2
        scale["precision"]=8;scale["ratio"]=1.25
        with page.expect_file_chooser() as file:item("从本机导入")
        file.value.set_files({"name":"同单位.ktscale","mimeType":"application/octet-stream","buffer":json.dumps(scale).encode()})
        tap("应用到新测量");assert page.evaluate("KantuDrawing.measurementOptions().precision") == 8
        actions();item("同步比例");scale["unit"]="inch"
        with page.expect_file_chooser() as file:item("从本机导入")
        file.value.set_files({"name":"错单位.ktscale","mimeType":"application/octet-stream","buffer":json.dumps(scale).encode()})
        page.locator("#kt-feedback").filter(has_text="单位不一致").wait_for();close_dialogs()
        assert page.evaluate("KantuDrawing.measurementOptions().ratio")==1.25
        page.evaluate("KantuDrawing.measurementOptions({ratio:1,precision:2})")
        result=page.evaluate("""()=>[KantuData.reportMeasure({value:254,unit:'mm'},'in'),
            KantuData.reportMeasure({value:3000000,unit:'mm²'},'m'),KantuData.reportMeasure({value:60,unit:'°'},'ft'),
            KantuData.reportMeasure({value:4,unit:'单位'},'in')]""")
        assert abs(result[0]["value"]-10)<1e-8 and result[0]["unit"]=="in"
        assert [r["value"] for r in result[1:]]==[3,60,4] and result[1]["unit"]=="m²" and result[3]["unit"]=="单位"
        actions();item("视点书签");tap("保存当前视点");tap("改名")
        page.get_by_label("新的视点名称").fill("装配定位");tap("保存名称");close_dialogs()
        formatted=page.evaluate("""()=>{ const f=KantuData.formatReport;return [
          f({value:359.99999999,unit:"°",precision:2},"decimal","dms"),
          f({value:304.8,unit:"mm"},"architect"),f({value:1.375,unit:"in"},"fraction"),
          f({value:0.001,unit:"m"},"scientific"),f({value:12,unit:"m²"},"architect")]; }""")
        assert formatted==["360°0′0.00″","1′ 0″","1 3/8 in","1.00e-3 m","12.00 m²"],formatted
        before=page.evaluate("KantuDrawing.getView()")
        page.evaluate("KantuDrawing.setView({center:[90,91]})"); actions();item("视点书签");item("装配定位")
        assert page.evaluate("KantuDrawing.getView().center")==before["center"]
        assert page.evaluate("KantuDrawing.focus(KantuDrawing.getDocument().entities.find(e=>e.type==='circle').id)")
        actions()
        with page.expect_download() as event:item("导出所选图元")
        cut=out/f"{w}-selection.dxf";event.value.save_as(cut);close_dialogs()
        selection=page.evaluate("b=>KantuDxf.parse(new Uint8Array(b)).entities.map(e=>[e.type,e.layer,e.r])",list(cut.read_bytes()))
        assert selection==[["circle","开孔",5]],selection
        try:
            import ezdxf
        except ImportError:
            pass
        else:
            independent=ezdxf.readfile(cut);entities=list(independent.modelspace())
            assert len(entities)==1 and entities[0].dxftype()=="CIRCLE" and entities[0].dxf.radius==5
        block=[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",0,"ENDSEC",0,"SECTION",2,"BLOCKS",
               0,"BLOCK",2,"销孔",10,0,20,0,0,"CIRCLE",8,"0",10,0,20,0,40,5,0,"ENDBLK",
               0,"ENDSEC",0,"SECTION",2,"ENTITIES",0,"INSERT",8,"孔列",2,"销孔",10,10,20,10,
               0,"INSERT",8,"孔列",2,"销孔",10,50,20,10,0,"ENDSEC",0,"EOF"]
        page.evaluate("raw=>KantuDrawing.replaceDocument(KantuDxf.parse(raw))","\n".join(map(str,block))+"\n")
        actions();item("图块与属性");table=download("导出块统计","blocks")
        assert table==[["块名","实例数"],["销孔","2"]], table;close_dialogs()
        assert page.evaluate("KantuDrawing.getDocument().entities.length") == 2
        print(w,"单圆分图与重复块统计通过",flush=True)
        assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1")
        assert not errs and not resource_errors,(errs,resource_errors)
        print(w,h,theme,"中文、撤销、Excel、总长面积和视点通过",flush=True)
    except Exception:
        shot("error");print("runtime errors",errs,resource_errors,flush=True);raise
    finally:page.close()
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("output",type=Path);out=p.parse_args().output;out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--enable-unsafe-swiftshader"])
        for width,height,color in [(375,812,"light"),(920,680,"dark"),(1280,800,"light")]:run(browser,out,width,height,color)
        browser.close()
