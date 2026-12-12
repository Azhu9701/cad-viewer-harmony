# SPDX-License-Identifier: GPL-3.0-or-later
"""Synthetic single-glyph sfnt fixtures. No installed fonts, external services or font libraries."""
from struct import pack, pack_into, unpack_from
from pathlib import Path
from urllib.parse import urlsplit, unquote
from playwright.sync_api import sync_playwright, expect

VIEW=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"


def padded(data):
    return data + bytes((-len(data))%4)


def sum32(data):
    data=padded(data)
    return sum(unpack_from(">I",data,i)[0] for i in range(0,len(data),4)) & 0xffffffff


def cff_bytes(name,width):
    def index(parts):
        offsets=[1]
        for data in parts:offsets.append(offsets[-1]+len(data))
        return pack(">HB",len(parts),1)+bytes(offsets)+b"".join(parts)
    def number(n):return bytes([28])+pack(">h",n)
    def offset(n):return bytes([29])+pack(">i",n)
    def top(charset,strings,end):
        return index([offset(charset)+bytes([15])+offset(strings)+bytes([17,139])+offset(end)+bytes([18])])
    header=bytes([1,0,4,4])+index([name.encode("ascii")])
    charset=bytes([0,0,34])
    glyph=b"".join(number(n) for n in [width+100,0,0])+bytes([21])
    glyph+=b"".join(number(n) for n in [0,700,width,0,0,-700,-width,0])+bytes([5,14])
    glyphs=index([number(500)+bytes([14]),glyph])
    start=len(header)+len(top(0,0,0))+4
    return header+top(start,start+3,start+3+len(glyphs))+bytes(4)+charset+glyphs


