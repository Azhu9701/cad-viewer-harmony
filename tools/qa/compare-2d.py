"""Offline comparison through the real Studio, browser file pickers, editor and CSV download."""
import argparse
import csv
import re
from pathlib import Path
from urllib.parse import unquote, urlsplit
from playwright.sync_api import expect, sync_playwright

VIEWER = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer"


def dxf(entities):
    values = [0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1027", 9, "$INSUNITS", 70, 4,
              0, "ENDSEC", 0, "SECTION", 2, "ENTITIES"]
    for entry in entities:
        values.extend([0, entry[0], 8, "0", *entry[1:]])
    return ("\n".join(map(str, [*values, 0, "ENDSEC", 0, "EOF"])) + "\n").encode()


BASE = dxf([("LINE",10,0,20,0,11,80,21,0), ("CIRCLE",10,10,20,15,40,3),
            ("CIRCLE",10,50,20,15,40,3), ("TEXT",10,8,20,25,40,4,1,"孔 A"),
            ("LINE",10,80,20,0,11,80,21,60), ("CIRCLE",10,30,20,50,40,5)])
NEXT = dxf([("LINE",10,3.5,20,-34,11,3.5,21,6), ("CIRCLE",10,11,20,1,40,1.5),
            ("CIRCLE",10,11,20,-19,40,2), ("TEXT",10,16,20,2,40,2,1,"孔 B",50,-90),
            ("LINE",10,3.5,20,-34,11,33.5,21,-34), ("CIRCLE",10,24,20,-15,40,2)])


