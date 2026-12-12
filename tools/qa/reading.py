"""Offline foldable workspace, pointer gestures and preference persistence regression."""
import argparse
import base64
import json
import runpy
from pathlib import Path
from urllib.parse import unquote, urlparse

import pymupdf as fitz
from playwright.sync_api import sync_playwright

support = runpy.run_path(str(Path(__file__).with_name("feature-view.py")))
viewer = support["VIEWER"]
settle = support["settle"]
origin = support["URL"]


def boot(browser, out, baseline=None):
    page = browser.new_page(viewport={"width": 920, "height": 680}, has_touch=True, color_scheme="dark")
    page.set_default_timeout(5500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    binary, report = support["assembly"]()
    with fitz.open(viewer / "linked/arm-drawing.pdf") as pdf:
        data = pdf[0].get_pixmap().tobytes("png")
    frozen = baseline / viewer.relative_to(Path(__file__).resolve().parents[2]) if baseline else None
    if frozen:
        assert (frozen / "index.html").is_file() and (frozen / "linked/workspace-ui.js").is_file()
    def route(r):
        u = urlparse(r.request.url)
        if u.netloc != "cadviewer.local":
            return r.abort()
        if u.path == "/synthetic.mesh":
            return r.fulfill(body=binary, content_type="application/octet-stream")
        f = (viewer / unquote(u.path.lstrip("/"))).resolve()
        if not f.is_relative_to(viewer):
            return r.abort()
        if baseline:
            old = frozen / f.relative_to(viewer)
            if old.is_file():
                f = old
        return r.fulfill(path=f) if f.is_file() else r.fulfill(status=404)
    page.route("**/*", route)
    page.add_init_script("""window.Harmony = {
      restoreLocalProject() {
        window.reopens = (window.reopens || 0) + 1;
        ProjectLibrary.loaded({snapshot:"fixture-32",name:"重启测试",files:[{id:1,kind:"pdf",path:"装配.pdf",size:208}]});
      },
      renderRobotoDrawing(p,id) { LinkedDocs.showDrawing(id,window.drawing,"",1); }
    };""")
    page.goto(origin + "index.html")
    assert bool(page.evaluate("window.KantuPrefs" + " !== undefined")) == (not baseline), "wrong viewer version"
    page.evaluate("s=>{window.drawing=s}","data:image/png;base64,"+base64.b64encode(data).decode())
    page.evaluate("()=>openMesh('synthetic.mesh','assembly.cvm')")
    page.evaluate("""report=>{
      const code=document.querySelector("#home-arm .home-feature-copy small:nth-of-type(2)").textContent.split(" · ")[0];
      report.parts.forEach((p,i)=>p.name=code+"_右臂支座.SLDPRT-"+(i+1));
      RobotoRepo.ready(report); RobotoRepo.selectPart(1);
    }""",report)
    page.wait_for_function("document.querySelector('.linked-page img')?.naturalWidth > 0")
    settle(page)
    return page, errors


def sizes(page):
    return page.evaluate("""() => {
      const box = s=>document.querySelector(s).getBoundingClientRect();
      function area(s,b) {
        const r=box(s), p=box(b);
        return Math.round(Math.max(0,Math.min(r.right,p.right)-Math.max(r.left,p.left))*Math.max(0,Math.min(r.bottom,p.bottom)-Math.max(r.top,p.top)));
      }
      const controls=[...document.querySelectorAll("#appbar button, #arm-tools button, #arm-model-head button, #linked-doc button")].filter(x=>x.offsetWidth);
      const small=controls.filter(x=>x.offsetHeight<44||x.offsetWidth<44).map(x=>x.id||x.textContent);
      const overflow=["#appbar","#arm-project","#arm-model-head","#arm-tools","#linked-doc > header"].filter(q=>{const n=document.querySelector(q);return n.clientWidth && n.scrollWidth>n.clientWidth+2;});
      return {app:box("#viewer-workspace").top,toolbar:Math.round(box(".pr-viewport").top-box("#linked-doc").top),
        canvas:document.querySelector("#stage").inert?0:area("#view canvas","#stage"),paper:area(".linked-page img","#linked-body"),small,overflow};
    }""")


def multi(page,selector,kind="pinch"):
    box=page.locator(selector).first.bounding_box()
    outer=page.locator("#linked-body").bounding_box()
    x=(max(outer["x"],box["x"])+min(outer["x"]+outer["width"],box["x"]+box["width"]))/2
    y=(max(outer["y"],box["y"])+min(outer["y"]+outer["height"],box["y"]+box["height"]))/2
    session=page.context.new_cdp_session(page)
    def send(typ,points):
        session.send("Input.dispatchTouchEvent", {"type":typ,"touchPoints":[{"x":x+u,"y":y+v,"id":i} for i,(u,v) in enumerate(points)]})
    if kind=="pinch":
        send("touchStart",[(-26,0),(26,0)])
        for d in [30,35,40,46,51,56,62]:
            send("touchMove",[(-d,0),(d,0)])
    else:
        send("touchStart",[(0,0)])
        for d in [10,20,35,50,65,80,90]:
            send("touchMove",[(-d,-d)])
    send("touchEnd",[])
    session.detach()
    settle(page)


def control(page,key,value):
    page.locator(f'[data-pref="{key}"][data-value="{value}"]').click()


def checks(page,out):
    page.locator("#reading-open").click()
    for key,value in [("start","last"),("layout","model"),("hideSeconds",2),("font",130),("doubleTap","true")]:
        control(page,key,value)
    page.locator("#reading-about").click()
    assert page.locator("#kantu-about").is_visible()
    assert page.locator(".ka-handle").inner_text() == "Azhu9701"
    page.wait_for_function("document.getElementById('ka-robot').naturalWidth > 0")
    page.locator("[data-ka-panel=author]").click()
    assert page.locator(".ka-address").inner_text() == "https://github.com/Azhu9701"
    page.keyboard.press("Escape")
    assert not page.locator("#ka-detail").is_visible()
    page.locator(".ka-nav [data-ka-back]").click()
    assert page.locator("#reading-settings").is_visible()
    page.screenshot(path=out/"settings.png")
    page.locator("#reading-settings [data-close-panel]").click()
    print("large",sizes(page))
    page.locator("#reading-open").click(); control(page,"font",100)
    page.locator("#reading-settings [data-close-panel]").click()
    page.wait_for_selector("body.reading-idle")
    print("idle", sizes(page))
    assert page.locator("#arm-tools").is_hidden()
    page.screenshot(path=out/"idle.png")
    page.locator("#reading-wake").tap()
    assert page.locator("#arm-tools").is_visible()
    page.locator("#arm-tools [data-arm-tool=note]").click()
    page.wait_for_timeout(2220)
    assert page.locator("#arm-tools").is_visible()
    page.locator("#arm-tools [data-arm-tool=rotate]").click()
    page.locator("#arm-model-head [data-measure]").click()
    page.wait_for_timeout(2220)
    assert page.locator("#feature-measure").is_visible() and not page.locator("body.reading-idle").count()
    page.locator("#feature-measure").get_by_text("完成",exact=True).click()
    assert page.locator("#arm-tools").is_visible()
    page.evaluate("RobotoRepo.locatePart(RobotoRepo.context().part.code)")
    assert page.evaluate("RobotoRepo.context().part.index") == 1
    if page.locator(".pr-viewport [data-kantu-gesture]").count():
        multi(page,".pr-viewport")
        assert page.locator("[data-pr=fit]").inner_text() != "100%"
        page.locator("[data-pr=fit]").click()
    page.evaluate("""()=>{
      const t=document.createElement("table"); t.className="linked-table";
      for (let i=0;i<52;i++){const r=t.insertRow(); for(let j=0;j<9;j++)r.insertCell().textContent=`AC-${1000+i}-${j}`;}
      document.getElementById("linked-body").replaceChildren(t); window.clickCount=0; t.onclick=()=>window.clickCount++;
    }""")
    settle(page)
    multi(page,".linked-table")
    zoom=page.evaluate("Number(document.querySelector('.linked-table').style.zoom)")
    assert zoom>1.6, zoom
    scroll="() => {const el=document.getElementById('linked-body');return [el.scrollLeft,el.scrollTop]}"
    pos=page.evaluate(scroll)
    multi(page,".linked-table","pan")
    end=page.evaluate(scroll)
    assert end[0]>pos[0]+30 and end[1]>pos[1]+30,(pos,end)
    assert page.evaluate("window.clickCount") == 0
    print("pinch",zoom,"drag",pos,end)
    page.screenshot(path=out/"table.png")
    page.locator("#reading-open").click()
    for k in ("pinch","drag"): control(page,k,"true")
    control(page,"font",115);page.locator("#reading-settings [data-close-panel]").click()
    multi(page,".linked-table")
    assert page.evaluate("Number(document.querySelector('.linked-table').style.zoom)")==zoom
    pos=page.evaluate(scroll); multi(page,".linked-table","pan"); assert page.evaluate(scroll)==pos
    page.reload(); page.wait_for_selector(".local-project-dialog.is-open")
    assert page.evaluate("window.reopens")==1
    prefs=page.evaluate("KantuPrefs.get()")
    assert prefs==dict(start="last",layout="model",hideSeconds=2,font=115,pinch=False,drag=False,doubleTap=False),prefs
    print("reloaded",prefs)
    page.locator(".local-project-header button").click()
    page.evaluate("()=>openMesh('synthetic.mesh','assembly.cvm')")
    page.evaluate("r=>RobotoRepo.ready(r)",support["assembly"]()[1])
    assert page.locator("#linked-doc").is_hidden()
    page.evaluate("localStorage.setItem('kantu.reading.v1','broken')")
    page.reload(); assert page.evaluate("KantuPrefs.get().start")=="home"
    assert not page.evaluate("Boolean(window.reopens)")
    page.evaluate("() => { Storage.prototype.setItem=function(){throw new Error('storage unavailable')}; }")
    page.locator("#reading-open").click(); control(page,"font",130)
    assert "本机无法保存" in page.locator("#reading-confirm").inner_text()
    page.locator("#reading-settings [data-close-panel]").click();page.reload()
    assert page.evaluate("KantuPrefs.get().font")==100
    print("storage rejection: visible warning, reload default")


def main():
    args=argparse.ArgumentParser(); args.add_argument("output",type=Path); args.add_argument("--baseline",type=Path); opt=args.parse_args()
    opt.output.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        results={}
        for label,root in [("before",opt.baseline),("after",None)]:
            if label=="before" and not root: continue
            p,errors=boot(browser,opt.output,root); summary={}
            try:
                for w,h in [(884,1104),(920,680),(390,844),(920,680)]:
                    p.set_viewport_size({"width":w,"height":h});settle(p)
                    stats=sizes(p);summary[str(w)]=stats;print(label,w,stats)
                    p.screenshot(path=opt.output/f"{label}-{w}.png")
                    if label=="after" and w>=600:
                        assert not stats["small"] and not stats["overflow"],stats
                        if "before" in results:
                            for key in ["canvas","paper"]: assert stats[key]>results["before"][str(w)][key],stats
                results[label]=summary
                if label=="after": checks(p,opt.output)
                assert not errors,errors
            except Exception:
                p.screenshot(path=opt.output/"failure.png");print("errors",errors);raise
            finally: p.close()
        (opt.output/"areas.json").write_text(json.dumps(results,indent=2))
        browser.close()


if __name__=="__main__": main()
