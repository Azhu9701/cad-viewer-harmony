"""Original KT-01 teaching data. Build from the repository root with Python 3.10+."""
# SPDX-License-Identifier: GPL-3.0-or-later
from collections import OrderedDict
from hashlib import sha1, sha256
from io import BytesIO
import json
from pathlib import Path
import struct
import xml.etree.ElementTree as ET
from xml.sax.saxutils import escape
import zipfile
import zlib

import numpy as np

from projections import sheet

ROOT = Path(__file__).resolve().parents[2]
DEMO = ROOT / "tools/demo"
RAW = ROOT / "entry/src/main/resources/rawfile"
VIEWER = RAW / "viewer"
PACK = RAW / "roboto"
MODEL = DEMO / "model"
INDEX = VIEWER / "linked/roboto-v2-index.json"


def packed(files):
    stream = BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        for path, content in files.items():
            info = zipfile.ZipInfo(path, (2024, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content, compress_type=zipfile.ZIP_DEFLATED)
    return stream.getvalue()


def workbook(rows):
    ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    pkg = "http://schemas.openxmlformats.org/package/2006/relationships"
    doc = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    data = []
    for i, row in enumerate(rows, 1):
        cells = []
        for col, val in enumerate(row, 65):
            cell = f"{chr(col)}{i}"
            if isinstance(val, (int, float)):
                cells.append(f'<c r="{cell}"><v>{val}</v></c>')
            else:
                cells.append(f'<c r="{cell}" t="inlineStr"><is><t>{escape(val)}</t></is></c>')
        data.append(f'<row r="{i}">' + "".join(cells) + "</row>")
    return packed({
        "[Content_Types].xml": ('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
        "_rels/.rels": f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" Type="{doc}/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        "xl/workbook.xml": f'<workbook xmlns="{ns}" xmlns:r="{doc}"><sheets><sheet name="整机清单" sheetId="1" r:id="rId1"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels": f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" Type="{doc}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
        "xl/worksheets/sheet1.xml": f'<worksheet xmlns="{ns}"><sheetData>' + "".join(data) + "</sheetData></worksheet>",
    })


def teaching_board():
    """Gerber X1 and its preview share the same paths, units and flash apertures."""
    outline = [(1,1), (49,1), (49,31), (1,31), (1,1)]
    pitch = [(7, y) for y in (7, 13, 19, 25)] + [(43, y) for y in (7, 13, 19, 25)]
    pads = [(21, y) for y in (8, 14, 20, 26)] + [(29, y) for y in (8, 14, 20, 26)]
    tracks = [[(7,y), (13,y), (14,y+1), (21,y+1)] for y in (7,13,19,25)]
    tracks += [[(29,y+1), (36,y+1), (37,y), (43,y)] for y in (7,13,19,25)]
    bottom = [[(x,7), (x+4,3), (39,3), (43,7)] for x in (7,)]
    layers = [
        ("GTL", "#19786d", .55, tracks, pitch + pads),
        ("GBL", "#335eac", .55, bottom, [pitch[0],pitch[4]]),
        ("GTO", "#344a54", .24, [[(18,5),(32,5),(32,29),(18,29),(18,5)],
                                      [(35,25),(35,28),(38,28)]], []),
        ("GKO", "#295869", .18, [outline], []),
    ]
    files = {}
    previews = {}
    pictures = {}
    for i, (ext, color, width, lines, dots) in enumerate(layers, 1):
        filename = f"KT-CHECK.{ext}"
        raw = ["G04 Kantu KT-CHECK teaching board - not for fabrication*",
               "%FSLAX33Y33*%", "%MOMM*%", f"%ADD10C,{width:.3f}*%", "%ADD11C,2.6*%", "G01*", "D10*"]
        svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="900" height="576" viewBox="0 0 50 32">',
               '<rect width="50" height="32" fill="#fbfdfa"/>',
               f'<g transform="translate(0 32) scale(1 -1)" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">']
        for line in lines:
            for j, (x, y) in enumerate(line):
                raw.append(f"X{x*1000:06}Y{y*1000:06}D{2 if j==0 else 1:02}*")
            svg.append('<polyline points="' + " ".join(f"{x},{y}" for x,y in line) + '"/>')
        raw.append("D11*")
        for x,y in dots:
            raw.append(f"X{x*1000:06}Y{y*1000:06}D03*")
            svg.append(f'<circle cx="{x}" cy="{y}" r="1.3" stroke="none" fill="{color}"/>')
        raw.append("M02*")
        svg.append("</g></svg>")
        content = ("\n".join(raw) + "\n").encode("ascii")
        files[filename] = content
        pic = f"layer-{i:02}.svg"
        pictures[pic] = "\n".join(svg).encode("ascii")
        previews[filename] = dict(file=pic, size=len(content), crc32=zlib.crc32(content))
    files["README.txt"] = "小衡 · 教学用 Gerber 图层示意。无电气设计，仅演示本地预览，不可投产。\n"
    pictures["manifest.json"] = encoded(dict(previews=previews))
    return packed(files), pictures


def link_mesh():
    """Box 120 x 44 x 10 with a centered pad, matching ARM-01 detail A."""
    output = []
    for left, bottom, z, w, h, thick in [(-60,-22,0,120,44,10), (-24,-19,10,112/3,116/3,2)]:
        corners = [(x,y,level) for level in (z,z+thick) for x,y in
                   [(left,bottom),(left+w,bottom),(left+w,bottom+h),(left,bottom+h)]]
        for i in [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]:
            output.extend(corners[i])
    return struct.pack("<4sI", b"CVM1", len(output)//9) + struct.pack(f"<{len(output)}f", *output)


def encoded(obj):
    return (json.dumps(obj, indent=2, ensure_ascii=False) + "\n").encode()


def blob(content):
    return sha1(f"blob {len(content)}\0".encode() + content).hexdigest()


def parts():
    mesh = (RAW / "demo/kt01.cvm").read_bytes()
    magic, nf, nv, _ = struct.unpack_from("<4sIII", mesh)
    assert magic == b"CVM4" and len(mesh) == 16 + nv*24 + nf*12
    points = np.frombuffer(mesh, "<f4", nv*3, 16).reshape(-1, 3).astype(float)
    faces = np.frombuffer(mesh, "<u4", nf*3, 16+nv*24).reshape(-1, 3).astype(int)
    report = json.loads((RAW / "demo/kt01.json").read_bytes())["parts"]
    assert len(report) == 24 and np.isfinite(points).all()
    start = 0
    for idx, item in enumerate(report, 1):
        code, title = item["name"].removesuffix("-1").split("_", 1)
        assert code == f"KT{idx:03}" and item["first"] == start and item["count"] % 3 == 0
        end = start + item["count"]
        base = item["vfirst"]
        vertices = points[base:base + item["vcount"]]
        tris = faces[start//3:end//3] - base
        assert 0 <= tris.min() <= tris.max() < len(vertices)
        yield code, title, vertices, tris
        start = end
    assert start == nf*3


def build_files():
    files = OrderedDict()
    outputs = {}
    urdf = (MODEL / "kt01.urdf").read_bytes()
    root = ET.fromstring(urdf)
    relations = {j.find("child").get("link"): (j.find("parent").get("link"), j.get("name"))
                 for j in root.findall("joint")}
    assert len(relations) == 23 and len(root.findall("link")) == 24
    files["kt01.urdf"] = urdf
    rows = [["序号", "编号", "名称", "数量", "上级连杆", "关节", "X/mm", "Y/mm", "Z/mm", "尺寸依据"]]
    for code, title, vertices, tris in parts():
        parent, joint = relations.get(code, ("ROOT", "BASE"))
        dims = [round(float(x), 2) for x in np.ptp(vertices, axis=0)]
        rows.append([len(rows), code, title, 1, parent, joint, *dims, "网格估算，仅供教学"])
        name = f"meshes/{code}.stl"
        assert root.find(f"link[@name='{code}']/visual/geometry/mesh").get("filename") == name
        files[name] = (MODEL / name).read_bytes()
        drawing = sheet(code, vertices, tris, parent, joint)
        files[f"投影图/{code}_{title}.pdf"] = drawing
        if code == "KT006":
            outputs[PACK / "arm-drawing.pdf"] = drawing
    files["KT-01.xlsx"] = workbook(rows)
    outputs[PACK / "cnc-bom.xlsx"] = files["KT-01.xlsx"]
    outputs[RAW / "demo/arm-01.cvm"] = link_mesh()
    for key, name in [("r19", "KT101_关节检具"), ("pin", "KT102_导向销")]:
        for ext in ("pdf", "step"):
            files[f"独立审图样件/{name}.{ext}"] = (VIEWER / f"assets/review/{key}.{ext}").read_bytes()
    files["教学板/KT-CHECK.zip"], pictures = teaching_board()
    for picture, content in pictures.items():
        outputs[PACK / "gerber" / picture] = content
    entries = []
    for name, data in files.items():
        digest = blob(data)
        entries.append(dict(path="KT-01/" + name, size=len(data), sha=digest, kind=name.rsplit(".",1)[1]))
        outputs[PACK / "files" / digest] = data
    outputs[INDEX] = encoded(dict(root="KT-01/", version="1.0", files=entries))
    anchors = json.loads((DEMO / "anchors.json").read_bytes())
    assert len(anchors) == 25 and all(len(values) == 4 for values in anchors)
    outputs[VIEWER / "linked/about/anchors.js"] = ("window.KT01Anchors = " + json.dumps(anchors) + ";\n").encode()
    return outputs


if __name__ == "__main__":
    import argparse
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true", help="Verify without writing")
    args = cli.parse_args()
    outputs = build_files()
    for path, data in outputs.items():
        if args.check:
            if not path.is_file() or path.read_bytes() != data:
                raise SystemExit(f"Mismatch: {path.relative_to(ROOT)}")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    extras = set((PACK / "files").iterdir()) - set(outputs)
    if extras:
        raise SystemExit("Unreferenced blobs found. Review these files before publishing: " + ", ".join(sorted(f.name for f in extras)))
    print("KT-01:", len(json.loads(outputs[INDEX])["files"]), "indexed files; SHA-256", sha256(outputs[INDEX]).hexdigest())
