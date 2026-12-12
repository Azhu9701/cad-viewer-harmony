# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline real-editor integration test. Python Playwright with Chromium, fake microphone."""
import base64
import io
import json
import wave
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

STUDIO = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer/linked/studio"
HTML = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<style>body{margin:0;background:var(--bg);font-family:sans-serif}
body{--bg:#f5f7fb;--panel:#fff;--text:#172039;--line:#ccd2da;--muted:#596675;--accent:#2054ed;--primary:#2054ed;--on-primary:white;--selected:#e7edff}
body.dark{--bg:#0a1020;--text:#f2f4ff;--panel:#182334;--line:#425369;--muted:#cad5e6;--accent:#8fb8ff;--selected:#233e7b}</style><body></body></html>"""


def setup(browser, errors):
    page = browser.new_page(viewport={"width": 1280, "height": 760}, has_touch=True)
    page.set_default_timeout(4500)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("requestfailed", lambda req: errors.append(req.url[:48]))
    page.route("https://cadviewer.local/**", lambda route: route.fulfill(body=HTML, content_type="text/html"))
    page.goto("https://cadviewer.local/")
    for css in ("studio", "drawing", "markup"):
        page.add_style_tag(path=str(STUDIO / (css + ".css")))
    for js in ("files", "studio", "dxf", "drawing", "markup"):
        page.add_script_tag(path=str(STUDIO / (js + ".js")))
    return page


def launch(page, name):
    page.evaluate("""name=>{const doc=KantuDxf.create();
      doc.entities.push({type:"line",id:"base",points:[[0,0],[200,100]],layer:"0"},
          {type:"circle",id:"ref",points:[[100,50]],r:25,layer:"0"});
      KantuStudio.openDocument(doc,name);KantuStudio.more2d(); }""", name)
    page.get_by_role("button",name="图纸批注").click()
    expect(page.get_by_label("批注画布")).to_be_visible()


def click(page, text):
    page.locator(".km-ui").get_by_role("button", name=text, exact=True).click()


def draw(page, tool, f, g=None, note=None):
    if tool:
        click(page, tool)
    canvas = page.get_by_label("批注画布")
    box = canvas.bounding_box()
    px, py = box["x"]+box["width"]*f[0], box["y"]+box["height"]*f[1]
    if g:
        page.mouse.move(px, py)
        page.mouse.down()
        page.mouse.move(box["x"]+box["width"]*g[0], box["y"]+box["height"]*g[1], steps=9)
        page.mouse.up()
    else:
        page.touchscreen.tap(px, py)
    if note:
        page.get_by_label("批注内容").fill(note)
        page.get_by_role("button", name="放置批注").click()


def upload(page, label, name, mime, data, f):
    with page.expect_file_chooser() as chooser:
        click(page, label)
    chooser.value.set_files({"name":name,"mimeType":mime,"buffer":data})
    expect(page.locator(".km-status")).to_contain_text("点图放置")
    draw(page, None, f)


def verify(browser):
    errors=[]
    page=setup(browser, errors)
    launch(page, "工程项目用于现场安全评审长文件名样件装配图.dxf")
    for w,h,dark in [(375,667,True),(320,580,False),(820,1024,True),(760,360,False),(1280,760,False)]:
        page.set_viewport_size({"width":w,"height":h})
        page.evaluate("d=>document.body.classList.toggle('dark',d)",dark)
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        result=page.evaluate("""()=>{const root=document.querySelector(".km-ui"), c=root.querySelector("canvas");
          return [root.scrollWidth<=root.clientWidth,c.clientHeight>100,c.width===c.clientWidth,
            [...root.querySelectorAll("button")].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent),
            getComputedStyle(root).backgroundColor]}""")
        assert all(result[:3]) and not result[3], (w,h,result)
        assert result[-1]==("rgb(24, 35, 52)" if dark else "rgb(255, 255, 255)"),result
    page.keyboard.press("Tab")
    assert page.evaluate("document.activeElement.closest('.km-ui') !== null")
    draw(page,"文字",(.3,.2),note="门洞宽复核")
    draw(page,"编号",(.38,.21))
    draw(page,None,(.41,.21))
    for i,tool in enumerate(["箭头","引线","云线","矩形","椭圆","画笔"]):
        x=.09+i*.14
        draw(page,tool,(x,.4),(x+.09,.6),"调整高度" if tool=="引线" else None)
    expect(page.locator(".km-status")).to_contain_text("9/9")
    png=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRmgAAAAASUVORK5CYII=")
    upload(page,"照片","现场.png","image/png",png,(.12,.76))
    click(page,"详情与属性")
    page.wait_for_function("document.querySelector('.km-attachment')?.naturalWidth===1")
    page.get_by_role("button",name="关闭",exact=True).click()
    wav=io.BytesIO()
    with wave.open(wav,"wb") as stream:
        stream.setparams((1,2,8000,0,"NONE","NONE"))
        stream.writeframes(bytes(8000))
    upload(page,"音频","巡检.wav","audio/wav",wav.getvalue(),(.32,.76))
    click(page,"详情与属性")
    page.wait_for_function("document.querySelector('audio.km-attachment')?.duration>0")
    page.get_by_role("button",name="关闭",exact=True).click()
    movie=page.evaluate("""async()=>{const c=document.createElement('canvas');c.width=32;c.height=32;
      const stream=c.captureStream(10), rec=new MediaRecorder(stream,{mimeType:'video/webm'});
      const out=new Promise(ok=>rec.ondataavailable=async e=>ok(Array.from(new Uint8Array(await e.data.arrayBuffer()))));
      rec.start(); const ctx=c.getContext('2d');
      for(let i=0;i<6;i++){ctx.fillRect(i,0,3,3);await new Promise(r=>setTimeout(r,50));}
      rec.stop();stream.getTracks().forEach(t=>t.stop());return out;}""")
    upload(page,"视频","复查.webm","video/webm",bytes(movie),(.52,.76))
    click(page,"详情与属性")
    page.wait_for_function("document.querySelector('video.km-attachment')?.videoWidth===32")
    page.get_by_role("button",name="关闭",exact=True).click()
    click(page,"现场录音")
    expect(page.locator(".km-status")).to_contain_text("录音中")
    page.wait_for_timeout(700)  # Capture a real, non-empty simulated microphone segment.
    click(page,"停止录音")
    expect(page.locator(".km-status")).to_contain_text("点图放置「现场录音.")
    draw(page,None,(.74,.76))
    expect(page.locator(".km-status")).to_contain_text("13/13")
    click(page,"批注列表")
    page.get_by_role("button",name="全选",exact=True).click()
    page.get_by_role("button",name="返回画布").click()
    click(page,"批量属性")
    page.get_by_label("分类",exact=True).fill("结构")
    page.get_by_label("水平移动",exact=False).fill("2")
    page.get_by_role("button",name="应用属性").click()
    click(page,"隐藏")
    expect(page.locator(".km-status")).to_contain_text("0/13")
    click(page,"显示")
    click(page,"复制")
    click(page,"删除")
    expect(page.locator(".km-status")).to_contain_text("0/0")
    page.keyboard.press("Control+z")
    expect(page.locator(".km-status")).to_contain_text("13/13")
    with page.expect_download() as capture:
        page.locator(".km-ui").get_by_role("button",name="导出审阅").click()
    d=capture.value
    assert d.suggested_filename.endswith(".kantureview")
    data=d.path().read_bytes()
    raw=json.loads(data)
    assert raw["format"]=="org.kantu.review" and len(raw["review"]["assets"])==4
    assert base64.b64decode(raw["review"]["assets"][0]["data"])==png
    assert base64.b64decode(raw["review"]["assets"][2]["data"])==bytes(movie)
    assert all(m["category"]=="结构" for m in raw["review"]["events"][13]["put"])
    assert raw["review"]["events"][2]["put"][0]["note"]=="2"
    click(page,"应用到图纸")
    expect(page.locator(".km-ui")).to_have_count(0)
    applied=page.evaluate("""()=>{const doc=KantuDrawing.getDocument();return [doc.entities.length,KantuDxf.parse(KantuDxf.write(doc)).entities.length]}""")
    assert applied[0]>13 and applied[0]==applied[1],applied
    page.keyboard.press("Control+z")
    assert page.evaluate("KantuDrawing.getDocument().entities.length")==2
    launch(page,"新图.dxf")
    draw(page,"粘贴",(.25,.26))
    expect(page.locator(".km-status")).to_contain_text("13/13")
    page.evaluate("KantuStudio.back()")
    expect(page.get_by_role("dialog",name="返回图纸")).to_be_visible()
    page.get_by_role("button",name="放弃修改").click()
    page.close()
    other=setup(browser,errors)
    other.evaluate("KantuStudio.drawing()")
    with other.expect_file_chooser() as pick:
        other.get_by_role("button",name="打开审阅文件").click()
    pick.value.set_files({"name":"返审.kantureview","mimeType":"application/json","buffer":data})
    expect(other.locator(".km-status")).to_contain_text("13/13")
    click(other,"重做")
    expect(other.locator(".km-status")).to_contain_text("0/0")
    click(other,"撤销")
    expect(other.locator(".km-status")).to_contain_text("13/13")
    click(other,"批注列表")
    other.get_by_role("button",name="隐藏本类").click()
    expect(other.locator(".km-status")).to_contain_text("0/13")
    click(other,"批注列表")
    other.get_by_role("button",name="显示本类").click()
    expect(other.locator(".km-status")).to_contain_text("13/13")
    click(other,"批注列表")
    other.locator(".km-mark-row").filter(has_text="现场录音").get_by_role("button",name="查看").click()
    other.wait_for_function("document.querySelector('audio.km-attachment')?.readyState>=1")
    other.get_by_role("button",name="关闭",exact=True).click()
    other.set_viewport_size({"width":375,"height":667})
    draw(other,"文字",(.28,.46),note="复核")
    draw(other,"选择",(.28,.46),(.35,.58))
    click(other,"详情与属性")
    other.get_by_label("内容或备注").fill("复核通过")
    other.get_by_role("button",name="应用属性").click()
    click(other,"应用到图纸")
    moved=other.evaluate("""()=>{const events=KantuDrawing.getDocument().kantuReview.events;
      return events.slice(-3).map(e=>[e.title,e.put[0].points[0],e.put[0].note]);}""")
    assert moved[0][0]=="添加文字" and moved[1][0]=="移动批注" and moved[2][2]=="复核通过",moved
    assert moved[1][1][0]>moved[0][1][0] and moved[1][1][1]<moved[0][1][1], moved
    assert not errors, errors
    print("Browser OK: 5 viewports, 13 marks, 4 media, batch edit, print, cross-document paste, history, fresh page import",applied)
    other.close()


if __name__=="__main__":
    with sync_playwright() as engine:
        browser=engine.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
        try:
            verify(browser)
        finally:
            browser.close()
