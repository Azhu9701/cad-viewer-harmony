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


def patterns():
    """Three-entity symbols, a non-match, coincident duplicates, an array and an unresolved link."""
    groups = [0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1027",9,"$INSUNITS",70,4,0,"ENDSEC",
              0,"SECTION",2,"BLOCKS",0,"BLOCK",2,"安装孔组",70,0,10,0,20,0,
              0,"LINE",8,"0",10,0,20,0,11,10,21,0,0,"CIRCLE",8,"0",10,2,20,4,40,1,0,"ENDBLK",
              0,"BLOCK",2,"外部参照",70,4,1,"other.dwg",0,"ENDBLK",0,"ENDSEC",0,"SECTION",2,"ENTITIES"]
    def symbol(x,y,layer="主体",turn=0,mirror=1,scale=1,label="A7"):
        def pair(u,v):
            u,v=u*scale,v*scale*mirror
            return (x-v,y+u) if turn else (x+u,y+v)
        bx,by=pair(20,0)
        cx,cy=pair(4,8)
        tx,ty=pair(12,10)
        groups.extend([0,"LINE",8,layer,10,x,20,y,11,bx,21,by,0,"CIRCLE",8,layer,10,cx,20,cy,40,2*scale,
                       0,"TEXT",8,layer,10,tx,20,ty,40,2*scale,1,label,50,turn])
    symbol(0,0)
    symbol(0,50,layer="辅助")
    symbol(70,0,turn=90)
    symbol(100,0,mirror=-1)
    symbol(30,80,scale=2)
    symbol(130,90,label="A8")
    symbol(0,0)
    groups.extend([0,"INSERT",8,"安装",2,"安装孔组",10,0,20,130,70,3,44,30,
                   0,"INSERT",8,"安装",2,"安装孔组",10,0,20,130,
                   0,"INSERT",2,"外部参照",10,0,20,0,0,"ENDSEC",0,"EOF"])
    return ("\n".join(map(str,groups))+"\n").encode()

