# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline browser regression with the real studio, drawing and DXF modules."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

STUDIO=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer/linked/studio"
HTML="""<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><style>
body{margin:0;background:var(--bg);font-family:sans-serif;--bg:#f5f7fb;--panel:#fff;--text:#152233;--line:#d0d5e1;--muted:#566473;--selected:#dfe9ff;--accent:#2054ed;--primary:#2054ed;--on-primary:white}
body.dark{--panel:#152234;--bg:#0a1123;--text:#f7f8ff;--muted:#bdcfe8;--accent:#a2c3ff;--line:#394c66;--selected:#203975}</style><body></body></html>"""


def setup(browser, errors):
    p=browser.new_page(viewport={"width":375,"height":667}, has_touch=True)
    p.set_default_timeout(3500)
    p.on("pageerror",lambda err: errors.append(str(err)))
    p.route("https://cadviewer.local/**",lambda route:route.fulfill(body=HTML,content_type="text/html"))
    p.goto("https://cadviewer.local/")
    for tag in ("studio","drawing","dimensions"):
        p.add_style_tag(path=str(STUDIO/(tag+".css")))
    for tag in ("files","studio","dxf","measurement","drawing","dimensions"):
        p.add_script_tag(path=str(STUDIO/(tag+".js")))
    p.evaluate("""()=>{const doc=KantuDxf.create(); const pi=Math.PI;
      const raw=[{id:"L1",type:"line",points:[[12,25],[42,65]]},
        {id:"L2",type:"line",points:[[12,25],[71,25]]},
        {id:"C",type:"circle",points:[[115,25]],r:10},
        {id:"A",type:"arc",points:[[80,50]],r:20,start:3*pi/2,end:pi/2},
        {id:"BR",type:"line",points:[[92,20],[92,80]]},
        {id:"txt1",type:"text",points:[[42,8]],text:"定位 A",height:4},
        {id:"txt2",type:"text",points:[[85,15]],text:"定位 B",height:4},
        {id:"txt3",type:"text",points:[[15,5]],text:"定位 C",height:4,hidden:true}];
      doc.entities=raw.map(e=>({...e,layer:"0"}));KantuStudio.openDocument(doc,"标准件.dxf");
    }""")
    return p


def menu(p,ids=None):
    if ids is not None:
        assert p.evaluate("ids=>KantuDrawing.focus(ids)",ids)
    p.evaluate("KantuStudio.more2d()")
    p.get_by_role("button",name="尺寸标注与定位").tap()
    expect(p.get_by_role("dialog",name="尺寸标注与定位")).to_be_visible()


def click(p,label):
    p.locator("dialog[open]").last.get_by_role("button",name=label).click()


def add(p,kind,ids,expected):
    menu(p,ids)
    click(p,kind+"标注")
    expect(p.locator(".kdim-value")).to_contain_text(expected)
    p.get_by_label("字高",exact=True).fill("1.8")
    if kind!="角度":
        p.get_by_label("偏移距离",exact=True).fill("5")
    p.get_by_label("端点样式",exact=True).select_option("tick")
    click(p,"添加标注")
    expect(p.locator("dialog[open]")).to_have_count(0)


def visible_flags(p):
    return p.evaluate("""()=>{const c=document.querySelector('.kdim-flags canvas');
      const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let count=0,x=0;for(let i=0;i<d.length;i+=4)if(d[i]>170&&d[i+1]<80&&d[i+3]>185){count++;x+=(i/4)%c.width;}
      return [count,x/(count||1)]}""")


