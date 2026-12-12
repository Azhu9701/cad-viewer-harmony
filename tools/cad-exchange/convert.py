# SPDX-License-Identifier: GPL-3.0-or-later
"""Convert local IFC or 3DM model geometry to self-contained GLB + JSON."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import sys
import tempfile


def clean_json(value):
    """IFC values occasionally contain references, tuples and nonfinite reals."""
    if isinstance(value, dict):
        return {str(k): clean_json(v) for k, v in value.items()}
    if isinstance(value, (tuple, list)):
        return [clean_json(v) for v in value]
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if value is None or isinstance(value, (str, int, bool)):
        return value
    return str(value)


def source_info(source):
    with source.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    return {"filename": source.name, "sha256": digest}


def bounds(flat):
    columns = [flat[k::3] for k in range(3)]
    return {"min": [min(c) for c in columns], "max": [max(c) for c in columns]}


def number_array(values, code):
    from array import array
    result = array(code, values)
    if result.itemsize != 4:
        raise RuntimeError("当前平台不能写入标准 32 位网格数据。")
    if sys.byteorder != "little":
        result.byteswap()
    return result.tobytes()


class Scene:
    def __init__(self, source):
        self.report = {"source": source_info(source), "output_unit": "m",
                       "axes": "right-handed Z-up to glTF Y-up: (x,z,-y)",
                       "parts": [], "skipped": [], "warnings": []}
        self.buffer = bytearray()
        self.gltf = {"asset": {"version": "2.0", "generator": "Kantu local CAD exchange"},
                     "scene": 0, "scenes": [{"nodes": []}], "nodes": [],
                     "meshes": [], "materials": [], "bufferViews": [], "accessors": []}

    def skip(self, metadata, reason):
        self.report["skipped"].append({"id": metadata.get("id"), "type": metadata.get("type"),
                                       "name": metadata.get("name"), "reason": reason})

    def accessor(self, raw, count, kind, extent=None):
        vertex = kind == "VEC3"
        views, accessors = self.gltf["bufferViews"], self.gltf["accessors"]
        views.append({"buffer": 0, "byteOffset": len(self.buffer), "byteLength": len(raw),
                      "target": 34962 if vertex else 34963})
        self.buffer.extend(raw)
        accessors.append({"bufferView": len(views)-1, "componentType": 5126 if vertex else 5125,
                          "type": kind, "count": count, **(extent or {})})
        return len(accessors)-1

    def add(self, meta, world, triangles, color=None):
        """World points are in metres. Keep large project offsets out of float32 vertices."""
        if len(world) < 9 or len(world) % 3 or not all(math.isfinite(x) for x in world):
            self.skip(meta, "顶点不足或坐标无效")
            return
        if not triangles or len(triangles) % 3 or min(triangles) < 0 or max(triangles) >= len(world)//3:
            self.skip(meta, "三角面索引无效")
            return
        box = bounds(world)
        mid = [(a+b)/2 for a,b in zip(box["min"], box["max"])]
        vertices = []
        for i in range(0,len(world),3):
            x,y,z = (world[i+j]-mid[j] for j in range(3))
            vertices.extend((x,z,-y))
        packed = number_array(vertices, "f")
        projected = [n[0] for n in struct.iter_unpack("<f",packed)]
        if not all(math.isfinite(x) for x in projected):
            self.skip(meta, "模型范围超出 GLB 坐标精度")
            return
        clean = []
        for i in range(0, len(triangles), 3):
            a,b,c = (triangles[i+j]*3 for j in range(3))
            u,v,w = (projected[b+k]-projected[a+k] for k in range(3))
            x,y,z = (projected[c+k]-projected[a+k] for k in range(3))
            if v*z != w*y or w*x != u*z or u*y != v*x:
                clean.extend(triangles[i:i+3])
        if not clean:
            self.skip(meta, "没有非退化三角面")
            return
        if len(clean) != len(triangles):
            self.report["warnings"].append({"id": meta["id"], "reason": "已略过退化三角面",
                                            "count": (len(triangles)-len(clean))//3})
        vertex = self.accessor(packed, len(vertices)//3, "VEC3", bounds(projected))
        index = self.accessor(number_array(clean,"I"),len(clean),"SCALAR")
        material = tuple(color or (.38,.59,.81,1.0))
        surface = {"doubleSided": True, "pbrMetallicRoughness": {"baseColorFactor": list(material),
                   "metallicFactor": 0.0, "roughnessFactor": .75}}
        if material[3] < 1:
            surface["alphaMode"] = "BLEND"
        number = len(self.gltf["meshes"])
        self.gltf["materials"].append(surface)
        self.gltf["meshes"].append({"name": meta["name"], "primitives": [
            {"attributes": {"POSITION": vertex}, "indices": index, "material": number, "mode": 4}]})
        self.gltf["nodes"].append({"name": meta["name"], "mesh": number,
                                  "translation": [mid[0],mid[2],-mid[1]], "extras": clean_json(meta)})
        self.gltf["scenes"][0]["nodes"].append(number)
        self.report["parts"].append({**clean_json(meta), "node": number, "bounds_m": box,
                                     "triangles": len(clean)//3, "vertices": len(vertices)//3})

    def encode(self):
        if not self.report["parts"]:
            reasons = sorted({p["reason"] for p in self.report["skipped"]})
            raise ValueError("没有可输出的网格。" + "、".join(reasons[:6]))
        self.gltf["asset"]["extras"] = self.report["source"]
        self.gltf["buffers"] = [{"byteLength": len(self.buffer)}]
        data = json.dumps(self.gltf,ensure_ascii=False,allow_nan=False,separators=(",",":")).encode()
        data += b" " * (-len(data)%4)
        size = 28 + len(data) + len(self.buffer)
        if size > 0xffffffff:
            raise ValueError("GLB 超过格式容量，请拆分模型。")
        return b"".join((struct.pack("<4sII",b"glTF",2,size),struct.pack("<I4s",len(data),b"JSON"),
                         data,struct.pack("<I4s",len(self.buffer),b"BIN\0"),self.buffer))


def read_ifc(path, scene):
    import ifcopenshell
    import ifcopenshell.geom
    from ifcopenshell.util import element, placement, unit

    try:
        model = ifcopenshell.open(str(path))
    except ifcopenshell.Error as exc:
        raise ValueError("无法读取 IFC，请检查 STEP 文本头、架构和文件完整性。") from exc
    if model.schema not in {"IFC2X3", "IFC4"}:
        raise ValueError(f"暂不支持该 IFC 版本 {model.schema}。")
    length = unit.get_project_unit(model, "LENGTHUNIT")
    if length is None:
        raise ValueError("IFC 未定义长度单位，不能安全换算。")
    scale = unit.calculate_unit_scale(model)
    if not math.isfinite(scale) or scale <= 0:
        raise ValueError("IFC 长度单位比例无效。")
    scene.report["source"].update({"format": model.schema, "metres_per_unit": scale,
                                   "unit": f"{getattr(length, 'Prefix', None) or ''}{length.Name}"})
    settings = ifcopenshell.geom.settings()
    # create_shape returns SI metres. Request world coordinates once, including nested placements.
    settings.set("use-world-coords", True)
    settings.set("convert-back-units", False)
    if model.schema == "IFC4" and model.by_type("IfcMapConversion"):
        scene.report["warnings"].append({"reason": "仅使用项目世界坐标，不应用地理投影或 IfcMapConversion。"})
    for product in model.by_type("IfcProduct"):
        info = {"id": product.GlobalId or f"#{product.id()}", "step_id": product.id(),
                "type": product.is_a(), "name": product.Name or f"{product.is_a()} {product.id()}"}
        if product.is_a("IfcOpeningElement"):
            scene.skip(info, "开口按主体布尔扣除，不重复生成实体")
            continue
        if not product.Representation:
            scene.skip(info, "对象没有几何表达")
            continue
        try:
            shape = ifcopenshell.geom.create_shape(settings, product)
            geometry = shape.geometry  # keep the source shape alive during extraction
            world, indices = tuple(geometry.verts), tuple(geometry.faces)
        except (RuntimeError, ValueError, TypeError, AttributeError) as exc:
            scene.skip(info, f"IFC 表达无法网格化（{type(exc).__name__}）")
            continue
        info["geometry"] = "ifcopenshell-world-mesh"
        try:
            info["property_sets"] = clean_json(element.get_psets(product))
            if product.ObjectPlacement and product.ObjectPlacement.is_a("IfcLocalPlacement"):
                info["placement_source_units"] = placement.get_local_placement(product.ObjectPlacement).tolist()
        except (ValueError, TypeError, AttributeError, RuntimeError):
            scene.report["warnings"].append({"id": info["id"], "reason": "部分属性或局部定位记录无法提取"})
        scene.add(info, world, indices)


def rhino_mesh(mesh, matrix, scale):
    world, triangles = [], []
    transform = matrix.ToDoubleArray(True)
    for v in mesh.Vertices:
        for j in (0,4,8):
            world.append((v.X*transform[j] + v.Y*transform[j+1] + v.Z*transform[j+2] + transform[j+3])*scale)
    mirrored = matrix.Determinant < 0
    for face in mesh.Faces:
        a,b,c,d = tuple(face)
        triangles.extend((a,c,b) if mirrored else (a,b,c))
        if c != d:
            triangles.extend((a,d,c) if mirrored else (a,c,d))
    return world, triangles


def read_rhino(path, scene):
    import rhino3dm as r

    model = r.File3dm.Read(str(path))
    if model is None:
        raise ValueError("无法读取 3DM 文件，请检查文件格式和完整性。")
    units = model.Settings.ModelUnitSystem
    if units.name in {"None", "Unset", "CustomUnits"}:
        raise ValueError("3DM 缺少标准单位或使用自定义单位，无法安全换算。")
    scale = r.RhinoMath.UnitScale(units,r.UnitSystem.Meters)
    if not math.isfinite(scale) or scale <= 0:
        raise ValueError("3DM 长度单位比例无效。")
    scene.report["source"].update({"format": "3DM", "archive_version": model.ArchiveVersion,
                                   "metres_per_unit": scale, "unit": units.name})
    objects = {str(o.Attributes.ObjectId):o for o in model.Objects}
    definitions = {str(d.Id):d for d in model.InstanceDefinitions}
    layers = {l.Index:l for l in model.Layers}
    visited = 0

    def visit(obj, transform, parents):
        nonlocal visited
        visited += 1
        if visited > 250000:
            raise ValueError("3DM 嵌套实例展开数量超限，请分拆模型。")
        attrs, geom = obj.Attributes, obj.Geometry
        layer = layers.get(attrs.LayerIndex)
        name = attrs.Name or (layer.Name if layer else None) or type(geom).__name__
        meta = {"id": str(attrs.ObjectId), "name": name, "type": type(geom).__name__,
                "layer": layer.Name if layer else None, "instance_path": parents,
                "properties": dict(attrs.GetUserStrings()), "geometry_properties": dict(geom.GetUserStrings()),
                "transform_source_units": transform.ToDoubleArray(True)}
        if not attrs.Visible or layer is not None and not layer.IsVisible:
            scene.skip(meta, "对象或图层已隐藏")
            return
        if isinstance(geom,r.InstanceReferenceGeometry):
            key = str(geom.ParentIdefId)
            definition = definitions.get(key)
            if len(parents) >= 32 or any(p["definition"] == key for p in parents):
                scene.skip(meta,"循环或过深的块定义")
                return
            if definition is None or definition.IsLinkedType:
                scene.skip(meta,"缺少本地块定义或需要外部参照，未访问外链")
                return
            nested = r.Transform.Multiply(transform, geom.Xform)
            if not nested.IsAffine or not nested.IsValid or nested.Determinant == 0:
                scene.skip(meta,"实例变换退化或无效")
                return
            occurrence = {"id":meta["id"], "name":name, "definition":key, "block":definition.Name,
                          "properties":meta["properties"]}
            for item_id in definition.GetObjectIds():
                child = objects.get(str(item_id))
                if child is None:
                    scene.skip(meta,"块内引用对象不存在")
                else:
                    visit(child,nested,parents+[occurrence])
            return
        color = None
        if layer is not None:
            rgb = layer.Color[:3]
            color = tuple((c/255/12.92 if c<=10 else ((c/255+.055)/1.055)**2.4) for c in rgb)+(1.0,)
        if isinstance(geom,r.Mesh):
            meshes = [geom]
            meta["geometry"] = "mesh"
        elif isinstance(geom,(r.Brep,r.Extrusion)):
            surfaces = list(geom.Faces) if isinstance(geom,r.Brep) else [geom]
            meshes = [face.GetMesh(r.MeshType.Render) for face in surfaces]
            if not meshes or any(m is None or not len(m.Faces) for m in meshes):
                scene.skip(meta,"曲面没有完整渲染网格，需在 Rhino 中保存渲染网格或先执行 Mesh")
                return
            meta["geometry"] = "cached-render-mesh"
        else:
            scene.skip(meta,"不支持裸曲面、曲线、标注、SubD 或点对象的网格化")
            return
        vertices, indices = [], []
        for mesh in meshes:
            pts, tri = rhino_mesh(mesh,transform,scale)
            offset = len(vertices)//3
            vertices.extend(pts)
            indices.extend(idx+offset for idx in tri)
        scene.add(meta,vertices,indices,color)

    for item in objects.values():
        if not item.Attributes.IsInstanceDefinitionObject:
            visit(item,r.Transform.Identity,[])


def convert(source, output, strict=False):
    source, output = Path(source),Path(output)
    if source.suffix.lower() not in {".ifc", ".3dm"} or output.suffix.lower() != ".glb":
        raise ValueError("输入应为 .ifc 或 .3dm，输出应为 .glb。")
    if not source.is_file() or not output.parent.is_dir():
        raise ValueError("找不到输入文件或输出目录。")
    manifest = output.with_suffix(".json")
    if any(os.path.lexists(p) for p in (output,manifest)):
        raise FileExistsError("GLB 或同名 JSON 已存在，请换用新文件名。")
    scene = Scene(source)
    if source.suffix.lower() == ".ifc":
        read_ifc(source,scene)
    else:
        read_rhino(source,scene)
    if strict and scene.report["skipped"]:
        raise ValueError(f"严格模式发现 {len(scene.report['skipped'])} 个跳过对象，未生成输出。")
    glb = scene.encode()
    scene.report["output"] = {"filename":output.name, "sha256":hashlib.sha256(glb).hexdigest()}
    data = (json.dumps(scene.report,ensure_ascii=False,allow_nan=False,indent=2)+"\n").encode()
    # Stage both outputs together. Creating hard links fails if either name already exists.
    with tempfile.TemporaryDirectory(prefix=".kantu-",dir=output.parent) as scratch:
        model = Path(scratch)/"model.glb"
        report = Path(scratch)/"parts.json"
        model.write_bytes(glb)
        report.write_bytes(data)
        os.link(report,manifest)
        try:
            os.link(model,output)
        except OSError:
            if manifest.exists() and manifest.samefile(report):
                manifest.unlink()
            raise
    return scene.report


def main():
    parser = argparse.ArgumentParser(description="离线将 IFC2X3、IFC4 或 Rhino 3DM 网格转换为分件 GLB。")
    parser.add_argument("source",type=Path,help="本地 .ifc 或 .3dm")
    parser.add_argument("output",type=Path,help="新 .glb 文件，同时生成同名 .json 清单")
    parser.add_argument("--strict",action="store_true",help="有任何跳过对象就中止")
    args = parser.parse_args()
    try:
        result = convert(args.source,args.output,args.strict)
    except ImportError as exc:
        print(f"缺少可选依赖 {exc.name}，请安装对应读取库。",file=sys.stderr)
        return 2
    except (OSError,ValueError,TypeError,RuntimeError,OverflowError) as exc:
        print(f"转换失败。{exc}",file=sys.stderr)
        return 1
    print(f"已写入 {len(result['parts'])} 个分件，跳过 {len(result['skipped'])} 个对象。")
    print(args.output, args.output.with_suffix(".json"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
