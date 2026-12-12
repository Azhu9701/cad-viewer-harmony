"""Offline acceptance through the installed page menu. Uses synthetic public-domain test geometry and media."""
import io
import runpy
import wave
from pathlib import Path
from urllib.parse import unquote, urlparse
from playwright.sync_api import sync_playwright

fixture=runpy.run_path(str(Path(__file__).with_name("feature-view.py")))
root=fixture["VIEWER"].resolve()
settle=fixture["settle"]


def test(page):
    def serve(route):
        url=urlparse(route.request.url)
        path=(root / unquote(url.path).lstrip("/")).resolve()
        if url.netloc=="cadviewer.local" and path.is_relative_to(root) and path.is_file():
            return route.fulfill(path=path)
        return route.abort()
    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html")
    sound=io.BytesIO()
    with wave.open(sound,"wb") as f:
        f.setparams((1,2,8000,0,"NONE","NONE")); f.writeframes(bytes(1600))
    page.evaluate("""async bytes=>{
      const cube=(name,x,y,w,h)=>({name,color:[.5,.6,.8],attributes:{position:{array:[x,y,0,x+w,y,0,x+w,y+h,0,x,y+h,0,x,y,2,x+w,y,2,x+w,y+h,2,x,y+h,2]}},
        index:{array:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]}});
      WorkspaceUI.showViewer();KantuScene.load([cube("PLATE",-10,-10,20,20),cube("BLOCK",6,-4,8,8),cube("BLOCK2",20,-4,5,8)],"QA.step");
      for (const o of KantuScene.model.children){o.userData.properties={code:"QA"};o.userData.scalarFields=[{name:"温度",unit:"°C",values:new Float32Array([1,2,3,4,5,6,7,8])}];}
      setView("front");window.saved={};window.messages=[];
      const c=document.createElement("canvas"); c.width=64;c.height=64;const ctx=c.getContext("2d");
      const video=c.captureStream(24), recorder=new MediaRecorder(video,{mimeType:"video/webm"});
      const clip=new Promise(resolve=>recorder.ondataavailable=e=>resolve(e.data));recorder.start();
      for(let i=0;i<9;i++){ctx.fillRect(i,0,8,8);await new Promise(requestAnimationFrame);}recorder.stop();
      const film=new Uint8Array(await (await clip).arrayBuffer()); video.getTracks().forEach(t=>t.stop());
      window.media={wav:new Uint8Array(bytes),webm:film};
      window.KantuFiles={...KantuFiles,toast:m=>messages.push(m),save:async(name,data)=>{saved[name.split(".").pop()]=data; return true;},
        pick:async ext=>{const key=Object.keys(media).find(f=>ext.includes(f))||ext[0];return {name:"sample."+key,bytes:media[key]||new TextEncoder().encode(saved[key])};}};
      window.preview=()=>KantuScene.scene.children.find(m=>m.isGroup && m!==KantuScene.model && m.visible);
      window.mat=()=>preview().children[0].children[0].material;
    }""",list(sound.getvalue()))
    page.locator('[data-kt="tools"]:visible').first.click()
    page.locator("dialog[open] button").filter(has_text="三维材质与网格").click()
    def click(k):
        page.locator(f'#kml [data-do="{k}"]:visible').first.click();settle(page)
    def field(k):
        return page.locator(f'#kml [data-key="{k}"]')
    def body():
        return page.locator("#kml .kml-body").inner_text()
    def center():
        b=page.locator("#kml #view canvas").first.bounding_box();return b["x"]+b["width"]/2,b["y"]+b["height"]/2
    def slide(k,n):
        field(k).evaluate("(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}",n)
    for w,h,mode in [(360,640,"light"),(884,1104,"dark"),(390,844,"dark")]:
        page.set_viewport_size({"width":w,"height":h});page.emulate_media(color_scheme=mode);settle(page)
        assert page.locator("#kml .kml-scroll").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    field("scope").select_option("0")
    field("paint").fill("#e84e2b");slide("alpha",40);slide("metal",80);slide("rough",18);click("applyFinish")
    assert page.evaluate("mat().opacity===.4 && mat().transparent && mat().metalness===.8 && mat().roughness===.18 && mat().color.getHex()===0xe84e2b")
    click("undoFinish");assert page.evaluate("mat().opacity===1")
    slide("alpha",40);click("applyFinish")
    field("propKey").fill("工位");field("propValue").fill("A12");click("setProp")
    assert "A12" in body();click("propCSV");assert page.evaluate("saved.csv.includes('A12')")
    click("manageConfig");field("configName").fill("样件");click("saveConfig");click("writeConfig")
    assert page.evaluate("JSON.parse(saved.json).configs[0].parts[0].finish.opacity===.4")
    click("tab-assembly");field("query").fill("BLOCK");click("queryParts")
    assert page.locator("#kml [data-pick]:checked").count()==2
    page.locator("#kml [data-pick=\"0\"]").check();assert page.locator("#kml [data-pick]:checked").count()==3
    click("tab-clash");click("scanSelected");assert "1 / 0" in body(),body()
    click("inspectPair-0");click("scanCSV");assert page.evaluate("saved.csv.includes('重叠')")
    click("tab-assembly");field("scope").select_option("0");click("isolate");click("smooth")
    assert page.evaluate("!mat().flatShading && !!preview().children[0].children[0].geometry.attributes.normal")
    click("flat");assert page.evaluate("mat().flatShading")
    click("drag");x,y=center();page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+30,y+10,steps=4);page.mouse.up();settle(page)
    assert page.evaluate("preview().children[0].position.length()>0.01")
    click("resetMove");assert page.evaluate("preview().children[0].position.length()===0")
    click("tab-mesh");field("scalarMode").select_option(label="温度 · °C");click("autoScale")
    assert field("low").input_value()=="1" and field("high").input_value()=="8"
    assert page.evaluate("mat().vertexColors && preview().children[0].children[0].geometry.attributes.color.count===36")
    field("high").fill("0");click("rangeScale");assert page.evaluate("messages.at(-1).includes('色阶')")
    click("clearScale");assert page.evaluate("!mat().vertexColors")
    click("template");click("readColors");assert page.evaluate("mat().vertexColors")
    click("clearScale");click("blank");click("outBlank")
    assert page.evaluate("KantuDxf.parse(saved.dxf).entities.some(e=>e.type==='polyline' && e.closed)")
    click("goWall");page.touchscreen.tap(*center());settle(page)
    assert "壁厚 2 mm" in body(),(body(),page.evaluate("messages"))
    click("tab-cut");click("faceCut");page.touchscreen.tap(*center());settle(page)
    assert field("faceOffset").count()==1 and page.evaluate("mat().clippingPlanes.length===1")
    slide("faceOffset",-1);click("faceFlip");click("resetCut")
    page.locator("#kml summary").filter(has_text="剖切盒").click()
    field("max0").fill("-11");click("clipBox");assert page.evaluate("messages.at(-1).includes('最小值')")
    field("max0").fill("5");click("clipBox");assert page.evaluate("mat().clippingPlanes.length===6")
    click("resetCut");click("tab-notes");field("noteScope").select_option("part")
    for k in ["audio","video"]:
        field("kind").select_option(k);click("pickMedia");page.locator("#kml [data-do=clearMedia]").wait_for();page.touchscreen.tap(*center());settle(page)
    click("out-json");assert page.evaluate("JSON.parse(saved.json).notes.every(n=>n.scope.kind==='part') && JSON.parse(saved.json).notes.length===2")
    click("close");page.evaluate("KantuStudio.model()")
    click("tab-notes");click("import");assert page.locator("#kml .kml-media").count()==2, (body(),page.evaluate("messages"))
    for n,k in enumerate(["wav","webm"]):
        click(f"saveMedia-{n}");assert page.evaluate("k=>saved[k].length===media[k].length && saved[k].every((v,i)=>media[k][i]===v)",k)
    click("tab-config");click("applyConfig-0");click("tab-finish")
    assert "A12" in body() and page.evaluate("mat().opacity===.4")
    click("close")
    print("工具入口、明暗窄屏与折叠屏、材质撤销与配置、属性多选、干涉、拖动、光滑、逐点标量、平板 DXF、壁厚、裁切盒、选面、媒体读回通过")


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        page.set_default_timeout(3500)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        try:
            test(page);assert not errors,errors
        finally:
            if errors: print("Page errors",errors)
            browser.close()
