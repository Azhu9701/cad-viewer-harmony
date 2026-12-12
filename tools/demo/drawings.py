#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Azhu9701
"""Build two independent teaching examples from dimensions, then audit the shipped files."""

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys


HERE = Path(__file__).resolve().parents[2]
VIEWER = HERE / "entry/src/main/resources/rawfile/viewer"
REVIEW = VIEWER / "assets/review"
MESH = {"r19": (VIEWER / "assets/part-mesh.js", "ARM_MESH"),
        "pin": (REVIEW / "pin-mesh.js", "PIN_MESH")}
PARTS = {"r19": ("KT101", "关节检具", "JOINT GAUGE"),
         "pin": ("KT102", "导向销", "GUIDE PIN")}
AUTHOR = "Azhu9701"
LICENSE = "GPL-3.0-or-later"
DATE = "2026-01-01"  # Fixed revision epoch. Do not use the build machine clock.


def require(test, detail):
    if not test:
        raise ValueError(detail)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def near(a, b, eps=1e-6):
    require(math.isclose(a, b, rel_tol=1e-9, abs_tol=eps), f"{a} != {b}")


def make_part(key):
    from OCC.Core.BRepAlgoAPI import BRepAlgoAPI_Cut, BRepAlgoAPI_Fuse
    from OCC.Core.BRepBuilderAPI import BRepBuilderAPI_MakeFace, BRepBuilderAPI_MakePolygon
    from OCC.Core.BRepPrimAPI import BRepPrimAPI_MakeCylinder, BRepPrimAPI_MakePrism
    from OCC.Core.gp import gp_Ax2, gp_Dir, gp_Pnt, gp_Vec

    def cylinder(x, y, z, radius, length):
        frame = gp_Ax2(gp_Pnt(x, y, z), gp_Dir(0, 0, 1))
        return BRepPrimAPI_MakeCylinder(frame, radius, length).Shape()

    if key == "pin":
        # Two lands share the same axis. A wider locating collar separates them.
        shaft = cylinder(0, 0, 0, 4, 36)
        collar = cylinder(0, 0, 10, 6, 14)
        return BRepAlgoAPI_Fuse(shaft, collar).Shape()

    # 88 x 64 x 12 plate, four clipped corners, four mounting holes and a test bore.
    poly = BRepBuilderAPI_MakePolygon()
    for x, y in [(-38, -32), (38, -32), (44, -26), (44, 26),
                 (38, 32), (-38, 32), (-44, 26), (-44, -26)]:
        poly.Add(gp_Pnt(x, y, 0))
    poly.Close()
    plate = BRepPrimAPI_MakePrism(BRepBuilderAPI_MakeFace(poly.Wire()).Face(),
                                  gp_Vec(0, 0, 12)).Shape()
    for x in (-35, 35):
        for y in (-22, 22):
            plate = BRepAlgoAPI_Cut(plate, cylinder(x, y, -1, 3.3, 14)).Shape()
    # Intentional teaching discrepancy against the nominal R19 on the PDF.
    return BRepAlgoAPI_Cut(plate, cylinder(0, 0, -1, 18.70, 14)).Shape()


def export_step(key, path):
    from OCC.Core.STEPControl import STEPControl_Writer, STEPControl_AsIs
    from OCC.Core.IFSelect import IFSelect_RetDone
    from OCC.Core.Interface import Interface_Static

    code, _, title = PARTS[key]
    writer = STEPControl_Writer()
    for name, value in [("write.step.product.name", f"{code} {title} REV A"),
                        ("write.step.unit", "MM"), ("write.step.schema", "AP214IS")]:
        require(Interface_Static.SetCVal(name, value), name)
    shape = make_part(key)
    require(writer.Transfer(shape, STEPControl_AsIs) == IFSelect_RetDone, code)
    require(writer.Write(str(path)) == IFSelect_RetDone, path.name)
    raw = path.read_text(encoding="ascii")
    # A STEP writer may record the machine name, login, working directory or time.
    header = (f"FILE_DESCRIPTION(('{code} {title} REV A - TEACHING ONLY - {LICENSE}'),'2;1');\n"
              f"FILE_NAME('{path.name}','{DATE}T00:00:00',('{AUTHOR}'),(''),\n"
              "  'Open CASCADE','KT drawing examples','');\n")
    start, end = raw.index("FILE_DESCRIPTION("), raw.index("FILE_SCHEMA(")
    path.write_bytes((raw[:start] + header + raw[end:]).encode("ascii"))


