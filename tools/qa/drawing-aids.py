# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline drawing aids and OLE rendering tests against the packaged viewer entry point."""
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright, expect
from embedded_fixture import make_dxf

VIEW=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"


def launch(browser,width,height,theme):
    page=browser.new_page(viewport={"width":width,"height":height},has_touch=True,color_scheme=theme)
    page.set_default_timeout(6500)
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    def serve(route):
        u=urlsplit(route.request.url)
        if u.hostname!="cadviewer.local":return route.abort()
        target=(VIEW/unquote(u.path.lstrip("/"))).resolve()
        if target.is_relative_to(VIEW) and target.is_file():return route.fulfill(path=target)
        return route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html",wait_until="domcontentloaded")
    page.wait_for_function("window.KantuDrawing && window.KantuEmbedded && window.KantuStudio")
    page.evaluate("window.D=KantuDrawing;window.X=KantuDxf;window.S=KantuStudio;window.E=KantuEmbedded")
    return page,errors


def draw_frame(page):
    page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")


def check_ole(page):
    js=page.evaluate
    js("""async bytes=>{
      const doc=X.parse(new Uint8Array(bytes)); S.openDocument(doc,"嵌图.dxf");await E.ready(doc);D.fit();
      window.pixel=(x,y)=>{
        const c=document.querySelector(".kd-board > canvas"),ctx=c.getContext("2d"),v=D.getView();
        const u=(c.clientWidth/2+(x-v.center[0])*v.scale)*c.width/c.clientWidth;
        const w=(c.clientHeight/2-(y-v.center[1])*v.scale)*c.height/c.clientHeight;
        return Array.from(ctx.getImageData(Math.floor(u),Math.floor(w),1,1).data);
      };
      window.redLine=x=>[0,.14,-.14].some(t=>{const [r,g,b,a]=pixel(x,-10+t);return r>190&&g<65&&b<65&&a>75;});
    }""", list(make_dxf("png")))
    draw_frame(page)
    assert js("D.getView().center")==[40,25],js("D.getView()")
    red,green=js("[pixel(30,50),pixel(30,10)]")
    assert red[:3]==[224,40,36] and green[:3]==[22,179,99],(red,green)
    assert js("E.dash(D.getDocument(),D.getDocument().entities[0],1)")==[12,6]
    assert js("[redLine(6),redLine(15),redLine(24)]")==[True,False,True]
    js("D.replaceDocument(E.setLayer(D.getDocument(),'虚线',{lineTypeEnabled:false}))")
    draw_frame(page)
    assert js("redLine(15)")
    js("D.replaceDocument(E.setLayer(D.getDocument(),'预览',{visible:false}))")
    draw_frame(page)
    assert js("pixel(30,50)")!=red
    js("D.fit()")
    assert js("D.getView().center")==[40,-10]
    assert "预览" not in js("D.getVisibleLayers()")
    page.locator('[data-kd="undo"]').tap()
    page.locator('[data-kd="undo"]').tap()
    js("D.fit()")
    draw_frame(page)
    assert js("pixel(30,50)")==red and not js("redLine(15)")
    print("PASS 主入口 OLE 像素方向、三点适屏、12/6 虚线、图层显隐与双撤销",red,green)
    page.locator('[data-kd="layers"]').tap()
    page.get_by_role("button",name="隔离 虚线",exact=True).tap()
    assert js("D.getVisibleLayers()")==["虚线"]
    js("D.close()")
    assert js("D.getVisibleLayers()")==[]


