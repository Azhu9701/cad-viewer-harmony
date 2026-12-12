# SPDX-License-Identifier: GPL-3.0-or-later
"""Exercise the actual viewer, download files, and read them back without application encoders."""
import argparse
import io
import json
import math
import runpy
import struct
import zipfile
from pathlib import Path
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

FIX = runpy.run_path(str(Path(__file__).with_name("feature-view.py")))
VIEWER = FIX["VIEWER"].resolve()
BLUE, GOLD = (101,161,197), (172,162,45)
NAMES = ["支架 <A&B>", "隐藏件", '轴套 "C"']


def browser_test(browser, output, size, theme):
    width, height = size
    prefix = f"{width}-{theme}"
    page = browser.new_page(viewport={"width":width,"height":height}, has_touch=True, color_scheme=theme)
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror",lambda error: errors.append(str(error)))
    binary, assembly = FIX["assembly"]()
    for i,part in enumerate(assembly["parts"]):
        part["name"] = NAMES[i]
    assembly["parts"][1]["hidden"]=True

    def serve(route):
        url=urlsplit(route.request.url)
        if url.netloc!="cadviewer.local":
            errors.append(url.netloc)
            return route.abort()
        if url.path=="/sample.mesh":
            return route.fulfill(body=binary,content_type="application/octet-stream")
        path=(VIEWER / unquote(url.path.lstrip("/"))).resolve()
        if path.is_relative_to(VIEWER) and path.is_file():
            return route.fulfill(path=path)
        errors.append(url.path)
        return route.fulfill(status=404)

    js, el = page.evaluate, page.locator
    key = lambda name: el(f'[data-kmo="{name}"]').first
    def shot(name):
        FIX["settle"](page)
        panel=el(".kmo-output[open]")
        assert panel.evaluate("e=>e.scrollWidth <= e.clientWidth+1 && e.querySelector('.kt-body').scrollWidth <= e.querySelector('.kt-body').clientWidth+1")
        page.screenshot(path=output / f"{prefix}-{name}.png")

    def download(filename):
        with page.expect_download() as download:
            key("save").tap()
        result=download.value
        assert Path(result.suggested_filename).suffix==Path(filename).suffix, result.suggested_filename
        result.save_as(output / filename)

    def open_tool():
        el("#toolbar [data-kt=tools]").tap()
        page.get_by_text("三维截图与导出",exact=True).tap()
        expect(el(".kmo-output")).to_be_visible()

    try:
        page.route("**/*",serve)
        page.goto("https://cadviewer.local/index.html")
        assert js("!!window.KantuModelOutput && !!window.fflate.zipSync")
        js("() => openMesh('sample.mesh','支架.cvm')")
        js("parts=>{setParts(parts);WorkspaceUI.showViewer();setView('front')}",assembly)
        FIX["settle"](page)
        assert js("KantuScene.visibility()") == [True,False,True]
        initial=js("captureCadView().camera")
        dimensions=js("[KantuScene.renderer.domElement.width,KantuScene.renderer.domElement.height]")
        open_tool()
        shot("image")
        if width==920:
            for fmt in ("png","jpg","tiff","bmp"):
                key("image-format").select_option(fmt)
                download("view."+fmt)
            key("image-format").select_option("png")
            key("watermark").fill("Kantu · A07")
            download("marked.png")
        box=key("preview").bounding_box()
        assert min(box["width"],box["height"])>50
        page.mouse.move(box["x"]+box["width"]*.15,box["y"]+box["height"]*.15)
        page.mouse.down()
        page.mouse.move(box["x"]+box["width"]*.85,box["y"]+box["height"]*.85,steps=8)
        page.mouse.up()
        key("scale").select_option("0.5")
        key("inspect").tap()
        shot("crop")
        download(prefix+"-cropped.png")
        with Image.open(output / (prefix+"-cropped.png")) as image:
            assert all(abs(x/y-.35)<.02 for x,y in zip(image.size,dimensions)), (image.size,dimensions)
        key("full").tap()
        key("mesh").tap()
        key("scope").select_option("selected")
        expect(el('[data-kmo="part"]')).to_have_count(2)
        assert NAMES[1] not in el(".kmo-picker").inner_text()
        key("save").tap()
        expect(el(".kmo-status")).to_contain_text("至少一个")
        key("search").fill("轴套")
        key("all").tap()
        shot("parts")
        if width==920:
            key("mesh-format").select_option("ply")
            key("unit").select_option("cm")
            download("selected.ply")
            # The mask changes while the sheet is open. Never reuse an earlier list to export.
            js("KantuScene.setVisibility([true,false,false])")
            key("save").tap()
            expect(el(".kmo-status")).to_contain_text("隐藏")
            js("KantuScene.setVisibility([true,false,true])")
            key("scope").select_option("visible")
            key("unit").select_option("mm")
            download("visible.ply")
            key("parts").check()
            download("ply-parts.zip")
            key("mesh-format").select_option("off")
            key("unit").select_option("m")
            download("visible.off")
            key("parts").check()
            download("off-parts.zip")
            key("mesh-format").select_option("3mf")
            key("unit").select_option("in")
            download("visible.3mf")
            key("parts").uncheck()
            key("unit").select_option("mm")
            download("merged.3mf")
            js("toggleSectionAxis('x')")
            key("save").tap()
            expect(el(".kmo-status")).to_contain_text("关闭剖切")
            js("toggleSectionAxis('x')")
            js("setExplode(.35,false)")
            shifts=js("[KantuScene.shift(0),KantuScene.shift(2)]")
            assert any(abs(v)>1 for m in shifts for v in m)
            key("mesh-format").select_option("ply")
            download("exploded.ply")
            js("setExplode(0,false)")
        js("KantuStudio.back()")
        expect(el(".kmo-output")).to_have_count(0)
        js("KantuUI.closeAll()")
        FIX["settle"](page)
        assert js("KantuScene.visibility()") == [True,False,True]
        current=js("captureCadView().camera")
        assert math.dist(initial["position"],current["position"])<1e-6
        if js("KantuScene.refresh.name")=="requestRender":
            delta=js("""async()=>{const r=KantuScene.renderer, start=r.info.render.frame;
              for(let i=0;i<10;i++)await new Promise(ok=>requestAnimationFrame(ok));return r.info.render.frame-start;}""")
            assert delta==0,delta
        assert not errors,errors
        print(prefix,"PASS image, crop, explicit selection, visibility and camera unchanged",flush=True)
        if width==920:
            # A second, non-native scene includes a hidden child and a cropped draw range.
            js("""() => {
              const s=KantuScene,T=s.THREE;
              const geo=new T.BufferGeometry();
              geo.setAttribute("position",new T.Float32BufferAttribute([0,0,0, 2,0,0, 0,3,0, 999,888,777],3));
              geo.setIndex([0,1,2, 1,2,3]);geo.setDrawRange(0,3);
              const root=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x117733}));
              root.name="单面";root.position.set(7,9,11);root.scale.set(-1,1,1);root.rotation.z=Math.PI/2;
              const hidden=root.clone();hidden.position.x=600;hidden.visible=false;root.add(hidden);
              s.loadObjects([root],"世界坐标");
            }""")
            FIX["settle"](page)
            open_tool()
            key("mesh").tap()
            key("mesh-format").select_option("ply")
            download("transformed.ply")
            js("KantuUI.closeAll()")
            assert not errors,errors
            return dimensions,shifts
    except Exception:
        print("Page errors",errors,el(".kmo-status").all_text_contents(),flush=True)
        page.screenshot(path=output / (prefix+"-failure.png"))
        raise
    finally:
        page.close()


