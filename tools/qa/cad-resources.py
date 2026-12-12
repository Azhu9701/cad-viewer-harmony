# SPDX-License-Identifier: GPL-3.0-or-later
"""Exercise the complete viewer with touch input. No app-script injection or native mock."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright, expect

PAT = b"*GRID,Orthogonal lines\n0,0,0,0,8\n90,0,0,0,8\n"
LIN = "*AXIS,中心线\r\nA,8,-2,0,-2\r\n*SHAPE,not supported\r\nA,1,-2,[text],-1\r\n".encode()


def test(browser, viewer, width, height, scheme, proof):
    page = browser.new_page(viewport={"width":width,"height":height},has_touch=True,color_scheme=scheme,accept_downloads=True)
    errors=[]
    page.set_default_timeout(6000)
    page.on("pageerror", lambda e:errors.append(str(e)))
    def local(route):
        url=urlparse(route.request.url)
        path=(viewer/unquote(url.path).lstrip("/")).resolve()
        if url.hostname=="cadviewer.local" and viewer in path.parents and path.is_file():
            route.fulfill(path=str(path))
        else:
            route.abort()
    page.route("**/*",local)
    def start():
        page.goto("https://cadviewer.local/index.html",timeout=30000)
        page.wait_for_function("window.KantuResources && window.KantuDrawing && window.KantuStudio")
        page.locator('[data-kt="drawing"]').tap()
    def top():return page.locator("dialog[open]").last
    def click(label):top().get_by_role("button",name=label).tap()
    def pick(label,name,source):
        with page.expect_file_chooser() as chooser:click(label)
        chooser.value.set_files({"name":name,"mimeType":"application/octet-stream","buffer":source})
    def more():
        page.locator('[data-kd="more"]').tap()
        click("CAD 资源库")
    def fits():
        assert top().evaluate("s=>s.scrollWidth<=s.clientWidth+1 && [...s.querySelectorAll('button,select')].every(e=>e.scrollWidth<=e.clientWidth+1)"),width
    def sample():
        expect(top().locator(".kcr-sample")).to_be_visible()
        assert top().locator(".kcr-sample").evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((a,j)=>j%4===3&&a>50).length")>500
    def save():
        with page.expect_download() as dl:page.locator('[data-kd="save"]').tap()
        return dl.value.path().read_bytes()
    start();click("CAD 资源库")
    pick("导入 PAT 填充","patterns.pat",PAT);click("GRID");sample();fits()
    with page.expect_download() as example:click("另存图案示例 DXF")
    original=example.value.path().read_bytes()
    assert b"AcDbHatch" in original and b"GRID" in original
    start();pick("打开图纸副本","sample.dxf",original)
    page.locator(".kd-editor").wait_for()
    page.wait_for_function("KantuDrawing.getDocument().hatches.length===1")
    more();pick("导入 LIN 线型","lines.lin",LIN)
    expect(top()).to_contain_text("跳过 1 项");click("AXIS");sample();fits()
    click("导入并应用")
    expect(page.locator("dialog[open]")).to_have_count(0)
    line="KantuDrawing.getDocument().layers[0].lineType"
    assert page.evaluate(line)=="AXIS"
    page.locator('[data-kd="undo"]').tap();assert page.evaluate(line)!="AXIS"
    page.locator('[data-kd="redo"]').tap();assert page.evaluate(line)=="AXIS"
    more();pick("导入 PAT 填充","patterns.pat",PAT);click("GRID")
    top().get_by_label("目标边界").select_option("1")
    top().get_by_label("图案比例").fill("2")
    top().get_by_label("旋转角度").fill("15")
    sample();fits()
    if proof:page.screenshot(path=str(proof/f"resources-{width}.png"))
    click("应用填充图案")
    expect(page.locator("dialog[open]")).to_have_count(0)
    hatch="KantuDrawing.getDocument().hatches.map(h=>[h.pattern,h.patternScale,h.patternAngle,h.area])"
    assert page.evaluate(hatch)==[["GRID",2,15,6000]]
    page.locator('[data-kd="undo"]').tap();assert page.evaluate(hatch)==[["GRID",1,0,6000]]
    page.locator('[data-kd="redo"]').tap();assert page.evaluate(hatch)==[["GRID",2,15,6000]]
    page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    count=page.evaluate("""()=>{
      const c=document.querySelector('.kd-editor canvas'),v=KantuDrawing.getView(),k=c.width/c.clientWidth;
      const w=Math.floor(69*v.scale*k),h=Math.floor(42*v.scale*k);
      const pixels=c.getContext("2d").getImageData((c.width-w)/2,(c.height-h)/2,w,h).data;
      let n=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>100)n++;return n;
    }""")
    assert count>100,count
    saved=save();assert b"AXIS" in saved and b"GRID" in saved
    start();pick("打开图纸副本","roundtrip.dxf",saved)
    page.locator(".kd-editor").wait_for()
    assert page.evaluate(hatch)==[["GRID",2,15,6000]] and page.evaluate(line)=="AXIS"
    more();pick("打开 DWT 模板","invalid.dwt",b"bad template")
    expect(page.get_by_text("文件未通过完整 DWG 签名检查",exact=False).last).to_be_visible()
    assert page.evaluate(hatch)==[["GRID",2,15,6000]] and not errors,errors
    print("PASS",width,height,scheme,"pattern pixels",count,"bytes",len(saved))
    page.close()


if __name__=="__main__":
    parser=ArgumentParser()
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[2])
    parser.add_argument("--proof",type=Path)
    args=parser.parse_args()
    view=args.root.resolve()/"entry/src/main/resources/rawfile/viewer"
    with sync_playwright() as tools:
        browser=tools.chromium.launch()
        try:
            test(browser,view,375,667,"light",args.proof)
            test(browser,view,880,960,"dark",args.proof)
        finally:
            browser.close()
