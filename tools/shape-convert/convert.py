# SPDX-License-Identifier: GPL-3.0-or-later
"""Local OCCT geometry exchange. No triangle mesh is used as a BRep substitute."""
from __future__ import annotations

import argparse
from collections import Counter
from functools import lru_cache
import hashlib
from importlib.metadata import version
import json
import math
import os
from pathlib import Path
import re
import sys
import tempfile


FORMATS = {".step": "step", ".stp": "step", ".igs": "iges", ".iges": "iges",
           ".brep": "brep", ".xbf": "xbf"}
UNIT_MM = {"mm": 1.0, "cm": 10.0, "m": 1000.0, "in": 25.4}
BOUND_TOL_MM = 1e-4
RELATIVE_TOL = 1e-5


def kind(path: Path) -> str:
    fmt = FORMATS.get(path.suffix.lower())
    if not fmt:
        raise ValueError("仅支持 STEP、STP、IGES、IGS、文本 BREP 与 BinXCAF XBF。")
    return fmt


def check_container(path: Path, fmt: str):
    if not path.is_file() or path.stat().st_size == 0:
        raise ValueError("文件不存在、为空或不是普通文件。")
    with path.open("rb") as src:
        head = src.read(4096)
        src.seek(max(0, path.stat().st_size - 4096))
        tail = src.read().rstrip()
    if fmt == "step" and (b"ISO-10303-21;" not in head or not tail.endswith(b"END-ISO-10303-21;")):
        raise ValueError("需要完整的 ISO 10303-21 文本，未找到 STEP 起始或结束标记。")
    if fmt == "iges" and not re.search(rb"T *[0-9]+$", tail):
        raise ValueError("IGES 缺少终止记录。")
    if fmt == "brep" and (b"CASCADE Topology V" not in head or not re.search(rb"[+ie-]\d+ +\d+$", tail)):
        raise ValueError("需要完整的 OCCT 文本 BREP。")
    if fmt == "xbf" and not head.startswith(b"BINFILE"):
        raise ValueError("需要二进制 BinXCAF 文档。")


def scale_to_mm(shape, factor: float):
    if not math.isfinite(factor) or factor <= 0:
        raise ValueError("文件单位不是有效正数。")
    if factor == 1:
        return shape
    from OCP.BRepBuilderAPI import BRepBuilderAPI_Transform
    from OCP.gp import gp_Pnt, gp_Trsf
    trsf = gp_Trsf()
    trsf.SetScale(gp_Pnt(0, 0, 0), factor)
    return BRepBuilderAPI_Transform(shape, trsf, True).Shape()


@lru_cache(maxsize=1)
def xbf_application():
    from OCP.BinXCAFDrivers import BinXCAFDrivers
    from OCP.XCAFApp import XCAFApp_Application
    app = XCAFApp_Application.GetApplication_s()
    BinXCAFDrivers.DefineFormat_s(app)
    return app


def read_xbf(path: Path, unit: str | None):
    from OCP.BRep import BRep_Builder
    from OCP.OCP.collections import Sequence_TDF_Label
    from OCP.PCDM import PCDM_RS_OK
    from OCP.TCollection import TCollection_ExtendedString as String
    from OCP.TDF import TDF_AttributeIterator
    from OCP.TDocStd import TDocStd_Document
    from OCP.TopoDS import TopoDS_Compound
    from OCP.XCAFDoc import XCAFDoc_DocumentTool as XDE, XCAFDoc_LengthUnit

    app = xbf_application()
    before = app.NbDocuments()
    try:
        status = app.Open(String(str(path), True), TDocStd_Document(String("BinXCAF")))
        if status != PCDM_RS_OK or app.NbDocuments() != before + 1:
            raise ValueError(f"无法打开 XBF 文档（{status.name}）。")
        # OCP 8 registers the loaded document with the application. The argument is a placeholder.
        document = app.GetDocument(before + 1)
        if not XDE.IsXCAFDocument_s(document):
            raise ValueError("该文档不是 XCAF 模型。")
        attrs = TDF_AttributeIterator(document.Main().Root())
        factor = None
        while attrs.More():
            attr = attrs.Value()
            if isinstance(attr, XCAFDoc_LengthUnit):
                factor = attr.GetUnitValue() * 1000.0
                break
            attrs.Next()
        if factor is None:
            if not unit:
                raise ValueError("该 XBF 未声明单位，请用 --input-unit 指定原件单位。")
            factor, origin = UNIT_MM[unit], "explicit"
        else:
            if unit and not math.isclose(UNIT_MM[unit], factor):
                raise ValueError("输入单位与 XBF 记录不符，未强制覆盖。")
            origin = "document"
        tool = XDE.ShapeTool_s(document.Main())
        labels = Sequence_TDF_Label()
        tool.GetFreeShapes(labels)
        if not labels.Length():
            raise ValueError("XBF 没有可用的自由形状。")
        shapes = [tool.GetShape_s(labels.Value(i + 1)) for i in range(labels.Length())]
        if any(item.IsNull() for item in shapes):
            raise ValueError("XBF 缺少一项或多项几何，未导出残缺装配。")
        shape = shapes[0]
        if len(shapes) > 1:
            builder, shape = BRep_Builder(), TopoDS_Compound()
            builder.MakeCompound(shape)
            for item in shapes:
                builder.Add(shape, item)
        return scale_to_mm(shape, factor), {"unit_origin": origin, "unit_mm": factor, "roots": len(shapes)}
    finally:
        if app.NbDocuments() > before:
            app.Close(app.GetDocument(before + 1))


