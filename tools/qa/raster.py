#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Offline tests use generated images and the actual application menu. No page scripts replaced."""
import base64, io, hashlib, urllib.request, runpy, argparse
from pathlib import Path
from urllib.parse import urlparse, unquote
from PIL import Image, ImageDraw
import pymupdf as fitz
from playwright.sync_api import sync_playwright
VIEWER=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"
HISTORY_URL="https://patentimages.storage.googleapis.com/c9/47/b2/d2a511b818d8a6/US381968.pdf"
HISTORY_SHA="bb886d72d5a26058df0ce3a203dd114956f616702d561305dddf317d67d35eb6"


def load(page):
    def serve(route):
        url=urlparse(route.request.url)
        path=(VIEWER/unquote(url.path).lstrip("/")).resolve()
        if url.netloc!="cadviewer.local" or not path.is_relative_to(VIEWER): return route.abort()
        return route.fulfill(path=path) if path.is_file() else route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html",wait_until="load")
    page.set_default_timeout(6500)
    assert page.evaluate("!!window.KantuRaster && !!window.KantuDrawing && !!window.KantuPlot")
    assert page.locator('link[href$="/raster.css"]').count()==1


def image(dark=False,kind="PNG",grid=False):
    bg,fg=("black","white") if dark else ("white","black")
    img=Image.new("RGB",(720,460),bg)
    pen=ImageDraw.Draw(img)
    if grid:
        for y in (30,130,230): pen.line((30,y,460,y),fill=fg,width=3)
        for x in (30,460): pen.line((x,30,x,230),fill=fg,width=3)
        pen.line((220,130,220,230),fill=fg,width=3)
    else:
        pen.rectangle((35,30,215,145),outline=fg,width=4)
        pen.line((280,26,636,153),fill=fg,width=4)
        pen.ellipse((65,222,241,398),outline=fg,width=4)
        pen.arc((412,220,568,376),27,274,fill=fg,width=4)
    stream=io.BytesIO();img.save(stream,format=kind,quality=94)
    return stream.getvalue()


def sample_pdf():
    d=fitz.open()
    for i in range(4):
        pg=d.new_page(width=720,height=460)
        if i!=3: pg.insert_image(pg.rect,stream=image())
        if i==1: pg.set_rotation(90)
        if i>=2:
            pg.draw_line((20,190),(676,190),color=(1,0,0),width=2)
            pg.insert_text((310,420),"图框",fontname="china-s",fontsize=20)
    return d.tobytes()


def b64(data):
    return base64.b64encode(data).decode()


def check_geometry(page):
    out=page.evaluate("""async ([png,jpg,webp,table,pdf])=>{
      const R=KantuRaster, P=KantuPlot;
      const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      const trace=(f,opts)=>R.trace(f.canvas.getContext("2d").getImageData(0,0,f.width,f.height),opts);
      const imgs=[];let result;
      for(const data of [png,jpg,webp,table]) {
        const src=await R.imageSource({name:"纸图",bytes:bytes(data)});
        const f=R.rotated(src);const a=trace(f,data===table?{mode:"table"}:{});
        const t=a.entities.map(e=>e.type).sort();
        const doc=R.materialize(f,a.entities,R.calibration([10,20],[210,20],100)).doc;
        if (data===png) result=KantuDxf.write(doc);
        const read=KantuDxf.parse(KantuDxf.write(doc));
        imgs.push({invert:a.invert,types:t,read:read.entities.length,
          outline:trace(f,{mode:"outline"}).entities.length,
          circle:read.entities.find(e=>e.type==="circle")?.r,
          grid:data===table?read.entities.map(e=>e.points):null});
      }
      const pages=await P.importPdf(bytes(pdf));const sheets=[];
      for(const p of pages){
        if(!p.images){sheets.push([p.kind,p.doc.entities.length]);continue;}
        const layer=await P.rasterPage(bytes(pdf),p.page,720);
        const frame=R.rotated({...layer,doc:p.doc,page:p.page});
        const a=trace(frame);const doc=R.materialize(frame,a.entities).doc;
        const shapes=KantuDxf.parse(KantuDxf.write(doc)).entities;
        sheets.push([p.kind,shapes.length,shapes.map(e=>e.type).sort(),frame.width,frame.height,
          shapes.filter(e=>e.text==="图框").length,shapes.filter(e=>e.color==="#ff0000").length,
          shapes.find(e=>e.type==="circle")?.points[0]]);
      }
      let invalid=0;for (const action of [()=>R.imageSource({bytes:bytes("QUJD")}),()=>R.calibration([0,0],[0,0],100),
        ()=>P.exportImage(pages[3].doc,{pixels:0}),()=>P.rasterPage(bytes(pdf),99)]) {try {await action();}catch{invalid++;}}
      return {imgs,sheets,invalid,result};
    }""",[b64(image()),b64(image(True,"JPEG")),b64(image(False,"WEBP")),b64(image(grid=True)),b64(sample_pdf())])
    for i,item in enumerate(out["imgs"][:3]):
        assert item["types"]==["arc","circle","line","polyline"] and item["read"]==4, item
        assert abs(item["circle"]-43.25)<0.5 and item["outline"]>=6 and item["invert"]==(i==1),item
    grid=out["imgs"][3]["grid"]
    assert len(grid)==6 and abs(grid[4][0][1]-grid[4][1][1])<55,grid
    a,b,c,d=out["sheets"]
    assert a[:2]==["scan",4] and b[:2]==["scan",4] and b[3:5]==[460,720]
    assert abs(b[7][0]-a[7][1])<.3 and abs(b[7][1]+a[7][0]-254)<.3
    assert c[:2]==["mixed",6] and c[5:7]==[1,1] and d==["vector",2],out["sheets"]
    assert out["invalid"]==4
    print("PASS  PNG, inverted JPEG, WebP, outlines, line grid, calibrated circle, rotated scan, mixed page, vector page and invalid input")
    return out