def sfnt(name,width,*,cff=False):
    # A rectangle for U+0041 only. Wide and narrow test faces make wrong mappings observable.
    tags={}
    tags[b"head"]=pack(">IIIIHHQQhhhhHHhhh",65536,65536,0,0x5f0f3cf5,3,1000,0,0,0,0,width,700,0,8,2,0,0)
    tags[b"hhea"]=pack(">I3hH11hH",65536,800,-200,0,max(500,width+100),0,0,width,1,0,0,0,0,0,0,0,2)
    tags[b"hmtx"]=pack(">HhHh",500,0,width+100,0)
    os2=bytearray(78)
    pack_into(">HhHHH",os2,0,0,width,400,5,0)
    pack_into(">I",os2,42,1)
    pack_into(">4sHHHhhhHH",os2,58,b"TEST",64,65,65,800,-200,0,800,200)
    tags[b"OS/2"]=bytes(os2)
    tags[b"post"]=pack(">I",0x30000)+bytes(28)
    tags[b"cmap"]=pack(">HHHHI",0,1,3,1,12)+pack(">12H2h2H",4,32,0,4,4,1,0,65,65535,0,65,65535,-64,1,0,0)
    strings=b""
    names=b""
    for idx,title in [(1,name),(2,"Regular"),(4,name+" Regular"),(6,name+"-Regular")]:
        raw=title.encode("utf-16-be")
        names+=pack(">6H",3,1,0x409,idx,len(raw),len(strings))
        strings+=raw
    tags[b"name"]=pack(">HHH",0,4,6+len(names))+names+strings
    if cff:
        tags[b"CFF "]=cff_bytes(name,width)
        tags[b"maxp"]=pack(">IH",0x5000,2)
    else:
        tags[b"maxp"]=pack(">I14H",65536,2,4,1,0,0,2,0,0,0,0,0,0,0,0)
        glyph=pack(">5hHH",1,0,0,width,700,3,0)+bytes([1]*4)+pack(">8h",0,0,width,0,0,700,0,-700)
        tags[b"glyf"]=glyph
        tags[b"loca"]=pack(">3H",0,0,len(glyph)//2)
    count=len(tags)
    power=count.bit_length()-1
    result=bytearray(pack(">I4H",0x4f54544f if cff else 65536,count,16*(1<<power),power,16*(count-(1<<power))))
    result.extend(bytes(count*16))
    head=0
    for i,tag in enumerate(sorted(tags)):
        data=tags[tag]
        if tag==b"head":head=len(result)
        pack_into(">4sIII",result,12+i*16,tag,sum32(data),len(result),len(data))
        result.extend(padded(data))
    pack_into(">I",result,head+8,(0xb1b0afba-sum32(result)) & 0xffffffff)
    return bytes(result)


def collection(*fonts):
    result=bytearray(pack(">4sII",b"ttcf",65536,len(fonts))+bytes(4*len(fonts)))
    for index,font in enumerate(fonts):
        data=bytearray(font)
        pack_into(">I",result,12+4*index,len(result))
        for n in range(unpack_from(">H",data,4)[0]):
            at=12+n*16+8
            pack_into(">I",data,at,len(result)+unpack_from(">I",data,at)[0])
        result.extend(padded(data))
    return bytes(result)


def font_probe(browser):
    p=browser.new_page()
    p.on("console",lambda msg:print(msg.text[:220]) if "OTS" in msg.text else None)
    p.add_script_tag(path=str(VIEW/"linked/studio/drawing-text.js"))
    narrow=sfnt("KantuNarrow",200)
    wide=sfnt("KantuWide",850)
    cff=sfnt("KantuOpen",480,cff=True)
    ttc=collection(narrow,wide)
    for data,index,expected in [(narrow,0,30),(cff,0,58),(ttc,0,30),(ttc,1,95)]:
        result=p.evaluate("""async ([bytes,i])=>{
            const f=KantuDrawingText.fontFile(new Uint8Array(bytes));
            const face=await new FontFace("Fixture",f.extract(i)).load();document.fonts.add(face);
            const c=document.createElement("canvas").getContext("2d");c.font="100px Fixture";
            const width=c.measureText("A").width;document.fonts.delete(face);
            return [f.name(i),width];
        }""",[list(data),index])
        assert abs(result[1]-expected)<.5,result
        print("PASS 字体解码和字宽",result)
    p.close()


def fixture():
    rows=[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",0,"ENDSEC",0,"SECTION",2,"TABLES",
          0,"TABLE",2,"STYLE",70,1,0,"STYLE",2,"TEST",3,"Missing-Synthetic.ttf",4,"",70,0,0,"ENDTAB",
          0,"TABLE",2,"LAYER",70,6]
    for name,color,flags in [("0",7,0),("主体",1,0),("预冻层",2,1),("预隐层",-3,0),("KT-审阅",3,4),("原图空层",7,0)]:
        rows.extend([0,"LAYER",2,name,62,color,70,flags,6,"CONTINUOUS"])
    rows.extend([0,"ENDTAB",0,"ENDSEC",0,"SECTION",2,"ENTITIES"])
    for text,x,y,height,layer in [("AAAAA",-10,2,6,"主体"),("Inside",0,-12,3,"主体"),("Outside",20,14,3,"主体"),
                                  ("Frozen",0,-4,3,"预冻层"),("Hidden",-4,-5,3,"预隐层")]:
        rows.extend([0,"TEXT",8,layer,7,"TEST",10,x,20,y,40,height,1,text])
    for layer,y in [("主体",-35),("KT-审阅",-28)]:
        rows.extend([0,"LINE",8,layer,10,-30,20,y,11,30,21,y])
    rows.extend([0,"ENDSEC",0,"EOF"])
    return ("\n".join(map(str,rows))+"\n").encode()


def viewer(browser):
    errors=[]
    page=browser.new_page(viewport={"width":390,"height":830},has_touch=True,color_scheme="dark")
    page.set_default_timeout(7000)
    page.on("pageerror",lambda err:errors.append(str(err)))
    def serve(route):
        u=urlsplit(route.request.url)
        if u.hostname!="cadviewer.local":return route.abort()
        p=(VIEW/unquote(u.path.lstrip("/"))).resolve()
        if p.is_relative_to(VIEW) and p.is_file():return route.fulfill(path=p)
        return route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html",wait_until="domcontentloaded")
    page.wait_for_function("window.KantuDrawingText && window.KantuStudio")
    js=page.evaluate
    js("""data=>{
        window.S=KantuStudio; window.X=KantuDxf;window.D=KantuDrawing;
        const bytes=new Uint8Array(data);S.openDocument(X.parse(bytes),"文字审图.dxf");
        D.setView({center:[0,0],scale:4});
        window.c=document.querySelector(".kd-board > canvas");
        window.ctx=c.getContext("2d");
        window.pixel=(x,y)=>{
            const u=Math.floor(c.width/2+4*x),v=Math.floor(c.height/2-4*y);
            return Array.from(ctx.getImageData(u,v,1,1).data);
        };
        window.inkWidth=()=>{
            let first=1000,last=0;
            for(let x=-12;x<23;x+=.25)for(let y=1;y<10;y+=.25){
                const [r,g,b,a]=pixel(x,y);
                if(r>180 && g<90 && b<90 && a>100){first=Math.min(first,x);last=Math.max(last,x);}
            }
            return last-first;
        };
    }""",list(fixture()))
    def frame():js("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    def tap(key):page.locator(f'[data-kd="{key}"]').tap()
    def choose(name):page.locator("dialog[open]").last.get_by_role("button",name=name,exact=False).tap()
    def menu():
        tap("more")
        choose("标注显示与文字提取")
    def fonts():
        menu();choose("字体诊断与本机替代")
    def layers():
        menu();choose("冻结和整理图层")
    def file(name,content):
        with page.expect_file_chooser() as event:choose("选择字体文件")
        event.value.set_files({"name":name,"mimeType":"application/octet-stream","buffer":content})
    def position(x,y):
        rect=page.locator(".kdt-region").bounding_box()
        return rect["x"]+rect["width"]/2+x*4,rect["y"]+rect["height"]/2-y*4
    def close():js("KantuUI.closeAll()")
    def submit():page.locator('.kd-sheet button[type="submit"]').tap()
    frame()
    assert bytes(js("Array.from(X.encode(D.getDocument()))"))==fixture()
    assert js("D.getDocument().textStyles[0].font")=="Missing-Synthetic.ttf"
    assert js("D.getDocument().entities[0].textStyle")=="TEST"
    assert not js("D.isDirty()")
    original=js("D.getFingerprint()")
    assert "预冻层" not in js("D.getVisibleLayers()") and "预隐层" not in js("D.getVisibleLayers()")
    fonts()
    expect(page.locator(".kdt-info")).to_contain_text("未匹配")
    narrow=sfnt("KantuNarrow",200)
    wide=sfnt("KantuWide",850)
    file("narrow.ttf",narrow)
    expect(page.locator(".kdt-info")).to_contain_text("替代为 KantuNarrow")
    frame();w1=js("inkWidth()")
    file("open.otf",sfnt("KantuOpen",480,cff=True))
    expect(page.locator(".kdt-info")).to_contain_text("替代为 KantuOpen")
    frame();w2=js("inkWidth()")
    file("collection.ttc",collection(narrow,wide))
    choose("KantuWide Regular")
    expect(page.locator(".kdt-info")).to_contain_text("替代为 KantuWide")
    frame();w3=js("inkWidth()")
    assert 0<w1<w2<w3,(w1,w2,w3)
    file("invalid.ttf",b"not-a-font")
    expect(page.locator("#kt-feedback")).to_contain_text("字体文件长度无效")
    frame();assert js("inkWidth()")==w3
    expect(page.locator(".kdt-info")).to_contain_text("替代为 KantuWide")
    assert not js("D.isDirty()") and js("D.getFingerprint()") == original
    close()
    print("PASS 正式入口诊断与用户选字库，画布三次实测字宽",w1,w2,w3)
    frame();before=js("[pixel(6,-35),pixel(6,-28)]")
    menu();choose("原图灰显");frame()
    gray=js("[pixel(6,-35),pixel(6,-28)]")
    assert gray[0][0]==gray[0][1]==gray[0][2] and before[0][0]>before[0][1],(before,gray)
    assert gray[1]==before[1] and gray[1][1]>gray[1][0],(before,gray)
    assert not js("D.isDirty()") and js("D.getFingerprint()") == original
    with page.expect_download() as event:tap("save")
    assert event.value.path().read_bytes()==fixture()
    print("PASS 底图灰显、彩色批注保留、替代字体不嵌入且 DXF 逐字节未变")
    menu();choose("异形选字")
    for pt in [(-28,-22),(28,-22),(0,28)]:page.touchscreen.tap(*position(*pt))
    page.locator(".kdt-toolbar").get_by_role("button",name="完成").tap()
    expect(page.get_by_label("提取文字",exact=True)).to_have_value("AAAAA\nInside")
    page.get_by_label("在结果中查找").fill("inside")
    expect(page.get_by_label("提取文字",exact=True)).to_have_value("Inside")
    with page.expect_download() as event:choose("导出文本")
    assert event.value.path().read_text()=="Inside"
    close()
    menu();choose("异形选字");page.keyboard.press("Shift")
    page.mouse.move(*position(-28,-22));page.mouse.down();page.mouse.move(*position(28,28),steps=6);page.mouse.up()
    expect(page.get_by_label("提取文字",exact=True)).to_have_value("Outside\nAAAAA\nInside")
    close()
    print("PASS 三角区内两段，矩形额外命中一段，隐藏和冻结层排除，检索导出正确")
    layers();page.get_by_label("目标图层").select_option("主体");choose("冻结图层")
    assert "主体" not in js("D.getVisibleLayers()")
    assert js("X.parse(X.encode(D.getDocument())).layers.find(l=>l.name==='主体').frozen")
    assert not js("D.focus(D.getDocument().entities[0])")
    tap("undo")
    assert "主体" in js("D.getVisibleLayers()")
    tap("redo")
    layers();choose("恢复初始图层")
    assert "主体" in js("D.getVisibleLayers()") and "预冻层" not in js("D.getVisibleLayers()")
    assert js("D.getDocument().layers.find(l=>l.name==='KT-审阅').locked")
    tap("undo");assert "主体" not in js("D.getVisibleLayers()")
    tap("redo")
    tap("layers");tap("newLayer");page.locator('.kd-content [name="name"]').fill("自建空层");submit()
    layers();choose("清理自建空层")
    assert not js("D.getDocument().layers.some(l=>l.name==='自建空层')")
    assert js("D.getDocument().layers.some(l=>l.name==='原图空层')")
    tap("undo")
    assert js("D.getDocument().layers.some(l=>l.name==='自建空层')")
    print("PASS 冻结写回、恢复初始层、保留锁定与原图空层、自建空层清理和撤销")
    for w,h,theme in [(320,568,"light"),(840,920,"dark")]:
        page.set_viewport_size({"width":w,"height":h});page.emulate_media(color_scheme=theme)
        fonts()
        assert page.locator("dialog[open]").last.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        close()
    fonts();choose("卸载所选字体");close()
    js("D.close()")
    assert js("Array.from(document.fonts).every(f=>!f.family.includes('KantuDrawingFont'))")
    assert not errors,errors
    print("PASS 320/840 明暗尺寸及字体释放")
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        try:
            font_probe(browser)
            viewer(browser)
        finally:
            browser.close()
