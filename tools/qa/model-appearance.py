"""Generate a textured GLB and two PLY fixtures in memory. No private assets or network."""
import json
import struct
import zlib
from pathlib import Path
from urllib.parse import unquote,urlparse

from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"


def png(color):
    def chunk(tag,data):
        return struct.pack(">I",len(data))+tag+data+struct.pack(">I",zlib.crc32(tag+data))
    return (b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",2,2,8,6,0,0,0))+
            chunk(b"IDAT",zlib.compress((b"\0"+bytes(color)*2)*2))+chunk(b"IEND",b""))


def glb():
    data=bytearray(); views=[]
    def view(raw):
        views.append({"buffer":0,"byteOffset":len(data),"byteLength":len(raw)})
        data.extend(raw);data.extend(bytes(-len(data)%4))
        return len(views)-1
    pos=view(struct.pack("<12f",-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0))
    uv=view(struct.pack("<8f",0,0,1,0,1,1,0,1))
    normal=view(struct.pack("<12f",*([0,0,1]*4)))
    indices=view(struct.pack("<6H",0,1,2,0,2,3))
    images=[{"bufferView":view(png(rgb)),"mimeType":"image/png"} for rgb in [(225,180,110,255),(35,120,225,255)]]
    materials=[{"name":name,"doubleSided":True,"alphaMode":"BLEND" if alpha<1 else "OPAQUE",
                "pbrMetallicRoughness":{"baseColorFactor":[1,1,1,alpha],"baseColorTexture":{"index":0},
                 "metallicRoughnessTexture":{"index":1},"metallicFactor":.7,"roughnessFactor":.6},
                "occlusionTexture":{"index":1}} for name,alpha in [("Solid",1),("Clear",.5)]]
    doc={"asset":{"version":"2.0"},"scene":0,"scenes":[{"nodes":[0,1,2]}],
         "nodes":[{"name":name,"mesh":i%2,"translation":[1.35*i,0,0]} for i,name in enumerate(["Left","Right","HiddenPrivate"])],
         "meshes":[{"primitives":[{"attributes":{"POSITION":0,"TEXCOORD_0":1,"NORMAL":2},"indices":3,"material":i}]} for i in range(2)],
         "buffers":[{"byteLength":len(data)}],"bufferViews":views,"images":images,
         "textures":[{"source":0},{"source":1}],"materials":materials,
         "accessors":[{"bufferView":pos,"componentType":5126,"count":4,"type":"VEC3","min":[-.5,-.5,0],"max":[.5,.5,0]},
                      {"bufferView":uv,"componentType":5126,"count":4,"type":"VEC2"},
                      {"bufferView":normal,"componentType":5126,"count":4,"type":"VEC3"},
                      {"bufferView":indices,"componentType":5123,"count":6,"type":"SCALAR"}]}
    js=json.dumps(doc).encode();js+=b" "*(-len(js)%4)
    return struct.pack("<4sIII4s",b"glTF",2,len(js)+len(data)+28,len(js),b"JSON")+js+struct.pack("<I4s",len(data),b"BIN\0")+data


def ply(mesh=False):
    header=["ply","format ascii 1.0","element vertex 4","property float x","property float y","property float z","property float temperature"]
    if mesh: header += ["element face 2","property list uchar int vertex_indices","property float pressure"]
    body=["end_header","0 0 0 5","4 0 0 12","4 4 0 19","0 4 0 27"]
    if mesh: body += ["3 0 1 2 43","3 0 2 3 75"]
    return ("\n".join(header+body)+"\n").encode()


