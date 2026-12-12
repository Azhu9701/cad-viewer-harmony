from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
from xml.sax.saxutils import escape

root = Path('entry/src/main/resources/rawfile/viewer/linked')

# A separate cover page makes the page jump observable.
def pdf_stream(content):
    data = content.encode('ascii')
    return b'<< /Length ' + str(len(data)).encode() + b' >>\nstream\n' + data + b'\nendstream'

page_streams = [
    'BT /F 23 Tf 64 743 Td (Linked engineering sample) Tj 0 -36 Td /F 13 Tf (Drawing located on sheet 2.) Tj ET',
    '\n'.join([
        '0.65 w 36 36 540 720 re S',
        'BT /F 19 Tf 54 721 Td (ARM-01 | Arm link) Tj 0 -24 Td /F 11 Tf (Illustrative drawing - not for manufacture) Tj ET',
        '1.4 w 98 350 360 132 re S 130 416 m 426 416 l S',
        '0.7 w 205 359 112 116 re S 227 417 m 295 417 l S 261 384 m 261 450 l S',
        'BT /F 16 Tf 211 379 Td (DETAIL A) Tj ET',
        'BT /F 11 Tf 60 62 Td (ARM-01-DEMO | Sheet 2 of 2 | A4-scale illustration) Tj ET',
    ]),
]
objects = [
    b'<< /Type /Catalog /Pages 2 0 R >>',
    b'<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 5 0 R >> >> /Contents 6 0 R >>',
    b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 5 0 R >> >> /Contents 7 0 R >>',
    b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    *(pdf_stream(content) for content in page_streams),
]
body = BytesIO()
body.write(b'%PDF-1.4\n')
offsets = []
for index, obj in enumerate(objects, 1):
    offsets.append(body.tell())
    body.write(f'{index} 0 obj\n'.encode() + obj + b'\nendobj\n')
xref = body.tell()
body.write(f'xref\n0 {len(objects) + 1}\n0000000000 65535 f \n'.encode())
for offset in offsets:
    body.write(f'{offset:010} 00000 n \n'.encode())
body.write(f'trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode())
(root / 'arm-drawing.pdf').write_bytes(body.getvalue())

# A real XLSX package with unrelated rows surrounding the linked part.
rows = [
    ('零件编号', '名称', '数量', '图号'),
    ('BASE-01', '安装底座', 1, 'BASE-01-DEMO'),
    ('ARM-01', '示例连杆', 1, 'ARM-01-DEMO'),
    ('CAP-01', '防尘端盖', 2, 'CAP-01-DEMO'),
]
main_ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
office_ns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
package_ns = 'http://schemas.openxmlformats.org/package/2006/relationships'
worksheet = []
for index, row in enumerate(rows, 1):
    cells = []
    for column, value in zip('ABCD', row):
        ref = f'{column}{index}'
        if isinstance(value, int):
            cells.append(f'<c r="{ref}"><v>{value}</v></c>')
        else:
            cells.append(f'<c r="{ref}" t="inlineStr"><is><t>{escape(value)}</t></is></c>')
    worksheet.append(f'<row r="{index}">{"".join(cells)}</row>')
def store(book, filename, data):
    info = ZipInfo(filename, (2024, 1, 1, 0, 0, 0))
    info.create_system = 3
    info.external_attr = 0o100644 << 16
    book.writestr(info, data, compress_type=ZIP_DEFLATED)


with ZipFile(root / 'parts.xlsx', 'w', ZIP_DEFLATED) as book:
    store(book, '[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
    store(book, '_rels/.rels', f'<Relationships xmlns="{package_ns}"><Relationship Id="rId1" Type="{office_ns}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    store(book, 'xl/workbook.xml', f'<workbook xmlns="{main_ns}" xmlns:r="{office_ns}"><sheets><sheet name="零件清单" sheetId="1" r:id="rId1"/></sheets></workbook>')
    store(book, 'xl/_rels/workbook.xml.rels', f'<Relationships xmlns="{package_ns}"><Relationship Id="rId1" Type="{office_ns}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
    store(book, 'xl/worksheets/sheet1.xml', f'<worksheet xmlns="{main_ns}"><sheetData>{"".join(worksheet)}</sheetData></worksheet>')
