#!/usr/bin/env python3
"""Verify path choices and instance bindings using real PDFs and simulated model labels."""
import json, re, runpy, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root, sample = map(Path, sys.argv[1:])
bench = runpy.run_path(str(Path(__file__).with_name("bench-project.py")))
view = root / bench["VIEWER"]
bundle, digest = bench["load_fixture"](sample)
markup = re.sub(r"<script\b.*?</script>|<link\b[^>]*>", "", (view / "index.html").read_text(), flags=re.S | re.I)
origin = bench["ORIGIN"]
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.route("**/*", lambda route: route.fulfill(body=markup, content_type="text/html") if route.request.url == origin else route.abort())
    manual = "04_待绑定/复查副本.pdf"
    automatic = "02_图纸/KT102_导向销.pdf"
    mock_drawing = "模拟目录/KT102_导向销.SLDDRW"

    def load(snapshot, mock=False):
        page.goto(origin)
        files = bundle["manifest"]["files"]
        if mock:
            # Replace only a catalog entry. The preview stub records the path without reading a drawing.
            files = [dict(f, path=mock_drawing, kind="slddrw", size=0) if f["path"] == automatic else f
                     for f in files]
        manifest = dict(bundle["manifest"], snapshot=snapshot, files=files)
        page.add_script_tag(path=str(view / "linked/fflate.js"))
        page.evaluate(bench["INSTRUMENT"], dict(bundle, manifest=manifest))
        for script in bench["SCRIPTS"][1:]:
            page.add_script_tag(path=str(view / "linked" / script))
        page.evaluate("""() => {
          window.opened = [];
          window.RobotoPreview = { open: file => opened.push(file.path) };
          Harmony.restoreLocalProject();
          const lib = ProjectLibrary;
          // Instance names exercise model-label parsing only. No native assembly or part file is created.
          const assembly = {path: "模拟装配/绑定测试"};
          window.ambiguous = lib.partFromModel("KT101_关节检具.SLDPRT", 0, assembly);
          window.bomConflict = lib.partFromModel("QA201_01_垫片.SLDPRT", 1, assembly);
          window.model = i => lib.partFromModel("KT102_导向销.SLDPRT", i, assembly);
        }""")
    def run(js):
        return page.evaluate("async () => {" + js + "}")
    load("project-a")
    conflict = run("""await ProjectLibrary.openRelated(ambiguous, "drawing");
        return [...document.querySelectorAll("#linked-body button")].map(b => b.textContent);""")
    assert sorted(p for p in conflict if p.endswith(".pdf")) == [
        "02_图纸/KT101_关节检具.pdf", "03_归档/KT101_关节检具.pdf"], conflict
    assert page.evaluate("opened.length") == 0
    rows = run("""await ProjectLibrary.openRelated(bomConflict, "bom");
        return [...document.querySelectorAll("#linked-body button")].map(b => b.textContent);""")
    assert [p for p in rows if "QA201_01" in p] == [
        "05_清单/Parts.xlsx · Sheet1 · B27 · QA201_01",
        "07_可控变更/BOM-A.xlsx · Sheet1 · A2 · QA201_01",
        "07_可控变更/BOM-B.xlsx · Sheet1 · A2 · QA201_01"], rows
    run("await ProjectLibrary.openRelated(model(2), 'drawing', true)")
    page.get_by_role("button", name="绑定 · " + manual, exact=True).click(timeout=2500)
    page.wait_for_function("opened.length === 1", timeout=2000)
    assert page.evaluate("opened[0]") == manual
    assert not page.evaluate("ProjectLibrary.bindings(model(3)).drawing")
    load("project-a")
    run("await ProjectLibrary.openRelated(model(2), 'drawing')")
    assert page.evaluate("opened[0]") == manual
    load("project-b")
    run("await ProjectLibrary.openRelated(model(2), 'drawing')")
    assert page.evaluate("opened[0]") == automatic
    assert not page.evaluate("ProjectLibrary.bindings(model(2)).drawing")
    run("await ProjectLibrary.openRelated(model(2), 'drawing', true)")
    assert page.get_by_role('button', name='解除绑定', exact=True).count() == 0
    load("project-a")
    run("await ProjectLibrary.openRelated(model(2), 'drawing', true)")
    page.get_by_role('button', name='解除绑定', exact=True).click(timeout=2500)
    assert not page.evaluate('ProjectLibrary.bindings(model(2)).drawing')
    load("project-a")
    run("await ProjectLibrary.openRelated(model(2), 'drawing')")
    assert page.evaluate('opened[0]') == automatic
    run("localStorage.setItem('kantu.links.v1:'+model(2).storageKey, '{bad');await ProjectLibrary.openRelated(model(2),'drawing',true)")
    assert '原记录已保留' in page.locator('#linked-body').inner_text()
    assert page.evaluate("localStorage.getItem('kantu.links.v1:'+model(2).storageKey)") == '{bad'
    load("catalog-only", mock=True)
    run("await ProjectLibrary.openRelated(model(2), 'drawing')")
    assert page.evaluate("opened") == [mock_drawing]
    assert not errors, errors
    print(json.dumps(dict(project=digest, drawings=conflict, choices=rows, manual=manual,
                          instanceIsolation=True, reload=True, projectIsolation=True,
                          otherProject=automatic, catalogOnly=mock_drawing), ensure_ascii=False))
    browser.close()