def subshapes(shape, kind):
    from OCC.Core.TopExp import TopExp_Explorer
    it = TopExp_Explorer(shape, kind)
    while it.More():
        yield it.Current()
        it.Next()


def measure_step(key, path):
    from OCC.Core.BRep import BRep_Tool
    from OCC.Core.BRepAdaptor import BRepAdaptor_Surface
    from OCC.Core.BRepCheck import BRepCheck_Analyzer
    from OCC.Core.BRepGProp import brepgprop
    from OCC.Core.GeomAbs import GeomAbs_Cylinder
    from OCC.Core.GProp import GProp_GProps
    from OCC.Core.IFSelect import IFSelect_RetDone
    from OCC.Core.STEPControl import STEPControl_Reader
    from OCC.Core.StepShape import StepShape_AdvancedFace
    from OCC.Core.TopAbs import TopAbs_SOLID, TopAbs_FACE, TopAbs_VERTEX, TopAbs_REVERSED
    from OCC.Core.TopoDS import topods

    reader = STEPControl_Reader()
    require(reader.ReadFile(str(path)) == IFSelect_RetDone, path.name)
    require(reader.TransferRoots() == 1, "expected one root product")
    shape = reader.OneShape()
    solids = list(subshapes(shape, TopAbs_SOLID))
    require(len(solids) == 1 and BRepCheck_Analyzer(shape).IsValid(), "invalid solid")
    props = GProp_GProps()
    brepgprop.VolumeProperties(shape, props)
    expected = ((88*64 - 4*6*6/2 - math.pi*(18.7**2 + 4*3.3**2))*12 if key == "r19"
                else math.pi*(4**2*22 + 6**2*14))
    near(props.Mass(), expected)
    step = reader.StepModel()
    transfer = reader.WS().TransferReader()
    raw = path.read_text(encoding="ascii")
    require(re.search(r"SI_UNIT\(\s*\.MILLI\.\s*,\s*\.METRE\.\s*\)", raw), "units")
    require(f"FILE_NAME('{path.name}','{DATE}T00:00:00',('{AUTHOR}')" in raw, "STEP header")
    cylinders = []
    for f in subshapes(shape, TopAbs_FACE):
        face = topods.Face(f)
        entity = StepShape_AdvancedFace.DownCast(transfer.EntityFromShapeResult(face, 1))
        require(entity is not None, "missing STEP face")
        adaptor = BRepAdaptor_Surface(face)
        if adaptor.GetType() != GeomAbs_Cylinder:
            continue
        cylinder = adaptor.Cylinder()
        axis = cylinder.Axis()
        near(abs(axis.Direction().Z()), 1)
        near(adaptor.LastUParameter() - adaptor.FirstUParameter(), math.tau)
        zs = [BRep_Tool.Pnt(topods.Vertex(v)).Z() for v in subshapes(face, TopAbs_VERTEX)]
        xyz = [round(coord, 8) for coord in axis.Location().Coord()]
        sid = f"#{step.IdentLabel(entity.FaceGeometry())}"
        require(re.search(rf"{sid}\s*=\s*CYLINDRICAL_SURFACE\s*\(", raw), sid)
        cylinders.append(dict(axis_origin_mm=xyz, diameter_mm=round(2*cylinder.Radius(), 8),
                              trim_vertex_z_range_mm=[round(min(zs), 8), round(max(zs), 8)],
                              surface_entities=[sid], bore=face.Orientation() == TopAbs_REVERSED))
    expected_cylinders = ([(0, 0, 37.4, 0, 12, True)] +
                          [(x, y, 6.6, 0, 12, True) for x in (-35, 35) for y in (-22, 22)]
                          if key == "r19" else
                          [(0, 0, 8, 0, 10, False), (0, 0, 12, 10, 24, False),
                           (0, 0, 8, 24, 36, False)])
    observed = [(*f["axis_origin_mm"][:2], f["diameter_mm"],
                 *f["trim_vertex_z_range_mm"], f["bore"]) for f in cylinders]
    require(sorted(observed) == sorted(expected_cylinders), observed)
    targets = [f for f in cylinders if f["axis_origin_mm"][:2] == [0, 0] and
               (key == "r19" or f["diameter_mm"] == 8)]
    targets.sort(key=lambda f: f["trim_vertex_z_range_mm"])
    bounds = [[0, 12]] if key == "r19" else [[0, 10], [24, 36]]
    require([f["trim_vertex_z_range_mm"] for f in targets] == bounds, targets)
    for i, item in enumerate(targets):
        near(item["diameter_mm"], 37.4 if key == "r19" else 8)
        require(item.pop("bore") == (key == "r19"), "wrong surface side")
        item["feature"] = "中央孔" if key == "r19" else ("短轴段", "长轴段")[i]
    return shape, targets, round(props.Mass(), 8)


