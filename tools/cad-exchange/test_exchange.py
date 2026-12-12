# SPDX-License-Identifier: GPL-3.0-or-later
"""Unpack real GLB bytes independently and verify source coordinates and attributes."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import json
import math
import struct
import unittest

from convert import convert
from examples import generate, make_3dm


def unpack(path):
    raw = path.read_bytes()
    assert struct.unpack_from("<4sII",raw) == (b"glTF",2,len(raw))
    length,tag = struct.unpack_from("<I4s",raw,12)
    assert tag == b"JSON" and length%4==0
    data = json.loads(raw[20:20+length])
    n,tag = struct.unpack_from("<I4s",raw,20+length)
    binary = raw[28+length:]
    assert tag==b"BIN\0" and len(binary)==n==data["buffers"][0]["byteLength"]
    def values(index,fmt):
        a=data["accessors"][index]
        view=data["bufferViews"][a["bufferView"]]
        start=view["byteOffset"]
        result=list(struct.iter_unpack(fmt,binary[start:start+view["byteLength"]]))
        assert len(result)==a["count"]
        return result
    boxes=[]
    for node in data["nodes"]:
        primitive=data["meshes"][node["mesh"]]["primitives"][0]
        points=values(primitive["attributes"]["POSITION"],"<3f")
        triangles=[q[0] for q in values(primitive["indices"],"<I")]
        assert len(triangles)==36 and max(triangles)<len(points)
        tx,ty,tz=node["translation"]
        # Inverse glTF (X, Z, -Y) back to source axes, in metres.
        vertices=[(x+tx,-z-tz,y+ty) for x,y,z in points]
        volumes=[]
        for i in range(0,len(triangles),3):
            a,b,c=[vertices[j] for j in triangles[i:i+3]]
            volumes.append((a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6)
        assert math.isclose(sum(volumes),.1,abs_tol=1e-6), sum(volumes)
        boxes.append(tuple(round(v,5) for fn in (min,max) for v in map(fn,zip(*vertices))))
    return data,boxes


class TestConversion(unittest.TestCase):
    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.folder = Path(self.directory.name)
        self.source = generate(self.folder)

    def test_ifc_2x3_and_4(self):
        for target,scale in zip(self.source[:2],(.001,1.0)):
            path = target.with_suffix(".glb")
            result=convert(target,path)
            self.assertEqual(result["source"]["metres_per_unit"],scale)
            data,boxes=unpack(path)
            self.assertEqual(boxes,[(1.8,2.5,.5,2.2,3.5,.75),(1.8,4.,.5,2.2,5.,.75)])
            self.assertEqual(data["nodes"][0]["extras"]["property_sets"]["FixtureInfo"]["Code"],"K-01")
            self.assertEqual(result["source"]["sha256"],hashlib.sha256(target.read_bytes()).hexdigest())
            self.assertEqual(result,json.loads(path.with_suffix(".json").read_text()))

    def test_rhino_instances_and_no_fake_surface(self):
        source=self.source[2]
        path=source.with_suffix(".glb")
        result=convert(source,path)
        data,boxes=unpack(path)
        self.assertEqual(boxes,[(1.6,3.,.5,2.,4.,.75),(3.,3.,.5,4.,3.4,.75)])
        self.assertEqual(result["source"]["metres_per_unit"],.01)
        self.assertEqual(len(result["skipped"]),1)
        self.assertEqual(result["skipped"][0]["type"],"PlaneSurface")
        self.assertEqual(data["nodes"][1]["extras"]["properties"]["Serial"],"R-09")
        self.assertEqual(data["nodes"][1]["extras"]["instance_path"][0]["name"],"镜像实例")
        self.assertNotEqual(data["nodes"][0]["extras"]["instance_path"],data["nodes"][1]["extras"]["instance_path"])

    def test_does_not_replace_existing_file_or_report(self):
        source=self.source[0]
        for suffix in (".glb",".json"):
            out=self.folder/("already-"+suffix[1:]+".glb")
            old=out.with_suffix(suffix)
            old.write_bytes(b"keep")
            with self.assertRaises(FileExistsError):
                convert(source,out)
            self.assertEqual(old.read_bytes(),b"keep")

    def test_no_surface_placeholder_or_partial_strict_copy(self):
        surface=self.folder/"surface.3dm"
        make_3dm(surface,empty=True)
        for origin in [surface,self.source[2]]:
            out=origin.with_suffix(".glb")
            with self.assertRaises(ValueError):
                convert(origin,out,strict=origin!=surface)
            self.assertFalse(out.exists())
            self.assertFalse(out.with_suffix(".json").exists())

    def test_reject_unknown_units_and_malformed_files(self):
        import rhino3dm as r
        source=self.folder/"unitless.3dm"
        model=r.File3dm.Read(str(self.source[2]))
        model.Settings.ModelUnitSystem=getattr(r.UnitSystem,"None")
        self.assertTrue(model.Write(str(source),8))
        with self.assertRaisesRegex(ValueError,"单位"):
            convert(source,source.with_suffix(".glb"))
        for suffix in (".3dm",".ifc",".txt"):
            bad=self.folder/("bad"+suffix)
            bad.write_bytes(b"bad-file")
            with self.assertRaises((RuntimeError,ValueError,OSError)):
                convert(bad,bad.with_suffix(".glb"))
            self.assertFalse(bad.with_suffix(".glb").exists())


if __name__=="__main__":
    unittest.main(verbosity=2)
