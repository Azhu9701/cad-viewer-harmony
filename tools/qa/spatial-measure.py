"""Exercise the actual touch picker on a box, hollow cylinder and tessellated sphere."""
from pathlib import Path
from urllib.parse import urlparse,unquote

from playwright.sync_api import sync_playwright

VIEWER=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"


def test(page):
    def serve(route):
        url=urlparse(route.request.url);path=(VIEWER/unquote(url.path).lstrip("/")).resolve()
        if url.netloc=="cadviewer.local" and path.is_relative_to(VIEWER) and path.is_file():
            return route.fulfill(path=path)
        return route.abort()
    page.route("**/*",serve);page.goto("https://cadviewer.local/index.html")
    page.evaluate("""()=>{
      const cube={p:[-5,-5,0,5,-5,0,5,5,0,-5,5,0,-5,-5,5,5,-5,5,5,5,5,-5,5,5],
        i:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]};
      const hollow={p:[],i:[]},ball={p:[],i:[]};
      for(let i=0;i<48;i++){
        const theta=i*Math.PI/24;for (const z of [0,4])for(const r of [10,5])hollow.p.push(r*Math.cos(theta),r*Math.sin(theta),z);
        const a=i*4,b=(i+1)%48*4;
        hollow.i.push(a,a+1,b+1,a,b+1,b,a+2,b+2,b+3,a+2,b+3,a+3,a,b,b+2,a,b+2,a+2,a+1,a+3,b+3,a+1,b+3,b+1);
      }
      for(let i=0;i<=24;i++)for(let j=0;j<48;j++){
        const x=i*Math.PI/24,y=j*Math.PI/24;ball.p.push(7*Math.sin(x)*Math.cos(y),7*Math.sin(x)*Math.sin(y),7*Math.cos(x));
        if(i<24){const a=i*48+j,b=i*48+(j+1)%48;
          if(i>0)ball.i.push(a,a+48,b);if(i<23)ball.i.push(a+48,b+48,b);}
      }
      window.boot=name=>{
        const m=({cube,hollow,ball})[name]; WorkspaceUI.showViewer();
        KantuScene.load([{name,attributes:{position:{array:m.p}},index:{array:m.i}}],name+".step");
        setView("front"); KantuStudio.model();
      };
      window.point=p=>{
        const S=KantuScene,c=S.camera(),box=S.renderer.domElement.getBoundingClientRect();c.updateMatrixWorld(true);
        const v=new S.THREE.Vector3(...p).project(c);
        return [box.left+(1+v.x)*.5*box.width,box.top+(1-v.y)*.5*box.height];
      };
      window.notices=[];window.KantuFiles={...KantuFiles,toast:m=>notices.push(m),
        save:async (n,v)=>{window.review=v;return true;},pick:async()=>({name:"review.json",bytes:new TextEncoder().encode(review)})};
    }""")
    def click(k):
        page.locator(f'#kml [data-do="{k}"]:visible').first.click()
    def field(k):
        return page.locator(f'#kml [data-key="{k}"]')
    def tap(p):
        x,y=page.evaluate("p=>point(p)",p);page.touchscreen.tap(x,y)
    def choose(k,coords):
        field("filter").select_option(k)
        for p in coords:tap(p)
        result=page.locator("#kml .kml-result")
        assert result.count(), (k,page.locator("#kml .kml-status").inner_text(),page.evaluate("notices"))
        return result.inner_text()
    def load(name):
        page.evaluate("k=>boot(k)",name);click("tab-measure");click("fit")
    load("cube")
    center=[0,0,5];x=[4.92,0,5];y=[0,4.92,5];nx=[-4.92,0,5]
    assert "距离 5 mm" in choose("pointLine",[center,x])
    assert "距离 0 mm" in choose("pointPlane",[center,[2,2,5]])
    assert "90°" in choose("lineLine",[x,y])
    assert "10 mm" in choose("lineLine",[x,nx])
    assert "夹角 0°" in choose("linePlane",[x,center])
    assert "夹角 0°" in choose("planePlane",[center,[2,2,5]])
    click("dimension");assert page.locator("#kml .kml-item").count()==1
    for shape in ["arrow3d","line3d","circle3d","square3d"]:
        field("kind").select_option(shape);tap([-1,-1,5]);tap([2,1,5])
    assert page.locator("#kml .kml-item").count()==5
    click("out-json");snapshot=page.evaluate("JSON.parse(review).notes")
    assert len(snapshot)==5 and all(len(n["points"])==2 for n in snapshot)
    for n in snapshot[1:]:
        assert len(n["orientation"])==3 and all(abs(p["point"][2]-5)<1e-5 for p in n["points"])
    click("close");page.set_viewport_size({"width":884,"height":1104});page.emulate_media(color_scheme="dark")
    page.evaluate("KantuStudio.model()");click("tab-notes");click("import")
    assert page.locator("#kml .kml-item").count()==5
    click("tab-views");click("view-iso");click("tab-notes");click("out-json")
    assert page.evaluate("JSON.parse(review).notes")==snapshot
    page.evaluate("()=>{const d=JSON.parse(review);d.notes[2].orientation=[2,0,0];window.review=JSON.stringify(d);}")
    click("import");assert page.evaluate("notices.at(-1).includes('无效')")
    assert page.locator("#kml .kml-item").count()==5
    click("close");load("hollow")
    edge=[5.08,0,4]
    assert "31.3935" in choose("curve",[edge])
    assert "距离" in choose("pointAxis",[[7,1,4],edge])
    assert "90°" in choose("axisPlane",[edge,[8,1,4]])
    click("close");load("ball");assert "半径 7 mm" in choose("sphere",[[1,1,6.8]])
    click("close")
    print("实际模型触摸选点、直线/平面组合、曲线、孔轴、球面及四类三维批注旋转读回通过")


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True);page.set_default_timeout(4000)
        errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
        try:
            test(page);assert not errors,errors
        finally:
            if errors:print(errors)
            browser.close()