def tessellate(shape, volume):
    from collections import Counter
    from OCC.Core.BRep import BRep_Tool
    from OCC.Core.BRepMesh import BRepMesh_IncrementalMesh
    from OCC.Core.TopAbs import TopAbs_FACE, TopAbs_REVERSED
    from OCC.Core.TopLoc import TopLoc_Location
    from OCC.Core.TopoDS import topods

    mesh = BRepMesh_IncrementalMesh(shape, 0.012, False, 0.10, False)
    require(mesh.IsDone(), "mesh failed")
    vertices, indices, edges = {}, [], Counter()
    signed = 0.0
    for f in subshapes(shape, TopAbs_FACE):
        face = topods.Face(f)
        loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation(face, loc)
        require(tri and tri.NbTriangles(), "empty face")
        points = [tuple(round(x, 6) or 0 for x in tri.Node(i).Transformed(loc.Transformation()).Coord())
                  for i in range(1, tri.NbNodes()+1)]
        for i in range(1, tri.NbTriangles()+1):
            a, b, c = tri.Triangle(i).Get()
            if face.Orientation() == TopAbs_REVERSED:
                b, c = c, b
            pts = [points[j-1] for j in (a, b, c)]
            (x, y, z), (u, v, w), (r, s, t) = pts
            signed += (x*(v*t-w*s) + y*(w*r-u*t) + z*(u*s-v*r)) / 6
            a, b, c = [vertices.setdefault(p, len(vertices)) for p in pts]
            require(len({a, b, c}) == 3, "degenerate triangle")
            indices.extend([a, b, c])
            edges.update([(a, b), (b, c), (c, a)])
    require(all(count == 1 == edges[b, a] for (a, b), count in edges.items()), "open mesh")
    require(abs(signed-volume) < 0.001 * volume, "mesh volume mismatch")
    return [{"p": [n for p in vertices for n in p], "i": indices}]


def geometry(check):
    result = {}
    for key in PARTS:
        path = REVIEW / f"{key}.step"
        if not check:
            export_step(key, path)
        shape, features, volume = measure_step(key, path)
        result[key] = dict(features=features, mesh=tessellate(shape, volume), volume=volume)
    return result


def get_geometry(check):
    # pythonocc-core and PyMuPDF can be installed in separate interpreters.
    executable = os.environ.get("OCC_PYTHON", sys.executable)
    args = [executable, "-B", str(Path(__file__).resolve()), "--geometry"]
    if check:
        args.append("--check")
    run = subprocess.run(args, stdout=subprocess.PIPE, check=True)
    return json.loads(run.stdout.split(b"KT_JSON=")[-1])


