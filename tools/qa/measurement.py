# SPDX-License-Identifier: GPL-3.0-or-later
"""python3 -B tools/qa/measurement.py. Disposable offline browser contexts only."""
import json
from math import isclose
from playwright.sync_api import expect, sync_playwright
from dimensions import setup, STUDIO


def run(browser):
    errors=[]
    page=setup(browser,errors)
    other=setup(browser,errors)
    js=page.evaluate
    init="""() => {
        window.D=KantuDrawing;window.X=KantuDxf;
        window.reset=(size=20)=>{
            const doc=X.create(); doc.entities=[
                {type:"line",layer:"0",points:[[-size,0],[size,0]],id:"l"},
                {type:"circle",layer:"0",points:[[0,20]],r:6,id:"c"},
                {type:"polyline",layer:"0",points:[[-20,-10],[10,-10],[10,-22],[-20,-22]],closed:true,id:"p"},
                {type:"line",layer:"0",hidden:true,points:[[-10,3],[10,3]],id:"hidden"}];
            KantuStudio.openDocument(doc,"同名图.dxf");D.setView({center:[0,0],scale:4});
        };reset();
    }"""
    js(init)
    other.evaluate(init)
    def tap(*keys):
        for key in keys:
            page.locator(f'[data-kd="{key}"]').tap()
    def submit(**kwargs):
        for name,value in kwargs.items():
            page.locator(f'.kd-content [name="{name}"]').fill(str(value))
        page.locator('.kd-sheet button[type="submit"]').tap()
    def points(*args):
        v=js("D.getView()")
        rect=page.locator(".kd-editor canvas").bounding_box()
        for x,y in args:
            page.touchscreen.tap(rect["x"]+rect["width"]/2+(x-v["center"][0])*v["scale"],
                                 rect["y"]+rect["height"]/2-(y-v["center"][1])*v["scale"])
    def review(p):
        p.locator('[data-kd="more"]').tap()
        p.get_by_role("button",name="测量复核与交换").tap()
        expect(p.get_by_role("dialog",name="测量复核与交换")).to_be_visible()
    def choose(p,title):
        p.locator("dialog[open]").last.get_by_role("button",name=title).tap()
    def version():
        return js("D.getMeasurements()")

    tap("measure","settings")
    page.locator('[name="preset"]').select_option("5")
    submit()
    tap("area")
    for x,y in ((0,0),(20,0),(0,10)):
        tap("coord");submit(x=x,y=y)
    tap("finish")
    assert isclose(version()[0]["value"],2500),version()
    tap("records","editMeasure")
    def vertex(n):page.locator('.kd-content [name="point"]').fill(str(n))
    vertex(2);tap("insertBoundary","coord");submit(x=20,y=10)
    assert isclose(version()[0]["value"],5000) and len(version()[0]["points"])==4,version()
    tap("records");assert "周长 300" in page.locator(".kd-content").inner_text()
    tap("editMeasure");vertex(3);tap("changePoint","coord");submit(x=16,y=10)
    assert isclose(version()[0]["value"],4500),version()
    tap("records","editMeasure");vertex(3);tap("deleteBoundary")
    assert isclose(version()[0]["value"],2500) and len(version()[0]["points"])==3
    tap("records","editMeasure");vertex(2);tap("deleteBoundary")
    assert len(version()[0]["points"])==3
    js("D.close();reset(24)");assert not version()
    tap("measure","distance","coord");submit(x=1,y=1);tap("coord");submit(x=4,y=5)
    assert len(version())==1
    tap("records","clearMeasures");submit();assert not version()
    js("D.close();reset()");assert len(version())==1
    tap("measure","records","clearMeasures");submit();assert not version()
    js("D.close();reset()")
    print("PASS 1:5 三角形、插点、周长、移点、删除与本图清空保护")

    tap("measure","settings")
    page.locator('[name="preset"]').select_option("5")
    page.locator('[name="precision"]').select_option("4")
    submit()
    tap("distance")
    points((-20,0),(20,0))
    assert version()[0]["value"]==200 and version()[0]["precision"]==4
    tap("records","editMeasure")
    submit(title="基准线 <A>")
    tap("records","editMeasure","changePoint","coord")
    submit(x=-10,y=0)
    assert version()[0]["value"]==150
    tap("curveLength")
    points((6,20))
    assert isclose(version()[-1]["value"],60*3.141592653589793,abs_tol=1e-6)
    assert js("D.getDocument().entities.length") == 4
    fp=js("D.getFingerprint()")
    js("D.close();reset(24)")
    assert not version() and js("D.getFingerprint()")!=fp
    js("D.close();reset()")
    assert len(version())==2 and version()[0]["label"]=="基准线 <A>"
    assert not js("D.focus('hidden')")
    review(page)
    with page.expect_download() as result:
        choose(page,"导出复核包")
    content=result.value.path().read_bytes()
    assert json.loads(content)["fingerprint"]==fp
    assert not other.evaluate("D.getMeasurements()")
    review(other)
    with other.expect_file_chooser() as picker:
        choose(other,"导入复核包")
    picker.value.set_files({"name":"review.json","mimeType":"application/json","buffer":content})
    expect(other.locator(".kd-reviews .kt-row")).to_have_count(2)
    choose(other,"基准线 <A>")
    other.get_by_label("复核人").fill("乙")
    other.get_by_label("意见（可选）").fill("请核对端点")
    choose(other,"需复测")
    back=other.evaluate("D.exportMeasurements()")
    assert js("x=>D.importMeasurements(x)",back)=={"added":0,"reviews":1,"total":2}
    assert js("x=>D.importMeasurements(x).reviews",back)==0
    assert version()[0]["reviews"][0]["note"]=="请核对端点"
    js("KantuUI.closeAll();D.close();reset()")
    assert len(version()[0]["reviews"])==1
    tap("measure","records")
    page.locator('[data-kd="editMeasure"]').last.tap()
    tap("removeMeasure")
    submit()
    assert len(version())==1
    print("PASS 记录校准、改名删除、本机重开、同名隔离、两端导入复核和去重")

    js("D.focus('p')")
    tap("pick","props")
    page.locator('[name="color"]').fill("#bc3029")
    submit(width=2.5)
    prop=js("D.getSelection()[0]")
    assert prop["constantWidth"]==2.5 and prop["color"]=="#bc3029",prop
    reloaded=js("X.parse(X.encode(D.getDocument())).entities.find(e=>e.type==='polyline')")
    assert reloaded["color"]=="#bc3029" and reloaded["constantWidth"]==2.5,reloaded
    tap("undo")
    assert not js("D.getSelection()[0].constantWidth")
    tap("redo","paper")
    page.locator('[name="paper"]').select_option("black")
    page.locator('[name="widths"]').uncheck()
    submit()
    assert page.locator(".kd-board").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(0, 0, 0)"
    tap("regen")
    assert js("D.regenerate()") == 3
    assert js("D.getSelection()[0].constantWidth")==2.5
    print("PASS 图元颜色及常宽 DXF 回读、撤销重做、黑底和重生成")

    js("D.setView({center:[0,0],scale:4})")
    tap("edit","brush")
    points((-5,-10),(10,0))
    assert js("D.getDocument().entities[0].color")=="#bc3029"
    tap("divide")
    points((10,0))
    submit(count=4)
    assert js("D.getSelection().length")==3
    tap("undo","grip")
    points((20,0),(26,0))
    assert isclose(js("D.getDocument().entities[0].points[1][0]"),26,abs_tol=.3)
    tap("fill")
    points((-5,-10))
    submit()
    assert js("D.getSelection().every(e=>e.filled) && D.getSelection().length===2")
    assert js("X.parse(X.encode(D.getDocument())).entities.filter(e=>e.filled).length")==2
    tap("pick","polar","draw","line")
    points((-25,20),(-12,30))
    a,b=js("D.getSelection()[0].points")
    assert isclose(b[0]-a[0],b[1]-a[1],abs_tol=.01)
    tap("pick","polar","track","draw","point")
    points((11,32))
    assert js("D.getSelection()[0].points[0][0]")==10
    print("PASS 格式刷、定数等分、夹点、实心填充 DXF 回读、极轴和捕捉追踪")

    js("reset();D.focus('l');D.addEntities(KantuDimensions.build('aligned',D.getSelection(),{height:1,offset:6}).parts);D.focus('l')")
    tap("pick","props")
    submit(x1=30)
    label="D.getDocument().entities.find(e=>e.kantuDim).text"
    assert js(label)=="50.00"
    tap("undo")
    assert js(label)=="40.00"
    tap("redo")
    assert js(label)=="50.00"
    js("D.setView({center:[3,4],scale:5})")
    tap("measure","distance")
    points((-20,0),(30,0))
    previous=js("D.getView()")
    assert js("D.isDirty()") and version()
    page.add_script_tag(path=str(STUDIO/"tabs.js"))
    js("reset(28)")
    assert js("KantuTabs.list().length===1 && KantuTabs.list()[0].dirty")
    js("KantuTabs.switchTo(KantuTabs.list()[0].id)")
    assert js("D.getView()") == previous and js("D.isDirty()") and version()
    js("KantuTabs.switchTo(KantuTabs.list()[0].id)")
    assert not js("D.isDirty()") and not version()
    js("D.close()")
    assert js("D.getView()") == previous and js("D.isDirty()") and version()
    assert js("() => {const token=D.suspend();return D.resume(token) && !D.resume(token)}")
    tap("undo")
    assert js(label)=="40.00"
    tap("redo")
    assert js(label)=="50.00"
    print("PASS 尺寸与源对象同次撤销重做、多图会话恢复和单次令牌")

    for width,height,dark in [(320,568,False),(820,900,True)]:
        page.set_viewport_size({"width":width,"height":height})
        js("v=>document.body.classList.toggle('dark',v)",dark)
        review(page)
        assert page.locator("dialog[open]").last.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        js("KantuUI.closeAll()")
        tap("pick","paper")
        page.locator('[name="paper"]').select_option("white")
        submit()
        assert page.locator(".kd-board").evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)"
    assert not errors,errors
    print("PASS 320/820 明暗、白底与复核面板宽度")
    page.close();other.close()


if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        try:
            run(browser)
        finally:
            browser.close()
