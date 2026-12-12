# SPDX-License-Identifier: GPL-3.0-or-later
"""Integrated, offline library UI and native transfer simulation. No user files or accounts."""
from pathlib import Path
import base64
import hashlib
import io
import os
import runpy
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED
from playwright.sync_api import sync_playwright, expect


ROOT=Path(__file__).resolve().parents[2]
VIEW=ROOT/"entry/src/main/resources/rawfile/viewer"
DXF=(chr(10).join(map(str,[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",0,"ENDSEC",0,"SECTION",2,"ENTITIES",0,"LINE",8,0,10,1,20,2,11,4,21,6,0,"ENDSEC",0,"EOF"]))+chr(10)).encode()
PNG=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRmgAAAAASUVORK5CYII=")
NATIVE="""
(()=>{
  window.batchMode="good";window.batchReads=0;let current=0,cursor=0;
  window.Harmony={
    studioRequest(id,action,payload){
      const reply=(name,size)=>queueMicrotask(()=>window.KantuFiles.receive(id,name,size,""));
      if(action==="source"){current=1;cursor=0;reply("浏览器副本.dxf",window.batchFiles[0].bytes.length);return;}
      if(action==="batch"){current=0;reply(batchMode==="cancel"?"":"files",batchMode==="many"?129:2);return;}
      if(action==="batch-item"){cursor=0;const item=window.batchFiles[current++];reply(item.name,batchMode==="large"?134217729:item.bytes.length);return;}
      throw Error("Unexpected bridge request "+action);
    },
    studioChunk(id,action){
      if(action==="close")return "";
      if(action==="read"){window.batchReads++;const f=window.batchFiles[current-1],data=f.bytes.slice(cursor,cursor+18);cursor+=data.length;return btoa(String.fromCharCode(...data));}
      return "";
    },
    studioVisible(){},
  };
})();
"""


def zipped(items):
    data=io.BytesIO()
    with ZipFile(data,"w",compression=ZIP_DEFLATED) as z:
        for path,value in items.items():
            z.writestr(path,value)
    return data.getvalue()


def file(name,data):
    return {"name":name,"buffer":data,"mimeType":"application/octet-stream"}


def test(browser,w,h,theme,native=False):
    page=browser.new_page(viewport={"width":w,"height":h},color_scheme=theme,has_touch=True,accept_downloads=True)
    page.set_default_timeout(6000);errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)[:220]))
    def route_local(route):
        url=urlsplit(route.request.url)
        if url.hostname!="cadviewer.local":
            return route.abort()
        path=(VIEW/unquote(url.path.lstrip("/"))).resolve()
        if path.is_relative_to(VIEW) and path.is_file():
            return route.fulfill(path=path)
        if "/studio/" in url.path:
            errors.append("404 "+url.path)
        return route.fulfill(status=404)
    page.route("**/*",route_local)
    if native: page.add_init_script(NATIVE)
    def load():
        page.goto("https://cadviewer.local/index.html")
        page.wait_for_function("!!window.KantuLibrary && !!window.KantuStudio")
    def shot(label):
        if os.getenv("KANTU_LIBRARY_PROOF"):
            page.screenshot(path=str(Path(os.environ["KANTU_LIBRARY_PROOF"])/f"library-{w}-{theme}-{label}.png"))
    def dialog():return page.locator("dialog[open]").last
    def action(name):dialog().get_by_role("button",name=name,exact=True).last.click()
    def field(name,value):dialog().get_by_label(name,exact=True).fill(value)
    def menu(name):dialog().get_by_text(name,exact=True).first.click()
    def home():
        page.locator('#kt-launch [data-kt="tools"]').click();menu("本机资料库")
        expect(dialog().get_by_text("批量导入",exact=True)).to_be_visible()
    def card(name):return dialog().locator(".kl-item").filter(has_text=name).first
    def click(name,op):card(name).get_by_role("button",name=op,exact=True).click()
    def tally(n):expect(dialog().locator(".kl-list .kl-item")).to_have_count(n)
    def check_width():
        assert dialog().evaluate("d=>d.scrollWidth<=d.clientWidth+1&&d.querySelector('.kt-body').scrollWidth<=d.clientWidth+1"),w
    def upload(op,files):
        with page.expect_file_chooser() as choose: action(op)
        choose.value.set_files(files)
    def listing():return page.evaluate("KantuLibrary.list()")
    def close():page.evaluate("KantuUI.closeAll()")
    def records():return [{"name":n,"bytes":list(b)} for n,b in [("图纸.dxf",DXF),("照片.png",PNG)]]
    load();home();assert listing()==[];check_width()
    if native:
        page.evaluate("items=>window.batchFiles=items",records())
        for mode in ("cancel","many","large"):
            page.evaluate("arg=>window.batchMode=arg",mode);action("批量导入")
            if mode!="cancel":expect(page.locator("#kt-feedback")).to_contain_text("超过")
            assert listing()==[]
        page.evaluate("window.batchMode='good'");action("批量导入");action("确认导入");tally(2)
        assert page.evaluate("window.batchReads")>2
        assert page.evaluate("async()=>{const a=await KantuLibrary.list();return Promise.all(a.map(async r=>(await KantuLibrary.getFile(r.id)).bytes.length))}").count(len(DXF))==1
        page.evaluate("KantuFiles.selected('浏览器副本.dxf')")
        assert len(listing())==2
        action("导入当前副本");expect(dialog()).to_contain_text("浏览器副本.dxf");assert len(listing())==2
        action("确认导入");tally(3)
        assert page.evaluate("async()=>{const r=(await KantuLibrary.list()).find(r=>r.name==='浏览器副本.dxf');return Array.from((await KantuLibrary.getFile(r.id)).bytes)}")==list(DXF)
        assert not errors, errors;print("PASS simulated Harmony pickMany and explicit Explorer source: cancel, caps, chunked copy",flush=True);page.close();return
    # A compressed branch and a direct member; no local extraction, and no user fixture.
    photoName="现场-复核照片.png"
    outer=zipped({"图纸/工程.zip":zipped({"楼层/工位.dxf":DXF,"照片.png":PNG}),"单张.dxf":DXF})
    inputs=[file("轴套.dxf",DXF),file(photoName,PNG),file("设计档.zip",outer)]
    upload("批量导入",inputs);field("来源","微信");field("标签","装配，A区");check_width();action("确认导入");tally(3)
    shot("list");check_width();assert all(r["source"]=="微信" and r["tags"]==["装配","A区"] for r in listing())
    dialog().locator('[data-kl-section="recent"]').click();tally(0)
    dialog().locator('[data-kl-section="all"]').click();click(photoName,"收藏")
    expect(card(photoName).get_by_text("取消收藏",exact=True)).to_be_visible()
    dialog().locator('[data-kl-section="favorites"]').click();tally(1);click(photoName,"打开")
    page.wait_for_function("document.querySelector('.kl-image')?.naturalWidth===1")
    action("关闭");dialog().locator('[data-kl-section="recent"]').click();tally(1)
    dialog().locator('[data-kl-section="all"]').click();field("搜索名称、来源或标签","A区");tally(3)
    field("搜索名称、来源或标签","轴套");tally(1);click("轴套","详情");field("显示名称","设计图 01");field("来源","邮件");action("保存信息")
    field("搜索名称、来源或标签","");tally(3);dialog().get_by_label("来源筛选").select_option("邮件");tally(1)
    expect(card("设计图 01")).to_be_visible();dialog().get_by_label("来源筛选").select_option("");tally(3)
    action("全选");action("编辑标签");field("追加标签","待修");action("应用到所选");expect(dialog().locator(".kl-tags").first).to_contain_text("待修")
    action("全选");action("移至回收站");tally(0);dialog().locator('[data-kl-section="trash"]').click();tally(3)
    action("全选");action("批量恢复");tally(0);dialog().locator('[data-kl-section="all"]').click();tally(3)
    click("设计档.zip","进入目录");menu("图纸");menu("工程.zip");check_width();shot("nested")
    expect(card("照片.png")).to_contain_text(f"{len(PNG)} B")
    action("导入本目录");action("确认导入");menu("楼层");click("工位.dxf","打开")
    page.locator(".kd-editor").wait_for();assert page.evaluate("KantuDrawing.getDocument().entities.length")==1
    assert len(listing())==5
    page.evaluate("KantuDrawing.addEntities([{type:'line',layer:'0',points:[[0,0],[4,3]]}])")
    page.locator('[data-kd="more"]').click();menu("导入当前副本");action("确认导入")
    page.wait_for_function("async()=> (await KantuLibrary.list()).length===6")
    assert page.evaluate("async()=>{const r=(await KantuLibrary.list()).find(x=>x.source.includes('快照'));return KantuDxf.parse((await KantuLibrary.getFile(r.id)).bytes).entities.length}")==2
    load();home();tally(6)
    click("设计图 01","详情")
    with page.expect_download() as down:action("另存副本")
    assert down.value.path().read_bytes()==DXF
    action("移至回收站");dialog().locator('[data-kl-section="trash"]').click();tally(1);click("设计图 01","永久移除");action("取消");tally(1)
    click("设计图 01","永久移除");action("确认移除副本");tally(0);assert len(listing())==5
    close();assert not errors,errors
    page.evaluate("b=>KantuFiles.remember({name:'当前.png',bytes:new Uint8Array(b)})",list(PNG));assert len(listing())==5
    home();action("导入当前副本");expect(dialog()).to_contain_text("当前.png");action("确认导入");tally(6)
    upload("批量导入",[file("整批取消.png",PNG),file("越界.zip",zipped({"../越界.dxf":DXF}))]);action("确认导入")
    expect(page.locator("#kt-feedback")).to_contain_text("不安全");assert len(listing())==6;action("关闭")
    with page.expect_file_chooser() as arc:action("浏览压缩包")
    rar=runpy.run_path(str(ROOT/"tools/qa/library-convert.py"))["rar4"](name=b"sample.dxf",data=DXF)
    arc.value.set_files(file("样件.rar",rar));expect(dialog()).to_contain_text("sample.dxf");action("关闭");assert len(listing())==6
    model=VIEW/"assets/review/pin.step";original=hashlib.sha256(model.read_bytes()).digest()
    upload("批量导入",str(model));action("确认导入");tally(7);click("pin.step","打开")
    page.wait_for_function("window.KantuScene?.model?.children.length>0 && KantuFiles.current()?.name==='pin.step'",timeout=20000)
    assert any(r["name"]=="pin.step" and r["opened"] for r in listing())
    page.evaluate("KantuStudio.menu()") ;menu("本机资料库");click("pin.step","详情");action("移至回收站")
    dialog().locator('[data-kl-section="trash"]').click();click("pin.step","恢复");tally(0)
    dialog().locator('[data-kl-section="all"]').click();click("pin.step","详情");action("移至回收站")
    dialog().locator('[data-kl-section="trash"]').click();click("pin.step","永久移除");action("确认移除副本");tally(0)
    assert hashlib.sha256(model.read_bytes()).digest()==original and not errors,errors
    print("PASS",w,h,theme,"browser batch, archive tree, read DXF/STEP/PNG/RAR, explicit current copies, recovery, source hash, rollback",flush=True);page.close()


if __name__=="__main__":
    with sync_playwright() as engine:
        browser=engine.chromium.launch()
        try:
            test(browser,375,734,"dark")
            test(browser,890,968,"light")
            test(browser,375,734,"light",True)
        finally:
            browser.close()
