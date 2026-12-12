"""Offline media tests. Uses Chromium virtual video devices, never a physical camera."""
import runpy
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

fixture = runpy.run_path(str(Path(__file__).with_name("feature-view.py")))
root = fixture["VIEWER"].resolve()
settle = fixture["settle"]


def test(page):
    binary, parts = fixture["assembly"]()

    def serve(route):
        u=urlparse(route.request.url)
        if u.netloc!="cadviewer.local":
            return route.abort()
        if u.path=="/camera.mesh":
            return route.fulfill(body=binary, content_type="application/octet-stream")
        path=(root / unquote(u.path).lstrip("/")).resolve()
        if path.is_relative_to(root) and path.is_file():
            return route.fulfill(path=path)
        return route.fulfill(status=404)

    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html")
    page.evaluate("() => openMesh('camera.mesh','camera.cvm')")
    page.evaluate("parts=>{setParts(parts);setView('front');}",parts)
    page.evaluate("""async()=>{
      const real=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      window.allTracks=[];window.gumCalls=0;window.nativeCalls=0;
      window.webCamera=async options=>{
        gumCalls++; if (options.audio!==false) throw Error("microphone not requested");
        try {const stream=await real(options);allTracks.push(...stream.getTracks());return stream;}
        catch(e){window.mediaError=[e.name,e.message];throw e;}
      };
      navigator.mediaDevices.getUserMedia=webCamera;
      const image=document.createElement("canvas"); image.width=100;image.height=50;
      const ctx=image.getContext("2d");ctx.fillStyle="#ff8811";ctx.fillRect(0,0,100,50);
      const file=await new Promise(resolve=>image.toBlob(resolve,"image/jpeg"));
      const bytes=new Uint8Array(await file.arrayBuffer());
      window.selectFile={name:"现场照片.jpg",bytes};window.notices=[];
      window.KantuFiles={...KantuFiles,toast:m=>notices.push(m),capture:async()=>{nativeCalls++;return selectFile;},
        pick:async()=>selectFile,save:async(name,data)=>{window.review=JSON.parse(data);return true;}};
      window.stopped=()=>allTracks.every(track=>track.readyState==="ended");
    }""")

    def click(key):
        page.locator(f'#kml [data-do="{key}"]:visible').first.click()
        settle(page)

    def start():
        assert page.evaluate("KantuModelLab.open()")
        click("tab-notes")
        page.locator("#kml [data-key=kind]").select_option("photo")

    def preview():
        click("camera")
        page.wait_for_function("document.querySelector('#kml .kml-camera video')?.videoWidth>0 || !document.querySelector('.kml-camera')")
        assert page.locator(".kml-camera video").count(), page.evaluate("[window.mediaError,gumCalls,notices,document.querySelector('.kml-status')?.textContent,allTracks.map(t=>t.readyState)]")
        assert not page.evaluate("stopped()")

    def released():
        assert page.evaluate("stopped() && !document.querySelector('#kml .kml-camera')")

    draft=page.locator("#kml img[alt=待放置照片]")
    start()
    click("camera");draft.wait_for()
    assert page.evaluate("nativeCalls===1 && gumCalls===0")
    click("clearPhoto");assert draft.count()==0
    page.evaluate("()=>{KantuFiles.capture=async()=>null;}")
    click("camera");assert draft.count()==0
    page.evaluate("()=>{KantuFiles.capture=async()=>{throw new DOMException('cancel','NotAllowedError')};}")
    click("camera");assert page.evaluate("gumCalls===0") and draft.count()==0
    assert "系统相机不可用" in page.locator("#kml .kml-body").inner_text()
    click("photo");draft.wait_for();click("clearPhoto")
    page.evaluate("delete KantuFiles.capture;window.Harmony={studioRequest(){},studioChunk(){}}")
    click("camera")
    assert page.evaluate("gumCalls===0") and "未提供系统拍照" in page.locator("#kml .kml-body").inner_text()
    page.evaluate("delete window.Harmony")

    # Real MediaStream, synthetic camera, explicitly granted browser-level permission.
    preview();click("snap");draft.wait_for();released()
    page.locator("#kml [data-key=draft]").fill("现场核对")
    box=page.locator("#kml #view canvas").first.bounding_box()
    page.touchscreen.tap(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
    click("out-json")
    assert page.evaluate("review.notes.length===1 && review.notes[0].photo.startsWith('data:image/jpeg;base64,') && review.notes[0].text==='现场核对'")
    click("delete-0");click("out-json")
    assert page.evaluate("review.notes.length===0")
    preview();click("cameraCancel");released()
    preview();page.evaluate("""()=>{
      Object.defineProperty(document,"hidden",{value:true,configurable:true});
      document.dispatchEvent(new Event("visibilitychange"));delete document.hidden;
    }""");released()
    preview();assert page.evaluate("KantuModelLab.back()");released()
    preview();page.evaluate("window.dispatchEvent(new Event('pagehide'))");released()
    preview();page.evaluate("allTracks.at(-1).dispatchEvent(new Event('ended'))");released()
    preview();page.evaluate("KantuModelLab.close()");released()

    start()
    page.evaluate("()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('denied','NotAllowedError')};}")
    click("camera");released()
    assert "未获相机授权" in page.locator("#kml .kml-body").inner_text()
    assert page.locator("#kml [data-do=cameraFile]").is_visible()
    page.evaluate("navigator.mediaDevices.getUserMedia=undefined")
    click("camera");released()
    assert "不支持实时预览" in page.locator("#kml .kml-body").inner_text()
    with page.expect_file_chooser() as chooser:
        click("cameraFile")
    assert chooser.value.element.get_attribute("capture")=="environment"
    chooser.value.set_files({"name":"example.jpg","mimeType":"image/jpeg","buffer":bytes(page.evaluate("[...selectFile.bytes]"))})
    draft.wait_for();click("clearPhoto")

    # User leaves before a pending permission response resolves. Stop the late stream.
    page.evaluate("""()=>{
      navigator.mediaDevices.getUserMedia=opts=>new Promise(resolve=>{
        window.releaseLate=async()=>resolve(await webCamera(opts));
      });
    }""")
    click("camera");click("cameraCancel");released()
    page.evaluate("()=>releaseLate()")
    page.wait_for_function("stopped()")
    assert draft.count()==0
    click("camera");page.evaluate("KantuModelLab.close()")
    page.evaluate("()=>releaseLate()")
    page.wait_for_function("stopped()")
    assert page.evaluate("allTracks.length===9"),page.evaluate("allTracks.length")
    print("原生拍照返回、拒绝、取消与选图通过。浏览器虚拟相机拍照批注、九次媒体流释放、权限降级和延迟授权通过。")


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        context=browser.new_context(viewport={"width":390,"height":844},has_touch=True)
        context.grant_permissions(["camera"], origin="https://cadviewer.local")
        page=context.new_page();page.set_default_timeout(5500)
        errors=[];page.on("pageerror",lambda error:errors.append(str(error)))
        try:
            test(page)
            assert not errors,errors
        finally:
            context.close();browser.close()