def check_images(folder, dimensions):
    with Image.open(folder/"view.png") as source:
        reference=source.convert("RGB")
        assert source.format=="PNG" and list(source.size)==dimensions
    assert max(b-a for a,b in reference.getextrema())>40, "blank WebGL snapshot"
    for ext,kind in [("bmp","BMP"),("tiff","TIFF"),("jpg","JPEG")]:
        with Image.open(folder/("view."+ext)) as image:
            assert image.format==kind and image.size==reference.size
            delta=ImageChops.difference(reference,image.convert("RGB"))
            if ext!="jpg":
                assert delta.getbbox() is None, "RGB row order or channel error"
            else:
                mean=sum((i%256)*n for i,n in enumerate(delta.histogram()))/(3*image.width*image.height)
                assert mean<3,mean
    with Image.open(folder/"marked.png") as marked:
        box=ImageChops.difference(reference,marked.convert("RGB")).getbbox()
        assert box and box[0]>reference.width*.4 and box[1]>reference.height*.7,box
    print("Pillow PASS PNG, JPEG, TIFF, BMP, lossless RGB equality, lower-right watermark",flush=True)


def read_flat(data,fmt,unit):
    if fmt=="ply":
        header, raw=data.split(b"end_header\n",1)
        assert b"format binary_little_endian 1.0" in header and b"comment unit "+unit.encode()+b"\n" in header
        n,m=[int(line.split()[-1]) for line in header.splitlines() if line.startswith(b"element ")]
        vertices=list(struct.iter_unpack("<dddBBB",raw[:n*27]))
        triangles=list(struct.iter_unpack("<BIII",raw[n*27:]))
    else:
        lines=data.decode().splitlines()
        assert lines[:2]==["COFF","# unit "+unit]
        n,m,_=map(int,lines[2].split())
        vertices=[tuple(map(float,l.split()[:3]))+tuple(map(int,l.split()[3:6])) for l in lines[3:3+n]]
        triangles=[tuple(map(int,l.split())) for l in lines[3+n:]]
    assert len(vertices)==n and len(triangles)==m
    assert all(t[0]==3 and len(t)==4 for t in triangles)
    assert {i for tri in triangles for i in tri[1:]}==set(range(n))
    return vertices,triangles


