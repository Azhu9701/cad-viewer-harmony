#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Exercise the actual viewer, JS handlers and OCCT WASM. All test shapes are generated in RAM."""
from pathlib import Path
import argparse
import base64
import io
from PIL import Image
from urllib.parse import unquote, urlparse
from playwright.sync_api import sync_playwright

RELATIVE = Path("entry/src/main/resources/rawfile/viewer")
DEFAULT = Path(__file__).resolve().parents[2] / RELATIVE
HOST = "cad.local"


def iges(unit="MM", dims=(30, 20, 10), wire=False):
    """Build six IGES 128 polynomial B-spline patches. All records are 80 columns."""
    sx, sy, sz = dims
    points = [(0,0,0),(sx,0,0),(0,sy,0),(sx,sy,0),(0,0,sz),(sx,0,sz),(0,sy,sz),(sx,sy,sz)]
    faces = [(0,2,1,3), (4,5,6,7), (0,1,4,5), (2,6,3,7), (0,4,2,6), (1,3,5,7)]
    def section(body, group, n):
        return f"{body:<72}{group}{n:7d}"
    def wrap(values, n):
        out, row = [], ""
        for i, value in enumerate(values):
            t = str(value) + (";" if i == len(values)-1 else ",")
            if len(row)+len(t) > n:
                out.append(row)
                row = ""
            row += t
        return out+[row]
    header = ["1H,", "1H;", "5HKANTU", "7Hbox.igs", "5HKANTU", "5HKANTU", 32, 38, 6, 308, 15,
              "5HKANTU", "1.", 1 if unit == "IN" else 2, "2H"+unit, 1, 0.1, "15H20260101.120000",
              0.00001, 1000., "6HAuthor", "5HKANTU", 11, 0, "15H20260101.120000", ""]
    g = [section(row, "G", n+1) for n, row in enumerate(wrap(header, 72))]
    d, p = [], []
    if wire:
        faces = faces[:1]
    for i, face in enumerate(faces):
        values = [128,1,1,1,1,0,0,1,0,0] + [0.,0.,1.,1.]*2 + [1.]*4
        values.extend(float(x) for j in face for x in points[j])
        data = wrap(values + [0.,1.,0.,1.],64)
        if wire:
            data = wrap([110, 0., 0., 0., 5., 10., 15.],64)
        kind = 110 if wire else 128
        de = 2*i+1
        for n, cols in enumerate(([kind,len(p)+1,0,0,0,0,0,0,"00000000"],
                                  [kind,0,0,len(data),0,"","","KSURF",i+1])):
            d.append(section("".join(f"{v:>8}" for v in cols),"D",de+n))
        for row in data:
            p.append(section(f"{row:<64} {de:7d}","P",len(p)+1))
    t = section(f"S{1:7d}G{len(g):7d}D{len(d):7d}P{len(p):7d}","T",1)
    rows = [section("Kantu QA rectangular box", "S", 1), *g, *d, *p, t]
    assert all(len(row)==80 for row in rows)
    return (chr(10).join(rows)+chr(10)).encode("ascii")


def brep(w=30, h=20, z=10):
    """Generate an OCCT ASCII solid with shared edges, faces, shell and parametric curves."""
    vertices = [(0,0,0), (w,0,0), (0,h,0), (w,h,0), (0,0,z), (w,0,z), (0,h,z), (w,h,z)]
    faces = [(0,2,3,1), (4,5,7,6), (0,1,5,4), (2,6,7,3), (0,4,6,2), (1,3,7,5)]
    curves, paths, surfaces, wires, edges = [], [], [], [], {}
    def delta(a,b):
        return tuple(x-y for x,y in zip(a,b))
    def axis(v):
        return tuple((x>0)-(x<0) for x in v)
    def dot(a,b):
        return sum(x*y for x,y in zip(a,b))
    def line(*parts):
        return "1 " + " ".join(str(x) for values in parts for x in values) + " "
    for fid, face in enumerate(faces, 1):
        origin = vertices[face[0]]
        u = axis(delta(vertices[face[1]], origin))
        v = axis(delta(vertices[face[-1]], origin))
        normal = tuple(u[i-2]*v[i-1]-u[i-1]*v[i-2] for i in range(3))
        surfaces.append(line(origin, normal, u, v))
        wire = []
        for start, end in zip(face, face[1:]+face[:1]):
            a,b = sorted((start,end))
            p = vertices[a]
            d = delta(vertices[b],p)
            direction = axis(d)
            if (a,b) not in edges:
                curves.append(line(p, direction))
                edges[a,b] = (len(curves), max(d), [])
            cid, length, trim = edges[a,b]
            wire.append(("+" if a==start else "-", cid))
            uv = lambda a: (dot(a,u),dot(a,v))
            paths.append(line(uv(delta(p,origin)),uv(direction)))
            trim.append(f"2 {len(paths)} {fid} 0 0 {length}")
        wires.append(wire)
    rows = ["DBRep_DrawableShape", "", "CASCADE Topology V1, (c) Matra-Datavision", "Locations 0",
            "Curve2ds 24", *paths, "Curves 12", *curves, "Polygon3D 0", "PolygonOnTriangulations 0",
            "Surfaces 6", *surfaces, "Triangulations 0", "", "TShapes 34"]
    for x, y, zz in vertices:
        rows.extend(["Ve", "1e-07", f"{x} {y} {zz}", "0 0", "", "0101101", "*"])
    for (a,b),(eid, length, trim) in edges.items():
        assert len(trim) == 2
        rows.extend(["Ed", "1e-07 1 1 0", f"1 {eid} 0 0 {length}", *trim, "0", "", "0101000", f"+{34-a} 0 -{34-b} 0 *"])
    for wire in wires:
        rows.extend(["Wi", "", "0101100", "".join(f"{sign}{27-id_} 0 " for sign,id_ in wire)+"*"])
    for i in range(6):
        rows.extend(["Fa", f"0 1e-07 {i+1} 0", "", "0111000", f"+{14-i} 0 *"])
    rows.extend(["Sh", "", "0101100", "+8 0 +7 0 +6 0 +5 0 +4 0 +3 0 *",
                 "So", "", "0100000", "+2 0 *", "+1 0", ""])
    return chr(10).join(rows).encode("ascii")


