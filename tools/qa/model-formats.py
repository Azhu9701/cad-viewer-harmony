#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Generate standalone static test meshes and exercise the installed importer offline.
Run with --output DIR to keep the fixtures and machine-readable checks outside the project.
The geometry oracle is independent of the Three.js loaders and of KantuModelLab.
"""
import argparse
import base64
import hashlib
import itertools
import json
import math
from pathlib import Path
import re
import struct
import tempfile
from urllib.parse import unquote, urlparse
import xml.etree.ElementTree as ET

from playwright.sync_api import sync_playwright

PROJECT=Path(__file__).resolve().parents[2]
VIEWER=PROJECT / "entry/src/main/resources/rawfile/viewer"
POINTS=((1.,-2.,3.), (11.,-2.,3.), (1.,18.,3.), (1.,-2.,33.))
FACES=((0,2,1), (0,1,3), (0,3,2), (1,2,3))
TRANSLATION=(4.,5.,-1.)
ZERO=(0.,0.,0.)


def flat(rows):
    return list(itertools.chain.from_iterable(rows))


def numbers(values):
    return " ".join(map(str,values))


def dae(up,unit_in_metres):
    """A static COLLADA 1.4.1 triangle set with declared asset metadata and node translation."""
    text=f'''<?xml version="1.0" encoding="UTF-8"?>
<COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema" version="1.4.1">
  <asset>
    <created>2026-01-01T00:00:00Z</created>
    <modified>2026-01-01T00:00:00Z</modified>
    <unit name="model-unit" meter="{unit_in_metres}"/><up_axis>{up}_UP</up_axis>
  </asset>
  <library_geometries><geometry id="shape" name="Probe"><mesh>
    <source id="pos">
      <float_array id="coords" count="12">{numbers(flat(POINTS))}</float_array>
      <technique_common><accessor source="#coords" count="4" stride="3">
        <param name="X" type="float"/><param name="Y" type="float"/><param name="Z" type="float"/>
      </accessor></technique_common>
    </source>
    <vertices id="vertices"><input semantic="POSITION" source="#pos"/></vertices>
    <triangles count="4"><input semantic="VERTEX" source="#vertices" offset="0"/>
      <p>{numbers(flat(FACES))}</p>
    </triangles>
  </mesh></geometry></library_geometries>
  <library_visual_scenes><visual_scene id="scene" name="Scene">
    <node id="object" name="Probe" type="NODE"><translate>{numbers(TRANSLATION)}</translate>
      <instance_geometry url="#shape"/></node>
  </visual_scene></library_visual_scenes>
  <scene><instance_visual_scene url="#scene"/></scene>
</COLLADA>'''
    ET.fromstring(text)
    return text.encode()


def tds(scale):
    """Write a binary 3DS MAIN/EDIT/OBJECT/MESH hierarchy, not a renamed interchange file."""
    def chunk(kind,payload):
        return struct.pack("<HI",kind,len(payload)+6)+payload
    verts=chunk(0x4110,struct.pack("<H12f",4,*flat(POINTS)))
    faces=chunk(0x4120,struct.pack("<H",4)+b"".join(struct.pack("<4H",*f,7) for f in FACES))
    obj=chunk(0x4000,b"Probe\0"+chunk(0x4100,verts+faces))
    edit=chunk(0x3D3D,chunk(0x3D3E,struct.pack("<I",3))+chunk(0x0100,struct.pack("<f",scale))+obj)
    return chunk(0x4D4D,chunk(2,struct.pack("<I",3))+edit)


def vtp(binary=False):
    """VTK XML PolyData. Inline binary uses byte count + little-endian values, base64 encoded."""
    def array(name,values,code,components=1):
        kind={"f":"Float32","i":"Int32"}[code]
        encoding="binary" if binary else "ascii"
        payload=numbers(values)
        if binary:
            data=struct.pack(f"<{len(values)}{code}",*values)
            payload=base64.b64encode(struct.pack("<I",len(data))+data).decode()
        return (f'<DataArray Name="{name}" type="{kind}" NumberOfComponents="{components}" '
                f'format="{encoding}">{payload}</DataArray>')
    text=f'''<?xml version="1.0"?>
<VTKFile type="PolyData" version="1.0" byte_order="LittleEndian" header_type="UInt32">
<PolyData><Piece NumberOfPoints="4" NumberOfVerts="0" NumberOfLines="0" NumberOfStrips="0" NumberOfPolys="4">
<PointData Scalars="temperature">{array("temperature",[1,2,3,4],"f")}</PointData>
<CellData/>
<Points>{array("Points",flat(POINTS),"f",3)}</Points>
<Polys>{array("connectivity",flat(FACES),"i")}{array("offsets",[3,6,9,12],"i")}</Polys>
</Piece></PolyData></VTKFile>'''
    ET.fromstring(text)
    return text.encode()


def fbx(up,unit_in_cm,binary=False,spaced=False):
    """Write static FBX 7.4 nodes as independent ASCII or little-endian binary records."""
    def n(name,*values,children=()):
        return name,values,children
    def number(x):
        return ("D",float(x))
    def model_ref(x):
        return ("L",int(x))
    def prop(k,t,sub,*vals):
        return n("P",k,t,sub,"A" if t.startswith("Lcl ") else "",*vals)
    # Right-handed Y-up uses forward -Z. Z-up uses forward +Y.
    up_axis=1 if up=="Y" else 2
    settings=[prop("UpAxis","int","Integer",up_axis),prop("UpAxisSign","int","Integer",1),
              prop("FrontAxis","int","Integer",3-up_axis),prop("FrontAxisSign","int","Integer",-1 if up=="Y" else 1),
              prop("CoordAxis","int","Integer",0),prop("CoordAxisSign","int","Integer",1),
              prop("UnitScaleFactor","double","Number",number(unit_in_cm)),
              prop("OriginalUnitScaleFactor","double","Number",number(unit_in_cm))]
    geometry=n("Geometry",model_ref(1001),"Geometry::Probe","Mesh",children=[
        n("GeometryVersion",124),n("Vertices",("d",flat(POINTS))),
        n("PolygonVertexIndex",("i",flat([(a,b,-c-1) for a,b,c in FACES])))])
    model=n("Model",model_ref(1002),"Model::Probe","Mesh",children=[
        n("Version",232),n("Properties70",children=[
            prop("Lcl Translation","Lcl Translation","",*map(number,TRANSLATION)),
            prop("Lcl Rotation","Lcl Rotation","",*map(number,ZERO)),
            prop("Lcl Scaling","Lcl Scaling","",*map(number,(1.,1.,1.)))]),
        n("Culling","CullingOff")])
    tree=[n("FBXHeaderExtension",children=[n("FBXHeaderVersion",1003),n("FBXVersion",7400),n("Creator","Kantu QA generator")]),
          n("GlobalSettings",children=[n("Version",1000),n("Properties70",children=settings)]),
          n("Definitions",children=[n("Version",100),n("Count",2),n("ObjectType","Geometry",children=[n("Count",1)]),n("ObjectType","Model",children=[n("Count",1)])]),
          n("Objects",children=[geometry,model]),
          n("Connections",children=[n("C","OO",model_ref(1001),model_ref(1002)),n("C","OO",model_ref(1002),model_ref(0))])]
    if not binary:
        def emit(item,indent=""):
            key,vals,children=item
            prefix=indent+key+": "
            if len(vals)==1 and isinstance(vals[0],tuple) and vals[0][0] in ("d","i"):
                data=vals[0][1]
                return prefix+"*"+str(len(data))+" {\n"+indent+"\ta: "+",".join(map(str,data))+"\n"+indent+"}\n"
            delimiter=", " if spaced else ","
            text=prefix+delimiter.join(json.dumps(v[1] if isinstance(v,tuple) else v) for v in vals)
            if children:
                text+=" {\n"+"".join(emit(c,indent+"\t") for c in children)+indent+"}"
            return text+"\n"
        return ("; FBX 7.4.0 project file\n; Kantu QA static tetrahedron\n\n"+"".join(emit(i) for i in tree)).encode()
    def prop_bytes(v):
        if isinstance(v,str):
            if "::" in v:
                tag,value=v.split("::");v=value+"\0\x01"+tag
            raw=v.encode()
            return b"S"+struct.pack("<I",len(raw))+raw
        if isinstance(v,int):return b"I"+struct.pack("<i",v)
        kind,data=v
        if kind in ("d","i"):
            raw=struct.pack(f"<{len(data)}{kind}",*data)
            return kind.encode()+struct.pack("<III",len(data),0,len(raw))+raw
        return kind.encode()+struct.pack("<q" if kind=="L" else "<d",data)
    buf=bytearray(b"Kaydara FBX Binary  \0\x1a\0"+struct.pack("<I",7400))
    def record(item):
        key,vals,children=item;start=len(buf);key=key.encode()
        payload=b"".join(map(prop_bytes,vals))
        buf.extend(bytes(13)+key+payload)
        if children:
            for sub in children:record(sub)
            buf.extend(bytes(13))
        struct.pack_into("<IIIB",buf,start,len(buf),len(vals),len(payload),len(key))
    for node in tree: record(node)
    buf.extend(bytes(13))
    buf.extend(bytes.fromhex("fabcab09d0c8d466b176fb831cf7267e"))
    buf.extend(bytes(-len(buf)%16)+struct.pack("<II",0,7400)+bytes(120))
    buf.extend(bytes.fromhex("f85a8c6adef5d97eece90ce3758f290b"))
    return bytes(buf)


def cases():
    # The viewer uses Y-up millimetres. For unlabelled VTP preserve input XYZ.
    # 3DS is conventionally Z-up. Its master scale is dimensionless, not a length unit.
    return [
        ("collada-y-mm.dae",dae("Y",.001),"Y",1,TRANSLATION),
        ("collada-z-cm.dae",dae("Z",.01),"Z",10,TRANSLATION),
        ("collada-x-m.dae",dae("X",1),"X",1000,TRANSLATION),
        ("studio-raw.3ds",tds(1),"Z",1,ZERO),
        ("studio-scale.3ds",tds(2.5),"Z",2.5,ZERO),
        ("static-y-mm-ascii.fbx",fbx("Y",.1),"Y",1,TRANSLATION),
        ("static-y-cm-ascii.fbx",fbx("Y",1),"Y",10,TRANSLATION),
        ("static-z-cm-ascii.fbx",fbx("Z",1),"Z",10,TRANSLATION),
        ("static-y-mm-spaced.fbx",fbx("Y",.1,spaced=True),"Y",1,TRANSLATION),
        ("static-vector-spaces.fbx",fbx("Y",.1).replace(b"4.0,5.0,-1.0",b"4.0, 5.0, -1.0"),"Y",1,TRANSLATION),
        ("static-y-mm-binary.fbx",fbx("Y",.1,True),"Y",1,TRANSLATION),
        ("static-z-mm-binary.fbx",fbx("Z",.1,True),"Z",1,TRANSLATION),
        ("static-y-cm-binary.fbx",fbx("Y",1,True),"Y",10,TRANSLATION),
        ("poly-ascii.vtp",vtp(),"XYZ",1,ZERO),
        ("poly-binary.vtp",vtp(True),"XYZ",1,ZERO),
    ]


def sub(a,b):
    return tuple(x-y for x,y in zip(a,b))


def rotate(v,up):
    x,y,z=v
    return {"XYZ":(x,y,z),"Y":(x,y,z),"Z":(x,z,-y),"X":(-y,x,z)}[up]


def determinant(a,b,c):
    return sum(a[i]*(b[(i+1)%3]*c[(i+2)%3]-b[(i+2)%3]*c[(i+1)%3]) for i in range(3))


def check(triangles,up,mm,translation):
    expected=[tuple(x*mm for x in rotate(tuple(x+t for x,t in zip(p,translation)),up)) for p in POINTS]
    actual=sorted(set(tuple(p) for face in triangles for p in face))
    if len(actual)!=4 or len(triangles)!=4:
        return {"ok":False,"topology":False,"vertices":len(actual),"triangles":len(triangles)}
    def lengths(p):return sorted(math.dist(p,v) for v in actual)
    # Identify the right-angle corner and ordered X/Y/Z legs without relying on vertex order.
    origin=min(actual,key=lambda p:sum(lengths(p)))
    ends=sorted((p for p in actual if p!=origin),key=lambda p:math.dist(p,origin))
    ordered=[origin]+ends
    axes=[sub(p,origin) for p in ends]
    factors=[math.dist(p,origin)/v for p,v in zip(ends,(10,20,30))]
    directions=[[round(x/math.hypot(*edge),6) for x in edge] for edge in axes]
    relative=1e-5
    def equal(a,b):return math.isclose(a,b,rel_tol=relative,abs_tol=relative)
    def close(p,q):return all(equal(x,y) for x,y in zip(p,q))
    topology={tuple(sorted(ordered.index(tuple(p)) for p in face)) for face in triangles}=={tuple(sorted(f)) for f in FACES}
    signed_volume=sum(determinant(*(sub(p,origin) for p in face)) for face in triangles)/6
    correct_shape=all(equal(scale,factors[0]) for scale in factors) and all(abs(sum(a*b for a,b in zip(v,w)))<relative for v,w in itertools.combinations(directions,2))
    def cyclic(face):return min(tuple(face[i:]+face[:i]) for i in range(3))
    winding={cyclic([ordered.index(tuple(p)) for p in face]) for face in triangles}=={cyclic(f) for f in FACES}
    checks={"topology":topology,"shape":correct_shape,"outward":winding and signed_volume>0,
            "units":all(equal(scale,mm) for scale in factors),
            "axes":all(close(u,rotate(v,up)) for u,v in zip(directions,((1,0,0),(0,1,0),(0,0,1)))),
            "coordinates":all(close(p,q) for p,q in zip(ordered,expected)),
            "volume":equal(signed_volume,1000*mm**3)}
    return {"ok":all(checks.values()),**checks,"vertices":4,"triangles":4,"actual":ordered,"expected":expected,
            "factors":factors,"directions":directions,"signed_volume_mm3":signed_volume}


def run(output):
    output.mkdir(parents=True,exist_ok=True)
    manifest=(PROJECT/"AppScope/app.json5").read_text(encoding="utf8")
    version=re.search(r'"versionName"\s*:\s*"([^"]+)"',manifest).group(1)
    sha=lambda b:hashlib.sha256(b).hexdigest()
    libraries={k:sha((VIEWER/"linked/studio"/k).read_bytes()) for k in ("exchange.js","extended-mesh.js")}
    samples=cases()
    only_spaces=dict((name,data) for name,data,_,_,_ in samples)
    compact=only_spaces["static-y-mm-ascii.fbx"];spaced=only_spaces["static-vector-spaces.fbx"]
    assert len(spaced)==len(compact)+2 and spaced.replace(b"4.0, 5.0, -1.0",b"4.0,5.0,-1.0")==compact
    report={"version":version,"loaders":libraries,"cases":{}}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        report["chromium"]=browser.version
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        network=[]; errors=[]
        def serve(route):
            u=urlparse(route.request.url);path=(VIEWER/unquote(u.path.lstrip("/"))).resolve()
            if u.hostname!="cadviewer.local":network.append(u.hostname);return route.abort()
            if path.is_relative_to(VIEWER) and path.is_file():return route.fulfill(path=path)
            return route.fulfill(status=404)
        page.route("**/*",serve);page.on("pageerror",lambda exc:errors.append(str(exc)))
        page.goto("https://cadviewer.local/index.html")
        assert page.evaluate("typeof KantuExchange.open==='function' && !!KantuScene.loadObjects")
        for name,raw,up,mm,translation in samples:
            (output/name).write_bytes(raw)
            case={"sha256":sha(raw),"bytes":len(raw),"source_up":up,"expected_scale":mm}
            try:
                result=page.evaluate("""async([name,encoded])=>{
                  const file={name,bytes:Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))};
                  const S=KantuScene, before=S.model.children[0], triangles=[],objects=[];
                  await KantuExchange.open(file);
                  if(S.model.children[0]===before || KantuFiles.current()?.name!==name)throw Error("scene/file did not update");
                  S.model.updateMatrixWorld(true);S.refresh();
                  S.model.traverseVisible(o=>{
                    if(!o.isMesh)return;const g=o.geometry,pos=g.getAttribute("position"),idx=g.getIndex();
                    const count=idx?idx.count:pos.count;objects.push({name:o.name,corners:count});
                    if(count>256 || count%3)throw Error("unexpected corner count "+count);
                    for(let i=0;i<count;i+=3){
                      const face=[];for(let k=0;k<3;k++){
                        const v=new S.THREE.Vector3().fromBufferAttribute(pos,idx?idx.getX(i+k):i+k).applyMatrix4(o.matrixWorld);
                        if(!v.toArray().every(Number.isFinite))throw Error("non-finite vertex");face.push(v.toArray());
                      }triangles.push(face);
                    }
                  });
                  return {triangles,objects};
                }""",[name,base64.b64encode(raw).decode()])
                case.update(objects=result["objects"],**check(result["triangles"],up,mm,translation))
            except Exception as error:
                case.update(ok=False,error=str(error).splitlines()[0][:300])
            report["cases"][name]=case
            detail=case.get("error") or " ".join(key for key,flag in case.items() if flag is False and key!="ok")
            print("PASS" if case["ok"] else "FAIL",name,detail,case.get("factors"),case.get("directions"))
        browser.close()
        report["network"]=network;report["errors"]=errors
    result=output/"model-formats-results.json"
    result.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
    ok=sum(item["ok"] for item in report["cases"].values())
    print("version",version,"passed",ok,"of",len(report["cases"]),"offline",not network,"page errors",errors)
    return int(ok!=len(report["cases"]) or bool(network or errors))


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output",type=Path,help="keep generated assets and JSON report outside the project")
    opts=parser.parse_args()
    if opts.output:
        target=opts.output.resolve()
        if target.is_relative_to(PROJECT):parser.error("Choose a directory outside the source tree")
        raise SystemExit(run(target))
    with tempfile.TemporaryDirectory(prefix="kantu-formats-") as tmp:
        raise SystemExit(run(Path(tmp)))