def exercise(page):
    from math import pi, cos, sin, isclose
    js=page.evaluate
    js("""()=>{
      if(!window.KantuDrawingAids)throw Error("主入口缺少辅助绘图模块");
      const doc=X.create();doc.layers.push({name:"主体",color:"#bc3029",visible:true,locked:false});
      doc.entities=[{id:"l",layer:"主体",type:"line",points:[[-24,0],[24,0]]},
        {id:"a",type:"text",points:[[-20,-25]],layer:"主体",text:"复核 AB1",height:2},
        {id:"b",type:"text",points:[[-10,-20]],layer:"主体",text:"复核 AB2",height:2,color:"#2266ee"},
        {id:"hidden",type:"text",points:[[-10,-5]],layer:"主体",text:"复核 AB3",hidden:true,height:2}];
      S.openDocument(doc,"手写与图层.dxf");D.setView({center:[0,0],scale:4});
    }""")
    cdp=page.context.new_cdp_session(page)
    canvas=page.locator('.kd-editor canvas[aria-label="二维绘图画布"]')
    def tap(key):page.locator(f'[data-kd="{key}"]').tap()
    def menu():
        tap("more")
        page.get_by_role("button",name="辅助绘图与图层").tap()
        expect(page.get_by_role("dialog",name="辅助绘图与图层")).to_be_visible()
    def choose(name):page.locator("dialog[open]").last.get_by_role("button",name=name).tap()
    def click_tool(name):
        menu()
        choose(name)
    def point(x,y):
        box=canvas.bounding_box()
        return (box["x"]+box["width"]/2+x,box["y"]+box["height"]/2+y)
    def touch(kind,coords):
        fingers=[]
        for i,(x,y) in enumerate(coords):
            sx,sy=point(x,y)
            fingers.append({"x":sx,"y":sy,"id":i+1})
        cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":fingers})
    def drag(points):
        touch("touchStart",points[:1])
        for pt in points[1:]:touch("touchMove",[pt])
        touch("touchEnd",[])
    def count():return js("D.getDocument().entities.length")
    def circle():return [(56*cos(i*2*pi/40),36+56*sin(i*2*pi/40)) for i in range(41)]
    def line():return [(i*7-90,-90+.4*sin(i)) for i in range(27)]
    def layer_view():
        click_tool("图层整理")
        return page.locator("dialog[open]").last

    original=js("D.getView()")
    click_tool("连续智能笔")
    drag(line())
    drag([(-70,-60),(55,-60),(55,24),(-70,24),(-70,-60)])
    drag(circle())
    assert js("D.getDocument().entities.slice(-3).map(e=>e.type)")==["line","polyline","circle"],page.locator(".kda-toolbar").inner_text()
    assert js("D.getView()") == original
    count_before=count()
    drag([(-80,-60),(-20,65),(40,-45),(80,15)])
    assert count()==count_before
    expect(page.locator(".kda-toolbar")).to_contain_text("重画")
    expect(page.locator(".kda-stroke")).to_be_visible()
    touch("touchStart",[(0,0)])
    touch("touchMove",[(20,30)])
    touch("touchCancel",[])
    assert count()==count_before
    touch("touchStart",[(-36,0),(36,0)])
    touch("touchMove",[(-56,0),(56,0)])
    touch("touchEnd",[])
    assert count()==count_before and js("D.getView().scale")>original["scale"]
    js("v=>D.setView(v)",original)
    page.locator('[data-aid="done"]').tap()
    tap("undo")
    assert count()==count_before-1
    tap("redo")
    assert count()==count_before
    click_tool("单笔识别")
    drag(line())
    expect(page.locator(".kda-toolbar")).to_be_hidden()
    assert count()==count_before+1
    tap("undo")
    click_tool("单笔识别")
    drag([(-92,-4),(-20,0),(38,0),(94,2)])
    assert js("D.getSelection()[0].points")==[[-24,0],[24,0]]
    tap("undo")
    print("PASS 真实触摸直线、矩形、圆、错误轨迹和中断均无误落点、单笔与连续绘制")

    click_tool("框选放大")
    drag([(-60,-40),(-35,-20),(20,20),(60,40)])
    assert js("D.getView().scale")>4
    click_tool("上一视图")
    assert js("D.getView()") == original
    drag([(0,0),(20,10),(40,20)])
    assert js("D.getView().center")!=original["center"]
    click_tool("上一视图")
    assert js("D.getView()") == original
    click_tool("放大镜与强光设置")
    page.locator('.kt-sheet [name="size"]').select_option("large")
    page.locator('.kt-sheet [name="position"]').select_option("left")
    page.get_by_label("强光黑白模式").check()
    page.get_by_label("连续绘制常规图元").check()
    choose("应用设置")
    assert page.locator(".kd-board").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)"
    touch("touchStart",[(0,0)])
    lens=page.locator(".kda-lens")
    expect(lens).to_be_visible(timeout=2000)
    assert lens.bounding_box()["width"]==178
    assert lens.bounding_box()["x"]-canvas.bounding_box()["x"]<=12
    touch("touchEnd",[])
    expect(lens).to_be_hidden()
    for size,pos,width in [("small","right",90),("medium","follow",132)]:
        click_tool("放大镜与强光设置")
        page.locator('.kt-sheet [name="size"]').select_option(size)
        page.locator('.kt-sheet [name="position"]').select_option(pos)
        choose("应用设置")
        touch("touchStart",[(-14,10)])
        expect(lens).to_be_visible(timeout=2000)
        first=lens.bounding_box()
        assert first["width"]==width
        if pos=="right":
            assert abs(first["x"]+width-canvas.bounding_box()["width"]+10)<1
        else:
            touch("touchMove",[(23,10)])
            draw_frame(page)
            assert lens.bounding_box()["x"]>first["x"]+30
        touch("touchEnd",[])
        expect(lens).to_be_hidden()
        js("v=>D.setView(v)",original)
    tap("draw");tap("line")
    for xy in [(-80,110),(0,110),(70,140)]:page.touchscreen.tap(*point(*xy))
    assert count()==count_before+2
    assert js("D.getDocument().entities.at(-1).points[0][0]===D.getDocument().entities.at(-2).points[1][0]")
    tap("cancel");tap("undo");tap("undo")
    print("PASS 框选放大、平移和上一视图、强光模式、半秒放大镜、连续直线")

    click_tool("定距与通过点偏移")
    choose("通过点偏移")
    page.touchscreen.tap(*point(80,0))
    page.touchscreen.tap(*point(92,64))
    selected=js("D.getSelection()[0]")
    assert isclose(selected["points"][0][1],-16,abs_tol=.3) and selected["layer"]=="主体",selected
    tap("undo")
    click_tool("定距与通过点偏移")
    page.locator('.kt-sheet [name="layer"]').select_option("current")
    page.get_by_label("偏移距离（图纸单位）").fill("7.25")
    choose("定距偏移")
    page.touchscreen.tap(*point(80,0))
    page.touchscreen.tap(*point(92,-55))
    selected=js("D.getSelection()[0]")
    assert isclose(selected["points"][0][1],7.25,abs_tol=.3) and selected["layer"]=="0",selected
    tap("undo")
    print("PASS 定距及通过点偏移，原层和当前层输出")

    js("D.focus('l');D.addEntities(KantuDimensions.build('aligned',D.getSelection(),{height:2,offset:3}).parts)")
    panel=layer_view()
    panel.locator('[name="layer"]').select_option("主体")
    panel.get_by_label("文字包含（可选）").fill("AB")
    expect(panel.locator(".kda-summary")).to_contain_text("2 个图元")
    panel.locator('[name="color"]').select_option("#2266ee")
    expect(panel.locator(".kda-summary")).to_contain_text("1 个图元")
    choose("定位筛选结果")
    assert js("D.getSelection()[0].text")=="复核 AB2"
    panel=layer_view()
    panel.locator('[name="layer"]').select_option("主体")
    panel.get_by_label("新图层名").fill("改名图层")
    choose("修改图层名称")
    assert js("D.getDocument().layers.some(l=>l.name==='改名图层')")
    assert not js("X.parse(X.encode(D.getDocument())).layers.some(l=>l.name==='主体')")
    tap("undo")
    assert js("D.getDocument().layers.some(l=>l.name==='主体')")
    tap("redo")
    panel=layer_view()
    panel.locator('[name="layer"]').select_option("改名图层")
    choose("锁定图层")
    assert js("D.getDocument().layers.find(l=>l.name==='改名图层').locked")
    assert not js("D.getSelection().length")
    tap("undo")
    js("D.focus(D.getDocument().entities.find(e=>e.layer==='改名图层' && e.type==='line'))")
    tap("pick");tap("props")
    page.locator('.kd-content [name="x1"]').fill("36")
    page.locator('.kd-sheet button[type="submit"]').tap()
    assert js("D.getDocument().entities.find(e=>e.kantuDim).text")=="60.00"
    tap("undo")
    assert js("D.getDocument().entities.find(e=>e.kantuDim).text")=="48.00"
    print("PASS 按文字和颜色筛选、隐藏过滤、图层改名 DXF 回读、锁定、关联尺寸与撤销")
    for width,height,dark in [(320,568,True),(840,960,False),(1024,700,True)]:
        page.set_viewport_size({"width":width,"height":height})
        page.emulate_media(color_scheme="dark" if dark else "light")
        panel=layer_view()
        assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        js("KantuUI.closeAll()")
    click_tool("单笔识别")
    page.mouse.move(*point(-60,40));page.mouse.down();page.mouse.move(*point(60,60),steps=15);page.mouse.up()
    assert js("D.getSelection()[0].type")=="line"
    print("PASS 320/840/1024 明暗屏宽和桌面鼠标识别")


if __name__=="__main__":
    with sync_playwright() as engine:
        browser=engine.chromium.launch(headless=True)
        try:
            page,errors=launch(browser,390,810,"dark")
            check_ole(page)
            exercise(page)
            assert not errors,errors
            page.close()
        finally:
            browser.close()
