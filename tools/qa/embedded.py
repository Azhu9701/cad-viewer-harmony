# SPDX-License-Identifier: GPL-3.0-or-later
"""Touch and pixel checks through the full viewer, without code or stylesheet injection."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright, expect
from embedded_fixture import make_dxf


def run(browser, root, size, theme, kind, evidence):
    viewer = root.resolve()/"entry/src/main/resources/rawfile/viewer"
    page = browser.new_page(viewport={"width":size[0],"height":size[1]},color_scheme=theme,has_touch=True)
    page.set_default_timeout(6000)
    errors,external=[],[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def route(request):
        url=urlparse(request.request.url)
        if url.hostname!="cadviewer.local":
            if url.scheme in ("https","http"): external.append(url.hostname)
            request.abort();return
        resource=(viewer/unquote(url.path).lstrip("/")).resolve()
        if viewer in resource.parents and resource.is_file():request.fulfill(path=str(resource))
        else:request.abort()
    page.route("**/*",route)
    page.goto("https://cadviewer.local/index.html",timeout=30000)
    page.wait_for_function("window.KantuEmbedded && window.KantuDrawing")
    def panel():return page.locator("dialog[open]").last
    def click(label):panel().get_by_role("button",name=label).tap()
    def menu():
        page.locator('[data-kd="more"]').tap();click("嵌入图片与线型")
        expect(panel()).to_contain_text("1 个嵌入对象")
        assert panel().evaluate("d=>d.scrollWidth<=d.clientWidth+1 && [...d.querySelectorAll('button,select')].every(e=>e.scrollWidth<=e.clientWidth+1)")
    data=make_dxf(kind) if kind!="linked" else make_dxf(payload=b"https://example.invalid/picture.png",mode=1)
    page.locator('[data-kt="drawing"]').tap()
    with page.expect_file_chooser() as files:click("打开图纸副本")
    files.value.set_files({"name":"嵌入预览.dxf","mimeType":"application/dxf","buffer":data})
    page.locator(".kd-editor").wait_for()
    count=page.evaluate("KantuEmbedded.ready(KantuDrawing.getDocument())")
    def pixels():
        page.evaluate("()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))")
        return page.evaluate("""()=>{
          const c=document.querySelector('[data-kantu-surface="drawing"] canvas'),ctx=c.getContext("2d"),v=KantuDrawing.getView();
          const at=(x,y)=>[...ctx.getImageData((c.clientWidth/2+(x-v.center[0])*v.scale)*(c.width/c.clientWidth),
            (c.clientHeight/2+(v.center[1]-y)*v.scale)*(c.height/c.clientHeight),1,1).data];
          return [at(42,46),at(42,14)];
        }""")
    if kind in ("unknown","linked"):
        assert count==0;menu();expect(panel()).to_contain_text("原始记录保留");click("关闭");click("关闭")
    else:
        assert count==1
        red,green=pixels()
        assert red[0]>175 and red[1]<100 and green[1]>130 and green[0]<90,(red,green)
        menu();click("嵌入对象 1")
        expect(panel().locator(".ke-raster")).to_be_visible()
        if evidence:page.screenshot(path=evidence/f"embedded-{kind}-{theme}.png")
        click("关闭");panel().get_by_label("选择图层").select_option("预览");click("隐藏图层")
        expect(page.locator("dialog[open]")).to_have_count(0)
        empty=pixels();assert empty[0]!=red and empty[1]!=green
        page.locator('[data-kd="undo"]').tap();assert pixels()==[red,green]
        menu();panel().get_by_label("选择图层").select_option("虚线");click("本层显示实线")
        pattern="()=>{const d=KantuDrawing.getDocument();return KantuEmbedded.dash(d,d.entities[0],1)}"
        assert page.evaluate(pattern)==[]
        page.locator('[data-kd="undo"]').tap();assert page.evaluate(pattern)==[12,6]
    with page.expect_download() as download:page.locator('[data-kd="save"]').tap()
    assert download.value.path().read_bytes()==data
    assert not errors and not external,(errors,external)
    print("PASS",kind,theme,size,"decoded",count,"external",len(external))
    page.close()


if __name__=="__main__":
    parser=ArgumentParser()
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[2])
    parser.add_argument("--proof",type=Path)
    args=parser.parse_args()
    with sync_playwright() as engine:
        browser=engine.chromium.launch()
        try:
            for i,kind in enumerate(("png","bmp","jpeg","dib","linked","unknown")):
                run(browser,args.root,(880,960) if i%2 else (375,667),"dark" if i%2 else "light",kind,args.proof)
        finally:
            browser.close()
