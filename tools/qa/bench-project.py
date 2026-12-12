#!/usr/bin/env python3
"""Time real same-project lookup buttons in Chromium, starting with a fresh page per round."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
from statistics import median

from playwright.sync_api import sync_playwright


VIEWER = Path("entry/src/main/resources/rawfile/viewer")
ORIGIN = "https://cadviewer.local/"
SCRIPTS = ("fflate.js", "docs.js", "local-project.js")
CASES = [("DEMO0001_02", 7), ("DEMO0003_02", 8), ("DEMO0004_02", 9),
         ("DEMO0005_01", 10), ("DEMO0006_03", 21), ("DEMO0007_01", 32)]


# Only the import bridge and file transport are stubbed. Count the underlying ZIP and XML
# operations so a workbook cache inside docs.js cannot bypass the counters.
INSTRUMENT = r"""({manifest, books}) => {
  const bytes = Object.fromEntries(Object.entries(books).map(([id, value]) =>
    [id, Uint8Array.from(atob(value), c => c.charCodeAt(0))]));
  const counts = window.counts = {fetch: 0, unzip: 0, xml: 0};
  const paths = new Map(manifest.files.map(file => [String(file.id), file.path]));
  window.pathFor = url => paths.get(new URL(url, location.href).pathname.split('/').at(-1));
  window.Harmony = { restoreLocalProject: () => window.ProjectLibrary.loaded(manifest) };
  window.fetch = async input => {
    const url = new URL(input.url || input, location.href);
    const id = url.pathname.startsWith('/project/file/') && url.pathname.split('/').at(-1);
    if (url.origin !== location.origin || !bytes[id]) throw new Error('Unexpected fetch ' + url);
    counts.fetch++;
    return new Response(bytes[id]);
  };
  const unzip = fflate.unzipSync;
  fflate.unzipSync = function(...args) { counts.unzip++; return unzip.apply(this, args); };
  const parse = DOMParser.prototype.parseFromString;
  DOMParser.prototype.parseFromString = function(...args) {
    if (args[1].includes('xml')) counts.xml++;
    return parse.apply(this, args);
  };
}"""


RUN = r"""async cases => {
  const body = document.getElementById('linked-body');
  const doc = document.getElementById('linked-doc');
  const directory = document.querySelector('.local-project-dialog');
  const field = directory.querySelector('input[aria-label="零件编号"]');
  const home = document.querySelector('#file-home [data-open="local-project-open"]');
  const actions = [], scrolls = [], results = [];
  const round = n => +n.toFixed(4);
  const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const visible = el => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return r.width > 0 && r.height > 0 && !!top && el.contains(top);
  };
  const reveal = async (el, name) => {
    if (visible(el)) return;
    el.scrollIntoView({block: 'center', inline: 'center'});
    scrolls.push(name);
    await paint();
    if (!visible(el)) throw new Error('Not reachable: ' + name);
  };
  const click = (el, label) => {
    if (!el || el.disabled) throw new Error('Missing or disabled: ' + label);
    actions.push(label);
    el.click();
  };
  // Capture the same hand-off after indexing/matching, before either result renderer starts.
  let handoff, queryCounts, opened;
  for (const name of ['openContent', 'openWorkbook']) {
    const original = LinkedDocs[name];
    LinkedDocs[name] = function(...args) {
      if (handoff == null) {
        handoff = performance.now();
        queryCounts = {...counts};
      }
      if (name === 'openWorkbook') {
        const {url, sheet, keyColumn, rowNumber, code} = args[0];
        opened = {file:pathFor(url), sheet, keyColumn, rowNumber, code};
      }
      return original.apply(this, args);
    };
  }
  const waitForResult = (trigger, code, allowList) => new Promise((resolve, reject) => {
    const changed = new MutationObserver(() => {
      const time = performance.now();
      if (!doc.open) return;
      const target = body.querySelector('.linked-table .linked-target');
      const cell = target && [...target.querySelectorAll('td')].find(el => el.textContent.trim() === code);
      const pick = allowList && [...body.querySelectorAll('li button')].find(el =>
        el.textContent === '定位原表行' && el.closest('li').textContent.includes(code));
      if (!cell && !pick) return;
      changed.disconnect(); clearTimeout(timeout);
      resolve({time, cell, pick});
    });
    const timeout = setTimeout(() => {
      changed.disconnect();
      reject(new Error('Result timed out for ' + code + ': ' + body.textContent.slice(0, 300)));
    }, 5000);
    changed.observe(body, {subtree:true, childList:true, characterData:true, attributes:true});
    trigger();
  });
  await paint();
  if (!visible(home)) throw new Error('Home project shortcut is not visible');
  const startOpen = performance.now();
  click(home, '本地工程');
  await paint();
  const setup = {...counts};
  if (Object.values(setup).some(Boolean)) throw new Error('Books were read before submission');
  for (const [code, row] of cases) {
    if (results.length && !doc.contains(field)) {
      const close = document.getElementById('linked-close');
      await reveal(close, '关闭');
      click(close, '关闭');
      await paint();
      await reveal(home, '本地工程');
      click(home, '本地工程');
      await paint();
    }
    const container = doc.contains(field) ? doc : directory;
    if (field.disabled || !field.isConnected) throw new Error('Number entry missing');
    await reveal(field, '零件编号');
    field.focus();
    field.value = code;
    field.dispatchEvent(new Event('input', {bubbles:true}));
    actions.push('输入 ' + code);
    const submit = [...container.querySelectorAll('button')].find(el =>
      (el.getAttribute('aria-label') || el.textContent.trim()) === '按编号联查');
    await reveal(submit, '按编号联查');
    const before = {...counts};
    handoff = opened = null;
    const start = performance.now();
    const first = await waitForResult(() => click(submit, '按编号联查'), code, true);
    let final = first;
    if (first.pick) {
      if (body.textContent.includes('清单读取失败') || !body.textContent.includes('1 处清单命中'))
        throw new Error('Ambiguous or incomplete: ' + code);
      await paint();
      await reveal(first.pick, '定位原表行');
      final = await waitForResult(() => click(first.pick, '定位原表行'), code, false);
    }
    await paint();
    const visibleAt = performance.now();
    if (!handoff || !visible(final.cell) || !opened || opened.file !== '05_文档/D01_BOM.xlsx' ||
        opened.sheet !== 'Sheet1' || opened.keyColumn !== 'B' || Number(opened.rowNumber) !== row ||
        opened.code !== code || final.cell.closest('tr').querySelector('th').textContent !== String(row) ||
        body.querySelectorAll('.linked-target').length !== 1) {
      throw new Error('Wrong or obscured match: ' + JSON.stringify({code, row, opened}));
    }
    results.push({code, row, opened, direct: !first.pick, ms:round(handoff - start),
      query_counts:Object.fromEntries(Object.keys(counts).map(k => [k, queryCounts[k] - before[k]])),
      first_result_ms:round(first.time - start), row_dom_ms:round(final.time - start),
      visible_ms:round(visibleAt - start),
      ...(!results.length ? {open_to_visible_ms:round(visibleAt - startOpen), first_actions:actions.length} : {}),
      ...Object.fromEntries(Object.keys(counts).map(k => [k, counts[k] - before[k]]))});
  }
  return {results, setup, total:{...counts}, actions, scrolls};
}"""


def load_fixture(folder):
    manifest = {"name": folder.name, "snapshot": "benchmark-1", "files": []}
    books = {}
    identity = hashlib.sha256()
    files = sorted(p for p in folder.rglob("*") if p.is_file())
    for i, path in enumerate(files, 1):
        name = path.relative_to(folder).as_posix()
        data = path.read_bytes()
        identity.update(name.encode() + b"\0" + hashlib.sha256(data).digest())
        kind = path.suffix.lower()[1:]
        manifest["files"].append({"id": i, "path": name, "kind": kind, "size": len(data)})
        if kind == "xlsx":
            books[str(i)] = base64.b64encode(data).decode("ascii")
    if not books:
        raise ValueError("No XLSX files in project")
    return {"manifest": manifest, "books": books}, identity.hexdigest()


def prepare_page(page, markup, scripts, fixture):
    headers = {"Cross-Origin-Opener-Policy": "same-origin",
               "Cross-Origin-Embedder-Policy": "require-corp"}
    page.route("**/*", lambda route: route.fulfill(body=markup, content_type="text/html", headers=headers)
               if route.request.url == ORIGIN else route.abort())
    page.goto(ORIGIN)
    page.add_script_tag(content=scripts["fflate.js"])
    page.evaluate(INSTRUMENT, fixture)
    for name in list(scripts)[1:]:
        page.add_script_tag(content=scripts[name])


def run_round(browser, markup, scripts, fixture):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        prepare_page(page, markup, scripts, fixture)
        data = page.evaluate(RUN, CASES * 2)
        if errors:
            raise RuntimeError(errors)
        return data
    finally:
        page.close()


def summarize(rounds):
    def med(values):
        return round(median(values), 4)

    return {
        "rounds": len(rounds),
        "queries_per_round": len(rounds[0]["results"]),
        "actions_per_round": len(rounds[0]["actions"]),
        "first_actions": rounds[0]["results"][0]["first_actions"],
        "scrolls_per_round": [len(r["scrolls"]) for r in rounds],
        "checked_rows": sum(len(r["results"]) for r in rounds),
        "direct_rows": sum(x["direct"] for r in rounds for x in r["results"]),
        "first_ms_median": med(r["results"][0]["ms"] for r in rounds),
        "first_result_ms_median": med(r["results"][0]["first_result_ms"] for r in rounds),
        "first_row_dom_ms_median": med(r["results"][0]["row_dom_ms"] for r in rounds),
        "first_visible_ms_median": med(r["results"][0]["visible_ms"] for r in rounds),
        "open_to_visible_ms_median": med(r["results"][0]["open_to_visible_ms"] for r in rounds),
        "warm_ms_median": med(x["ms"] for r in rounds for x in r["results"][1:]),
        "sum_ms_median": med(sum(x["ms"] for x in r["results"]) for r in rounds),
        "counts_per_round": [r["total"] for r in rounds],
    }


def bundle(root):
    viewer = root / VIEWER
    source = (viewer / "index.html").read_text(encoding="utf-8")
    markup = re.sub(r"<script\b.*?</script>", "", source, flags=re.I | re.S)
    names = SCRIPTS + tuple(name for name in ("reading.js", "workspace-ui.js")
                           if f'src="linked/{name}"' in source)
    # Inline the local styles to keep the real hit areas and scrolling without any outside access.
    def style(match):
        css = (viewer / match[1]).read_text(encoding="utf-8")
        return f"<style>{css}</style>"
    markup = re.sub(r'<link rel="stylesheet" href="(linked/[\w./-]+\.css)">', style, markup)
    scripts = {name: (viewer / "linked" / name).read_text(encoding="utf-8") for name in names}
    hashes = {n: hashlib.sha256(s.encode()).hexdigest() for n, s in scripts.items()}
    return markup, scripts, {"scripts_sha256": hashes, "markup_sha256": hashlib.sha256(markup.encode()).hexdigest(),
                             "measurements": []}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="HarmonyOS source root")
    parser.add_argument("project", type=Path, help="unpacked Roboto31 fixture directory")
    parser.add_argument("--baseline", type=Path, help="alternate with this unmodified source tree")
    parser.add_argument("--rounds", type=int, default=5)
    parser.add_argument("--output", type=Path, help="new JSON file for measurements and input hashes")
    parser.add_argument("--expect", choices=("reparse", "cache"), help="check fetch and unzip counts")
    parser.add_argument("--expect-faster", action="store_true", help="require cold lookup, whole path and actions to improve")
    opts = parser.parse_args()
    if opts.rounds < 1:
        parser.error("--rounds must be positive")
    if opts.expect_faster and not opts.baseline:
        parser.error("--expect-faster needs --baseline")
    if opts.output and opts.output.exists():
        parser.error("Use a new JSON filename. Existing measurements are kept.")
    fixture, digest = load_fixture(opts.project)
    versions = {"candidate": bundle(opts.root)}
    if opts.baseline:
        versions["baseline"] = bundle(opts.baseline)
    result = {"project_sha256": digest, "viewport": "390x844", "order": [],
              "file_count": len(fixture["manifest"]["files"]), "xlsx_count": len(fixture["books"])}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            result["chromium"] = browser.version
            for i in range(opts.rounds):
                for name in (versions if i % 2 else reversed(versions)):
                    markup, scripts, stats = versions[name]
                    stats["measurements"].append(run_round(browser, markup, scripts, fixture))
                    result["order"].append(name)
        finally:
            browser.close()
    for name, (_, _, stats) in versions.items():
        stats["summary"] = summarize(stats["measurements"])
        print(name, json.dumps(stats["summary"], ensure_ascii=False))
        if name == "candidate":
            result.update(stats)
        else:
            result[name] = stats
    if opts.output:
        with opts.output.open("x", encoding="utf-8") as out:
            json.dump(result, out, indent=2, ensure_ascii=False)
            out.write("\n")
    if opts.expect:
        expected = len(fixture["books"]) * (len(CASES) * 2 if opts.expect == "reparse" else 1)
        for r in result["measurements"]:
            # Legacy versions may re-read the selected book when opening the original row.
            totals = r["total"] if opts.expect == "cache" else {
                k: sum(x["query_counts"][k] for x in r["results"]) for k in r["total"]}
            if totals["fetch"] != expected or totals["unzip"] != expected:
                raise SystemExit(f"Expected {expected} fetches and unzips, got {totals}")
            if opts.expect == "cache" and any(x[k] for x in r["results"][1:] for k in r["total"]):
                raise SystemExit("A warm query did not reuse the parsed sheets")
    if opts.expect_faster:
        old, new = result["baseline"]["summary"], result["summary"]
        for key in ("first_ms_median", "first_result_ms_median", "first_row_dom_ms_median",
                    "first_visible_ms_median", "open_to_visible_ms_median", "first_actions", "actions_per_round"):
            if new[key] >= old[key]:
                raise SystemExit(f"{key} did not improve: {old[key]} -> {new[key]}")


if __name__ == "__main__":
    main()
