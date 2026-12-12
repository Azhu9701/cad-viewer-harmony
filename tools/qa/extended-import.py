#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Check the complete application entry against generated public fixtures."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,base64,json,struct,io,zipfile
from urllib.parse import urlsplit,unquote
from PIL import Image
ROOT=Path(__file__).resolve().parents[2]
VIEW=ROOT/"entry/src/main/resources/rawfile/viewer"
def page_at(browser,viewport,scheme):
    page=browser.new_page(viewport=viewport,color_scheme=scheme,has_touch=True,accept_downloads=True)
    errors=[]; requests=[]; page.set_default_timeout(10000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    def respond(route):
        u=urlsplit(route.request.url)
        if u.scheme in ("blob","data"):return route.continue_()
        if u.netloc!="cadviewer.local":requests.append(u.netloc);return route.abort()
        p=(VIEW/unquote(u.path.lstrip("/"))).resolve()
        if p.is_relative_to(VIEW) and p.is_file():return route.fulfill(path=p)
        if "/studio/" in u.path: errors.append("missing "+u.path)
        return route.fulfill(status=404)
    page.route("**/*",respond)
    page.goto("https://cadviewer.local/index.html",wait_until="load")
    page.wait_for_function("!!(window.KantuStudio && window.KantuScene && window.KantuTable && window.KantuTabs)")
    return page,errors,requests
def zipdata(names):
    data=io.BytesIO()
    with zipfile.ZipFile(data,"w") as z:
        for name,value in names.items():z.writestr(name,value)
    return data.getvalue()
def gltf(mode):
    pos=struct.pack("<9f",0,0,0,.02,0,0,0,.03,0);uv=struct.pack("<6f",0,0,1,0,0,1)
    raw=pos+uv; buf=io.BytesIO();Image.new("RGB",(4,4),(18,133,255)).save(buf,"PNG");png=buf.getvalue()
    def source(data,kind):return "data:"+kind+";base64,"+base64.b64encode(data).decode()
    desc={"asset":{"version":"2.0"},"scenes":[{"nodes":[0]}],"scene":0,"nodes":[{"mesh":0,"name":"样件"}],
      "buffers":[{"byteLength":len(raw),"uri":source(raw,"application/octet-stream") if mode=="inline" else "geometry.bin"}],
      "bufferViews":[{"buffer":0,"byteLength":len(pos)},{"buffer":0,"byteOffset":len(pos),"byteLength":len(uv)}],
      "accessors":[{"bufferView":0,"componentType":5126,"count":3,"type":"VEC3","min":[0,0,0],"max":[.02,.03,0]},
                   {"bufferView":1,"componentType":5126,"count":3,"type":"VEC2"}],
      "meshes":[{"primitives":[{"attributes":{"POSITION":0,"TEXCOORD_0":1},"material":0}]}],
      "materials":[{"pbrMetallicRoughness":{"baseColorTexture":{"index":0},"metallicFactor":.25}}],
      "textures":[{"source":0}],"images":[{"uri":source(png,"image/png") if mode=="inline" else "paint.png"}]}
    if mode=="bad":desc["buffers"][0]["uri"]="https://invalid.example.test/model.bin"
    model=json.dumps(desc).encode()
    return zipdata({"nested/item.gltf":model,"nested/geometry.bin":raw,"nested/paint.png":png}) if mode=="zip" else model
def main(browser,out):
    page,errors,requests=page_at(browser,{"width":390,"height":844},"dark")
    def load(name,data,archive=False):
        return page.evaluate("""async ([name,b,zip])=>{
          const bytes=Uint8Array.from(atob(b),c=>c.charCodeAt(0));
          const old=KantuScene.model.children[0];
          try{ await (zip?KantuExchange.archive({name,bytes}):KantuStudio.openFile({name,bytes})); }
          catch(e){return {error:String(e),kept:old===KantuScene.model.children[0]};}
          const objs=KantuScene.model.children,g=objs[0].geometry;
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          return {count:objs.length,p:!!objs[0].isPoints,n:g.attributes.position.count,cols:!!g.attributes.color,
            scalars:(objs[0].userData.scalarFields||[]).map(f=>[f.name,Array.from(f.values)]),
            uv:!!g.attributes.uv,map:!!objs[0].material.map,size:g.boundingBox.getSize(new KantuScene.THREE.Vector3()).toArray()};
        }""",[name,base64.b64encode(data).decode(),archive])
    def verify(name,b,expected,**kw):
        r=load(name,b,**kw);assert all(r.get(k)==v for k,v in expected.items()),(name,r);print("PASS",name,r["n"],r["size"],flush=True);return r
    header=b"ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float pressure\n"
    v=b"0 0 0 255 0 0 2\n10 0 0 0 255 0 4\n0 5 0 0 0 255 6\n"
    points=header+b"end_header\n"+v
    page.locator('#kt-launch [data-kt="tools"]').click();page.get_by_role("button",name="模型与文件交换").last.click()
    with page.expect_file_chooser() as chooser:page.get_by_role("button",name="打开三维文件").last.click()
    chooser.value.set_files({"name":"初始点云.ply","mimeType":"application/octet-stream","buffer":points})
    page.wait_for_function("KantuScene.model.children[0]?.isPoints===true")
    assert page.evaluate("KantuScene.model.children[0].userData.scalarFields[0].values[1]")==4
    verify("测点.ply",points,{"p":True,"cols":True,"scalars":[["pressure",[2,4,6]]]})
    verify("面色.PLY",header+b"element face 1\nproperty list uchar int vertex_indices\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float stress\nend_header\n"+v+b"3 0 1 2 12 234 55 9\n",
           {"p":False,"cols":True,"scalars":[["pressure",[2,4,6]],["面 · stress",[9,9,9]]]})
    for fmt,end in [(b"little","<"),(b"big",">")]:
        b=header.replace(b"ascii",b"binary_"+fmt+b"_endian")+b"end_header\n"+b"".join(struct.pack(end+"fffBBBf",i,0,0,0,10,30,i+1) for i in range(3))
        verify(fmt.decode()+".ply",b,{"n":3,"size":[2,0,0]})
    verify("轮廓.off",b"OFF\n4 1 0\n0 0 0\n10 0 0\n10 4 0\n0 4 0\n4 0 1 2 3\n",{"n":4,"size":[10,4,0]})
    verify("测量.xyz",b"1 0 0 5\n2 0 1 8",{"p":True,"scalars":[["数值",[5,8]]]})
    verify("内嵌.gltf",gltf("inline"),{"uv":True,"map":True,"size":[20,30,0]})
    verify("纹理包.zip",gltf("zip"),{"map":True,"size":[20,30,0]},archive=True)
    vrml=b"#VRML V2.0 utf8\n Shape { geometry Box { size 0.01 0.02 0.03 } }"
    verify("盒子.wrl",vrml,{"size":[10,20,30]})
    verify("三角形.vtk",b"# vtk DataFile Version 3.0\nCAD\nASCII\nDATASET POLYDATA\nPOINTS 3 float\n0 0 0 20 0 0 0 10 0\nPOLYGONS 1 4\n3 0 1 2\n",{"n":3})
    tri='<vertices><vertex x="0" y="0" z="0"/><vertex x="2" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles>'
    model='<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" unit="inch"><resources><object id="1" type="model"><mesh>'+tri+'</mesh></object></resources><build><item objectid="1"/></build></model>'
    rel='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'
    result=verify("英寸.3mf",zipdata({"_rels/.rels":rel,"3D/3dmodel.model":model}),{"n":3});assert abs(result["size"][0]-50.8)<1e-4
    pts="".join(f"<vertex><coordinates><x>{x}</x><y>{y}</y><z>0</z></coordinates></vertex>" for x,y in [(0,0),(12,0),(0,7)])
    amf=f'<amf unit="millimeter"><object id="1"><mesh><vertices>{pts}</vertices><volume><triangle><v1>0</v1><v2>1</v2><v3>2</v3></triangle></volume></mesh></object></amf>'
    verify("样件.amf",amf.encode(),{"size":[12,7,0]})
    for name,b in [("缺失.gltf",gltf("bad")),("bad.ply",points[:-18]),("bad.off",b"OFF\n1 1 0\n0 0 0\n3 2 0 1"),("bad.xyz",b"nan 1 2"),("bad.3mf",b"PK")]:
        r=load(name,b);assert r.get("error") and r["kept"],(name,r)
    assert not requests and not errors,(requests,errors)
    page.screenshot(path=out/"models.png");page.close();print("PASS 5 invalid files preserve the scene and load no remote assets")
if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("--output",type=Path,required=True);args=parser.parse_args();args.output.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"]);main(browser,args.output);browser.close()
