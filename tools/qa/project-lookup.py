#!/usr/bin/env python3
"""Exercise exact search, ambiguous choices, failed reads and touch hit areas offline."""
import argparse
import base64
from io import BytesIO
from zipfile import ZipFile
import json
from pathlib import Path
import runpy

from playwright.sync_api import sync_playwright


bench = runpy.run_path(str(Path(__file__).with_name("bench-project.py")))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("root", type=Path)
parser.add_argument("project", type=Path)
parser.add_argument("--screens", type=Path, help="new directory for local screenshots")
opts = parser.parse_args()
if opts.screens:
    opts.screens.mkdir(parents=True, exist_ok=False)
fixture, digest = bench["load_fixture"](opts.project)
markup, scripts, _ = bench["bundle"](opts.root)
cases = bench["CASES"]
first = cases[0][0]
assert len(fixture["manifest"]["files"]) == 37 and len(fixture["books"]) == 5
errors = []


def start(browser, width=390, height=844, font=100, project=fixture):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=True)
    page.set_default_timeout(3000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(f'localStorage.setItem("kantu.reading.v1",JSON.stringify({{font:{font}}}))')
    bench["prepare_page"](page, markup, scripts, project)
    page.locator('#file-home [data-open="local-project-open"]').tap()
    assert page.evaluate("Object.values(counts).every(n => n === 0)")
    return page


def action(page, label):
    page.get_by_role("button", name=label, exact=True).tap()


def query(page, code, enter=False):
    field = page.locator('input[aria-label="零件编号"]')
    field.fill(code)
    if enter:
        field.press("Enter")
    else:
        action(page, "按编号联查")
    settle(page)


def settle(page):
    page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")


def row(page, code, cell):
    settle(page)
    tr = page.locator(".linked-table .linked-target")
    assert tr.count() == 1 and code in tr.locator("td").all_text_contents(), code
    assert page.locator("#linked-title").inner_text().endswith(" · " + cell)
    assert tr.locator("th").inner_text() == cell[1:]


BOUNDS = r"""code => {
  const bar = document.querySelector('.project-lookup');
  const body = document.getElementById('linked-body');
  const rect = el => el.getBoundingClientRect();
  const hit = el => {
    const b = rect(el);
    return b.width > 0 && b.height > 0 && el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
  };
  const cell = [...body.querySelectorAll('.linked-target td')].find(el => el.textContent.trim() === code);
  const top = rect(bar).top - rect(body).top;
  const input = bar.querySelector('input');
  return {size:[innerWidth,innerHeight], font:KantuPrefs.get().font,
    barWidth:Math.round(rect(bar).width), inputWidth:Math.round(rect(input).width),
    offset:Math.round(top), height:Math.round(rect(bar).height),
    inputsHit:[...bar.querySelectorAll('button,input')].every(hit), cellHit:hit(cell),
    within:rect(bar).left >= 0 && rect(bar).right <= innerWidth && bar.scrollWidth <= bar.clientWidth+1,
    cellBelowBar:rect(cell).top >= rect(bar).bottom-1,
    noOverlap:[...bar.querySelectorAll('button')].every(el => rect(el).x >= rect(input).right || rect(el).top >= rect(input).bottom)};
}"""


def touch_sizes(browser):
    metrics = []
    for width, height, font in [(320, 568, 100), (390, 844, 100), (390, 844, 130),
                                (844, 390, 100), (1024, 768, 115)]:
        page = start(browser, width, height, font)
        query(page, first.lower(), enter=True)
        row(page, first, "B7")
        check = page.evaluate(BOUNDS, first)
        assert check["font"] == font and abs(check["offset"]) <= 1, check
        assert all(check[k] for k in ("inputsHit", "cellHit", "within", "noOverlap", "cellBelowBar")), check
        query(page, cases[-1][0])
        row(page, cases[-1][0], "B32")
        bottom = page.evaluate(BOUNDS, cases[-1][0])
        assert bottom["inputsHit"] and bottom["cellHit"] and abs(bottom["offset"]) <= 1, bottom
        if opts.screens:
            page.screenshot(path=str(opts.screens / f"{width}x{height}-{font}.png"))
        metrics.append(check)
        page.close()
    return metrics


def choices(browser):
    page = start(browser)
    query(page, "QA201_01")
    candidates = page.get_by_role("button", name="定位原表行", exact=True)
    assert candidates.count() == 3 and not page.locator(".linked-table").count(), page.locator("#linked-body").inner_text()
    candidates.last.tap()
    row(page, "QA201_01", "A2")
    assert "BOM-B.xlsx" in page.locator("#linked-title").inner_text()
    action(page, "返回联查候选")
    assert candidates.count() == 3
    query(page, "KT101")
    row(page, "KT101", "B21")
    page.get_by_role("button", name="关联文件").tap()
    files = page.locator("#linked-body .local-project-list li p").all_text_contents()
    assert sorted(p for p in files if p.endswith(".pdf")) == [
        "02_图纸/KT101_关节检具.pdf", "03_归档/KT101_关节检具.pdf"], files
    assert sorted(p for p in files if p.endswith(".step")) == [
        "01_模型/KT101_关节检具.step", "03_归档/KT101_关节检具.step"], files
    query(page, "QA201_02")
    row(page, "QA201_02", "B31")
    query(page, "QA201_0")
    assert "未找到" in page.locator("#linked-body").inner_text()
    assert not candidates.count() and not page.locator(".linked-target").count()
    action(page, "返回工程目录")
    page.locator(".local-project-list summary").filter(has_text="KT007.stl").tap()
    page.locator("details[open]").get_by_role("button", name="联查", exact=True).tap()
    row(page, "KT007", "B8")
    action(page, "返回工程目录")
    page.locator(".local-project-list summary").filter(has_text="01_模型/KT101_关节检具.step").tap()
    page.locator("details[open]").get_by_role("button", name="联查", exact=True).tap()
    row(page, "KT101", "B21")
    assert page.evaluate("counts") == {"fetch": 5, "unzip": 5, "xml": 18}
    page.close()


def sheet_formats(browser):
    buffer = BytesIO()
    with ZipFile(buffer, "w") as book:
        book.writestr("xl/workbook.xml", '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                      '<sheets><sheet name="Parts" r:id="r1"/></sheets></workbook>')
        book.writestr("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="r1" Target="worksheets/a.xml"/></Relationships>')
        book.writestr("xl/sharedStrings.xml", '<sst><si><r><t>PN</t></r><r><t>&amp;1</t></r></si></sst>')
        book.writestr("xl/worksheets/a.xml", """<x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
          <x:sheetData><x:row r="1"><x:c r="C1" t="inlineStr"><x:is><x:r><x:t>Part </x:t></x:r>
            <x:r><x:t>Number</x:t></x:r></x:is></x:c></x:row>
          <x:row r="2"><x:c r="C2" t="s"><x:v>0</x:v></x:c></x:row>
          <x:row r="3"><x:c r="C3" t="str"><x:f>C2</x:f><x:v>PN&amp;1</x:v></x:c></x:row>
          </x:sheetData></x:worksheet>""")
    data = buffer.getvalue()
    manifest = {"snapshot": "sample", "name": "Sample", "files": [
        {"id": 1, "path": "Parts.xlsx", "size": len(data), "kind": "xlsx"}]}
    page = start(browser, project={"manifest": manifest, "books": {"1": base64.b64encode(data).decode()}})
    columns = page.evaluate("""() => LinkedDocs.workbookColumns({cells:new Map([
      ['A','编号'], ['B','Part No.'], ['C','图号'], ['D','Part Name'], ['E','数量（件）']])})""")
    assert columns == {"codes":["B"], "drawings":["C"], "name":"D", "qty":"E"}, columns
    query(page, "PN&1")
    assert page.locator("#linked-body").inner_text().count("该列有重复编号") == 2
    page.get_by_role("button", name="定位原表行", exact=True).last.tap()
    row(page, "PN&1", "C3")
    assert page.evaluate("counts") == {"fetch": 1, "unzip": 1, "xml": 4}
    page.close()


def browse_without_index(browser):
    page = start(browser)
    page.locator(".local-project-header button").tap()
    page.evaluate("""() => {
      const assembly = ProjectLibrary.current().files.find(f => f.kind === 'urdf');
      const part = ProjectLibrary.partFromModel('KT007_右前臂-1', 1, assembly);
      return ProjectLibrary.openRelated(part, 'files');
    }""")
    assert "05_清单/Parts.xlsx" in page.locator("#linked-body").inner_text()
    assert page.evaluate("Object.values(counts).every(n => n === 0)")
    page.close()


def failures(browser):
    page = start(browser)
    page.evaluate("""() => {
      const fetchBook = window.fetch;
      window.fetch = url => {
        if (pathFor(url).endsWith('BOM-B.xlsx')) {
          window.fetch = fetchBook;
          return Promise.resolve(new Response(null, {status:503}));
        }
        return fetchBook(url);
      };
    }""")
    query(page, first)
    assert "1 项清单读取失败" in page.locator("#linked-body").inner_text()
    assert not page.locator(".linked-target").count()
    assert page.get_by_role("button", name="定位原表行", exact=True).count() == 1
    query(page, first)
    row(page, first, "B7")
    assert page.evaluate("counts") == {"fetch": 5, "unzip": 5, "xml": 18}
    page.close()
    page = start(browser)
    page.evaluate("""() => {
      const fetchBook = window.fetch;
      window.fetch = url => new Promise(resolve => {
        window.resumeRead = () => resolve(fetchBook(url));
      });
    }""")
    query(page, first)
    page.evaluate("""() => {
      ProjectLibrary.loaded({snapshot:'another-project', name:'Empty', files:[]});
      resumeRead();
    }""")
    settle(page)
    assert not page.locator("#linked-doc[open]").count()
    assert page.locator('input[aria-label="零件编号"]').is_disabled()
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    try:
        metrics = touch_sizes(browser)
        choices(browser)
        sheet_formats(browser)
        browse_without_index(browser)
        failures(browser)
        assert not errors, errors
        print(json.dumps({"project_sha256": digest, "chromium": browser.version, "views": metrics,
                          "choices": True, "retry": True, "snapshot_isolation": True,
                          "rich_text_duplicate": True, "browse_without_reads": True}, ensure_ascii=False))
    finally:
        browser.close()