def read_shape(path: Path, unit: str | None = None):
    fmt = kind(path)
    check_container(path, fmt)
    if fmt == "xbf":
        return read_xbf(path, unit)
    if fmt == "brep":
        from OCP.BRep import BRep_Builder
        from OCP.BRepTools import BRepTools
        from OCP.TopoDS import TopoDS_Shape
        shape = TopoDS_Shape()
        if not BRepTools.Read_s(shape, str(path), BRep_Builder()) or shape.IsNull():
            raise ValueError("无法读取文本 BREP 根形状。")
        factor = UNIT_MM[unit or "mm"]
        return scale_to_mm(shape, factor), {"unit_origin": "explicit" if unit else "assumed_mm", "unit_mm": factor}
    if unit:
        raise ValueError("STEP 与 IGES 使用文件中的长度单位，不接受 --input-unit。")
    from OCP.IFSelect import IFSelect_RetDone
    from OCP.IGESControl import IGESControl_Reader
    from OCP.STEPControl import STEPControl_Reader
    from OCP.OCP.collections import Sequence_TCollection_AsciiString as Sequence
    reader = STEPControl_Reader() if fmt == "step" else IGESControl_Reader()
    if reader.ReadFile(str(path)) != IFSelect_RetDone:
        raise ValueError(f"{fmt.upper()} 解析器拒绝了文件。")
    if fmt == "step":
        reader.SetSystemLengthUnit(1.0)
        names = Sequence()
        reader.FileUnits(names, Sequence(), Sequence())
        units = [names.Value(i + 1).ToCString() for i in range(names.Length())]
        if not units:
            raise ValueError("STEP 未给出可识别的长度单位。")
        meta = {"length_units": units}
    else:
        section = reader.IGESModel().GlobalSection()
        meta = {"unit_mm": section.UnitValue(), "length_units": [section.UnitName().ToCString()]}
    roots = reader.NbRootsForTransfer()
    if roots < 1 or reader.TransferRoots() != roots or reader.NbShapes() < 1:
        raise ValueError(f"{fmt.upper()} 并非所有根形状都可读取。")
    return reader.OneShape(), {**meta, "roots": roots, "unit_origin": "document"}


def write_shape(shape, path: Path):
    fmt = kind(path)
    if fmt == "step":
        from OCP.IFSelect import IFSelect_RetDone
        from OCP.STEPControl import STEPControl_AsIs, STEPControl_Writer
        writer = STEPControl_Writer()
        if writer.Transfer(shape, STEPControl_AsIs) != IFSelect_RetDone or writer.Write(str(path)) != IFSelect_RetDone:
            raise ValueError("STEP 写出失败。")
    elif fmt == "iges":
        from OCP.IGESControl import IGESControl_Writer
        from OCP.TCollection import TCollection_HAsciiString
        writer = IGESControl_Writer("MM", 1)  # mode 1 writes BRep solids, not disconnected surfaces.
        if not writer.AddShape(shape):
            raise ValueError("无法将几何传给 IGES 写入器。")
        writer.ComputeModel()
        header = writer.Model().ChangeGlobalSection()
        header.SetAuthorName(TCollection_HAsciiString("Kantu"))
        header.SetCompanyName(TCollection_HAsciiString(""))
        if not writer.Write(str(path)):
            raise ValueError("IGES 写出失败。")
    elif fmt == "brep":
        from OCP.BRepTools import BRepTools
        from OCP.TopTools import TopTools_FormatVersion_VERSION_1
        if not BRepTools.Write_s(shape, str(path), False, False, TopTools_FormatVersion_VERSION_1):
            raise ValueError("文本 BREP 写出失败。")
    else:
        from OCP.PCDM import PCDM_SS_OK
        from OCP.TCollection import TCollection_ExtendedString as String
        from OCP.TDocStd import TDocStd_Document
        from OCP.XCAFDoc import XCAFDoc_DocumentTool as XDE
        app = xbf_application()
        doc, = app.NewDocument(String("BinXCAF"), TDocStd_Document(String("BinXCAF")))
        try:
            XDE.SetLengthUnit_s(doc, 0.001)
            XDE.ShapeTool_s(doc.Main()).AddShape(shape, False)
            if app.SaveAs(doc, String(str(path), True)) != PCDM_SS_OK:
                raise ValueError("BinXCAF 写出失败。")
        finally:
            app.Close(doc)


