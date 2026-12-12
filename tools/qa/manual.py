# SPDX-License-Identifier: GPL-3.0-or-later
"""End-to-end manual authoring and offline WebGL playback without external data."""
import argparse
import json
import math
import re
import runpy
from pathlib import Path
from urllib.parse import unquote, urlsplit
from playwright.sync_api import expect, sync_playwright

FIX=runpy.run_path(str(Path(__file__).with_name("feature-view.py")))
VIEWER=FIX["VIEWER"].resolve()
NOTE='检验插入深度 5 mm。 </script><script>window.unexpected=true</script><img src="https://invalid.test/should-not-load"> & 中文'
DENIED=["PRIVATE_MODEL_NAME", "HIDDEN_BEARING", "OPTIONAL_SLEEVE", "VISIBLE_BRACKET", "INTERNAL_PROJECT_FIELD"]


def readback(path, count):
    html=path.read_text(encoding="utf-8")
    assert all(word not in html for word in DENIED)
    assert "<img src=" not in html and "window.unexpected=true</script>" not in html
    state=json.loads(re.search(r'<script type="application/json" id="steps"[^>]*>(.*?)</script>',html,re.S).group(1))
    assert set(state)=={"steps","meshes"}
    assert len(state["steps"])==2 and len(state["meshes"])==count
    assert state["steps"][0]["note"]==NOTE and state["steps"][0]["view"]["yaw"]==0
    assert state["steps"][1]["view"]["yaw"]==.75
    assert state["steps"][0]["ids"]==[0] and state["steps"][1]["ids"]==list(range(count))
    for i,mesh in enumerate(state["meshes"]):
        assert set(mesh)=={"id","pos","faces","rgb"} and mesh["id"]==i
        assert set(mesh["pos"][::3])==[{-18,-10},{21,27}][i]
        assert len(mesh["pos"])==24 and len(mesh["faces"])==36
        assert set(mesh["faces"])==set(range(8))
    return len(html.encode())