def deliver(path, payload, check):
    if check:
        require(path.read_bytes() == payload, f"rebuild mismatch: {path.name}")
    else:
        path.write_bytes(payload)


def publish_js(path, name, value, check):
    header = f"// SPDX-License-Identifier: {LICENSE}\n// Copyright (C) 2026 {AUTHOR}\n"
    text = json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    deliver(path, f"{header}globalThis.{name} = {text};\n".encode(), check)


MM = 72 / 25.4
PAPER = (297, 210)
INK = (0.08, 0.13, 0.16)
SUB = (0.27, 0.34, 0.36)
ACCENT = (0.02, 0.34, 0.38)


class Sheet:
    """Page space is in paper millimetres, with the origin at the upper left."""

    def __init__(self, key):
        import pymupdf as pdf

        self.pdf = pdf
        self.doc = pdf.open()
        self.page = self.doc.new_page(width=PAPER[0]*MM, height=PAPER[1]*MM)
        self.key = key
        code, name, title = PARTS[key]
        self.doc.set_metadata(dict(author=AUTHOR, title=f"{code} {name} / {title} / A",
                                   subject=f"Training example - {LICENSE}"))

    def point(self, p):
        return self.pdf.Point(p[0]*MM, p[1]*MM)

    def line(self, *points, weight=0.22, color=INK, dash=None):
        self.page.draw_polyline([self.point(p) for p in points], color=color,
                                width=weight*MM, dashes=dash, closePath=False)

    def box(self, x0, y0, x1, y1, weight=0.35):
        self.page.draw_rect(self.pdf.Rect(x0*MM, y0*MM, x1*MM, y1*MM),
                            color=INK, width=weight*MM)

    def circle(self, x, y, r):
        self.page.draw_circle(self.point((x, y)), r*MM, color=INK, width=.55*MM)

    def axis(self, p, q):
        self.line(p, q, weight=.18, color=SUB, dash="[22 3 2 3] 0")

    def text(self, s, x, y, size=4.3, anchor=0.5, angle=0, color=INK, bold=False):
        font = "china-s" if not s.isascii() and any(ord(c)>255 for c in s) else ("hebo" if bold else "helv")
        width = self.pdf.get_text_length(s, fontname=font, fontsize=size)
        rad = math.radians(angle)
        origin = self.point((x - anchor*width*math.cos(rad), y - anchor*width*math.sin(rad)))
        self.page.insert_text(origin, s, fontname=font, fontsize=size*MM, color=color,
                              morph=(origin, self.pdf.Matrix(-angle)) if angle else None)

    def arrow(self, tip, stem, length=3.5, width=1.05):
        x, y = tip
        dist = math.dist(tip, stem)
        u, v = (stem[0]-x)/dist, (stem[1]-y)/dist
        pts = [(x, y), (x+length*u-v*width/2, y+length*v+u*width/2),
               (x+length*u+v*width/2, y+length*v-u*width/2)]
        self.page.draw_polyline([self.point(p) for p in pts], color=None, fill=INK,
                                width=0, closePath=True)

    def dimension(self, label, p, q, at, vertical=False):
        def xy(x, y):
            return (y, x) if vertical else (x, y)
        a, b = xy(*p), xy(*q)
        left, right = xy(a[0], at), xy(b[0], at)
        for x, y in [a, b]:
            delta = math.copysign(1, at-y)
            self.line(xy(x, y+delta), xy(x, at+delta*1.8))
        self.line(left, right)
        self.arrow(left, right)
        self.arrow(right, left)
        self.text(label, *xy((a[0]+b[0])/2, at-1.4), angle=-90 if vertical else 0)

    def sheet_frame(self):
        code, name, title = PARTS[self.key]
        self.box(5, 5, 292, 205, .5)
        self.line((5, 176), (292, 176), weight=.5)
        self.line((159, 176), (159, 205), weight=.5)
        self.line((159, 193), (292, 193), weight=.3)
        self.line((239, 176), (239, 205), weight=.3)
        for x in [196, 262]:
            self.line((x, 193), (x, 205))
        self.text(name, 164, 187, 6.6, 0, color=INK)
        self.text(title, 233, 186.5, 4.0, 1, bold=True)
        self.text(code, 245, 187.7, 8.5, 0, bold=True, color=ACCENT)
        for x, label, value in [(164, "DRAWN", AUTHOR), (201, "SCALE", "2:1" if self.key == "r19" else "5:1"),
                                (244, "REV", "A"), (265, "SHEET", "1 / 1")]:
            self.text(label, x, 197.5, 2.45, 0, color=SUB)
            self.text(value, x, 202.7, 3.9, 0, bold=True)
        self.text("图模核对练习", 10, 184, 4.7, 0, color=ACCENT)
        self.text("DIMENSIONAL REVIEW     /     TRAINING ONLY", 47, 183.8, 3.1, 0, color=ACCENT, bold=True)
        msg = ("中心孔按半径标注，四个安装孔为通孔。" if self.key == "r19" else
               "端视图未指定观察方向。请核对引线所指的轴段。")
        self.text(msg, 10, 192.5, 4.0, 0)
        self.text("尺寸单位为毫米。仅供教学，禁止用于加工。", 10, 200.5, 3.6, 0, color=SUB)
        self.text("A4    /    mm", 153, 200.5, 3.4, 1, color=SUB, bold=True)

    def section(self, x, y, w, h):
        for d in range(3, w+h, 3):
            self.line((x+max(0, d-h), y+min(h, d)), (x+min(w, d), y+max(0, d-w)),
                      weight=.16, color=SUB)
        self.box(x, y, x+w, y+h, .55)

    def gauge(self):
        # Main view at 2:1. The inspected radius comes from the design, never the mesh.
        self.line((57, 29), (209, 29), (221, 41), (221, 145), (209, 157),
                  (57, 157), (45, 145), (45, 41), (57, 29), weight=.55)
        self.circle(133, 93, 38)
        self.axis((91, 93), (175, 93))
        self.axis((133, 27), (133, 159))
        for x in [63, 203]:
            for y in [49, 137]:
                self.circle(x, y, 6.6)
                self.axis((x-10, y), (x+10, y))
                self.axis((x, y-10), (x, y+10))
        self.dimension("88", (45, 41), (221, 41), 13)
        self.dimension("70", (63, 39), (203, 39), 23)
        self.dimension("64", (57, 29), (57, 157), 16, True)
        self.dimension("44", (53, 49), (53, 137), 28, True)
        self.dimension("9", (45, 145), (63, 147), 168)
        self.dimension("10", (209, 29), (213, 49), 232, True)
        tip, elbow = (215, 151), (231, 167)
        self.line(tip, elbow, (247, 167))
        self.arrow(tip, elbow)
        self.text("4× C6", 239, 165.5, 4)
        tip, elbow = (63+6.6/math.sqrt(2), 137-6.6/math.sqrt(2)), (76, 124)
        self.line(tip, elbow, (104, 124))
        self.arrow(tip, elbow)
        self.text("4× Ø6.6", 90, 122.4, 4.2)
        for y in [34, 152]:
            self.line((133, y-4), (133, y+4), weight=.6)
            self.line((123, y), (133, y), weight=.35)
            self.arrow((133, y), (123, y), length=4.5, width=1.6)
            self.text("A", 120, y+1.55, 4.4, bold=True)
        self.section(251, 29, 24, 26)
        self.section(251, 131, 24, 26)
        for x in (251, 275):
            self.line((x, 55), (x, 131), weight=.55)
        self.axis((246, 93), (280, 93))
        self.dimension("12", (251, 157), (275, 157), 168)
        self.text("A-A", 263, 22, 5, bold=True)
        # Radial leader runs exactly through the bore centre, with one filled tip.
        a = math.radians(15)
        c, s = math.cos(a), math.sin(a)
        tip = (133-38*c, 93-38*s)
        stem = (133-79*c, 93-79*s)
        self.line(stem, tip, weight=.30)
        self.arrow(tip, stem, length=6.1, width=1.85)
        self.text("R19±0.05", 133-61*c+1.35*s, 93-61*s-1.35*c, 6.1, angle=15)
        return tip


    def pin(self):
        # At 5:1, the two lands project onto one circle in the isolated end profile.
        self.line((22, 71), (72, 71), (72, 61), (142, 61), (142, 71), (202, 71),
                  (202, 111), (142, 111), (142, 121), (72, 121), (72, 111),
                  (22, 111), (22, 71), weight=.55)
        for x in [72, 142]:
            self.line((x, 71), (x, 111), weight=.55)
        self.axis((17, 91), (207, 91))
        self.dimension("36", (22, 71), (202, 71), 27)
        self.dimension("10", (22, 71), (72, 61), 43)
        self.dimension("14", (72, 61), (142, 61), 43)
        self.dimension("(12)", (142, 61), (202, 71), 43)
        self.dimension("Ø12", (72, 61), (72, 121), 13, True)
        self.circle(249, 91, 30)
        self.circle(249, 91, 20)
        self.axis((214, 91), (284, 91))
        self.axis((249, 56), (249, 126))
        self.text("端视轮廓", 249, 40, 4.2, color=SUB)
        self.text("END PROFILE", 249, 46, 3.1, color=SUB, bold=True)
        tip = (239, 91+10*math.sqrt(3))
        knee = (219, 91+30*math.sqrt(3))
        self.line(tip, knee, (180, knee[1]), weight=.30)
        self.arrow(tip, knee, length=6.1, width=1.85)
        self.text("Ø8±0.02", 199.5, knee[1]-1.6, 6.1)
        return tip

    def render(self):
        self.sheet_frame()
        tip = self.gauge() if self.key == "r19" else self.pin()
        payload = self.doc.tobytes(garbage=4, deflate=True, no_new_id=True)
        self.doc.close()
        return payload, tip