PATTERNS = patterns()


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
        key("mirror").check()
        key("apply").tap()
        expect(el(".kc-note")).to_contain_text("镜像")
        key("undo").tap()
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
        # Independent browsing must leave the peer frozen and swap the physical canvas positions.
        key("independent").tap()
        settle()
        before = view.evaluate_all("items=>items.map(c=>c.toDataURL())")
        page.mouse.move(x,y)
        page.mouse.wheel(0,220)
        settle()
        await_zoom = view.evaluate_all("items=>items.map(c=>c.toDataURL())")
        assert before[0] != await_zoom[0] and before[1] == await_zoom[1]
        key("swap").tap()
        box_a, box_b = view.first.bounding_box(),view.nth(1).bounding_box()
        axis = "y" if width<760 else "x"
        assert box_a[axis] > box_b[axis], (box_a,box_b)
        shot("independent")
        key("swap").tap()
        key("independent").tap()
        key("fit").tap()
        key("changed").tap()
        expect(el("[data-kc=item]")).to_have_count(2)
        key("item").tap()
        key("next").tap()
        expect(el(".kc-detail")).to_contain_text("孔 B")
        key("prev").tap()
        expect(el(".kc-detail")).to_contain_text("半径 4")
        key("review").tap()
        expect(key("pending")).to_have_text("待复核 3")
        key("undo").tap()
        expect(key("pending")).to_have_text("待复核 4")
        key("redo").tap()
        expect(key("pending")).to_have_text("待复核 3")
        key("item").tap()
        shot("selected")
        report = export("diff")
        assert ["已复核","1"] in report and sum(1 for r in report if r and r[-1]=="已复核")==1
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
        page.reload()
        el("#kt-launch [data-kt=drawing]").tap()
        choose(choices("打开图纸副本"),"组合与块.dxf",PATTERNS)
        el(".kd-board canvas").wait_for()
        original = page.evaluate("KantuDxf.write(KantuDrawing.getDocument())")
        def editor_pick(center, coords):
            page.evaluate("c=>KantuDrawing.setView({center:c,scale:10})",center)
            settle()
            canvas = el(".kd-board canvas").bounding_box()
            for x,y in coords:
                page.touchscreen.tap(canvas["x"]+canvas["width"]/2+10*(x-center[0]),
                                     canvas["y"]+canvas["height"]/2-10*(y-center[1]))
        editor_pick([10,5],[(8,0),(6,8),(12,10)])
        initial_ids = set(page.evaluate("KantuDrawing.getSelection().map(e=>e.id)"))
        assert len(initial_ids)==3
        el("[data-kd=more]").tap()
        choices("图形计数").tap()
        expect(el(".kc-summary")).to_have_text("共 2 组")
        expect(el(".kc-files")).to_contain_text("未展开 1")
        key("settings").tap()
        key("tol").fill("-1")
        key("apply").tap()
        expect(el(".kc-error")).to_contain_text("非负数")
        key("tol").fill("0.01")
        for control in ("rotate","mirror","resize"):
            key(control).check()
        key("apply").tap()
        expect(el(".kc-summary")).to_have_text("共 5 组")
        shot("combinations")
        report = export("combinations")
        matches=[r for r in report if len(r)>10 and r[0]=="匹配"]
        assert len(matches)==5 and all(len(r[1].split(" / "))==3 for r in matches)
        assert set(matches[0][1].split(" / ")) == initial_ids
        assert len(set(v for r in matches for v in r[1].split(" / ")))==15
        assert sum(r[-2]=="是" for r in matches)==1 and sum(float(r[-3])==2 for r in matches)==1
        assert any("未展开 1" in str(row) for row in report) and not any("other.dwg" in str(row) for row in report)
        key("settings").tap()
        key("layer").select_option("辅助")
        key("apply").tap()
        expect(el(".kc-summary")).to_have_text("共 1 组")
        key("undo").tap()
        expect(el(".kc-summary")).to_have_text("共 5 组")
        key("settings").tap()
        key("selection").check()
        key("apply").tap()
        expect(el(".kc-summary")).to_have_text("共 1 组")
        key("undo").tap()
        key("area").tap()
        box = view.first.bounding_box()
        page.mouse.move(box["x"]+14,box["y"]+14)
        page.mouse.down()
        page.mouse.move(box["x"]+box["width"]*.5,box["y"]+box["height"]-3,steps=8)
        page.mouse.up()
        expect(el(".kc-files")).to_contain_text("已框选")
        expect(el(".kc-summary")).to_have_text("共 4 组")
        assert ["匹配","4"] in export("combination-region")
        key("area").tap()
        key("item").tap()
        key("focus").tap()
        expect(el(".kc-compare")).to_have_count(0)
        assert set(page.evaluate("KantuDrawing.getSelection().map(e=>e.id)"))==initial_ids
        el("[data-kd=more]").tap()
        choices("图形计数").tap()
        key("settings").tap()
        key("block").select_option("安装孔组")
        key("apply").tap()
        expect(el(".kc-summary")).to_have_text("共 3 个块实例")
        key("item").tap()
        shot("blocks")
        blocks=export("blocks")
        instances=[r for r in blocks if len(r)>10 and r[0]=="匹配"]
        assert len(instances)==3 and len(set(r[10] for r in instances))==3
        assert all(r[9]=="安装孔组" and r[11]=="2" for r in instances)
        key("focus").tap()
        expect(el(".kc-compare")).to_have_count(0)
        assert len(page.evaluate("KantuDrawing.getSelection()"))==2
        # Clicking one member of a block selects the complete visible instance as a sample.
        editor_pick([35,132],[(30,124),(35,130)])
        assert len(page.evaluate("KantuDrawing.getSelection()"))==1
        el("[data-kd=more]").tap()
        choices("图形计数").tap()
        expect(el(".kc-summary")).to_have_text("共 3 个块实例")
        key("sample").tap()
        key("fit").tap()
        settle()
        canvas=view.first.bounding_box()
        scale=.76*min(canvas["width"]/150,canvas["height"]/145)
        for x,y in [(10,0),(6,8),(12,10),(12,10),(12,10)]:
            page.touchscreen.tap(canvas["x"]+canvas["width"]/2+(x-75)*scale,
                                 canvas["y"]+canvas["height"]/2-(y-62.5)*scale)
        expect(key("sample")).to_have_text("完成取样 3")
        shot("pick-sample")
        key("sample").tap()
        expect(el(".kc-summary")).to_have_text("共 2 组")
        key("undo").tap()
        expect(el(".kc-summary")).to_have_text("共 3 个块实例")
        # Each filtered group supplies one number. The editor must undo all numbers in one step.
        key("number").tap()
        numbering=page.get_by_role("dialog",name="自动编号")
        expect(numbering).to_contain_text("共 3 组")
        numbering.get_by_label("编号前缀").fill("KC-")
        numbering.get_by_role("button",name="生成编号").tap()
        expect(el(".kc-compare")).to_have_count(0)
        labels=page.evaluate("KantuDrawing.getDocument().entities.filter(v=>v.text?.startsWith('KC-')).map(v=>v.text)")
        assert labels==["KC-01","KC-02","KC-03"],labels
        el("[data-kd=undo]").tap()
        assert page.evaluate("KantuDxf.write(KantuDrawing.getDocument())")==original
        el("[data-kd=redo]").tap()
        assert page.evaluate("KantuDrawing.getDocument().entities.filter(v=>v.text?.startsWith('KC-')).length")==3
        el("[data-kd=undo]").tap()
        assert original==page.evaluate("KantuDxf.write(KantuDrawing.getDocument())")
        print(prefix,"PASS: 5 groups, 3 block instances, layer and region, independent views and review CSV",flush=True)
        if width==920:
            # Drive the actual picker and editor, then page beyond the first 60 results.
            stress = dxf(("CIRCLE",10,x*40+offset,20,y*40,40,r)
                         for y in range(50) for x in range(100) for offset,r in [(0,2),(10,1)])
            page.reload()
            el("#kt-launch [data-kt=drawing]").tap()
            choose(choices("打开图纸副本"),"万孔 DXF.dxf",stress)
            el(".kd-board canvas").wait_for()
            assert page.evaluate("KantuDrawing.getDocument().entities.length")==10000
            editor_pick([5,0],[(2,0),(11,0)])
            assert len(page.evaluate("KantuDrawing.getSelection()"))==2
            el("[data-kd=more]").tap()
            choices("图形计数").tap()
            expect(el(".kc-summary")).to_have_text("共 5000 组")
            expect(el("[data-kc=item]")).to_have_count(60)
            key("page").tap()
            expect(el("[data-kc=item]")).to_have_count(120)
            el("[data-kc=item]").nth(60).tap()
            shot("10000-holes")
            key("focus").tap()
            expect(el(".kc-compare")).to_have_count(0)
            assert sorted(page.evaluate("KantuDrawing.getSelection().map(e=>e.points[0][0])"))==[2400,2410]
            print(prefix,"PASS: 10000 real DXF circles, 5000 groups, page 2 focused pair 61",flush=True)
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
    (output / "patterns.dxf").write_bytes(PATTERNS)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            for size in [(375,812,"light"),(920,680,"dark"),(1280,800,"light")]:
                run(browser,output,*size)
        finally:
            browser.close()