def subshapes(shape, tag):
    from OCP.TopExp import TopExp_Explorer
    explorer = TopExp_Explorer(shape, tag)
    while explorer.More():
        yield explorer.Current()
        explorer.Next()


def xyz(point):
    return [point.X(), point.Y(), point.Z()]


def inspect_shape(shape):
    from OCP.Bnd import Bnd_Box
    from OCP.BRep import BRep_Tool
    from OCP.BRepAdaptor import BRepAdaptor_Surface
    from OCP.BRepBndLib import BRepBndLib
    from OCP.BRepCheck import BRepCheck_Analyzer
    from OCP.BRepGProp import BRepGProp
    from OCP.GProp import GProp_GProps
    from OCP.TopAbs import TopAbs_FACE, TopAbs_SOLID, TopAbs_EDGE, TopAbs_VERTEX
    from OCP.TopExp import TopExp_Explorer
    from OCP.TopoDS import TopoDS

    if shape.IsNull():
        raise ValueError("模型没有有效形状。")
    surfaces = Counter()
    for item in subshapes(shape, TopAbs_FACE):
        face = TopoDS.Face(item)
        if BRep_Tool.Surface_s(face) is None:
            raise ValueError("发现仅带网格的面，无法将它当作精确几何转换。")
        surfaces[BRepAdaptor_Surface(face).GetType().name.removeprefix("GeomAbs_")] += 1
    if not surfaces or TopExp_Explorer(shape, TopAbs_EDGE, TopAbs_FACE).More() or TopExp_Explorer(shape, TopAbs_VERTEX, TopAbs_EDGE).More():
        raise ValueError("只处理曲面和实体，不丢弃独立的点、线或草图。")
    if not BRepCheck_Analyzer(shape).IsValid():
        raise ValueError("OCCT 拓扑检查失败。")
    bounds = Bnd_Box()
    BRepBndLib.AddOptimal_s(shape, bounds, False, False)
    if bounds.IsVoid() or bounds.IsOpen():
        raise ValueError("模型包围盒为空或无界。")
    low, high = xyz(bounds.CornerMin()), xyz(bounds.CornerMax())
    area = GProp_GProps()
    BRepGProp.SurfaceProperties_s(shape, area, False, False)
    if not math.isfinite(area.Mass()) or area.Mass() <= 0:
        raise ValueError("表面积无效。")
    volumes = []
    for solid in subshapes(shape, TopAbs_SOLID):
        props = GProp_GProps()
        BRepGProp.VolumeProperties_s(solid, props, True, False, False)
        if not math.isfinite(props.Mass()) or props.Mass() <= 0:
            raise ValueError("存在体积非正或不闭合的实体。")
        volumes.append(props.Mass())
    return {"solids": len(volumes), "faces": surfaces.total(), "surfaces": dict(sorted(surfaces.items())),
            "bounds_mm": [low, high], "size_mm": [b - a for a, b in zip(low, high)],
            "surface_center_mm": xyz(area.CentreOfMass()), "area_mm2": area.Mass(),
            "volume_mm3": math.fsum(volumes) if volumes else None, "solid_volumes_mm3": sorted(volumes)}