def drawing(key, check):
    import pymupdf as pdf

    doc_path, image_path = REVIEW / f"{key}.pdf", REVIEW / f"{key}.png"
    payload, tip = Sheet(key).render()
    deliver(doc_path, payload, check)
    with pdf.open(doc_path) as document:
        page = document[0]
        require(len(document) == 1 and not page.get_images(), "expected a single vector sheet")
        require(document.metadata["author"] == AUTHOR, "wrong author")
        near(page.rect.width, PAPER[0]*MM, 1e-4)
        near(page.rect.height, PAPER[1]*MM, 1e-4)
        center, radius = ((133, 93), 38) if key == "r19" else ((249, 91), 20)
        near(math.dist(tip, center), radius)
        require(any(path["fill"] is not None and path["items"] and
                    math.dist(path["items"][0][1], [x*MM for x in tip]) < 1e-3
                    for path in page.get_drawings()), "missing leader tip")
        require(all(not document.extract_font(f[0])[3] for f in page.get_fonts()), "embedded font")
        pix = page.get_pixmap(matrix=pdf.Matrix(2, 2), alpha=False)
        deliver(image_path, pix.tobytes("png"), check)
        marker = "R19" if key == "r19" else "Ø8"
        require(len(page.search_for(marker)) == 1, "label missing or duplicated")
        words = [w for w in page.get_text("words") if w[4].startswith(marker)]
        require(len(words) == 1, "callout missing")
        l, t, r, b, value = words[0][:5]
        box = [l/page.rect.width, t/page.rect.height, r/page.rect.width, b/page.rect.height]
        require(all(0 < v < 1 for v in box), "label outside page")
        return value, [round(v, 8) for v in box], [round(x/w, 8) for x, w in zip(tip, PAPER)]


