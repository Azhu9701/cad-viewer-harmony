#!/usr/bin/env python3
"""Run public workbook and geometry regressions in offline Playwright Chromium.

Use --samples to reuse an unpacked KTProject or omit it to build a temporary copy.
"""
import argparse
import math
import re
import runpy
import struct
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

VIEWER = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer"


def local_cases(original):
    """Modify one planar triangle of the public KT006 support. Preserve all six extrema."""
    record = struct.Struct('<12fH')
    count = struct.unpack_from('<I', original, 80)[0]
    assert count == 1328 and len(original) == 84 + count * record.size
    records = [original[i:i+record.size] for i in range(84, len(original), record.size)]
    face = 1123  # Flat +X end with enough projected area for the right-view zoom check.
    data = record.unpack(records[face])
    corners = [data[i:i+3] for i in (3, 6, 9)]
    assert len({p[0] for p in corners}) == 1 and math.isclose(corners[0][0], .063, abs_tol=1e-8)
    def bounds(parts):
        points = [record.unpack(part)[3:12] for part in parts]
        return [(agg(x for tri in points for x in tri[d::3])) for d in range(3) for agg in (min, max)]
    original_bounds = bounds(records)
    size = max(y - x for x, y in zip(original_bounds[::2], original_bounds[1::2]))
    def encode(parts):
        assert bounds(parts) == original_bounds
        return original[:80] + struct.pack('<I', len(parts)) + b''.join(parts)
    def tri(a, b, c):
        u, v = ([y - x for x, y in zip(a, p)] for p in (b, c))
        n = [u[i-2] * v[i-1] - u[i-1] * v[i-2] for i in range(3)]
        length = math.hypot(*n)
        return record.pack(*(x / length for x in n), *a, *b, *c, 0)
    def patch(depth=None):
        centre = [sum(x * w for x, w in zip(axis, (.66, .23, .11))) for axis in zip(*corners)]
        ring = [tuple(c + (p - c) * .01 for c, p in zip(centre, corner)) for corner in corners]
        pieces = []
        for i in range(3):
            a, b, c, d = corners[i-1], corners[i], ring[i], ring[i-1]
            pieces.extend((tri(a, b, c), tri(a, c, d)))
        if depth is not None:
            centre[0] -= size * depth
            pieces.extend(tri(ring[i-1], ring[i], centre) for i in range(3))
        return encode(records[:face] + pieces + records[face+1:])
    return {
        'A-original.STL': original,
        'B-gap.STL': patch(),
        'C-filled.STL': patch(0),
        'D-dent.STL': patch(5e-6),
        'E-subtol.STL': patch(.5e-6),
        'F-reordered.STL': encode(list(reversed(records))),
        'G-unchanged.STL': bytes(original),
    }