def verify(before: dict, after: dict):
    if before["solids"] != after["solids"]:
        raise ValueError("回读实体数量变化，未保留全部实体。")
    for key in ("bounds_mm", "surface_center_mm"):
        groups = zip(before[key], after[key]) if key == "bounds_mm" else [(before[key], after[key])]
        for old, new in groups:
            if any(not math.isclose(a, b, abs_tol=BOUND_TOL_MM, rel_tol=0) for a, b in zip(old, new)):
                raise ValueError("回读坐标或尺寸超差。")
    if not math.isclose(before["area_mm2"], after["area_mm2"], rel_tol=RELATIVE_TOL):
        raise ValueError("回读表面积超差。")
    for a, b in zip(before["solid_volumes_mm3"], after["solid_volumes_mm3"]):
        if not math.isclose(a, b, rel_tol=RELATIVE_TOL):
            raise ValueError("回读实体体积超差。")


def checksum(path):
    with path.open("rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest()


def convert(source: Path, output: Path, input_unit: str | None = None):
    src, dst = kind(source), kind(output)
    if not output.parent.is_dir():
        raise ValueError("请先创建输出目录。")
    manifest = output.with_name(output.name + ".json")
    if os.path.lexists(output) or os.path.lexists(manifest):
        raise FileExistsError("模型或同名报告已存在，请更换输出名。")
    if input_unit and input_unit not in UNIT_MM:
        raise ValueError("未知的长度单位。")
    check_container(source, src)
    digest = checksum(source)
    shape, source_meta = read_shape(source, input_unit)
    before = inspect_shape(shape)
    if digest != checksum(source):
        raise ValueError("源文件在读取过程中发生变化。")
    from OCP.BRepTools import BRepTools
    BRepTools.Clean_s(shape)
    with tempfile.TemporaryDirectory(dir=output.parent, prefix=".kantu-shape-") as scratch:
        staged = Path(scratch) / ("geometry." + dst)
        write_shape(shape, staged)
        reread, output_meta = read_shape(staged)
        after = inspect_shape(reread)
        verify(before, after)
        warnings = ["仅交换几何。装配树、名称、颜色、材料、PMI、参数、历史、外部引用和贴图不保证保留。",
                    "未以三角网格替代精确曲面。几何核验不证明设计语义或拓扑编号相同。"]
        if "brep" in (src, dst):
            warnings.append("BREP 不记录长度单位，未指定输入单位时按毫米解释，输出始终为毫米。")
        if not before["solids"]:
            warnings.append("仅有曲面或壳，没有可计算实体体积的闭合实体。")
        if before["surfaces"] != after["surfaces"]:
            warnings.append("曲面类型或分片数量发生变化，详见输入和回读几何对照。")
        report = {"engine": "cadquery-ocp-novtk " + version("cadquery-ocp-novtk"),
                  "source": {"name": source.name, "format": src, "sha256": digest, **source_meta},
                  "output": {"name": output.name, "format": dst, "sha256": checksum(staged), **output_meta},
                  "geometry_unit": "mm", "before": before, "readback": after, "verified": True,
                  "tolerances": {"bounds_and_surface_center_mm": BOUND_TOL_MM, "relative_area_and_volume": RELATIVE_TOL},
                  "warnings": warnings}
        saved = Path(scratch) / "report.json"
        saved.write_text(json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2) + "\n", encoding="utf-8")
        # Atomic no-clobber creation for each file, including races and dangling symlinks.
        os.link(saved, manifest)
        try:
            os.link(staged, output)
        except OSError:
            if manifest.is_file() and manifest.samefile(saved):
                manifest.unlink()
            raise
        return report


def main():
    parser = argparse.ArgumentParser(description="本地精确几何互转并回读检查。支持 STEP、IGES、文本 BREP 和 XBF。")
    parser.add_argument("source", type=Path, help="本地曲面或实体文件")
    parser.add_argument("output", type=Path, help="新文件名，按扩展名选择格式，另写 .json 报告")
    parser.add_argument("--input-unit", choices=UNIT_MM, help="BREP 输入单位或未声明单位的 XBF 输入单位")
    args = parser.parse_args()
    try:
        report = convert(args.source, args.output, args.input_unit)
    except ImportError as exc:
        print(f"缺少或不兼容的可选组件 {exc.name}，请安装工具目录中指定版本。", file=sys.stderr)
        return 2
    except Exception as exc:
        print(f"转换未完成。{exc}", file=sys.stderr)
        return 1
    shape = report["readback"]
    print(f"回读通过 · {shape['solids']} 个实体 · {shape['faces']} 个面 · 单位 mm")
    print(args.output, str(args.output) + ".json")
    for warning in report["warnings"]:
        print(warning)
    return 0


if __name__ == "__main__":
    sys.exit(main())