def review_data(data, check):
    evidence, checks = [], {}
    for key, (code, name, _) in PARTS.items():
        text, box, tip = drawing(key, check)
        parsed = re.fullmatch(r"(R|Ø)([0-9]+)±([0-9]+\.[0-9]+)", text)
        require(parsed is not None, text)
        symbol, nominal, deviation = parsed.groups()
        low, high = [round(float(nominal)+sign*float(deviation), 4) for sign in (-1, 1)]
        features = data[key]["features"]
        values = [f["diameter_mm"] / (2 if symbol == "R" else 1) for f in features]
        ids = [sid for f in features for sid in f["surface_entities"]]
        title = f"{code} {name}"
        part = f"{title} · A 版"
        if key == "r19":
            require(text == "R19±0.05" and len(values) == 1, text)
            delta = low - values[0]
            near(delta, .25)
            verdict = "公差带外"
            location = f"第 1 页主视图 · 中央孔半径 {text} mm"
            note = (f"下偏差 -{deviation} mm。STEP 中央孔半径为 R{values[0]:.2f}，"
                    f"低于下限 {delta:.2f} mm。请核对图纸与模型的修订记录。")
        else:
            require(text == "Ø8±0.02" and len(values) == 2 and len(set(ids)) == 2, text)
            verdict = "待复核"
            location = f"第 1 页端视轮廓 · 外径 {text} mm"
            note = ("两段同轴外圆的端视投影重合，图中缺少观察方向和轴向定位。"
                    "引线目标不唯一，待复核。请补充带引线的侧视图或剖视图。")
        step_sha = digest(REVIEW / f"{key}.step")
        pdf_sha = digest(REVIEW / f"{key}.pdf")
        checks[key] = dict(measures=values, pdfText=text, pdfSha=pdf_sha)
        evidence.append(dict(key=key, title=title, part=part, label=symbol+nominal, page=1,
                             box=box, tip=tip, location=location, bounds=[low, high], note=note,
                             pdf=f"{code}-A.pdf", step=f"{code}-A.step", sha=step_sha,
                             features=features))
        rows = [f"{part}。独立教学样件，与整机无装配关系。",
                f"{location}，允许区间 {low:.2f} 至 {high:.2f} mm。"]
        for f, value in zip(features, values):
            start, end = f["trim_vertex_z_range_mm"]
            rows.append(f"STEP {f['feature']} {f['surface_entities'][0]}，{symbol}{value:.2f}，"
                        f"轴向范围 Z {start:g} 至 {end:g} mm。")
        rows.extend([note, f"图模核对结论为{verdict}。未提供实物检验记录。"])
        native = dict(key=key, evidence="\n".join(rows), entities=ids, verdict=verdict)
        deliver(VIEWER / f"linked/review/{key}.json",
                (json.dumps(native, ensure_ascii=False, indent=2) + "\n").encode(), check)
        print(f"{code}  {text}  {ids}  {values} mm  {verdict}")
    publish_js(REVIEW / "checks.js", "ReviewChecks", checks, check)
    publish_js(REVIEW / "evidence.js", "ReviewEvidence", evidence, check)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate installed examples without writing")
    parser.add_argument("--geometry", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.geometry:
        print("KT_JSON=" + json.dumps(geometry(args.check), separators=(",", ":")))
        return
    if not args.check:
        REVIEW.mkdir(parents=True, exist_ok=True)
        (VIEWER / "linked/review").mkdir(parents=True, exist_ok=True)
    data = get_geometry(args.check)
    review_data(data, args.check)
    for key, value in data.items():
        publish_js(*MESH[key], value["mesh"], args.check)
        print(f"{key}  {value['volume']:.3f} mm^3  {len(value['mesh'][0]['i'])//3} triangles")


if __name__ == "__main__":
    main()
