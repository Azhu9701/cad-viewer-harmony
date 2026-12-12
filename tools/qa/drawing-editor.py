"""Offline touch tests. Run python3 tools/qa/drawing-editor.py with Playwright Chromium installed."""
from pathlib import Path
from math import isclose, pi
from playwright.sync_api import sync_playwright

STUDIO = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer/linked/studio"


def check(browser):
    page = browser.new_page(viewport={"width": 390, "height": 820}, has_touch=True, device_scale_factor=2)
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_content('<meta name="viewport" content="width=device-width,initial-scale=1"><body><button id="host">Host</button></body>')
    page.add_style_tag(path=str(STUDIO / "drawing.css"))
    for script in ["dxf.js", "measurement.js", "drawing.js"]:
        page.add_script_tag(path=str(STUDIO / script))
    js = page.evaluate
    js("""() => {
        window.D = window.KantuDrawing;
        window.KantuFiles = {save: async (name, data) => {window.saved={name, data}; return !window.cancel;}};
        window.KantuStudio = {more2d: () => window.moreOpened=true};
        window.reset = (entities=[]) => {
            const d=KantuDxf.create(); d.entities=entities; window.source=d; D.open(d,"机架.dwg");
            D.setView({center:[0,0],scale:4});
        }; reset();
    }""")
    board = page.locator(".kd-editor canvas")

    def button(name):
        return page.locator(f'.kd-editor [data-kd="{name}"]')

    def tap(*names):
        for name in names:
            button(name).tap()

    def submit(**values):
        for key, value in values.items():
            page.locator(f'.kd-content [name="{key}"]').fill(str(value))
        page.locator('.kd-sheet button[type="submit"]').tap()

    def pos(x, y):
        view = js("D.getView()")
        r = board.bounding_box()
        return (r["x"] + r["width"]/2 + (x - view["center"][0])*view["scale"],
                r["y"] + r["height"]/2 - (y - view["center"][1])*view["scale"])

    def points(*args):
        for x, y in args:
            page.touchscreen.tap(*pos(x, y))

    def entities():
        return js("D.getDocument().entities")

    def fresh(*objects):
        js("items => reset(items)", list(objects))

    def line(a, b):
        return {"type": "line", "points": [a, b]}

    def near(a, b, eps=.3):
        assert len(a) == len(b) and all(abs(x-y) < eps for x,y in zip(a,b)), (a,b)

    def frame():
        js("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")

    tap("line")
    points((-20, -10), (20, -10))
    assert len(entities()) == 1
    near(entities()[0]["points"][0], [-20, -10])
    assert js("D.getDocument()===source")
    tap("undo")
    assert not entities()
    tap("redo", "circle")
    points((0, 10))
    tap("enterRadius")
    submit(amount=6)
    assert entities()[1]["r"] == 6
    tap("point")
    points((-19, -9))
    assert entities()[2]["points"][0] == entities()[0]["points"][0]
    tap("snap", "rect")
    points((-15, -20), (-4, -13))
    tap("arc")
    points((-20, 10), (-12, 18), (-4, 10))
    tap("polyline")
    points((4, -20), (15, -21), (17, -27))
    tap("closePath", "text")
    points((0, 25))
    submit(text="立板 <1>", height=3, rotation=30)
    assert [e["type"] for e in entities()] == ["line", "circle", "point", "polyline", "arc", "polyline", "text"]
    tap("pick", "props")
    submit(text="立板 A")
    assert entities()[-1]["text"] == "立板 A"
    tap("draw", "dim")
    points((-20, -10), (20, -10), (20, -5))
    parts = js("D.getSelection()")
    assert len(parts) == 6 and len({e["measurementId"] for e in parts}) == 1
    tap("save")
    saved = js("[saved.name, KantuDxf.parse(saved.data).entities]")
    assert saved[0] == "机架.dxf" and len(saved[1]) == len(entities()), saved
    assert any(e.get("text") == "立板 A" for e in saved[1])
    tap("more")
    assert js("moreOpened")
    print("绘图、坐标吸附、撤销重做、文本属性、尺寸与 DXF 回读通过")

    fresh()
    tap("line", "coord")
    submit(x=1.25, y=-2.75)
    tap("coord")
    page.locator('[name="relative"]').check()
    submit(x=3, y=4)
    assert entities()[0]["points"] == [[1.25, -2.75], [4.25, 1.25]]
    tap("pick", "clear")
    points((2.75, -.75))
    assert len(js("D.getSelection()")) == 1
    tap("edit", "move")
    points((-20, -20), (-10, -10))
    near(entities()[0]["points"][0], [11.25, 7.25])
    tap("copy")
    points((-20, 0), (-10, 0))
    assert len({e["id"] for e in entities()}) == 2
    tap("mirror")
    points((0, -10), (0, 10))
    near(entities()[1]["points"][0], [-21.25, 7.25], .6)
    tap("rotate")
    points((0, 0))
    submit(amount=90)
    near(entities()[1]["points"][0], [-7.25, -21.25], .7)
    tap("scale")
    points((0, 0))
    submit(amount=.5)
    near(entities()[1]["points"][0], [-3.625, -10.625], .7)
    tap("delete")
    assert len(entities()) == 1
    tap("undo", "pick", "box")
    points((-20, -20), (25, 20))
    assert len(js("D.getSelection()")) == 2
    base = line([-25, 0], [25, 0])
    edge = line([0, -20], [0, 20])
    fresh(base, edge)
    tap("edit", "trim")
    points((0, 10), (10, 0))
    assert entities()[0]["points"] == [[-25, 0], [0, 0]]
    fresh(line([-25, 0], [-10, 0]), edge)
    tap("edit", "extend")
    points((0, 10), (-11, 0))
    assert entities()[0]["points"][-1] == [0, 0]
    tap("offset")
    points((-14, 0), (-14, 5))
    submit(amount=7)
    assert entities()[-1]["points"] == [[-25, 7], [0, 7]]
    for tool, kind in [("fillet", "arc"), ("chamfer", "line")]:
        fresh(base, edge)
        tap("edit", tool)
        points((15, 0), (0, 15))
        submit(amount=50)
        assert len(entities()) == 2 and page.locator(".kd-sheet").is_visible()
        submit(amount=4)
        assert len(entities()) == 3 and entities()[-1]["type"] == kind
        near(entities()[0]["points"][0], [4, 0])
        tap("undo")
        assert len(entities()) == 2 and entities()[0]["points"] == base["points"]
    print("数值落点、多选、移动复制、镜像旋转缩放、修剪延伸偏移、倒角圆角通过")

    fresh()
    tap("measure", "settings")
    submit(ratio=2)
    for name, pts, expected in [("distance", [(0, 0), (3, 4)], 10),
                                ("angle", [(10, 0), (0, 0), (0, 10)], 90),
                                ("area", [(0, 0), (10, 0), (10, 5), (0, 5)], 200),
                                ("length", [(0, 0), (10, 0), (10, 5)], 30),
                                ("sideArea", [(0, 0), (10, 0), (10, 5)], 120)]:
        tap(name)
        points(*pts)
        if name in ("length", "area", "sideArea"):
            tap("finish")
        if name == "sideArea":
            submit(height=4)
        result = js("D.getMeasurements().at(-1)")
        assert isclose(result["value"], expected, abs_tol=.1), result
    assert not entities()
    tap("records")
    page.locator('[data-record="0"]').tap()
    tap("annotate")
    assert len(entities()) == 6
    js("D.addEntities([{type:'circle',points:[[0,0]],r:12}]); D.setView({center:[0,0],scale:4})")
    for name, value in [("radius", 24), ("diameter", 48), ("arcLength", 48*pi)]:
        tap(name)
        points((-12, 0))
        assert isclose(js("D.getMeasurements().at(-1).value"), value, abs_tol=.1)
    print("比例、距离、面积、角度、连续长度、立面、半径、直径、弧长、记录转标注通过")

    fresh(base)
    tap("layers", "newLayer")
    submit(name="尺寸")
    tap("point")
    points((-10, 20))
    assert entities()[1]["layer"] == "尺寸"
    tap("layers")
    button("lock").last.tap()
    assert not js("D.getSelection()")
    tap("dismiss", "pick", "all")
    assert len(js("D.getSelection()")) == 1
    tap("layers")
    button("lock").last.tap()
    button("isolate").last.tap()
    tap("dismiss", "all")
    assert [e["layer"] for e in js("D.getSelection()")] == ["尺寸"]
    tap("layers")
    button("isolate").last.tap()
    button("visible").last.tap()
    assert not js("D.getSelection()")
    button("visible").last.tap()
    tap("dismiss", "all")
    assert len(js("D.getSelection()")) == 2
    tap("layers", "newLayer")
    submit(name="测试空层")
    tap("layers")
    button("drop").last.tap()
    assert js("D.getDocument().layers.length") == 2
    tap("dismiss")
    js("D.replaceDocument({...source,kantuReview:{n:1},entities:[...source.entities,{id:'l1',type:'point',points:[[11,12]],layout:'纸张'}]})")
    assert js("D.focus('l1') && D.getView().layout === '纸张' && D.getDocument().kantuReview.n===1")
    tap("undo")
    assert js("D.getDocument()===source && D.getView().layout==='Model'")
    js("window.cancel=true")
    tap("save", "back")
    assert button("discard").is_visible()
    tap("dismiss")
    js("window.cancel=false")
    tap("save", "back")
    assert not js("D.getDocument()")
    print("图层、布局、外部更新、保存取消保护与返回通过")

    fresh(base)
    fresh(base, {"type":"polyline", "closed":True, "points":[[-20,10],[10,10],[10,20],[-20,20]]})
    tap("measure", "pointLine")
    points((0,-10), (5,0))
    assert isclose(js("D.getMeasurements().at(-1).value"), 10, abs_tol=.2)
    tap("fixed")
    points((0,-10), (15,-10))
    submit(length=8)
    near(js("D.getMeasurements().at(-1).points[1]"),[8,-10])
    tap("contour")
    points((-10,10))
    assert js("D.getMeasurements().at(-1).value") == 300
    tap("pick", "shortcuts")
    submit(line="j")
    page.keyboard.press("j")
    assert "直线" in page.locator(".kd-step").inner_text()
    tap("cancel", "virtual", "draw", "point")
    x,y = pos(10,-15)
    page.touchscreen.tap(x,y+52)
    near(entities()[-1]["points"][0],[10,-15])
    print("点到直线、定距、闭合面积、自定义快捷键和虚拟鼠标精准落点通过")

    fresh(base)
    js("D.replaceDocument({...source,entities:[...source.entities,{id:'hidden',hidden:true,type:'point',points:[[20,20]]}]})")
    assert not js("D.focus('hidden')")
    tap("undo")
    cdp = page.context.new_cdp_session(page)
    def touch(kind, positions):
        cdp.send("Input.dispatchTouchEvent", {"type":kind, "touchPoints":[
            {"x":x, "y":y, "id":i+1} for i,(x,y) in enumerate(positions)]})
    cx, cy = pos(0,0)
    touch("touchStart", [(cx,cy)])
    touch("touchMove", [(cx+40,cy+20)])
    touch("touchEnd", [])
    near(js("D.getView().center"),[-10,5])
    tap("line")
    touch("touchStart", [(cx-30,cy),(cx+30,cy)])
    touch("touchMove", [(cx-60,cy),(cx+60,cy)])
    touch("touchEnd", [])
    frame()
    assert isclose(js("D.getView().scale"), 8, abs_tol=.1)
    assert len(entities()) == 1 and "起点" in page.locator(".kd-step").inner_text()
    tap("cancel", "fit")
    for width,height in [(320, 568), (690, 320), (840, 820)]:
        page.set_viewport_size({"width":width, "height":height})
        frame()
        js("document.documentElement.style.cssText='--bg:#13161e;--panel:#232633;--text:#eff5ff;--line:#374151;--selected:#143370;--accent:#97bdff'")
        tap("layers")
        layout=js("""() => {
            const q = sel => document.querySelector(sel);
            const nodes = [".kd-editor", ".kd-tabs", ".kd-top", ".kd-sheet", ".kd-content"];
            return [Math.max(...nodes.map(n=>q(n).scrollWidth-q(n).clientWidth)),
                    Math.min(...Array.from(document.querySelectorAll(".kd-editor button"),b=>b.offsetHeight)),
                    q(".kd-editor canvas").clientHeight, getComputedStyle(q(".kd-board")).backgroundColor];
        }""")
        assert layout[0]<=1 and layout[1]>=44 and layout[2]>=150 and layout[3]=="rgb(19, 22, 30)", layout
        tap("dismiss")
    js("D.close()")
    assert not page.locator(".kd-editor").count()
    print("触屏平移、双指缩放无误落点、窄屏/横屏/折叠屏、主题与最小触控高度通过")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        chromium = p.chromium.launch(headless=True)
        try:
            check(chromium)
        finally:
            chromium.close()