def embedded_output(p):
    fixture=runpy.run_path(str(Path(__file__).with_name("embedded_fixture.py")))["make_dxf"]()
    return p.evaluate("""async s=>{
      const doc=KantuDxf.parse(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
      const P=KantuPlot;const count=await KantuEmbedded.ready(doc);
      const getPDF=async(item)=>Array.from(await P.exportPdfReady(item,{paper:"A4",orientation:"landscape",margin:10}));
      const saveImage=async format=>Array.from(new Uint8Array(await (await P.exportImage(doc,{format,pixels:800,trim:true})).arrayBuffer()));
      const png=await saveImage("png"),jpeg=await saveImage("jpeg"),pdf=await getPDF(doc);
      const hidden=KantuEmbedded.setLayer(doc,"预览",{visible:false});
      const hiddenPDF=await getPDF(hidden), selectedPDF=await getPDF({doc,selection:doc.entities});
      const line=doc.entities.find(e=>e.type==="line"),dash=KantuEmbedded.dash(doc,line,1);
      return {png,jpeg,pdf,hiddenPDF,selectedPDF,dash,count,parts:doc.embedded.map(r=>[r.reason,r.points,r.hidden,r.layout])};
    }""",b64(fixture))

def test_embedded(p):
    out=embedded_output(p)
    assert out["count"]==1 and out["dash"]==[12,6],out["parts"]
    for fmt in ("png","jpeg"):
        with Image.open(io.BytesIO(bytes(out[fmt]))) as img:
            top,bottom=img.getpixel((400,135)),img.getpixel((400,485))
            assert top[0]>190 and top[1]<60 and bottom[0]<45 and bottom[1]>160,(fmt,top,bottom)
    for kind in ("pdf","hiddenPDF","selectedPDF"):
        pdf=fitz.open(stream=bytes(out[kind]),filetype="pdf")
        assert not pdf.is_repaired and len(pdf[0].get_images())==int(kind=="pdf")
        line=pdf[0].get_drawings()[0]
        dash=[float(x) for x in line["dashes"].split("]")[0].lstrip("[ ").split()]
        assert len(dash)==2 and abs(dash[0]/dash[1]-2)<.001,dash
        if kind=="pdf":
            pix=pdf[0].get_pixmap()
            assert pix.pixel(415,160)[0]>190 and pix.pixel(415,360)[1]>160
    print("PASS  embedded preview PNG/JPEG/PDF colors, vector dashes, hidden layer and selection filtering")


def historic(page):
    with urllib.request.urlopen(HISTORY_URL,timeout=14) as response: data=response.read()
    assert hashlib.sha256(data).hexdigest()==HISTORY_SHA
    doc=fitz.open(stream=data,filetype="pdf")
    img=doc[0].get_images()[0]
    assert img[2:4]==(2320,3408) and img[8]=="CCITTFaxDecode"
    report=page.evaluate("""async str=>{
        const bytes=Uint8Array.from(atob(str),c=>c.charCodeAt(0));
        const layer=await KantuPlot.rasterPage(bytes,1);
        const frame=KantuRaster.rotated(layer), raw=frame.canvas.getContext("2d").getImageData(0,0,frame.width,frame.height);
        const t=KantuRaster.trace(raw), doc=KantuRaster.materialize(frame,t.entities).doc;
        const dx=KantuDxf.write(doc), parsed=KantuDxf.parse(dx);
        return [t.pixels,t.entities.length,parsed.entities.length,dx];
    }""",b64(data))
    assert report[0]>10000 and report[1]==report[2]>200,report
    print("PASS  1888 CCITT G4 scan, foreground pixels, traced and DXF readback",report[:3])
    return report[1],report[3]

