"""Offline tour checks for both the demand-driven and continuous WebGL renderers."""
import argparse
import json
import math
import re
import runpy
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

SUPPORT = runpy.run_path(str(Path(__file__).with_name("feature-view.py")))
ROOT = Path(__file__).resolve().parents[2]


def test(browser, viewer, output, size, theme, reduced, ortho, renderer):
    width, height = size
    label = f"{width}-{theme}"
    page = browser.new_page(viewport={"width":width,"height":height}, color_scheme=theme, has_touch=True,
                            reduced_motion="reduce" if reduced else "no-preference")
    page.set_default_timeout(5500)
    capture = {"screen":label, "orthographic":ortho, "reducedMotion":reduced, "idle":{}}
    errors = []
    page.on("pageerror",lambda error: errors.append(str(error)))
    binary, assembly = SUPPORT["assembly"]()

    def route(request):
        u = urlsplit(request.request.url)
        if u.netloc != "cadviewer.local":
            errors.append(u.netloc)
            return request.abort()
        if u.path == "/sample.mesh":
            return request.fulfill(body=binary,content_type="application/octet-stream")
        path = (viewer / unquote(u.path.lstrip("/"))).resolve()
        if path.is_relative_to(viewer) and path.is_file():
            return request.fulfill(path=path)
        errors.append(u.path)
        return request.fulfill(status=404)

    js = page.evaluate
    loc = page.locator
    key = lambda name: loc(f'[data-kvt="{name}"]').first
    action = lambda name: page.get_by_role("button",name=re.compile(name)).first
    tour = loc(".kvt-player")
    glass = loc(".kvt-glass")

    def settle():
        SUPPORT["settle"](page)

    def still(name, drawing=False):
        settle()
        # Count frames actually drawn, not the number of calls into the tour API.
        counter = "window.drawFrames" if drawing else "KantuScene.renderer.info.render.frame"
        observe = """async drawing => {
          const count=()=>"""+counter+""";
          const pose=()=>{
            if (drawing) { const v=KantuDrawing.getView();return [...v.center,v.scale]; }
            const c=KantuScene.camera();return [...c.position.toArray(),...KantuScene.controls().target.toArray(),c.zoom];
          };
          const start=count(), before=document.body.classList.contains("reading-idle"), original=pose();
          let drift=0;
          for (let i=0;i<10;i++) {
            await new Promise(ok=>requestAnimationFrame(ok));
            const values=pose();
            drift=Math.max(drift,...values.map((v,k)=>Math.abs(v-original[k])/Math.max(1,Math.abs(original[k]))));
          }
          return [count()-start,before,document.body.classList.contains("reading-idle"),drift];
        }"""
        delta, before, after, drift = js(observe,drawing)
        assert drift < 1e-9, (name,"unexpected movement",drift)
        if drawing and not before and after:
            # The host auto-hides its reading toolbar after four seconds. This changes the body
            # class once and triggers the drawing editor’s theme observer. Check another quiet window.
            capture["toolbarHideRedraws"]=delta
            assert delta <= 1
            settle()
            delta, _, _, drift = js(observe,drawing)
            assert drift < 1e-9, (name,"unexpected movement",drift)
        capture["idle"][name]=delta
        if drawing or capture["renderer"] == "on-demand":
            assert delta == 0, (name,delta)
        else:
            # The original public viewer renders once every frame before loading a tour.
            # Require the same cadence at rest. A second loop would double the count.
            assert capture["idle"]["before"] == 10, capture["idle"]
            assert delta == capture["idle"]["before"], (name,delta)

    def shot(name):
        settle()
        assert tour.evaluate("""root=>{
          const box=root.querySelector(".kvt-stage").getBoundingClientRect();
          const controls=[...root.querySelectorAll("button")];
          return Math.min(box.width,box.height)>140 && root.scrollWidth<=root.clientWidth+1 &&
            root.scrollHeight<=root.clientHeight+1 && controls.every(b=>b.offsetHeight>=44 && b.offsetWidth>=44);
        }"""), (name,label)
        page.screenshot(path=output / f"{label}-{name}.png")

    def camera():
        return js("captureCadView().camera")

    def restored(initial):
        settle()
        after = camera()
        assert after["orthographic"] == initial["orthographic"]
        for prop in ("zoom","near","far"):
            assert math.isclose(after[prop],initial[prop]),(prop,after,initial)
        for prop in ("position","target","up"):
            assert math.dist(after[prop],initial[prop]) < 1e-6, (prop,after,initial)

    def tap_twice():
        rect = glass.bounding_box()
        for _ in range(2):
            page.touchscreen.tap(rect["x"]+rect["width"]*.52,rect["y"]+rect["height"]*.58)
        expect(tour).to_have_attribute("data-phase","已适应")

    def order():
        key("settings").tap()
        panel = loc(".kvt-options[open]")
        expect(panel).to_be_visible()
        panel.locator("select").select_option("1000")
        return panel

    try:
        page.route("**/*",route)
        page.goto("https://cadviewer.local/index.html")
        assert js("!!window.KantuTour && !!window.KantuStudio.pages.tour")
        assert loc('link[href$="studio/tour.css"]').count() == 1
        js("() => openMesh('sample.mesh','巡览样本.cvm')")
        js("parts => setParts(parts)",assembly)
        js("() => { WorkspaceUI.showViewer();setView('front'); }")
        if ortho:
            js("toggleProjection()")
        settle()
        initial = camera()
        assert initial["orthographic"] == ortho
        if renderer == "auto":
            renderer = "on-demand" if js("KantuScene.refresh.name") == "requestRender" else "continuous"
        capture["renderer"] = renderer
        still("before")
        loc("#toolbar [data-kt=tools]").tap()
        action("标准视图巡览").tap()
        expect(tour).to_be_visible()
        panel = order()
        expect(panel.locator("li")).to_have_count(7)
        for i in range(7):
            panel.locator("li input").nth(i).uncheck()
        key("apply").tap()
        expect(panel.locator(".kvt-error")).to_contain_text("请至少选择一个视图")
        for i in (0,2):
            panel.locator("li input").nth(i).check()
        for _ in range(2):
            action("上移 右视").tap()
        shot("order")
        key("apply").tap()
        key("play").tap()
        expect(loc(".kvt-status")).to_contain_text("右视")
        if not reduced:
            page.wait_for_function("""() => {
              const v=KantuScene.camera().position.clone().sub(KantuScene.controls().target).normalize();
              return v.x>.15 && v.x<.92 && v.z>.15;
            }""")
            key("play").tap()
            expect(tour).to_have_attribute("data-phase","已暂停")
            mid = camera()
            assert math.dist(mid["position"],initial["position"])>1
            capture["midwayPosition"]=mid["position"]
            shot("paused")
            still("paused-3d")
            key("play").tap()
        page.wait_for_function("KantuScene.camera().position.clone().sub(KantuScene.controls().target).normalize().x > .9999999")
        if reduced:
            expect(loc(".kvt-status")).to_contain_text("减少动态效果")
            still("reduced-3d")
        capture["rightPosition"]=camera()["position"]
        glass.tap()
        expect(tour).to_have_attribute("data-phase","已暂停")
        box = glass.bounding_box()
        page.mouse.move(box["x"]+60,box["y"]+60)
        page.mouse.wheel(0,-200)
        expect(tour).to_have_attribute("data-phase","手动查看")
        zoomed = camera()["zoom"]
        tap_twice()
        assert camera()["zoom"] < zoomed
        key("stop").tap()
        restored(initial)
        expect(key("stop")).to_be_disabled()
        expect(key("prev")).to_be_disabled()
        still("stopped-3d")
        key("next").tap()
        key("next").tap()
        expect(loc(".kvt-status")).to_contain_text("等轴测")
        expect(key("next")).to_be_disabled()
        shot("model")
        js("KantuStudio.back()")
        expect(tour).to_have_count(0)
        restored(initial)
        assert js("KantuScene.controls().enabled && KantuScene.controls().enableDamping")
        still("exit-3d")

        # Save through the real bookmark UI so the content fingerprint and storage contract are exercised.
        js("""() => {
          const doc=KantuDxf.create();doc.unit="mm";
          doc.entities=[{type:"line",points:[[-80,-35],[80,35]],layer:"0"},
            {type:"circle",points:[[-35,0]],r:14,layer:"0"},
            {type:"circle",points:[[35,0]],r:12,layer:"0"}];
          KantuStudio.openDocument(doc,"巡览样本.dxf");
          const ctx=document.querySelector(".kd-board canvas").getContext("2d");
          const original=ctx.clearRect.bind(ctx);window.drawFrames=0;
          ctx.clearRect=(...args)=>{window.drawFrames++;return original(...args)};
        }""")
        settle()
        loc("[data-kd=more]").tap()
        action("书签巡览").tap()
        expect(page.get_by_text("还没有可用书签",exact=True)).to_be_visible()
        js("KantuUI.closeAll()")
        for i,(x,scale) in enumerate([(-35,4),(35,5)]):
            js("v=>KantuDrawing.setView(v)",{"center":[x,0],"scale":scale,"layout":"Model"})
            loc("[data-kd=more]").tap()
            action("数据与测量").tap()
            action("视点书签").tap()
            panel = page.get_by_role("dialog",name="图纸书签")
            panel.locator("input").fill(["左侧孔位","右侧孔位"][i])
            panel.get_by_role("button",name="保存当前视点").tap()
            expect(panel.locator(".kt-row")).to_have_count(i+1)
            js("KantuUI.closeAll()")
        js("KantuDrawing.fit()")
        original = js("KantuDrawing.getView()")
        before = js("JSON.stringify(KantuDrawing.getDocument().entities)")
        loc("[data-kd=more]").tap()
        action("书签巡览").tap()
        expect(tour).to_be_visible()
        order()
        action("上移 右侧孔位").tap()
        key("apply").tap()
        key("play").tap()
        expect(loc(".kvt-status")).to_contain_text("右侧孔位")
        if not reduced:
            page.wait_for_function("() => {const x=KantuDrawing.getView().center[0];return x>1 && x<34}")
            capture["midwayCenter"] = js("KantuDrawing.getView().center")
        page.wait_for_function("KantuDrawing.getView().center[0]===35")
        assert js("KantuDrawing.getView().scale") == 5
        if reduced:
            still("reduced-2d",True)
        shot("drawing")
        page.wait_for_function("KantuDrawing.getView().center[0]===-35")
        expect(tour).to_have_attribute("data-phase","已播完",timeout=4200)
        assert js("KantuDrawing.getView().scale") == 4
        capture["lastBookmark"]=js("KantuDrawing.getView()")
        still("completed-2d",True)
        key("play").tap()
        glass.tap()
        expect(tour).to_have_attribute("data-phase","已暂停")
        still("interrupted-2d",True)
        key("stop").tap()
        assert original == js("KantuDrawing.getView()")
        still("stopped-2d",True)
        key("next").tap()
        tap_twice()
        assert abs(js("KantuDrawing.getView().center[0]"))<1e-6
        key("settings").tap()
        js("KantuStudio.back()")
        expect(loc(".kvt-options")).to_have_count(0)
        expect(tour).to_be_visible()
        key("next").tap()
        key("exit").tap()
        expect(tour).to_have_count(0)
        expect(loc(".kd-board canvas")).to_be_visible()
        assert original == js("KantuDrawing.getView()")
        assert before == js("JSON.stringify(KantuDrawing.getDocument().entities)")
        still("exit-2d",True)
        assert not errors,errors
        print(label, "PASS", capture,flush=True)
        return capture
    except Exception:
        page.screenshot(path=output / f"{label}-failure.png")
        print("Browser errors",errors,flush=True)
        raise
    finally:
        page.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--root",type=Path,default=ROOT,help="Project checkout to test")
    args.add_argument("--renderer",choices=["auto","on-demand","continuous"],default="auto")
    args.add_argument("--output",type=Path,required=True)
    opts = args.parse_args()
    opts.output.mkdir(parents=True,exist_ok=True)
    viewer = (opts.root / "entry/src/main/resources/rawfile/viewer").resolve()
    results = []
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            for size,scheme,reduced,ortho in [((375,812),"light",False,False),
                                              ((920,680),"dark",False,True),
                                              ((844,390),"light",True,False)]:
                results.append(test(browser,viewer,opts.output,size,scheme,reduced,ortho,opts.renderer))
        finally:
            browser.close()
    (opts.output / "tour-results.json").write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding="utf-8")