def test(browser, samples, screens, cases):
    page = browser.new_page(viewport={'width': 375, 'height': 740}, color_scheme='dark')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    assets = {"Parts.xlsx": (samples / "05_清单/Parts.xlsx").read_bytes()}
    paths = ["07_可控变更/BOM-A.xlsx", "07_可控变更/BOM-B.xlsx",
             "01_模型/KT101_关节检具.step", "01_模型/KT102_导向销.step",
             "06_URDF/meshes/KT006.stl", "06_URDF/meshes/KT004.stl"]
    items = []
    for i, name in enumerate(paths, 1):
        path = samples / name
        data = path.read_bytes()
        items.append({"id": i, "path": name, "kind": path.suffix[1:], "size": len(data)})
        assets[path.name] = assets[f"project/file/{i}"] = data
    variants = local_cases(assets["KT006.stl"])
    assets.update(variants)
    if cases:
        cases.mkdir(parents=True, exist_ok=True)
        for name, data in variants.items():
            with (cases / name).open("xb") as out:
                out.write(data)

    # Keep actual layout and workbook code. Exclude unrelated integrations and bridge startup.
    markup = re.sub(r'<script\b.*?</script>', '', (VIEWER / 'index.html').read_text(), flags=re.S | re.I)
    def serve(route):
        url = urlparse(route.request.url)
        name = unquote(url.path).lstrip('/')
        if url.hostname != 'cadviewer.local':
            return route.abort()
        if not name:
            return route.fulfill(content_type='text/html', body=markup)
        if name in assets:
            return route.fulfill(body=assets[name], content_type='application/octet-stream')
        file = (VIEWER / name).resolve()
        if file.is_relative_to(VIEWER) and file.is_file():
            return route.fulfill(path=file)
        route.fulfill(status=404, body='')

    page.route('**/*', serve)
    page.goto('https://cadviewer.local/')
    assert page.locator('link[href="linked/version-diff.css"]').count() == 1
    for src in ('linked/fflate.js', 'linked/docs.js', 'linked/roboto-structure.js', 'linked/version-diff.js'):
        page.add_script_tag(url=src)
    js = page.evaluate
    js(r'''() => {
      window.readStl = async url => RobotoStructure.stlToMesh(await fetch(url).then(r => r.arrayBuffer()));
      window.readBook = async url => {
        const bytes = await fetch(url).then(r => r.arrayBuffer());
        const first = LinkedDocs.readWorkbook(bytes);
        return first.sheets.map(name => name === first.active ? first : LinkedDocs.readWorkbook(bytes, name));
      };
      window.sheet = (rows, active = '清单') => ({ active, rows: rows.map((row, i) => ({
        number: String(i+1), cells: new Map(row.map((v,j) => [String.fromCharCode(65+j), String(v)]))
      })) });
      window.mesh = (p, ids, version, rgb = 0) => {
        const indexed = version >= 3, start = indexed ? (version === 4 ? 16 : 12) : 8;
        const count = (indexed ? ids.length : p.length / 3) / 3;
        const bytes = new ArrayBuffer(start + p.length * (version === 1 ? 4 : 8) + (indexed ? ids.length*4 : 0));
        new Uint8Array(bytes).set([67,86,77,48+version]);
        new Uint32Array(bytes,4,1)[0] = count;
        if (indexed) new Uint32Array(bytes,8,1)[0] = p.length/3;
        if (version === 4) new Uint32Array(bytes,12,1)[0] = rgb;
        new Float32Array(bytes, start, p.length).set(p);
        if (version > 1) new Float32Array(bytes, start+p.length*4, p.length).fill(rgb % 2);
        if (indexed) new Uint32Array(bytes, start+p.length*8, ids.length).set(ids);
        return bytes;
      };
      window.compare = (a, b, kind = 'xlsx', paths = []) => {
        const files = [a,b].map((value, id) => ({id, path: paths[id] || `项目版本${id}/同名零件.${kind}`, kind, value}));
        const read = async file => file.value;
        VersionDiff.open({files, key: Math.random(), workbook: read, getMesh: read});
      };
      window.square = [0,0,0, 1,0,0, 1,1,0, 0,1,0];
      window.tris = [0,1,2, 2,3,0];
      window.flat = tris.flatMap(i => square.slice(i*3, i*3+3));
    }''')
    panel = page.locator('#version-diff')

    def click(title):
        panel.get_by_role('button', name=title, exact=True).click()

    def run(expression):
        js('async () => {' + expression + '}')
        click('开始比较')
        page.wait_for_function("document.querySelector('#version-diff h3, #version-diff [data-error]')")
        assert js("document.querySelector('#version-diff .vd-content').scrollWidth <= document.querySelector('#version-diff .vd-content').clientWidth+1")
        return panel.inner_text()

    def capture(name):
        if screens:
            screens.mkdir(exist_ok=True, parents=True)
            panel.screenshot(path=screens / (name + '.png'))

    text = run("const parts = await readBook('Parts.xlsx'); compare(parts, parts);")
    assert '新增 0 · 移除 0 · 数量变化 0' in text and '待复核' not in text, text
    text = run("const list = await readBook('BOM-A.xlsx'); compare(list, list);")
    assert '新增 0 · 移除 0 · 数量变化 0' in text, text
    text = run("compare(await readBook('BOM-A.xlsx'), await readBook('BOM-B.xlsx'), 'xlsx', ['BOM-A.xlsx','BOM-B.xlsx']);")
    assert '新增 1 · 移除 1 · 数量变化 1' in text and 'QA202_01' not in text, text
    assert 'BOM-A.xlsx → BOM-B.xlsx' in text
    assert '数量变化 · QA201_01' in text and '1 → 3' in text, text
    assert '移除 · QA203_01' in text and '新增 · QA204_01' in text, text
    assert '第 2 行' in text and '第 4 行' in text, text
    capture('phone-bom')
    click('交换两版')
    assert panel.locator('li').count() == 0
    click('开始比较')
    assert '3 → 1' in panel.inner_text() and '移除 · QA204_01' in panel.inner_text()
    print('Controlled BOM rows and reversed pair passed')
    text = run("""compare([sheet([['说明'],['图号','数量'],['001','1.00'],['002',0],['001',2],['001',3],['003',2],['A',1],['A',2]]),
       sheet([['料号','用量'],['123',4]],'附表')],
       [sheet([['QTY','Drawing No.'],[2,'001'],[1,'001'],[4,'001'],['','002'],[2,'3'],[3,'A'],[4,'A']]),
       sheet([['料号','用量'],['123',4]],'附表')]);""")
    assert '新增 1 · 移除 1 · 数量变化 2 · 待复核 4' in text, text
    assert '3 → 4' in text and '0 → 空' in text and '移除 · 003' in text, text
    assert '新增 · 3' in text and '2 组工作表' in text, text
    text = run("""const h = ['型号','零件编号','数量'];
        compare([sheet([h,['S','X',1],['S','Y',2]])], [sheet([h,['S','X',2],['S','Y',1]])]);""")
    assert '数量变化 2' in text and '数量变化 · X' in text and '数量变化 · Y' in text, text
    assert '无法比较' in run("compare([sheet([['无关内容']])], [sheet([['无关内容']])]);")
    text = run("compare([sheet([['料号'],['旧件']])], [sheet([['料号'],['新件']])]);")
    assert '新增 1 · 移除 1 · 数量未核对' in text and '未找到数量列' in text, text
    print('Synthetic XLSX files, multilingual headers, duplicate rows, blanks, leading zeros, and missing columns passed')

    def pixels():
        return panel.locator('canvas').evaluate('''c => {
            const rgba = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
            let count = 0; for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) count++;
            return count;
        }''')

    def stl_pair(before, after):
        return run(f"compare(await readStl('{before}'), await readStl('{after}'), 'stl', ['{before}', '{after}']);")

    for name in variants:
        text = stl_pair('A-original.STL', name)
        sizes = re.findall(r'外形 ([^\n]+)', text)
        assert len(sizes) == 2 and sizes[0] == sizes[1], text
        assert '容差 2.08243e-7（原网格单位）' in text and '未判定' not in text, text
        counts = [int(n) for n in re.findall(r'差异面 (\d+) /', text)]
        expected = {'B-gap.STL': [1, 0], 'D-dent.STL': [1, 3]}.get(name, [0, 0])
        assert counts == expected, (name, text)
        print('Same-envelope KT006:', name, counts, panel.locator('h3').inner_text(), flush=True)
        if name == 'B-gap.STL':
            capture('phone-gap')
            click('仅差异')
            click('右视')
            assert pixels() > 20000  # A tiny local face fills the detail view.
            capture('phone-gap-focus')
        if name == 'D-dent.STL':
            capture('phone-dent')
            js("document.documentElement.style.setProperty('--ui-scale','1.3')")
            assert panel.evaluate("e => [...e.querySelectorAll('.vd-content,header,button')].every(x => x.scrollWidth <= x.clientWidth+1)")
            assert panel.locator('h3').evaluate('e => parseFloat(getComputedStyle(e).fontSize)') > 19
            capture('phone-dent-large-font')
            js("document.documentElement.style.removeProperty('--ui-scale')")
    text = stl_pair('B-gap.STL', 'A-original.STL')
    assert re.findall(r'差异面 (\d+) /', text) == ['0', '1'], text
    text = stl_pair('C-filled.STL', 'D-dent.STL')
    assert text.count('差异面 3 / 1336') == 2, text
    print('Reversed gap and same 1,336-face topology dent passed at tolerance 2.08243e-7')

    def same(expression):
        text = run(expression)
        assert '容差内未发现几何差异' in text and '检测到几何差异' not in text, text

    def different(expression):
        text = run(expression)
        assert '检测到几何差异，待复核' in text, text
        assert pixels() > 100
        return text

    same("compare(mesh(flat, [], 1), mesh(flat, [], 2, 1), 'stl');")
    same("compare(mesh(square, tris, 4, 123), mesh(square, tris, 4, 42), 'sldasm');")
    same("compare(mesh(square, tris, 3), mesh([...square, 777,0,0], [3,2,0, 0,2,1], 4, 1), 'sldprt');")
    same("compare(mesh(square, tris, 4), mesh(square, [0,1,3, 1,2,3], 4), 'step');")
    same("compare(mesh(square, tris, 4), mesh([...square, .5,.5,0], [0,1,4,1,2,4,2,3,4,3,0,4], 3), 'stp');")
    same("compare(mesh(square, tris, 4), mesh(square.map((n,i)=>i===0 ? .000001 : n), tris, 4), 'step');")
    same("compare(mesh(square, tris, 4), mesh(square.map((n,i)=>i%3===2 ? 1e-6 : n), tris, 4), 'step');")
    different("compare(mesh(square, tris, 4), mesh(square.map((n,i)=>i%3===2 ? 1.01e-6 : n), tris, 4), 'step');")
    # One planar face spans more cells than the bounded subdivision budget can certify.
    text = run("""const n = 32, tiled = [];
        for (let i=0; i<n; i++) for (let j=0; j<n; j++) for (const v of tris) {
          tiled.push((i+square[v*3])/n, (j+square[v*3+1])/n, 0);
        }
        compare(mesh(square, tris, 4), mesh(tiled, [], 1), 'stl');""")
    assert '达到分区上限' in text and '部分网格无法判定' in text and '未发现' not in text, text
    assert text.count('差异面 0 /') == 2, text
    print('Tolerance boundary and incomplete coverage warning passed')
    capture('phone-pending')
    different("compare(mesh(square, tris, 4), mesh(square, [0,1,2], 4), 'step');")
    # The same four noncoplanar vertices and the same face count with a different diagonal.
    different("""const quad = square.slice(); quad[8] = 0.25;
        compare(mesh(quad, tris, 4), mesh(quad, [0,1,3, 1,2,3], 4), 'step');""")
    different("compare(mesh(square, tris, 4), mesh(square.map((n,i)=>i%3===2 ? n+.2 : n), tris, 4), 'step');")
    for expr, message in [('new ArrayBuffer(2)', '不完整'), ('new ArrayBuffer(8)', '需要三角网格'),
                          ('mesh(square, [0,1,19], 3)', '越界'), ('mesh([NaN,...flat.slice(1)],[],1)', '坐标无效'),
                          ('mesh(square, [0,0,0], 4)', '有效三角面'), ('mesh(square, tris, 3).slice(0,-1)', '数据')]:
        text = run("compare(mesh(square, tris, 4), " + expr + ", 'step');")
        assert '无法比较' in text and message in text, text
        assert panel.locator('canvas').count() == 0
    print('CVM1-4, reordered/unused vertices, normals, color, triangulation, tolerance, damage, translation and equal bounds passed')

    for width, height, theme in [(375,740,'dark'), (852,720,'light')]:
        page.set_viewport_size({'width': width, 'height': height})
        page.emulate_media(color_scheme=theme)
        text = different("""const a = await readStl('KT006.stl');
        const b = a.slice(0), points = new Float32Array(b, 8);
        const xMax = Math.max(...points.filter((_, i) => i%3 === 0));
        const xMin = Math.min(...points.filter((_, i) => i%3 === 0));
        for (let i = 0; i < points.length; i += 3) if (points[i] > (xMax+xMin)/2) points[i] += (xMax-xMin)*0.15;
        compare(a, b, 'stl', ['KT006.stl', '受控变更.STL']);""")
        assert '1328' in text, text
        capture('geometry-' + theme)
        layers = set()
        for title in ('基准','新版','仅差异','叠看','正视','俯视','右视','等轴'):
            click(title)
            assert title in panel.locator('canvas').get_attribute('aria-label')
            layers.add(panel.locator('canvas').evaluate('c => c.toDataURL().length'))
        assert len(layers) >= 5, layers
        assert panel.evaluate("e => getComputedStyle(e).colorScheme") == theme
    # Use nine disjoint copies in memory to keep the UI-yield test above 50,000 faces.
    same("""const part = new Float32Array(await readStl('KT004.stl'), 8);
        const tiled = new Float32Array(part.length * 9);
        for (let copy = 0; copy < 9; copy++) {
          const start = copy * part.length;
          tiled.set(part, start);
          for (let i = 0; i < part.length; i += 3) tiled[start+i] += copy;
        }
        const a = mesh(tiled, [], 1), b = a.slice(0);
        window.reversedFaces = tiled.length / 9;
        const src = new Float32Array(a,8), dst = new Float32Array(b,8);
        for (let i=0; i<src.length; i+=9) dst.set(src.subarray(i,i+9),src.length-i-9);
        compare(a, b, 'stl');
        const panel = document.getElementById('version-diff');
        panel.querySelector('.vd-start').addEventListener('click', () => {
          setTimeout(() => { window.yielded = !panel.querySelector('h3'); }, 0);
        }, true);""")
    assert js('window.yielded')
    assert js("window.reversedFaces") == 51048
    print("51,048 faces reversed in the synthetic KT004 array, UI yielded")
    print("KT006 STL, four projections and layers, 375px dark and 852px light passed")

    click('关闭')
    # Only the native file bridge is replaced. The real modules supply every conversion.
    page.add_script_tag(url='occt-import-js.js')
    page.add_script_tag(url='occt-wasm.js')
    page.add_script_tag(url='viewer.js')
    page.add_script_tag(url='linked/roboto-preview.js')
    page.add_script_tag(url='linked/local-project.js')
    js('''items => {
      window.Harmony = {restoreLocalProject() {
        ProjectLibrary.loaded({ name:'版本样件', snapshot:'sample', files:items });
      }};
      document.getElementById('local-project-open').click();
    }''', items)
    entry = page.get_by_role('button', name='版本对比', exact=True)
    entry.click()
    click('开始比较')
    panel.locator('h3').wait_for()
    assert '新增 1 · 移除 1 · 数量变化 1' in panel.inner_text()
    click('几何')
    assert panel.locator('li').count() == 0
    panel.get_by_label('新版文件', exact=True).select_option('0')
    assert panel.get_by_role('button', name='开始比较').is_disabled()
    panel.get_by_label('新版文件', exact=True).select_option('1')
    click('开始比较')
    page.wait_for_function("document.querySelector('#version-diff h3, #version-diff [data-error]')")
    assert '检测到几何差异，待复核' in panel.inner_text(), panel.inner_text()
    assert panel.locator(".vd-file").all_text_contents() == ["KT101_关节检具.step", "KT102_导向销.step"]
    print('Real STEP pair via local project / bundled OCCT:', panel.locator('.vd-metrics').inner_text().replace('\n', ' / '))
    capture('step-real')
    panel.get_by_label('基准文件', exact=True).select_option('2')
    panel.get_by_label('新版文件', exact=True).select_option('3')
    click('开始比较')
    panel.locator('h3').wait_for()
    assert '检测到几何差异，待复核' in panel.inner_text()
    assert panel.locator(".vd-file").all_text_contents() == ["KT006.stl", "KT004.stl"]
    click('关闭')
    entry.click()
    assert panel.get_by_label('基准文件', exact=True).input_value() == '2'
    assert panel.get_by_label('新版文件', exact=True).input_value() == '3'
    click('关闭')
    print('Local project entry, real workbook loader, STEP/STL, same-file prevention and pair restoration passed')

    js("""() => VersionDiff.open({key:'one', files:[{id:1,path:'one.xlsx',kind:'xlsx'}]})""")
    assert panel.get_by_role('button', name='开始比较').is_disabled()
    js("""() => { window.hold = new Promise(resolve => window.release = resolve);
         compare(hold, [sheet([['料号'],['new']])]); }""")
    click('开始比较')
    click('关闭')
    js("""() => { compare([sheet([['料号'],['live']])], [sheet([['料号'],['new']])]);
        release([sheet([['料号'],['stale']])]); }""")
    click('开始比较')
    assert 'live' in panel.inner_text() and 'stale' not in panel.inner_text()
    page.keyboard.press('Escape')
    page.wait_for_selector('#version-diff', state='detached')
    assert not errors, errors
    print('Missing pair, stale result after reopening, Escape cleanup and browser error checks passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--samples', type=Path)
    parser.add_argument('--screens', type=Path)
    parser.add_argument('--cases', type=Path, help='Export KT006 and its controlled STL variants for on-device verification')
    args = parser.parse_args()
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        samples = args.samples
        if samples is None:
            build = runpy.run_path(str(Path(__file__).with_name("fixture-project.py")))["build_fixture"]
            samples = build(Path(tmp))
        chromium = pw.chromium.launch(headless=True)
        try:
            test(chromium, samples, args.screens, args.cases)
        finally:
            chromium.close()