def test(page):
    def serve(route):
        u=urlparse(route.request.url);p=(ROOT/unquote(u.path.lstrip("/"))).resolve()
        if u.netloc!="cadviewer.local" or not p.is_relative_to(ROOT) or not p.is_file():return route.abort()
        return route.fulfill(path=p)
    page.route("**/*",serve);page.goto("https://cadviewer.local/index.html")
    def ingest(name,buf):
        page.evaluate("([name,bytes])=>KantuExchange.open({name,bytes:new Uint8Array(bytes)})",[name,list(buf)])
    ingest("material.glb",glb())
    page.evaluate("""bytes=>{
      const S=KantuScene;window.input=S.model.children;S.setVisibility([true,true,false]);setView("front");
      window.saved={};window.notices=[];window.KantuFiles={...KantuFiles,toast:m=>notices.push(m),
        pick:async()=>({name:"map.png",bytes:new Uint8Array(bytes)}),save:async(name,data)=>{saved[name.split(".").pop()]=data;return true;}};
      window.preview=()=>S.scene.children.find(o=>o!==S.model && o.isGroup && o.visible);
      window.item=i=>preview().children.find(p=>p.children[0].userData.part.index===i)?.children[0];
      window.pixel=()=>{
        S.renderer.render(S.scene,S.camera());const gl=S.renderer.getContext(), px=new Uint8Array(4);
        gl.readPixels(gl.drawingBufferWidth>>1,gl.drawingBufferHeight>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [...px];
      };
    }""",list(png((255,10,75,255))))
    assert page.evaluate("input.length===3 && !!input[0].material.map && !!input[0].material.roughnessMap && !input[2].visible")
    page.locator('[data-kt="tools"]:visible').first.click()
    page.locator("dialog[open] button").filter(has_text="三维显示与贴图").click()
    def click(key):
        page.locator(f'#kml [data-do="{key}"]:visible').first.click()
    def field(k):
        return page.locator(f'#kml [data-key="{k}"]')
    def body():
        return page.locator("#kml .kml-body").inner_text()
    assert page.evaluate("KantuModelLab.modelParts().length===2 && !document.querySelector('#kml').textContent.includes('HiddenPrivate')")
    for w,h,mode in [(360,640,"light"),(884,1104,"dark"),(390,844,"dark")]:
        page.set_viewport_size({"width":w,"height":h});page.emulate_media(color_scheme=mode)
        assert page.locator("#kml .kml-scroll").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    field("maFilter").select_option("transparent")
    assert "Right" in page.locator(".kma-list").inner_text() and "Left" not in page.locator(".kma-list").inner_text()
    field("scope").select_option("0");click("tab-assembly");click("focus");click("tab-appearance")
    page.evaluate("window.initial=item(0).geometry; window.originalMap=input[0].material.map;window.otherMap=item(1).material.map")
    assert "2×2" in body() and page.evaluate("item(0).geometry.attributes.uv.count===4 && item(1).material.opacity===.5")
    rgb=[]
    for key in ["aoMap","roughnessMap","metalnessMap"]:
        field("maChannel").select_option(key);click("maInspect")
        pixel=page.evaluate("pixel()")
        assert max(pixel[:3])-min(pixel[:3])<3, (key,pixel,page.evaluate("notices"))
        rgb.append(pixel[0])
    assert rgb[0]<rgb[1]<rgb[2],rgb
    click("maEnd");field("maChannel").select_option("map");click("maAssign")
    page.wait_for_function("item(0).material.map!==originalMap")
    assert page.evaluate("item(1).material.map===otherMap && input[0].material.map===originalMap && !input[2].visible")
    click("maRevert");assert page.evaluate("item(0).material.map===originalMap")
    click("maEdges");assert page.evaluate("item(0).children[0].geometry.attributes.position.count===8 && !item(1).children.length")
    field("maShrink").evaluate("e=>{e.value=35;e.dispatchEvent(new Event('input',{bubbles:true}))}");click("maApply")
    assert page.evaluate("item(0).geometry!==initial && item(0).geometry.attributes.position.count===6 && initial.attributes.position.count===4")
    click("maFlat");box=page.locator("#kml #view canvas").first.bounding_box()
    page.touchscreen.tap(box["x"]+box["width"]*.58,box["y"]+box["height"]*.58)
    assert "平面着色" in page.locator(".kml-status").inner_text(),page.locator(".kml-status").inner_text()
    click("tab-measure");assert page.evaluate("item(0).geometry===initial && !item(0).children[0].visible")
    click("tab-appearance");click("maReset");assert page.evaluate("item(0).geometry===initial && !item(0).children.length")
    field("maName").fill("改名 A");click("maRename");assert page.evaluate("input[0].name!=='改名 A' && KantuModelLab.modelParts()[0].name==='改名 A'")
    click("maRemove");assert page.evaluate("!item(0) && KantuModelLab.modelParts().length===1")
    export_names=page.evaluate("""()=>{const glb=KantuModelLab.toGLB();return JSON.parse(new TextDecoder().decode(glb.slice(20,20+new DataView(glb.buffer).getUint32(12,true)))).meshes.map(o=>o.name)}""")
    assert len(export_names)==1 and "Right" in export_names[0],export_names
    click("maRestore-0");click("maHide");assert page.evaluate("KantuModelLab.modelParts().length===1")
    click("maUnhide-0");click("tab-assembly");click("all");click("tab-save");click("out-obj")
    assert page.evaluate("saved.obj.includes('改名_A')&&!saved.obj.includes('HiddenPrivate')")
    click("close");assert page.evaluate("input[0].material.map===originalMap&&input[2].visible===false")
    for mesh in [False,True]:
        ingest("field.ply",ply(mesh));page.evaluate("KantuStudio.model()")
        click("tab-mesh");field("scalarMode").select_option(label="temperature");click("autoScale")
        assert field("low").input_value()=="5" and field("high").input_value()=="27"
        assert page.evaluate("item(0).material.vertexColors && item(0).geometry.attributes.color.count")==(6 if mesh else 4)
        if mesh:
            field("scalarMode").select_option(label="面 · pressure");click("autoScale")
            assert field("low").input_value()=="43" and field("high").input_value()=="75"
        click("close")
    print("真实 GLB / PLY、纹理分量像素、单件复原、移出还原、收缩、隐藏件导出隔离与点面标量通过",rgb)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        page.set_default_timeout(4000);errors=[]
        page.on("pageerror",lambda exc:errors.append(str(exc)))
        page.on("console",lambda msg:errors.append(msg.text[:500]) if "SHADER_ERROR" in msg.text else None)
        try:
            test(page);assert not errors,errors
        finally:
            if errors:print(errors)
            browser.close()
