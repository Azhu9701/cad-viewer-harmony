"""Offline WebGL checks. Run python3 tools/qa/model-lab.py."""
import runpy
from pathlib import Path
from urllib.parse import urlparse, unquote
from playwright.sync_api import sync_playwright

fixture = runpy.run_path(str(Path(__file__).with_name("feature-view.py")))
viewer = fixture["VIEWER"].resolve()
settle = fixture["settle"]


def test(page):
    binary, assembly = fixture["assembly"]()
    def serve(route):
        url = urlparse(route.request.url)
        if url.netloc != "cadviewer.local":
            return route.abort()
        if url.path == "/synthetic.mesh":
            return route.fulfill(body=binary, content_type="application/octet-stream")
        path = (viewer / unquote(url.path).lstrip("/")).resolve()
        if path.is_relative_to(viewer) and path.is_file():
            return route.fulfill(path=path)
        return route.fulfill(status=404)
    page.route("**/*", serve)
    page.goto("https://cadviewer.local/index.html")
    assert page.evaluate("!!window.KantuModelLab && !!window.KantuPMI && !!window.KantuDxf")
    assert page.locator('link[href$="model-lab.css"]').count()==1
    page.evaluate("() => openMesh('synthetic.mesh','assembly.cvm')")
    page.evaluate("report => setParts(report)", assembly)
    page.evaluate("""() => {
      window.results = {}; window.notices = [];
      window.KantuFiles={...window.KantuFiles, toast:msg=>notices.push(msg),
        pick:async exts=>({name:"sample", bytes:exts.includes("jpg")?new Uint8Array(await results.png.arrayBuffer()):new TextEncoder().encode(results.json)}),
        save:async (name,data)=>{results[name.split(".").pop()]=data;return true;}};
      setView("front"); window.initialView=captureCadView();
    }""")
    assert page.evaluate("KantuModelLab.open()"), page.evaluate("notices")
    settle(page)
    def click(name):
        page.locator(f'#kml [data-do="{name}"]:visible').first.click()
        settle(page)
    def field(name):
        return page.locator(f'#kml [data-key="{name}"]')
    def body():
        return page.locator("#kml .kml-body").inner_text()
    def model(x=0, y=0):
        rect = page.locator("#kml #view canvas").first.bounding_box()
        return (rect["x"]+rect["width"]/2+x, rect["y"]+rect["height"]/2+y)
    def tap(x=0, y=0):
        page.touchscreen.tap(*model(x,y))
        settle(page)
    assert "1040 mm³" in body() and "8.164 g" in body(), body()
    for w,h,mode in [(360,640,"light"),(884,1104,"dark"),(896,414,"light"),(390,844,"dark")]:
        page.set_viewport_size({"width":w,"height":h})
        page.emulate_media(color_scheme=mode)
        settle(page)
        sizes = page.evaluate("""() => {
          const el=document.querySelector("#kml .kml-scroll"), rect=document.querySelector("#kml #view canvas").getBoundingClientRect();
          return [el.scrollWidth-el.clientWidth,rect.width,rect.height,getComputedStyle(el.parentElement).backgroundColor];
        }""")
        assert sizes[0]<=1 and min(sizes[1:3])>150, sizes
    tap()
    assert field("scope").input_value()=="1", (body(),page.evaluate("notices"))
    assert "480 mm³" in body(), body()
    field("material").select_option("1")
    assert "1.296 g" in body()
    click("tab-assembly"); click("isolate"); click("colors"); click("ghost"); click("wire"); click("wire")
    assert "1 / 3" in body(), body()
    click("manageConfig")
    field("configName").fill("装配 B · 轻合金")
    click("saveConfig"); click("writeConfig")
    assert page.evaluate("JSON.parse(results.json).configs[0].parts[1].density===2.7")
    click("removeConfig-0"); click("readConfig")
    assert "装配 B · 轻合金" in body(), body()
    page.evaluate("results.json=JSON.stringify({...JSON.parse(results.json), model:{signature:'other'}})")
    click("readConfig")
    assert page.evaluate("notices.at(-1).includes('指纹不匹配')")
    click("tab-assembly"); click("all"); click("ghost")
    click("tab-config"); click("applyConfig-0")
    click("tab-assembly")
    assert "1 / 3" in body() and field("opacity").input_value()=="35", body()
    click("all"); click("ghost")
    field("explode").evaluate("e=>{e.value=55;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    click("collapse")
    field("scope").select_option("all")
    click("tab-cut"); click("axis-2")
    assert "260 mm²" in body() and "112 mm" in body(), body()
    click("out-dxf")
    assert page.evaluate("KantuDxf.parse(results.dxf).entities.filter(e=>e.type==='line').length===24"), page.evaluate("notices")
    click("flip"); click("clip")
    click("tab-clash"); click("check")
    assert "未检出干涉" in body(), body()
    click("tab-views"); click("view-front"); click("fit"); click("multi")
    assert page.locator("#kml .kml-port:visible").count()==3
    click("multi"); click("snapshot")
    click("tab-measure"); field("filter").select_option("face"); tap()
    assert "120 mm²" in body(), (body(),page.evaluate("notices"))
    click("dimension")
    field("draft").fill("复查孔位 <A>"); tap()
    assert "复查孔位 <A>" in body(), body()
    field("kind").select_option("pen")
    page.mouse.move(*model()); page.mouse.down(); page.mouse.move(*model(12,8),steps=4); page.mouse.up()
    assert "手绘" in body(), body()
    click("tab-save"); click("out-png")
    page.wait_for_function("results.png?.size>500")
    click("tab-notes"); field("kind").select_option("photo"); click("photo")
    page.wait_for_function("document.querySelector('#kml img[alt=待放置照片]')?.naturalWidth>0")
    tap(); assert page.locator("#kml .kml-item img").count()==1
    click("out-json")
    assert page.evaluate("JSON.parse(results.json).notes.length===4 && JSON.parse(results.json).views.length===1")
    assert page.evaluate("KantuModelLab.back() && KantuModelLab.back() && !KantuModelLab.back()")
    assert page.evaluate("KantuScene.model.visible && document.querySelector('#stage #view canvas')!==null && captureCadView().visibility.every(Boolean)")
    assert page.evaluate("KantuModelLab.open()")
    click("tab-config")
    assert "装配 B · 轻合金" in body()
    click("tab-notes"); click("import")
    page.wait_for_function("document.querySelectorAll('#kml .kml-item').length===4")
    click("tab-views"); click("restore-0")
    click("tab-save")
    for name in ["stl","obj","glb","csv"]:
        click("out-"+name)
    assert page.evaluate("results.stl.length===84+50*36 && results.obj.includes('f 106 107 108') && results.glb[0]===103 && results.csv.includes('重心')")
    assert page.evaluate("KantuModelLab.toGLB().length===results.glb.length && KantuModelLab.modelParts().length===3")
    assert "GLB" in body() and "WebXR" in body()
    click("tab-notes")
    page.evaluate("results.json=JSON.stringify({...JSON.parse(results.json),model:{signature:'other'}})")
    click("import")
    assert page.evaluate("notices.at(-1).includes('指纹不匹配')") and page.locator("#kml .kml-item").count()==4
    click("delete-0"); click("close")
    assert page.locator("#kml .kml-confirm").is_visible()
    click("discard")
    assert not page.locator("#kml").count()
    # Verify WebXR session wiring and 1:1 placement with a simulated hit pose. No camera is used.
    page.evaluate("""() => {
      const session=new EventTarget();
      session.requestReferenceSpace=async()=>({}); session.requestHitTestSource=async()=>({cancel(){}});
      session.end=async()=>session.dispatchEvent(new Event("end"));
      Object.defineProperty(navigator,"xr",{value:{isSessionSupported:async()=>true,requestSession:async(mode,options)=>{
        if (mode!=="immersive-ar" || !options.requiredFeatures.includes("hit-test")) throw Error("missing hit test");
        if (!options.optionalFeatures.includes("dom-overlay") || !options.optionalFeatures.includes("camera-access")) throw Error("missing optional features");
        window.xrPanel=options.domOverlay.root; return session;
      }}});
      const T=KantuScene.THREE;
      const surface=document.createElement("canvas");surface.width=8;surface.height=4;
      const gl=surface.getContext("webgl2",{alpha:true,antialias:false,preserveDrawingBuffer:true});
      if(!gl) throw Error("WebGL2 required");
      const raw=[gl.createTexture(),gl.createTexture()];
      window.tint=(left,right)=>{
        raw.forEach((tex,i)=>{
          gl.bindTexture(gl.TEXTURE_2D,tex);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([...(i?right:left),255]));
        });
      };
      tint([255,0,0],[0,255,0]);
      const makeTexture=gl.createTexture.bind(gl), copies=[];
      gl.createTexture=()=>{const tex=makeTexture();copies.push(tex);return tex;};
      window.liveCopies=()=>copies.filter(t=>gl.isTexture(t)).length;
      window.sampleEye=x=>{const px=new Uint8Array(4);gl.readPixels(x,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [...px];};
      const rig=window.rig=new T.PerspectiveCamera();
      rig.cameras=[0,1].map(i=>{const c=new T.PerspectiveCamera();c.viewport={x:i*4,y:0,z:4,w:4};return c;});
      const binding={getCameraImage:c=>{if (!window.grantedRaw) throw new DOMException("denied","NotAllowedError"); return c.texture;}};
      class Render {
        constructor(){
          window.arRenderer=this; this.autoClearColor=true;
          this.xr={setSession:async()=>{},getReferenceSpace:()=>({}),setReferenceSpaceType(){},
            getCamera:()=>rig,updateCamera:()=>{},cameraAutoUpdate:true,getBinding:()=>binding};
        }
        getContext(){return gl;}
        setAnimationLoop(fn){window.testFrame=fn;} render(world){window.arWorld=world;window.cleared=this.autoClearColor;} dispose(){}
      }
      window.poseFrame=x=>{
        [rig,...rig.cameras].forEach((c,i)=>{
          c.position.set(x+i,0,0);c.updateMatrixWorld(true);c.zoom=x;c.updateProjectionMatrix();
        });
        gl.viewport(0,0,8,4);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
        testFrame(0,{getHitTestResults:()=>[],getViewerPose:()=>({views:raw.map(texture=>({camera:{texture,width:1,height:1}}))})});
      };
      window.poseSignature=()=>[rig,...rig.cameras].map(c=>[c.matrix.elements[12],c.matrixWorld.elements[12],
        c.matrixWorldInverse.elements[12],c.projectionMatrix.elements[0],c.projectionMatrixInverse.elements[0]]);
      window.KantuScene={...KantuScene,THREE:{...KantuScene.THREE,WebGLRenderer:Render}};
      window.testSession=session; KantuModelLab.open();
      window.hitAR=()=>{
        const matrix=[1,0,0,0,0,1,0,0,0,0,1,0,1,2,3,1];
        testFrame(0,{getHitTestResults:()=>[{getPose:()=>({transform:{matrix}})}]});
        window.tapAR=()=>testSession.dispatchEvent(new Event("select")); tapAR();
        window.arAsset=arWorld.children[0].children[0];
      };
    }""")
    click("tab-save"); click("ar")
    assert page.evaluate("""async()=>{
      hitAR(); const anchor=arWorld.children[0];
      const ok=anchor.visible && anchor.matrix.elements[12]===1 && arAsset.scale.x===.001;
      tapAR(); const half=arAsset.scale.x===.0005; tapAR(); const twice=arAsset.scale.x===.002;
      tapAR(); const cut=arAsset.children[0].material.clippingPlanes[0];
      await testSession.end();
      if (!ok || !half || !twice || Math.abs(cut.normal.x+1)>1e-8 || testFrame)
        throw new Error(JSON.stringify({ok,half,twice,normal:cut.normal.toArray(),constant:cut.constant,loop:!!testFrame}));
      return true;
    }""")
    page.evaluate("testSession.domOverlayState={type:'screen'}")
    click("ar"); page.evaluate("hitAR()")
    def xr(name):
        page.locator(f'#kml .kml-xr [data-xr="{name}"]').click()
    xr("twice"); xr("X")
    page.locator("#kml .kml-xr input").evaluate("e=>{e.value=75;e.dispatchEvent(new Event('input',{bubbles:true}))}")
    # X extent is 45 mm. At 75% the cut is 11.25 mm to the right of the centre.
    # Applying 2:1 and the +1 metre hit pose puts the plane at X=1.0225 m.
    assert page.evaluate("""()=>{
      const p=arAsset.children[0].material.clippingPlanes[0];
      if (!(arAsset.scale.x===.002 && Math.abs(p.normal.x+1)<1e-8 && Math.abs(p.constant-1.0225)<1e-8))
        throw Error(JSON.stringify({scale:arAsset.scale.x,normal:p.normal.toArray(),constant:p.constant}));
      return true;
    }""")
    xr("flip"); xr("half")
    assert page.evaluate("""()=>{
      const p=arAsset.children[0].material.clippingPlanes[0];
      return Math.abs(p.normal.x-1)<1e-8 && Math.abs(p.constant+1.005625)<1e-8;
    }""")
    xr("off"); assert page.evaluate("!arAsset.children[0].material.clippingPlanes")
    # Without raw camera access, freeze only the rig and each eye, including projection.
    page.evaluate("testSession.enabledFeatures=['hit-test','dom-overlay'];poseFrame(1)")
    xr("lock");page.evaluate("poseFrame(2)")
    notice=page.locator("#kml .kml-xr-notice")
    assert "背景仍为实时" in notice.inner_text(), notice.inner_text()
    first=page.evaluate("poseSignature()")
    assert first[0][:3]==[2,2,-2] and first[2][:3]==[4,4,-4], first
    page.evaluate("arWorld.children[0].matrix.elements[12]=77; poseFrame(4);tapAR()")
    assert page.evaluate("poseSignature()") == first
    assert page.evaluate("arWorld.children[0].matrix.elements[12]===1 && !arRenderer.xr.cameraAutoUpdate && cleared && !liveCopies()")
    xr("lock");page.evaluate("poseFrame(5)")
    assert page.evaluate("arRenderer.xr.cameraAutoUpdate && poseSignature()[0][0]===5")
    # Permission denial from getCameraImage must also keep live passthrough.
    page.evaluate("testSession.enabledFeatures.push('camera-access')")
    xr("lock");page.evaluate("poseFrame(6)")
    assert "背景仍为实时" in notice.inner_text() and page.evaluate("cleared && liveCopies()===0")
    xr("lock")
    # Supply known per-eye textures. Real WebGL2 copies and renders those textures.
    page.evaluate("window.grantedRaw=true")
    xr("lock");page.evaluate("poseFrame(7)")
    assert "相机背景已定格" in notice.inner_text(),notice.inner_text()
    assert page.evaluate("!cleared && liveCopies()===2 && arRenderer.autoClearColor")
    assert page.evaluate("[sampleEye(1),sampleEye(6)]")==[[255,0,0,255],[0,255,0,255]]
    page.evaluate("tint([0,0,255],[255,255,0]);poseFrame(8)")
    assert page.evaluate("[sampleEye(1),sampleEye(6)]")==[[255,0,0,255],[0,255,0,255]]
    xr("lock");page.evaluate("poseFrame(9)")
    assert page.evaluate("liveCopies()===0 && cleared && poseSignature()[0][0]===9")
    xr("lock");page.evaluate("poseFrame(10)")
    assert page.evaluate("[sampleEye(1),sampleEye(6)]")==[[0,0,255,255],[255,255,0,255]]
    xr("exit"); assert page.evaluate("!testFrame && !document.querySelector('.kml-xr') && liveCopies()===0 && arRenderer.xr.cameraAutoUpdate")
    page.evaluate("""()=>{
      navigator.xr.requestSession=async()=>{throw new DOMException("denied","NotAllowedError");};
    }""")
    click("ar")
    assert page.evaluate("notices.at(-1).includes('未获 AR 授权') && !document.querySelector('.kml-xr')")
    page.evaluate("""()=>{
      window.lateEnded=0;
      navigator.xr.requestSession=()=>new Promise(resolve=>{
        window.resumeXR=()=>resolve({end:async()=>{lateEnded++;}});
      });
    }""")
    click("ar");assert page.evaluate("KantuModelLab.back()")
    page.evaluate("resumeXR()")
    page.wait_for_function("lateEnded===1 && !document.querySelector('.kml-xr')")
    print("模拟双眼观察矩阵锁定与解锁、拒绝授权时背景保持实时、WebGL2 双视口单帧复制与像素核对、退出释放通过")
    page.evaluate("KantuModelLab.close()")
    print("装配配置导入导出、按模型持久化、拒绝错配、模拟 AR 比例切换及剖切面世界坐标通过")
    print("WebGL 三件装配、触摸、深浅色与四种尺寸、物性、剖切、干涉、测量、四种批注、互发、导出和退出恢复通过")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        page.set_default_timeout(4000)
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        try:
            test(page)
            assert not errors, errors
        finally:
            if errors: print("Page errors",errors)
            browser.close()
