#!/usr/bin/env python3
"""Build an offline Demo V2 import fixture from an existing checkout."""
import argparse
import hashlib
import json
from pathlib import Path
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def put(archive, path, data):
    # Identical bytes and timestamps for every rebuild with the same zlib version.
    info = ZipInfo(path)
    info.external_attr = 0o100644 << 16
    archive.writestr(info, data, compress_type=ZIP_DEFLATED)


def read_bom(path):
    with ZipFile(path) as book:
        strings = [''.join(si.itertext()) for si in ET.fromstring(book.read('xl/sharedStrings.xml'))]
        sheet = ET.fromstring(book.read('xl/worksheets/sheet1.xml'))
    rows = {}
    for row in sheet.findall('.//{*}row'):
        values = {}
        for cell in row.findall('{*}c'):
            v = cell.findtext('{*}v') or ''
            values[cell.get('r')[0]] = strings[int(v)] if v and cell.get('t') == 's' else v
        rows[int(row.get('r'))] = values
    return rows


def write_bom(path, data):
    # Minimal standalone OOXML. Leave the three upstream workbooks byte-for-byte intact.
    ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
    pkg = 'http://schemas.openxmlformats.org/package/2006/relationships'
    mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
    cells = []
    for i, values in enumerate(data, 1):
        cells.append(f'<row r="{i}">')
        for col, value in zip('ABCD', values):
            if isinstance(value, int):
                cells.append(f'<c r="{col}{i}"><v>{value}</v></c>')
            else:
                cells.append(f'<c r="{col}{i}" t="inlineStr"><is><t>{escape(value)}</t></is></c>')
        cells.append('</row>')
    with ZipFile(path, 'x') as book:
        put(book, '[Content_Types].xml',
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            f'<Override PartName="/xl/workbook.xml" ContentType="{mime}.sheet.main+xml"/>'
            f'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="{mime}.worksheet+xml"/></Types>')
        put(book, '_rels/.rels', f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" '
            f'Type="{rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        put(book, 'xl/workbook.xml', f'<workbook xmlns="{ns}" xmlns:r="{rel}"><sheets>'
            '<sheet name="CNC" sheetId="1" r:id="rId1"/></sheets></workbook>')
        put(book, 'xl/_rels/workbook.xml.rels', f'<Relationships xmlns="{pkg}"><Relationship Id="rId1" '
            f'Type="{rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
        put(book, 'xl/worksheets/sheet1.xml', f'<worksheet xmlns="{ns}"><sheetData>'
            + ''.join(cells) + '</sheetData></worksheet>')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='V2.0/example_mechanic')
    parser.add_argument('out', type=Path, help='directory in which to create Roboto31 and Roboto31.zip')
    opts = parser.parse_args()
    src, out = opts.source.resolve(strict=True), opts.out.resolve()
    root = out / 'Roboto31'
    archive = out / 'Roboto31.zip'
    report = out / 'Roboto31.sha256.json'
    if root.exists() or archive.exists() or report.exists():
        parser.error('Choose a fresh output directory. Existing files are never overwritten.')
    sw = src / '01_SW_Project/example_2.0'
    cnc = src / '02_Manufacturing/CNC_Machining'
    drawings = cnc / 'A2_cnc_atom01'
    urdf = src / '03_URDF/urdf/example.urdf'
    original = cnc / 'D01_BOM.xlsx'
    inputs = {}
    for name in (
            'D01手臂装配体（右）装配体.SLDASM',
            'DM 4340 rau 3505 电机 3D.SLDPRT',
            'GB╱T 70.1-2008[内六角圆柱头螺钉M3×10].SLDPRT',
            'GB╱T 70.1-2008[内六角圆柱头螺钉M3×12].SLDPRT',
            'GB╱T 70.1-2008[内六角圆柱头螺钉M3×16].SLDPRT',
            'GB╱T 70.1-2008[内六角圆柱头螺钉M3×6].SLDPRT',
            'GB╱T 70.1-2008[内六角圆柱头螺钉M3×8].SLDPRT',
            'DEMO0001_02_样件甲.SLDPRT',
            'DEMO0003_02_手臂2.SLDPRT',
            'DEMO0004_02_手臂3.SLDPRT',
            'DEMO0005_01_手臂4.SLDPRT',
            'DEMO0007_01_手臂5.SLDPRT',
    ):
        inputs['01_右臂/' + name] = sw / name
    for stem in ('DEMO0001_02_样件甲', 'DEMO0003_02_手臂2', 'DEMO0004_02_手臂3',
                 'DEMO0005_01_手臂4', 'DEMO0007_01_手臂5', 'DEMO0006_03_通用连接件'):
        for extension in ('STEP', 'SLDDRW', 'PDF' if stem.startswith('DEMO0001') else 'pdf'):
            name = stem + '.' + extension
            dest = '02_加工/' + name
            if name == 'DEMO0007_01_手臂5.pdf':
                dest = '04_待绑定/工段B-工票.pdf'
            inputs[dest] = drawings / name
    common = 'DEMO0006_03_通用连接件'
    inputs['02_加工/' + common + '.SLDPRT'] = drawings / (common + '.SLDPRT')
    inputs['03_装配归档/' + common + '.SLDPRT'] = sw / (common + '.SLDPRT')
    inputs['03_送加/' + common + '.pdf'] = cnc / 'A2_cnc_atom01_送加' / (common + '.pdf')
    flange = 'DEMO0008_02_通用连接件扩孔法兰.STEP'
    inputs['02_加工/' + flange] = drawings / flange
    inputs['05_文档/D01_BOM.xlsx'] = original
    inputs['05_文档/A2_3DBOM.xlsx'] = src / '02_Manufacturing/3D_Printing/A2_3DBOM .xlsx'
    inputs['05_文档/散件清单 V1.1.3.xlsx'] = src / '00_Docs/示例原型机（RoboParty Demo）散件清单 V1.1.3.xlsx'
    inputs['05_文档/打印说明.docx'] = src / '02_Manufacturing/3D_Printing/总3d打印标定件/打印说明.docx'
    inputs['05_文档/3D打印件标定说明.pptx'] = src / '00_Docs/3D打印件标定说明.pptx'
    inputs['06_URDF/urdf/' + urdf.name] = urdf
    for mesh in ET.parse(urdf).iter('mesh'):
        mesh_path = (urdf.parent / mesh.attrib['filename']).resolve(strict=True)
        inputs['06_URDF/' + mesh_path.relative_to(urdf.parent.parent).as_posix()] = mesh_path
    rows = read_bom(original)
    if [rows[i]['B'] for i in (7, 11, 12, 13, 14, 21, 32)] != [
            'DEMO0001_02', 'DEMO0009_01', 'DEMO0010_01', 'DEMO0011_02',
            'DEMO0012_02', 'DEMO0006_03', 'DEMO0007_01'] or rows[11]['F'] != '1':
        parser.error('Unexpected upstream CNC list. Verify source revision before comparing.')
    for path in inputs.values():
        if not path.resolve(strict=True).is_relative_to(src) or path.is_symlink() or not path.is_file():
            parser.error('Unexpected input: ' + str(path))
    root.mkdir(parents=True)
    for name, path in inputs.items():
        target = root / name
        target.parent.mkdir(exist_ok=True, parents=True)
        target.write_bytes(path.read_bytes())
    change = root / '07_可控变更'
    change.mkdir()
    for revision, line_numbers in [('A', [11, 12, 13]), ('B', [11, 12, 14])]:
        data = [('Part Number', 'Part Name', 'Quantity', 'Version')]
        for number in line_numbers:
            r = rows[number]
            qty = 3 if revision == 'B' and number == 11 else int(r['F'])
            data.append((r['B'], r['C'], qty, r['H']))
        write_bom(change / ('CNC-' + revision + '.xlsx'), data)
    files = sorted(f for f in root.rglob('*') if f.is_file())
    digest = {}
    with ZipFile(archive, 'x') as bundle:
        for file in files:
            name = file.relative_to(root).as_posix()
            contents = file.read_bytes()
            digest[name] = hashlib.sha256(contents).hexdigest()
            put(bundle, name, contents)
    with ZipFile(archive) as bundle:
        if bundle.namelist() != list(digest) or any(
                hashlib.sha256(bundle.read(name)).hexdigest() != sha for name, sha in digest.items()):
            raise RuntimeError('Archive and folder differ')
    report.write_text(json.dumps(digest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{len(digest)} files verified, {len(inputs)} copied, {len(digest) - len(inputs)} controlled BOMs')
    print(archive, archive.stat().st_size, hashlib.sha256(archive.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