def choose_file(p,entry,name,mime,data):
    with p.expect_file_chooser() as pick:
        p.locator("dialog[open]").last.get_by_text(entry,exact=True).click()
    pick.value.set_files({"name":name,"mimeType":mime,"buffer":data})


def press(p,text):
    p.locator("dialog[open]").last.get_by_role("button",name=text,exact=True).click()


def save(p,button):
    with p.expect_download() as result:
        press(p,button)
    return result.value.path().read_bytes()


def ui_image(p):
    p.locator('[data-kt="convert"]').first.click()
    choose_file(p,"图片转可编辑图纸","尺寸图.jpg","image/jpeg",image(True,"JPEG"))
    p.get_by_text("圆弧 1",exact=False).first.wait_for()
    for w,h,theme in [(320,640,"light"),(390,844,"dark"),(840,880,"dark"),(900,480,"light")]:
        p.set_viewport_size({"width":w,"height":h});p.emulate_media(color_scheme=theme)
        info=p.locator(".kr-sheet .kt-body").evaluate("el=>[el.scrollWidth,el.clientWidth]")
        assert info[0]<=info[1]+1,(w,h,info)
        assert p.locator(".kr-mount").evaluate("el=>el.scrollHeight<=el.clientHeight+2"), (w,h)
        if SCREENSHOTS:
            SCREENSHOTS.mkdir(parents=True,exist_ok=True)
            p.screenshot(path=str(SCREENSHOTS/f"review-{w}-{theme}.png"))
    p.set_viewport_size({"width":390,"height":844})
    cv=p.locator(".kr-mount canvas")
    def point(x,y):
        box=cv.bounding_box();cv.click(position={"x":x*box["width"],"y":y*box["height"]})
    point(35/720,90/460)
    p.get_by_text("已排除此图元。",exact=True).wait_for()
    press(p,"撤销排除")
    press(p,"右转 90°")
    p.wait_for_function("()=>document.querySelector('.kr-mount canvas').height===720")
    press(p,"左转 90°")
    p.wait_for_function("()=>document.querySelector('.kr-mount canvas').width===720")
    press(p,"两点校准")
    point(.25,.5);point(.75,.5)
    p.get_by_text("已校准 ·",exact=False).wait_for()
    raw=save(p,"保存 DXF")
    assert p.evaluate("s=>KantuDxf.parse(Uint8Array.from(atob(s),c=>c.charCodeAt(0))).entities.length",b64(raw))==4
    press(p,"进入编辑")
    p.locator('[data-kd="more"]').first.wait_for()
    assert p.evaluate("KantuDrawing.getDocument().entities.length") == 4
    assert abs(p.evaluate("KantuDrawing.getDocument().entities.find(e=>e.type==='circle').r")-24)<1
    p.locator('[data-kd="more"]').first.click()
    choose_file(p,"图片转图元","新增.png","image/png",image())
    p.get_by_text("圆弧 1",exact=False).first.wait_for()
    press(p,"插入当前图")
    assert p.evaluate("KantuDrawing.getDocument().entities.length")==8
    p.locator('[data-kd="undo"]').first.click()
    assert p.evaluate("KantuDrawing.getDocument().entities.length")==4
    p.locator('[data-kd="redo"]').first.click()
    assert p.evaluate("KantuDrawing.getDocument().entities.length")==8
    p.locator('[data-kd="more"]').first.click()
    p.get_by_text("打印与转换",exact=True).click()
    press(p,"框选窗口")
    fields=p.locator("dialog[open]").last.locator("input")
    for i,v in enumerate([0,0,100,50]): fields.nth(i).fill(str(v))
    press(p,"应用窗口");press(p,"导出图片")
    box=p.locator("dialog[open]").last;box.locator("input").fill("960")
    for ext, fmt in [("png","PNG"),("jpeg","JPEG")]:
        box.locator("select").first.select_option(ext)
        result=save(p,"保存图片")
        with Image.open(io.BytesIO(result)) as decoded:
            assert decoded.format==fmt and decoded.size==(960,480), (decoded.format,decoded.size)
            assert decoded.convert("L").getextrema()[0]<130
        if fmt=="PNG":press(p,"导出图片");box.locator("input").fill("960")
    print("PASS  real file chooser, dark/light phone and unfolded widths, calibration, touch reject/restore, rotate, DXF download, editor undo/redo, cropped 960x480 PNG/JPEG")
    return raw