def check_geometry(rows, div=1, shifts=None, expected=(0,1)):
    shifts=shifts or ((0,0,0),(0,0,0))
    bounds=[(-18,-10,BLUE),(21,27,GOLD)]
    for i in expected:
        left,right,color=bounds[i]
        points=[p[:3] for p in rows if tuple(p[3:6])==color]
        assert len(points)==8,(i,points)
        for x in [left,right]:
            for y in [-5,5]:
                for z in [0,4]:
                    target=[(v+offset)/div for v,offset in zip([x,y,z],shifts[i])]
                    assert any(math.dist(target,p)<1e-5 for p in points),(target,points)
    assert len(rows)==8*len(expected), "unexpected hidden vertices"


def check_files(folder,shifts):
    for filename,unit,div,selection in [("visible.ply","mm",1,(0,1)),("selected.ply","cm",10,(1,)),
                                       ("visible.off","m",1000,(0,1)),("exploded.ply","mm",1,(0,1))]:
        vertices,faces=read_flat((folder/filename).read_bytes(),filename.split(".")[-1],unit)
        assert len(faces)==12*len(selection)
        check_geometry(vertices,div,shifts if filename=="exploded.ply" else None,selection)
    vertices,faces=read_flat((folder/"transformed.ply").read_bytes(),"ply","mm")
    assert len(vertices)==3 and len(faces)==1, (vertices,faces)
    assert all(tuple(v[3:])==(17,119,51) for v in vertices)
    assert {tuple(round(v) for v in p[:3]) for p in vertices}=={(7,9,11),(7,7,11),(4,9,11)}
    a,b,c=(vertices[i] for i in faces[0][1:])
    assert (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>0
    for ext,unit,div in [("off","m",1000),("ply","mm",1)]:
        with zipfile.ZipFile(folder/f"{ext}-parts.zip") as archive:
            manifest=json.loads(archive.read("parts.json"))
            assert manifest["unit"]==unit and len(archive.namelist())==3
            assert [f["name"] for f in manifest["files"]]==NAMES[::2]
            for i,part in enumerate(manifest["files"]):
                points,faces=read_flat(archive.read(part["file"]),ext,unit)
                assert len(faces)==part["triangles"]==12
                check_geometry(points,div,expected=(i,))
    for name,unit,count in [("visible.3mf","inch",2),("merged.3mf","millimeter",1)]:
        with zipfile.ZipFile(folder/name) as archive:
            assert set(archive.namelist())=={"[Content_Types].xml","_rels/.rels","3D/3dmodel.model"}
            xml=archive.read("3D/3dmodel.model")
            assert NAMES[1].encode() not in xml
            root=ET.fromstring(xml)
            assert root.get("unit")==unit
            assert len(root.findall(".//{*}item"))==len(root.findall(".//{*}object"))==count
            assert len(root.findall(".//{*}vertex"))==16 and len(root.findall(".//{*}triangle"))==24
            assert {v.get("color") for v in root.findall(".//{*}color")}=={"#65A1C5FF","#ACA22DFF"}
    print("File readback PASS compact indices, shifted and selected parts, units, RGB, ZIP manifests, 3MF",flush=True)


def independent_readers(folder):
    import lib3mf
    import trimesh
    from plyfile import PlyData
    for name,div in [("visible.off",1000),("visible.ply",1)]:
        mesh=trimesh.load_mesh(folder/name,process=False)
        assert len(mesh.faces)==24 and len(mesh.vertices)==16
        assert {round(x*div,5) for x in mesh.vertices[:,0]}=={-18,-10,21,27}
    data=PlyData.read(str(folder/"selected.ply"))
    assert data.comments==["unit cm"] and len(data["face"])==12
    check_geometry([tuple(row) for row in data["vertex"]],10,expected=(1,))
    wrapper=lib3mf.get_wrapper()
    for name,unit,div,expected in [("visible.3mf",lib3mf.ModelUnit.Inch,25.4,NAMES[::2]),
                                   ("merged.3mf",lib3mf.ModelUnit.MilliMeter,1,["可见网格"])]:
        model=wrapper.CreateModel()
        reader=model.QueryReader("3mf")
        reader.SetStrictModeActive(True)
        reader.ReadFromFile(str(folder/name))
        assert not reader.GetWarningCount() and model.GetUnit()==unit
        assert model.GetBuildItems().Count()==len(expected)
        it=model.GetMeshObjects()
        names,vertices,faces=[],[],0
        while it.MoveNext():
            obj=it.GetCurrentMeshObject()
            names.append(obj.GetName())
            colors={}
            for i in range(obj.GetTriangleCount()):
                tri=obj.GetTriangle(i)
                props=obj.GetTriangleProperties(i)
                palette=model.GetColorGroupByID(props.ResourceID)
                for v,p in zip(tri.Indices,props.PropertyIDs):
                    c=palette.GetColor(p)
                    colors[v]=(c.Red,c.Green,c.Blue)
                faces+=1
            for i in range(obj.GetVertexCount()):
                vertices.append(tuple(obj.GetVertex(i).Coordinates)+colors[i])
        assert names==expected and faces==24,(names,faces)
        check_geometry(vertices,div)
    print("trimesh, plyfile and strict lib3mf PASS both build layouts, all vertices, colors and zero warnings",flush=True)


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--output",type=Path,required=True)
    cli.add_argument("--independent",action="store_true",help="Also load using trimesh, plyfile and lib3mf")
    args=cli.parse_args()
    out=args.output
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            dimensions,shifts=browser_test(browser,out,(920,680),"dark")
            browser_test(browser,out,(375,812),"light")
        finally:
            browser.close()
    (out / "capture.json").write_text(json.dumps({"dimensions":dimensions,"shifts":shifts},indent=2),encoding="utf-8")
    check_images(out,dimensions)
    check_files(out,shifts)
    if args.independent:
        independent_readers(out)