def run(browser, out, width, height, theme):
    page = browser.new_page(viewport={"width":width,"height":height}, color_scheme=theme, has_touch=True)
    page.set_default_timeout(5500)
    prefix = f"{width}-{theme}"
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))

    def route(r):
        u = urlsplit(r.request.url)
        path = (VIEWER / unquote(u.path.lstrip("/"))).resolve()
        if u.netloc == "cadviewer.local" and path.is_relative_to(VIEWER) and path.is_file():
            return r.fulfill(path=path)
        errors.append(u.path)
        r.abort()

    def settle():
        page.evaluate("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))")

    def shot(name):
        settle()
        page.screenshot(path=out / f"{prefix}-{name}.png")
        assert page.locator(".kc-compare[open]").evaluate("e=>e.scrollWidth<=e.clientWidth+2"), name

    def choose(button, name, data):
        with page.expect_file_chooser() as chooser:
            button.click()
        chooser.value.set_files({"name":name,"mimeType":"application/dxf","buffer":data})

    def export(name):
        with page.expect_download() as captured:
            key("report").click()
        path = out / f"{prefix}-{name}.csv"
        captured.value.save_as(path)
        with path.open(encoding="utf-8-sig", newline="") as f:
            return list(csv.reader(f))

    el = page.locator
    key = lambda name: el(f'[data-kc="{name}"]').first
    choices = lambda name: page.get_by_role("button", name=re.compile(name)).first
    view = el(".kc-compare canvas")
    try:
        page.route("**/*", route)
        page.goto("https://cadviewer.local/index.html")
        el("#kt-launch [data-kt=drawing]").tap()
        choose(choices("打开图纸副本"),"基准.dxf",BASE)
        el("[data-kd=more]").tap()
        original = page.evaluate("JSON.stringify(KantuDrawing.getDocument().entities)")
        choose(choices("图纸对比"),"新版.dxf",NEXT)
        expect(key("diff")).to_have_text("差异 4")
        for k, txt in [("added","新增 1"),("removed","删除 1"),("changed","改动 2"),("same","不变 3")]:
            expect(key(k)).to_have_text(txt)
        shot("overlay")
        key("area").tap()
        box = view.first.bounding_box()
        page.mouse.move(box["x"]+3,box["y"]+3)
        page.mouse.down()
        page.mouse.move(box["x"]+box["width"]*.5,box["y"]+box["height"]-5,steps=6)
        page.mouse.up()
        expect(key("added")).to_have_text("新增 0")
        expect(key("changed")).to_have_text("改动 1")
        expect(key("removed")).to_have_text("删除 1")
        region = export("diff-region")
        assert ["新增","0"] in region and ["删除","1"] in region and ["改动","1"] in region
        assert float(region[3][2]) < 40 and float(region[3][6]) >= 39.99
        key("area").tap()
        expect(key("diff")).to_have_text("差异 4")
        key("settings").tap()
        key("scale").fill("0")
        key("apply").tap()
        expect(el(".kc-error")).to_have_text("比例必须大于 0")
        for k, value in {"scale":"2","angle":"90","dx":"12.005","dy":"-7","tol":"0.01"}.items():
            key(k).fill(value)
        key("apply").tap()
        expect(key("same")).to_have_text("不变 3")
        key("settings").tap()
        key("tol").fill("0.0001")
        key("apply").tap()
        expect(key("same")).to_have_text("不变 0")
        key("settings").tap()
        key("tol").fill("0.01")
        key("points").tap()
        shot("align")
        for i, x, y in [(0,0,0),(1,3.5,6),(0,80,0),(1,3.5,-34)]:
            left,bottom,right,top = [(0,0,80,60),(3.5,-34,33.5,6)][i]
            box = view.nth(i).bounding_box()
            w,h = box["width"],box["height"]
            k = .76*min(w/(right-left),h/(top-bottom))
            page.touchscreen.tap(box["x"]+w/2+k*(x-(left+right)/2),box["y"]+h/2-k*(y-(bottom+top)/2))
        expect(el(".kc-note")).to_contain_text("两点对齐")
        expect(el(".kc-note")).to_contain_text("平移 (12, -7)")
        expect(key("diff")).to_have_text("差异 4")
        key("split").tap()
        shot("linked")
        before = view.evaluate_all("items=>items.map(c=>c.toDataURL())")
        box = view.first.bounding_box()
        x,y = box["x"]+box["width"]/2,box["y"]+box["height"]/2
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+24,y-22,steps=5)
        page.mouse.up()
        settle()
        after = view.evaluate_all("items=>items.map(c=>c.toDataURL())")
        assert all(a!=b for a,b in zip(before,after)), "Both drawings must pan together"
        # A two-finger pinch on either canvas must also zoom its linked peer.
        session = page.context.new_cdp_session(page)
        def touch(kind, radius):
            points = [{"x":x+d*radius,"y":y,"id":i} for i,d in enumerate((-1,1))] if radius else []
            session.send("Input.dispatchTouchEvent", {"type":kind,"touchPoints":points})
        touch("touchStart", 18)
        touch("touchMove", 32)
        touch("touchMove", 43)
        touch("touchEnd", 0)
        settle()
        zoomed = view.evaluate_all("items=>items.map(c=>c.toDataURL())")
        assert all(a!=b for a,b in zip(after,zoomed)), "Both drawings must zoom together"
        session.detach()
        key("fit").tap()
        key("changed").tap()
        expect(el("[data-kc=item]")).to_have_count(2)
        key("item").tap()
        shot("selected")
        report = export("diff")
        assert ["改动","2"] in report and ["新增","1"] in report and ["不变","3"] in report
        assert any("孔 B" in str(row) for row in report)
        key("focus").tap()
        expect(el(".kc-compare")).to_have_count(0)
        assert page.evaluate("KantuDrawing.getSelection()[0].type") == "circle"
        el("[data-kd=more]").tap()
        choices("图形计数").tap()
        expect(el(".kc-summary")).to_have_text("共 2 个圆")
        key("settings").tap()
        key("resize").check()
        key("rotate").check()
        key("apply").tap()
        expect(el(".kc-summary")).to_have_text("共 3 个圆")
        key("area").tap()
        box = view.first.bounding_box()
        page.mouse.move(box["x"]+4,box["y"]+4)
        page.mouse.down()
        page.mouse.move(box["x"]+box["width"]*.5,box["y"]+box["height"]-5,steps=8)
        page.mouse.up()
        expect(el(".kc-summary")).to_have_text("共 2 个圆")
        shot("region")
        assert ["匹配","2"] in export("count")
        key("area").tap()
        expect(el(".kc-summary")).to_have_text("共 3 个圆")
        key("settings").tap()
        page.evaluate("KantuStudio.back()")
        expect(el(".kc-options")).to_have_count(0)
        page.evaluate("KantuCompare.back()")
        expect(el(".kc-compare")).to_have_count(0)
        assert original == page.evaluate("JSON.stringify(KantuDrawing.getDocument().entities)")
        assert not errors, errors
        print(prefix, "PASS 3 unchanged, 1 added, 1 removed, 2 changed. Count 2 -> 3 -> 2 -> 3",flush=True)
    except Exception:
        page.screenshot(path=out / f"{prefix}-failure.png")
        print("Page errors", errors, flush=True)
        raise
    finally:
        page.close()


if __name__ == "__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--output",type=Path,required=True)
    output=cli.parse_args().output
    output.mkdir(parents=True,exist_ok=True)
    (output / "base.dxf").write_bytes(BASE)
    (output / "next.dxf").write_bytes(NEXT)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            for size in [(375,812,"light"),(920,680,"dark"),(1280,800,"light")]:
                run(browser,output,*size)
        finally:
            browser.close()
