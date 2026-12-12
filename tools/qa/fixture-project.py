#!/usr/bin/env python3
"""Build a reproducible KTProject directory and ZIP with public demos and synthetic lists."""
import argparse
import hashlib
import json
from pathlib import Path
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


REPO = Path(__file__).resolve().parents[2]
MODEL = REPO / "tools/demo/model"
REVIEW = REPO / "entry/src/main/resources/rawfile/viewer/assets/review"
LINKS = (
    "腰座", "胸架", "颈座", "头舱", "右肩轴", "右臂支座",
    "右前臂", "右腕轴", "右手", "左肩轴", "左臂支座", "左前臂",
    "左腕轴", "左手", "右髋轴", "右大腿", "右小腿", "右踝轴",
    "左髋轴", "左大腿", "左小腿", "左踝轴", "右脚掌", "左脚掌",
)


def put(archive, path, data):
    # Fixed timestamps and permissions make rebuilds stable with the same zlib version.
    info = ZipInfo(path)
    info.external_attr = 0o100644 << 16
    archive.writestr(info, data, compress_type=ZIP_DEFLATED)


def write_bom(path, data, shared=False):
    """Exercise both shared and inline strings with standalone OOXML files."""
    ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    pkg = "http://schemas.openxmlformats.org/package/2006/relationships"
    mime = "application/vnd.openxmlformats-officedocument.spreadsheetml"
    strings, cells = {}, []
    for i, values in enumerate(data, 1):
        cells.append(f'<row r="{i}">')
        for col, value in zip("ABCD", values):
            if isinstance(value, int):
                cells.append(f'<c r="{col}{i}"><v>{value}</v></c>')
            elif shared:
                index = strings.setdefault(value, len(strings))
                cells.append(f'<c r="{col}{i}" t="s"><v>{index}</v></c>')
            else:
                cells.append(f'<c r="{col}{i}" t="inlineStr"><is><t>{escape(value)}</t></is></c>')
        cells.append("</row>")
    extra_type = extra_rel = ""
    if strings:
        extra_type = f'<Override PartName="/xl/sharedStrings.xml" ContentType="{mime}.sharedStrings+xml"/>'
        extra_rel = f'<Relationship Id="rId2" Type="{rel}/sharedStrings" Target="sharedStrings.xml"/>'
    with ZipFile(path, "x") as book:
        put(book, "[Content_Types].xml",
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            f'<Override PartName="/xl/workbook.xml" ContentType="{mime}.sheet.main+xml"/>'
            f'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="{mime}.worksheet+xml"/>'
            f'{extra_type}</Types>')
        put(book, "_rels/.rels", f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" '
            f'Type="{rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        put(book, "xl/workbook.xml", f'<workbook xmlns="{ns}" xmlns:r="{rel}"><sheets>'
            '<sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>')
        put(book, "xl/_rels/workbook.xml.rels", f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" '
            f'Type="{rel}/worksheet" Target="worksheets/sheet1.xml"/>{extra_rel}</Relationships>')
        put(book, "xl/worksheets/sheet1.xml", f'<worksheet xmlns="{ns}"><sheetData>'
            + "".join(cells) + "</sheetData></worksheet>")
        if strings:
            put(book, "xl/sharedStrings.xml", f'<sst xmlns="{ns}">'
                + "".join(f"<si><t>{escape(s)}</t></si>" for s in strings) + "</sst>")


def write_tables(root):
    docs = root / "05_清单"
    changes = root / "07_可控变更"
    docs.mkdir()
    changes.mkdir()
    # This is a lookup index across separate demos, not a product assembly BOM.
    links = [(f"KT{i:03d}", name) for i, name in enumerate(LINKS, 1)]
    controls = [("QA201_01", "垫片"), ("QA202_01", "固定环"), ("QA203_01", "卡扣"), ("QA204_01", "挡块")]
    parts = (links[:19] + [("KT101", "关节检具")] + links[19:] + controls
             + [("QA201_02", "垫片"), ("KT102", "导向销")])
    rows = [("序号", "零件编号", "零件名称", "数量")]
    rows.extend((i, code, label, 1) for i, (code, label) in enumerate(parts, 1))
    write_bom(docs / "Parts.xlsx", rows, shared=True)
    write_bom(docs / "工具.xlsx", [("料号", "名称", "数量"), ("QA301", "量规", 1)], shared=True)
    write_bom(docs / "耗材.xlsx", [("料号", "名称", "数量"), ("QA401", "标签", 10)], shared=True)
    for rev, extra, qty in [("A", 2, 1), ("B", 3, 3)]:
        data = [("Part Number", "Part Name", "Quantity", "Version")]
        data.extend((*controls[i], qty if i == 0 else 1, "01") for i in (0, 1, extra))
        write_bom(changes / f"BOM-{rev}.xlsx", data)


def build_fixture(out):
    root, archive, report = (out / ("KTProject" + suffix) for suffix in ("", ".zip", ".sha256.json"))
    if any(p.exists() or p.is_symlink() for p in (root, archive, report)):
        raise FileExistsError("Choose a fresh output directory. Existing files are never overwritten.")
    urdf = MODEL / "kt01.urdf"
    meshes = [node.attrib["filename"] for node in ET.parse(urdf).iter("mesh")]
    if sorted(meshes) != [f"meshes/KT{i:03d}.stl" for i in range(1, 25)]:
        raise ValueError("Unexpected KT-01 mesh references")
    inputs = {"06_URDF/kt01.urdf": urdf}
    inputs.update({"06_URDF/" + name: MODEL / name for name in meshes})
    for demo, part in [("r19", "KT101_关节检具"), ("pin", "KT102_导向销")]:
        inputs[f"01_模型/{part}.step"] = REVIEW / f"{demo}.step"
        inputs[f"02_图纸/{part}.pdf"] = REVIEW / f"{demo}.pdf"
    # Two paths to the same bytes are deliberately ambiguous. The manual PDF is also a copy.
    inputs["03_归档/KT101_关节检具.step"] = REVIEW / "r19.step"
    inputs["03_归档/KT101_关节检具.pdf"] = REVIEW / "r19.pdf"
    inputs["04_待绑定/复查副本.pdf"] = REVIEW / "pin.pdf"
    for path in inputs.values():
        if not path.resolve(strict=True).is_relative_to(REPO) or path.is_symlink() or not path.is_file():
            raise ValueError("Unexpected demo input: " + path.name)
    root.mkdir(parents=True)
    for name, path in inputs.items():
        target = root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(path.read_bytes())
    write_tables(root)
    files = sorted(f for f in root.rglob("*") if f.is_file())
    digest = {}
    with ZipFile(archive, "x") as bundle:
        for file in files:
            name = file.relative_to(root).as_posix()
            contents = file.read_bytes()
            digest[name] = hashlib.sha256(contents).hexdigest()
            put(bundle, name, contents)
    with ZipFile(archive) as bundle:
        if bundle.namelist() != list(digest) or any(
                hashlib.sha256(bundle.read(name)).hexdigest() != sha for name, sha in digest.items()):
            raise RuntimeError("Archive and folder differ")
    report.write_text(json.dumps(digest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return root


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path, help="parent directory for KTProject and its ZIP and SHA-256 manifest")
    opts = parser.parse_args()
    try:
        folder = build_fixture(opts.out)
    except FileExistsError as error:
        parser.error(str(error))
    archive = folder.with_suffix(".zip")
    print(archive.name, archive.stat().st_size, hashlib.sha256(archive.read_bytes()).hexdigest())
