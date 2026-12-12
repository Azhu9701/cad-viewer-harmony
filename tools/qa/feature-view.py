# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""Offline WebGL interaction checks. Run python3 tools/qa/feature-view.py [--screens DIR]."""
import argparse
import json
import math
import struct
from pathlib import Path
from urllib.parse import urlparse, unquote

from playwright.sync_api import sync_playwright

VIEWER = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer"
URL = "https://cadviewer.local/"


def assembly():
    # Two same-colour parts share an index buffer. A third forces a colour split.
    parts, points, indices = [], [], []
    for left, right, color in [(-18, -10, 0x65A1C5), (2, 14, 0x65A1C5), (21, 27, 0xACA22D)]:
        first = len(indices)
        base = len(points) // 3
        for z in (0, 4):
            points.extend([left, -5, z, right, -5, z, right, 5, z, left, 5, z])
        indices.extend(base + i for i in [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4,
                                         1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7])
        parts.append(dict(first=first, count=36, vfirst=base, vcount=8, color=color, name=f"Box-{base}"))
    header = struct.pack("<4sIII", b"CVM4", len(indices)//3, len(points)//3, 0xAAAAAA)
    cvm = header + struct.pack(f"<{len(points)*2}f", *points, *([0, 0, 1]*(len(points)//3)))
    return cvm + struct.pack(f"<{len(indices)}I", *indices), {"parts":parts}


def settle(page):
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")


def click(page, dx=0, dy=0, z=None):
    settle(page)
    box = page.locator("#view canvas").first.bounding_box()
    cam = page.evaluate("captureCadView().camera")
    if cam["orthographic"]:
        half = cam["halfHeight"] / cam["zoom"]
    else:
        depth = abs(cam["position"][2] - (cam["target"][2] if z is None else z))
        half = depth * math.tan(math.pi/8) / cam["zoom"]
    scale = box["height"] / (half*2)
    x = box["x"] + box["width"] / 2 + dx*scale
    y = box["y"] + box["height"] / 2 - dy*scale
    target = page.evaluate("([x,y])=>document.elementFromPoint(x,y)?.tagName", [x,y])
    assert target == "CANVAS", (target, box, x, y)
    page.mouse.click(x,y)
    return page.evaluate("lastCadFeature()")


def run(page, screens):
    binary, report = assembly()
    def serve(route):
        url = urlparse(route.request.url)
        if url.netloc != "cadviewer.local":
            return route.abort()
        if url.path == "/synthetic.mesh":
            return route.fulfill(body=binary, content_type="application/octet-stream")
        path = (VIEWER / unquote(url.path).lstrip("/")).resolve()
        if path.is_relative_to(VIEWER) and path.is_file():
            return route.fulfill(path=path)
        return route.fulfill(status=404)
    page.route("**/*", serve)
    page.goto(URL + "index.html")
    # Reproduce a live system change. A themed status bar alone cannot prove the Web content changed.
    for scheme, bg, panel in [("dark", "rgb(16, 20, 21)", "rgb(24, 30, 32)"),
                              ("light", "rgb(248, 250, 249)", "rgb(255, 255, 255)"),
                              ("dark", "rgb(16, 20, 21)", "rgb(24, 30, 32)")]:
        page.emulate_media(color_scheme=scheme)
        settle(page)
        page.wait_for_function("value=>document.querySelector('#engineering-chat').dataset.theme===value", arg=scheme, timeout=3000)
        colors = page.evaluate("""() => {
          const style = s => getComputedStyle(document.querySelector(s));
          return [style("body").backgroundColor,style("#linked-doc").backgroundColor,
                  style("#feature-measure").backgroundColor,style(".review-result").backgroundColor];
        }""")
        assert colors == [bg, panel, panel, panel], (scheme, colors)
    page.evaluate("() => openMesh('synthetic.mesh','assembly.cvm')")
    page.evaluate("report => setParts(report)",report)
    # A pre-instance draft is valid only when the envelope AND every projected edge agree.
    page.evaluate("""() => {
      const layer = document.createElement("section");
      const key = "kantu.roboto-part-drawings.v2";
      const a = assemblyPartDraft(0), b = assemblyPartDraft(1);
      const record = {...b,note:"instance1"};
      const part = i => ({name:"Motor", code:"", index:i, storageKey:JSON.stringify(["qa-boxes",i,"Motor"])});
      const seed = JSON.stringify({Motor:record}); localStorage.setItem(key,seed);
      const hasSheet = i => {layer.replaceChildren();PartDrafts.render(part(i),layer);return !!layer.querySelector("svg");};
      if (!hasSheet(1) || hasSheet(0)) throw Error("legacy drawing leaked between instances");
      if (localStorage.getItem(key)!==seed) throw Error("changed old draft during lookup");
      localStorage.setItem(key,JSON.stringify({Motor:{...record,paths:a.paths}}));
      if (hasSheet(1)) throw Error("accepted inconsistent projected edges");
      localStorage.removeItem(key);
    }""")
    assert page.evaluate("['Vector3','Group','Scene','Mesh','MeshStandardMaterial','BufferGeometry','BufferAttribute','OrthographicCamera','WebGLRenderer','OrbitControls','DirectionalLight','AmbientLight','Box3','BoxGeometry','Raycaster'].every(key => typeof Urdf3D[key] === 'function') && Number.isInteger(Urdf3D.DoubleSide)")
    assert page.evaluate("focusCadParts([1],true)")
    page.evaluate("setView('front')")
    page.locator("#toolbar [data-measure]").click()
    page.locator(".feature-actions select").select_option("face")
    settle(page)
    box = page.locator("#view canvas").first.bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+25,y, steps=4)
    page.mouse.up()
    assert page.evaluate("lastCadFeature()") is None
    page.evaluate("s=>{s.camera.position=[8,0,30];s.camera.target=[8,0,2];restoreCadView(s);openFeatureMeasure('face')}", page.evaluate("captureCadView()"))
    face = click(page)
    assert face and face["parts"][0]["index"] == 1 and face["value"] == 120, (face, page.locator("#feature-measure").inner_text())
    select = page.locator(".feature-actions select")
    select.select_option("edge")
    edge = click(page,0,4.94,4)
    assert edge and edge["value"] == 12, (edge,page.locator("#feature-measure").inner_text())
    select.select_option("planeDistance")
    assert click(page) is None
    page.evaluate("setView('back')")
    gap = click(page)
    assert gap and abs(gap["value"] - 4)<1e-5, gap
    page.evaluate("setView('front')")
    select.select_option("section")
    cut = page.evaluate("lastCadFeature()")
    assert cut["size"] == [12,10] and cut["total"] == 44, cut
    assert click(page,-5.98,0,2) is None
    span = click(page,5.98,0,2)
    assert span and abs(span["value"] - 12)<.02, span
    page.locator("[data-uncut]").click()
    page.evaluate("setSectionAxisOffset('z',2);toggleSectionAxis('z')")
    select.select_option("face")
    clipped = click(page)
    assert clipped and abs(clipped["anchors"][0]["point"][2])<1e-5, clipped
    page.evaluate("toggleSectionAxis('z')")
    page.locator("#feature-measure [data-close]").click()
    page.evaluate("setExplode(.37);focusCadParts([1],true);setView('front');toggleProjection();setArmTool('note')")
    click(page)
    assert page.evaluate("addArmNote('标注 A')")
    page.evaluate("setArmTool('rotate');setSectionAxisOffset('z',3);toggleSectionAxis('z');toggleWireframe()")
    settle(page)
    assert page.locator(".arm-note").is_hidden(), "clipped annotation remained visible"
    saved = page.evaluate("captureCadView()")
    assert saved["visibility"] == [False, True, False] and saved["notes"][0]["partIndex"] == 1, saved
    assert abs(saved["notes"][0]["point"][0]-8)<.1, saved["notes"]
    page.evaluate("toggleSectionAxis('z');setExplode(0);focusCadParts([]);setView('iso');toggleProjection();document.querySelector('.arm-note').click()")
    assert page.evaluate("captureCadView().visibility") == [True]*3
    assert page.locator("#cad-unhide").evaluate("button=>button.hidden")
    assert page.evaluate("s=>restoreCadView(s)",saved)
    assert page.locator("#cad-unhide").evaluate("button=>!button.hidden")
    actual = page.evaluate("captureCadView()")
    for key in ["visibility","section","notes","explode","wireframe","model"]:
        assert actual[key] == saved[key], (key, actual[key], saved[key])
    assert actual["camera"]["orthographic"] and actual["camera"]["zoom"] == saved["camera"]["zoom"]
    assert math.dist(actual["camera"]["position"],saved["camera"]["position"])<1e-5
    assert not page.evaluate("s=>restoreCadView({...s,visibility:[]})",saved)
    assert not page.evaluate("s=>restoreCadView({...s,camera:{...s.camera,position:[0,NaN,0]}})",saved)
    assert not page.evaluate("s=>restoreCadView({...s,notes:[{text:'x',partIndex:8,point:[0,0,0]}]})",saved)
    assert page.evaluate("captureCadView().visibility") == saved["visibility"]
    page.evaluate("toggleWireframe();toggleSectionAxis('z');focusCadParts([0],true)")
    settle(page)
    assert page.locator(".arm-note").is_hidden()
    page.evaluate("focusCadParts([1],true);setView('front');openFeatureMeasure('face')")
    settle(page)
    assert page.locator(".arm-note").is_visible()
    exp = click(page,2,0)
    assert exp and exp["value"] == 120 and exp["parts"][0]["index"] == 1, exp
    page.evaluate("setArmTool('area')")
    click(page,2,0)
    assert "416 mm²" in page.locator("#hint").text_content(), page.locator("#hint").text_content()
    page.evaluate("setArmTool('rotate');toggleProjection()")
    # Both a legacy isolated view and a new all-visible view must reopen the correct document.
    page.evaluate("""report=>{
      report.parts.forEach((p,i)=>p.name="Part"+i+".SLDPRT");
      window.Harmony={renderRobotoDrawing:()=>{}};
      RobotoRepo.ready(report);
      const open=()=>document.querySelector("[data-views]").click();
      const save=(value)=>{
        open();document.querySelector("#cad-view-form input").value=value;
        document.getElementById("cad-view-form").requestSubmit();
        document.getElementById("cad-views").close();
      };
      const restore=()=>{open();document.querySelector("#cad-view-list button").click();};
      focusCadParts([1],true);save("legacy");
      focusCadParts([]);RobotoRepo.selectPart(0);restore();
      if (RobotoRepo.context().part.index!==1 || !document.getElementById("linked-dock-part").textContent.includes("Part1")) throw Error("wrong isolated part");
      focusCadParts([]);RobotoRepo.selectPart(2);save("linked");
      RobotoRepo.selectPart(0);restore();
      if (RobotoRepo.context().part.index!==2 || !captureCadView().visibility.every(Boolean)) throw Error("wrong explicit selection");
    }""",report)
    # Change width on the same scene, keeping its selection, document and controls.
    for width,height in [(884,1104),(920,680),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        settle(page)
        wide = width >= 600
        assert page.evaluate("RobotoRepo.context().part.index") == 2
        assert "Part2" in page.locator("#linked-dock-part").text_content()
        assert page.locator("#linked-doc").is_visible()
        assert page.locator("#arm-model-head").is_visible() == wide
        assert page.locator("#workspace-model").is_visible() != wide
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if wide:
            sidebar = page.locator("#linked-doc").bounding_box()
            canvas = page.locator("#view canvas").first.bounding_box()
            assert canvas["width"]>200 and canvas["x"]+canvas["width"]<=sidebar["x"]+1, (canvas,sidebar)
            page.locator("#arm-full").click()
            assert page.locator("#linked-doc").bounding_box()["width"] >= width-2
            page.locator("#arm-exit-full").click()
        print("responsive",width,height,"selection",page.evaluate("RobotoRepo.context().part.index"))
    page.evaluate("RobotoRepo.resetAssembly();LinkedDocs.clear()")
    signature = page.evaluate("captureCadView().model.signature")
    assert page.evaluate("async()=>{const r=await readCadStep(new Uint8Array(await (await fetch('assets/review/pin.step')).arrayBuffer()));return r.success && r.meshes.length>0}")
    assert signature == page.evaluate("captureCadView().model.signature")
    page.evaluate("()=>openStep('assets/review/pin.step','pin.step','local-1')")
    assert not page.evaluate("s=>restoreCadView(s)",saved)
    page.evaluate("setView('front');openFeatureMeasure('diameter')")
    cam = page.evaluate("captureCadView().camera")
    # KT102 has Ø8 lands at Z=0..10 and 24..36. Pick the upper rim.
    dx, dy = 3.9-cam["target"][0], -cam["target"][1]
    diameter = click(page,dx,dy,36)
    assert diameter and diameter["source"] == "native" and abs(diameter["value"]-8)<.001, (diameter,page.locator("#feature-measure").inner_text())
    micro = page.evaluate("captureCadView()")
    select.select_option("center")
    center = click(page,dx,dy,36)
    assert center and center["source"] == "native" and math.dist(center["value"],[0,0,36])<.001, center
    assert page.evaluate("s=>restoreCadView(s)",micro)
    assert page.evaluate("lastCadFeature().kind") == "diameter"
    page.evaluate("openFeatureMeasure('diameter')")
    click(page,dx,dy,36)
    for width,height in [(390,844),(884,1104),(920,680),(892,840)]:
        page.emulate_media(color_scheme="light" if width>600 else "dark")
        page.set_viewport_size({"width":width,"height":height})
        settle(page)
        assert page.locator("#feature-measure").evaluate("e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().bottom<=innerHeight+1")
        if screens:
            screens.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=screens/f"feature-{width}.png")
    # Reuse both the file label and the project key. A different STEP must not hit the old mesh.
    page.evaluate("()=>openStep('assets/review/r19.step','pin.step','local-1')")
    assert not page.evaluate("s=>restoreCadView(s)",micro)
    assert page.evaluate("lastCadFeature()") is None
    page.evaluate("setView('front');openFeatureMeasure('centerDistance')")
    cam = page.evaluate("captureCadView().camera")
    # KT101 has four R3.3 mounting holes at (±35, ±22). Pick both top openings at Y=22.
    for index,x in enumerate([-35,35]):
        spacing = click(page,x+3.33-cam["target"][0],22-cam["target"][1],12)
        if not index and screens: page.screenshot(path=screens/"feature-first-hole.png")
        if not index:
            assert spacing is None and "第一圆心" in page.locator("#feature-measure").inner_text(), page.locator("#feature-measure").inner_text()
    assert spacing and spacing["source"]=="native" and abs(spacing["value"]-70)<.001,(spacing,page.locator("#feature-measure").inner_text())
    print("双孔",spacing["text"],spacing["entities"])
    if screens: page.screenshot(path=screens/"feature-two-holes.png")
    page.evaluate("clearProjectModel()")
    assert page.evaluate("!captureCadView() && !lastCadFeature() && !RobotoRepo.assemblyReady()")
    print(json.dumps({"face":face["text"],"edge":edge["text"],"planes":gap["text"],"section":span["text"],
                      "pin":diameter["text"],"entities":diameter["entities"],"restoredNote":actual["notes"]},ensure_ascii=False))


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--screens",type=Path)
    args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":390,"height":844})
        page.set_default_timeout(4500)
        errors=[]
        page.on("pageerror",lambda exc: errors.append(str(exc)))
        try:
            run(page,args.screens)
            assert not errors, errors
        finally:
            if errors: print("Page errors",errors)
            browser.close()