def test(browser,out,width,height,theme,reduce):
    page=browser.new_page(viewport={"width":width,"height":height},has_touch=True,color_scheme=theme,
                          reduced_motion="reduce" if reduce else "no-preference")
    page.set_default_timeout(6000)
    prefix=f"{width}-{theme}"
    errors,requests=[],[]
    page.on("pageerror",lambda error: errors.append(str(error)))
    mesh,parts=FIX["assembly"]()
    parts["project"]=DENIED[4]
    for part,name in zip(parts["parts"],[DENIED[3],DENIED[1],DENIED[2]]):
        part["name"]=name
    parts["parts"][1]["hidden"]=True
    def route(r):
        u=urlsplit(r.request.url)
        if u.netloc!="cadviewer.local":
            requests.append(u.netloc)
            return r.abort()
        if u.path=="/assembly.mesh":
            return r.fulfill(body=mesh,content_type="application/octet-stream")
        file=(VIEWER/unquote(u.path.lstrip("/"))).resolve()
        if file.is_relative_to(VIEWER) and file.is_file():
            return r.fulfill(path=file)
        return r.fulfill(status=404)
    js,el=page.evaluate,page.locator
    key=lambda name:el(f'[data-kma="{name}"]').first
    canvas=el(".kma-pane canvas").first
    controls=el(".kma-bar")
    phase=el(".kma-note span")
    selector=el(".kma-parts input")
    def pose():
        return [float(v) for v in el(".kma-pair").get_attribute("data-pose").split(",")]
    def settle():
        js("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")
    def image(name):
        settle()
        assert el(".kma-manual").evaluate("e=>e.scrollWidth<=e.clientWidth+2")
        page.screenshot(path=out/f"{prefix}-{name}.png")
    def save(name):
        with page.expect_download() as captured:
            key("export").tap()
        target=out/f"{prefix}-{name}.html"
        captured.value.save_as(target)
        return target
    def link():
        canvas.tap()
        expect(el(".kma-pin:visible")).to_have_count(2)
        expect(el(".kma-feedback")).to_contain_text("联动指针")
        pins=el(".kma-pin").evaluate_all("all=>all.map(e=>[parseFloat(e.style.left)/e.parentNode.clientWidth,parseFloat(e.style.top)/e.parentNode.clientHeight])")
        assert abs(pins[0][0]-.5)<.04 and abs(pins[1][0]-.5)>.04,pins
        return pins
    def zoom():
        before=pose()
        key("crop").tap()
        box=canvas.bounding_box()
        def point(t):return (box["x"]+t*box["width"],box["y"]+t*box["height"])
        page.mouse.move(*point(.25));page.mouse.down();page.mouse.move(*point(.75),steps=5);page.mouse.up()
        settle()
        assert .48<pose()[-1]/before[-1]<.58
        key("fit").tap()
        settle()
    def play():
        key("stop").tap();settle()
        front=canvas.evaluate("c=>c.toDataURL()")
        key("play").tap()
        expect(phase).to_have_text("2 / 2")
        if not reduce:
            page.wait_for_function("() => {const y=+document.querySelector('.kma-pair').dataset.pose.split(',')[0];return y>.05 && y<.68}")
        key("play").tap()
        expect(key("play")).to_have_text("播放")
        settle()
        angle=pose()[0]
        if reduce:
            assert angle==.75,angle
        else:
            assert 0<angle<.75,angle
        assert canvas.evaluate("c=>c.toDataURL()")!=front
        idle=pose()
        js("async()=>{for(let i=0;i<10;i++)await new Promise(ok=>requestAnimationFrame(ok));}")
        assert idle==pose()
        key("play").tap()
        canvas.tap(position={"x":20,"y":30})
        expect(key("play")).to_have_text("播放")
        key("play").tap()
        key("stop").tap()
        settle()
        assert pose()[0]==0
        expect(phase).to_have_text("1 / 2")
        return angle
    try:
        page.route("**/*",route)
        page.goto("https://cadviewer.local/index.html")
        assert js("!!window.KantuManual && !!window.KantuModelOutput.geometry")
        js("() => openMesh('assembly.mesh','PRIVATE_MODEL_NAME.cvm')")
        js("m=>{setParts(m);WorkspaceUI.showViewer();setView('front')}",parts)
        FIX["settle"](page)
        before=js("captureCadView().camera")
        el("#toolbar [data-kt=tools]").tap()
        page.get_by_text("装配技术说明",exact=True).tap()
        expect(selector).to_have_count(2)
        assert not any(selector.nth(i).is_checked() for i in range(2))
        key("export").tap()
        expect(el(".kma-feedback")).to_contain_text("勾选至少一个零件")
        selector.first.check()
        key("name").fill("校正支架")
        key("note").fill(NOTE)
        el(".kma-grid aside select").select_option("1000")
        key("front").tap();key("set").tap();settle()
        pins=link()
        image("pointer")
        zoom()
        key("add").tap()
        selector.first.check()
        key("name").fill("复核安装面")
        key("note").fill("检查两个接触面是否齐平")
        key("iso").tap();key("set").tap()
        key("up").tap();expect(el(".kma-note strong")).to_have_text("复核安装面")
        key("down").tap();expect(phase).to_have_text("2 / 2")
        first=save("one")
        one_bytes=readback(first,1)
        selector.nth(1).check()
        js("KantuScene.setVisibility([true,false,false])")
        key("export").tap()
        expect(el(".kma-feedback")).to_contain_text("隐藏")
        js("KantuScene.setVisibility([true,false,true])")
        second=save("two")
        two_bytes=readback(second,2)
        in_app=play()
        key("note").fill("先将支架定位到安装面，再检查孔位。")
        key("add").tap()
        expect(phase).to_have_text("2 / 3")
        key("remove").tap()
        expect(phase).to_have_text("2 / 2")
        key("previous").tap()
        key("front").tap()
        key("set").tap()
        js("KantuStudio.back()")
        expect(el(".kma-sheet")).to_have_count(0)
        page.get_by_text("装配技术说明",exact=True).tap()
        expect(el(".kma-note p")).to_contain_text("再检查孔位")
        link()
        el(".kma-pane").first.scroll_into_view_if_needed()
        image("editor")
        sample=save("sample")
        assert all(v not in sample.read_text(encoding="utf-8") for v in DENIED)
        js("KantuStudio.back()")
        expect(el(".kma-sheet")).to_have_count(0)
        assert js("KantuScene.visibility()") == [True,False,True]
        assert math.dist(before["position"],js("captureCadView().camera.position")) < 1e-6
        page.unroute("**/*",route)
        page.on("request",lambda r: requests.append(r.url) if r.url!=second.as_uri() else None)
        page.context.set_offline(True)
        page.goto(second.as_uri())
        expect(el(".kma-offline")).to_be_visible()
        expect(el(".kma-note p")).to_have_text(NOTE)
        assert js("!window.KantuScene && !window.unexpected && !document.querySelector('img')")
        link();zoom()
        offline=play()
        chooser=el('select[aria-label="装配步骤"]')
        chooser.select_option("1")
        expect(el(".kma-note strong")).to_have_text("复核安装面")
        chooser.select_option("0")
        expect(el(".kma-note strong")).to_have_text("校正支架")
        key("next").tap();expect(el(".kma-note strong")).to_have_text("复核安装面")
        image("offline")
        assert not errors and not requests,(errors,requests)
        result={"screen":prefix,"appYaw":in_app,"offlineYaw":offline,"pins":pins,"bytes":[one_bytes,two_bytes],"requests":requests}
        print("PASS",result,flush=True)
        return result
    except Exception:
        page.screenshot(path=out/f"{prefix}-failure.png")
        print("Errors",errors,requests,el(".kma-feedback").all_text_contents(),flush=True)
        raise
    finally:
        page.close()


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--output",type=Path,required=True)
    folder=parser.parse_args().output.resolve()
    folder.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            summary=[test(browser,folder,*screen) for screen in [(920,680,"dark",False),(375,812,"light",True)]]
        finally:
            browser.close()
    (folder/"results.json").write_text(json.dumps(summary,indent=2),encoding="utf-8")
