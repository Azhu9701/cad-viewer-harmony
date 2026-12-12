import json, re, runpy, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root, sample = map(Path, sys.argv[1:])
bench = runpy.run_path(str(root / "tools/qa/bench-project.py"))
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
    def load(snapshot):
        page.goto(origin)
        bundle["manifest"]["snapshot"] = snapshot
        page.add_script_tag(path=str(view / "linked/fflate.js"))
        page.evaluate(bench["INSTRUMENT"], bundle)
        for script in bench["SCRIPTS"][1:]:
            page.add_script_tag(path=str(view / "linked" / script))
        page.evaluate("""() => {
          window.opened = [];
          window.RobotoPreview = { open: file => opened.push(file.path) };
          Harmony.restoreLocalProject();
          const lib = ProjectLibrary;
          const parts = lib.current().files;
          const assembly = parts.find(f => f.kind === "sldasm");
          const drawing = parts.find(f => f.kind === "sldprt" && f.path.includes("DEMO0006_03"));
          window.ambiguous = lib.partFromModel("DEMO0006_03_通用连接件.SLDPRT", 0, drawing);
          window.bomConflict = lib.partFromModel("DEMO0009_01_IMU载板.SLDPRT", 0, assembly);
          window.model = i => lib.partFromModel("DEMO0007_01_手臂5.SLDPRT", i, assembly);
        }""")
    def run(js):
        return page.evaluate("async () => {" + js + "}")
    load("project-a")
    conflict = run("""await ProjectLibrary.openRelated(ambiguous, "drawing");
        return [...document.querySelectorAll("#linked-body button")].map(b => b.textContent);""")
    assert len([p for p in conflict if p.endswith(".pdf")]) == 2 and page.evaluate("opened.length") == 0, conflict
    rows = run("""await ProjectLibrary.openRelated(bomConflict, "bom");
        return [...document.querySelectorAll("#linked-body button")].map(b => b.textContent);""")
    assert len([p for p in rows if "DEMO0009_01" in p]) == 3, rows
    manual = "04_待绑定/工段B-工票.pdf"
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
    assert page.evaluate("opened[0]").endswith("手臂5.SLDDRW")
    assert not page.evaluate("ProjectLibrary.bindings(model(2)).drawing")
    run("await ProjectLibrary.openRelated(model(2), 'drawing', true)")
    assert page.get_by_role('button', name='解除绑定', exact=True).count() == 0
    load("project-a")
    run("await ProjectLibrary.openRelated(model(2), 'drawing', true)")
    page.get_by_role('button', name='解除绑定', exact=True).click(timeout=2500)
    assert not page.evaluate('ProjectLibrary.bindings(model(2)).drawing')
    load("project-a")
    run("await ProjectLibrary.openRelated(model(2), 'drawing')")
    assert page.evaluate('opened[0]').endswith('手臂5.SLDDRW')
    run("localStorage.setItem('kantu.links.v1:'+model(2).storageKey, '{bad');await ProjectLibrary.openRelated(model(2),'drawing',true)")
    assert '原记录已保留' in page.locator('#linked-body').inner_text()
    assert page.evaluate("localStorage.getItem('kantu.links.v1:'+model(2).storageKey)") == '{bad'
    assert not errors, errors
    print(json.dumps(dict(project=digest, drawings=conflict, choices=rows, manual=manual, instanceIsolation=True, reload=True, projectIsolation=True, otherProject=page.evaluate("opened[0]")),ensure_ascii=False))
    browser.close()