def install(page, viewer):
    viewer = viewer.resolve()
    def serve(route):
        url = urlparse(route.request.url)
        if url.netloc != HOST:
            return route.abort()
        path = (viewer/unquote(url.path).lstrip("/")).resolve()
        if not path.is_relative_to(viewer):
            return route.abort()
        if path.is_file():
            return route.fulfill(path=path)
        route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://"+HOST+"/index.html",wait_until="load")


def open_file(page, name, data):
    result = page.evaluate("""async ([name, base64])=>{
      const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
      await KantuStudio.openFile({name,bytes});
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const k=KantuScene, m=k.model, box=new k.THREE.Box3().setFromObject(m);
      const size=box.getSize(new k.THREE.Vector3()).toArray();
      const center=box.getCenter(new k.THREE.Vector3()).project(k.camera()).toArray();
      const triangles=m.children.reduce((n,c)=>n+c.geometry.index.count/3,0);
      return {name:k.identity().name,identity:k.identity().signature,size,center,triangles,
         meshes:m.children.length,drawn:k.renderer.info.render.triangles,
         active:KantuFiles.current()?.name,view:k.renderer.domElement.getBoundingClientRect().width};
    }""",[name,base64.b64encode(data).decode()])
    capture = page.locator("#view canvas").first.screenshot()
    with Image.open(io.BytesIO(capture)) as im:
        im = im.convert("RGB")
        result["pixel"] = im.getpixel((im.width//2, im.height//2))
        result["corner"] = im.getpixel((im.width//9, im.height//3))
    return result


def failure(page, name, data):
    return page.evaluate("""async ([name,base64])=>{
      const k=KantuScene, old=k.identity(),first=k.model.children[0], prior=KantuFiles.current();
      try { await KantuStudio.openFile({name,bytes:Uint8Array.from(atob(base64),c=>c.charCodeAt(0))}); }
      catch(err) {
        const next=k.identity();
        return {error:err.message, preserved:first===k.model.children[0] && old.name===next.name &&
          old.signature===next.signature && prior===KantuFiles.current()};
      }
      return null;
    }""", [name,base64.b64encode(data).decode()])


def verify(browser, viewer):
    page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
    errors=[]
    page.on("pageerror",lambda err: errors.append(str(err)))
    try:
        install(page,viewer)
        assert page.locator('script[src$="/studio/cad-import.js"]').count()==1, "Missing viewer entry"
        assert page.evaluate("""()=> {
          const entries=KantuStudio.fileHandlers.filter(h=>h.matches("box.IGES"));
          return typeof KantuScene.getOcct==="function" && entries.length===1 &&
            entries[0].matches("box.IGS") && entries[0].matches("盒.brep") &&
            !entries[0].matches("box.igs.png") && !entries[0].matches("box.step");
        }"""), "Missing shared engine or file handler"
        signatures=[]
        for name, data, size, count in [("图.iges",iges(),(30,20,10),6),
                                         ("inch.IGS",iges("IN",(1,2,3)),(25.4,50.8,76.2),6),
                                         ("棱柱.BREP",brep(7,9,12),(7,9,12),1)]:
            r=open_file(page,name,data)
            assert r["name"]==r["active"]==name, r
            assert all(abs(actual-target)<1e-4 for actual,target in zip(r["size"],size)), r
            assert r["meshes"]==count and r["triangles"]==12 and r["drawn"]>=12, r
            assert r["view"]>0 and abs(r["center"][0])<.001 and abs(r["center"][1])<.001 and abs(r["center"][2])<1, r
            assert sum(abs(a-b) for a,b in zip(r["pixel"],r["corner"])) > 24, r
            print("PASS", name, "mm", [round(axis,3) for axis in r["size"]], "meshes",r["meshes"],"triangles",r["drawn"],"pixel",r["pixel"])
            signatures.append(r["identity"])
        assert len(set(signatures))==3
        assert page.evaluate("async()=> (await KantuScene.getOcct())===(await KantuScene.getOcct())")
        for name,data,reason in [("空.iges",b"","文件为空"), ("wire.igs",iges(wire=True),"未读出"),
                                 ("wrong.brep",iges(),"文本 BREP"), ("cut.igs",iges()[:-110],"终止段"),
                                 ("cut.brep",brep()[:-5],"根形状"), ("binary.brep",bytes(100),"二进制")]:
            r=failure(page,name,data)
            assert r and reason in r["error"] and r["preserved"], (name,r)
        again=open_file(page,"reopen.igs",iges())
        assert again["identity"]==signatures[0]
        assert not errors, errors
        print("PASS  six failure cases preserved the old scene and selected file, successful reopen")
        return signatures
    finally:
        page.close()


def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("--viewer",type=Path,action="append",help="Viewer directory or project root. Repeat to compare builds.")
    args=cli.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            previous=None
            for root in args.viewer or [DEFAULT]:
                viewer=root if (root/"index.html").is_file() else root/RELATIVE
                print("Checking", root)
                signatures=verify(browser,viewer)
                if previous is not None:
                    assert previous==signatures, "Different model footprints"
                    print("PASS  identical geometry signatures", signatures)
                previous=signatures
        finally:
            browser.close()


if __name__=="__main__":
    main()