def ui_dimension(p):
    source=p.evaluate("""async ()=>{
const c=document.createElement("canvas");c.width=600;c.height=180;const g=c.getContext("2d");g.fillStyle="white";g.fillRect(0,0,c.width,c.height);g.fillStyle="black";g.font="36px sans-serif";g.textAlign="center";g.fillText("250",300,85);
g.fillRect(65,92,470,2);g.beginPath();g.moveTo(65,93);g.lineTo(100,88);g.lineTo(100,98);g.closePath();g.moveTo(535,93);g.lineTo(500,88);g.lineTo(500,98);g.closePath();g.fill();
return c.toDataURL().split(",")[1];
}""")
    p.locator('[data-kt="convert"]').first.click()
    choose_file(p,"图片转可编辑图纸","标注.png","image/png",base64.b64decode(source))
    p.locator(".kr-mount canvas").wait_for()
    press(p,"识别尺寸文字")
    field=p.locator(".kr-text input").first
    assert field.input_value()=="250"
    field.fill("250.5")
    raw=save(p,"保存 DXF")
    assert p.evaluate("s=>KantuDxf.parse(Uint8Array.from(atob(s),c=>c.charCodeAt(0))).entities.some(e=>e.type==='text' && e.text==='250.5')",b64(raw))
    print("PASS  offline arrow dimension OCR and reviewed text in DXF")


def ui_pdf(p):
    p.locator('[data-kt="convert"]').first.click()
    choose_file(p,"PDF 转可编辑 DXF","扫描多页.pdf","application/pdf",sample_pdf())
    p.locator("dialog[open]").last.locator("input").fill("1,3")
    press(p,"开始转换")
    for i in range(2):
        p.get_by_role("button",name="识别扫描底图",exact=True).first.click()
        p.locator(".kr-sheet").get_by_text("直线 ",exact=False).first.wait_for()
        press(p,"确认此页")
    p.get_by_text("合并可编辑页",exact=True).wait_for()
    with p.expect_download() as result:
        p.get_by_role("button",name="保存 DXF",exact=True).first.click()
    data=result.value.path().read_bytes()
    shapes=p.evaluate("s=>KantuDxf.parse(Uint8Array.from(atob(s),c=>c.charCodeAt(0))).entities.map(e=>e.type)",b64(data))
    assert shapes.count("text")==1 and shapes.count("circle")==2 and shapes.count("arc")==2,shapes
    print("PASS  PDF scan and vector review, confirm and combine",len(shapes))

SCREENSHOTS=None


def main():
    global SCREENSHOTS
    cli=argparse.ArgumentParser()
    cli.add_argument("--historic",action="store_true")
    cli.add_argument("--independent-dxf",action="store_true")
    cli.add_argument("--screenshots",type=Path,help="Optional directory for generated fixture screenshots")
    args=cli.parse_args()
    SCREENSHOTS=args.screenshots
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        errors=[]
        try:
            for name,fn in [("image",ui_image),("pdf",ui_pdf),("dimension",ui_dimension)]:
                p=browser.new_page(viewport={"width":390,"height":844},has_touch=True,accept_downloads=True)
                p.on("pageerror",lambda e:errors.append(str(e)))
                load(p)
                if name=="image":
                    check_geometry(p)
                    test_embedded(p)
                    if args.historic: historic_count, historic_text=historic(p)
                result=fn(p)
                if name=="image": dx=result
                assert not errors,errors
                p.close()
            if args.independent_dxf:
                parser=runpy.run_path(str(Path(__file__).with_name("plot.py")))["external_reader"]()
                independent=browser.new_page()
                independent.add_script_tag(content=parser)
                types=independent.evaluate("s=>new DxfParser().parseSync(s).entities.map(e=>e.type).sort()",dx.decode())
                assert types==["ARC","CIRCLE","LINE","LWPOLYLINE"],types
                print("PASS  independent DXF reader",types)
                if args.historic:
                    count=independent.evaluate("s=>new DxfParser().parseSync(s).entities.length",historic_text)
                    assert count==historic_count,(count,historic_count)
                    print("PASS  independent historical scan readback",count)
        finally:
            browser.close()


if __name__=="__main__":
    main()