def test(browser):
    errors=[]; p=setup(browser,errors)
    for w,h,dark in [(375,667,True),(820,960,False),(1280,760,True),(350,585,False)]:
        p.set_viewport_size({"width":w,"height":h})
        p.evaluate("d=>document.body.classList.toggle('dark',d)",dark)
        menu(p,["L1"])
        click(p,"坐标标注")
        box=p.locator("dialog[open]").last
        assert box.evaluate("d=>d.scrollWidth<=d.clientWidth && [...d.querySelectorAll('button')].every(b=>b.scrollWidth<=b.clientWidth+1)"),w
        expect(box.get_by_role("button",name="添加标注")).to_be_visible()
        p.evaluate("KantuStudio.back();KantuStudio.back();KantuStudio.back()")
        expect(p.locator("dialog[open]")).to_have_count(0)
    add(p,"坐标",["L1"],"X=12.00  Y=25.00")
    add(p,"对齐",["L1"],"50.00")
    add(p,"半径",["C"],"R10.00")
    add(p,"直径",["C"],"Ø20.00")
    add(p,"弧长",["A"],"62.83")
    add(p,"角度",["L1","L2"],"53.13°")
    add(p,"水平线性",["L1"],"30.00")
    add(p,"垂直线性",["L1"],"40.00")
    counts="()=>KantuDimensions.groups(KantuDrawing.getDocument(),'Model').map(g=>g.items.every(e=>e.hidden))"
    assert p.evaluate(counts)==[False]*8
    menu(p);click(p,"标注管理");click(p,"全选匹配");click(p,"隐藏所选")
    assert p.evaluate(counts)==[True]*8
    p.keyboard.press("Control+z")
    assert p.evaluate(counts)==[False]*8
    menu(p);click(p,"标注管理");click(p,"全选匹配")
    p.get_by_label("字高（留空不改）").fill("2.5");click(p,"应用样式")
    assert p.evaluate("KantuDrawing.getDocument().entities.filter(e=>e.type==='text'&&e.measurementId).every(t=>t.height===2.5)")
    menu(p,["A","BR"]);click(p,"相交弧线自动打断")
    p.get_by_label("交点来源",exact=True).select_option("selection")
    expect(p.locator(".kdim-value")).to_contain_text("新增 2 段")
    click(p,"按交点打断")
    arcs="KantuDrawing.getDocument().entities.filter(e=>e.type==='arc'&&!e.measurementId).length"
    assert p.evaluate(arcs)==3
    p.keyboard.press("Control+z");assert p.evaluate(arcs)==1
    menu(p);click(p,"文字红旗定位");p.get_by_label("查找文字",exact=True).fill("定位")
    click(p,"定位全部命中")
    expect(p.locator(".kdim-clear")).to_have_text("红旗 2/2 · 清除")
    initial=visible_flags(p);assert initial[0]>100,initial
    p.evaluate("()=>{const v=KantuDrawing.getView();KantuDrawing.setView({center:[v.center[0]+15/v.scale,v.center[1]]})}")
    p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
    shifted=visible_flags(p);assert abs(initial[1]-shifted[1]-15)<1,(initial,shifted)
    p.get_by_role("button",name="清除红旗").click()
    expect(p.locator(".kdim-flags")).to_have_count(0)
    assert p.evaluate("KantuDimensions.highlight('txt1',{duration:250})")==1
    expect(p.locator(".kdim-flags")).to_have_count(0)
    menu(p)
    with p.expect_download() as finished:
        click(p,"另存标注图纸")
    down=finished.value;assert down.suggested_filename=="标准件-标注.dxf"
    parsed=p.evaluate("""bytes=>{const doc=KantuDxf.parse(new Uint8Array(bytes));
      return [KantuDimensions.groups(doc,'Model').length,doc.entities.filter(e=>e.type==='text').map(e=>e.text)]}""",list(down.path().read_bytes()))
    assert parsed[0]==8 and "X=12.00" in parsed[1] and "Y=25.00" in parsed[1],parsed
    assert not errors,errors
    print("PASS: 4 screen sizes, 8 dimension tools, bulk visibility/undo, style, arc cuts/undo, moving red flags, DXF export and reload")
    p.close()


if __name__=="__main__":
    with sync_playwright() as engine:
        browser=engine.chromium.launch()
        try:
            test(browser)
        finally:
            browser.close()
