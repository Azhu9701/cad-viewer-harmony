"""Exercise the shipped ArkWeb page in Chromium. Add --live to use the public AIMAN API."""
import argparse
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit

import requests
from playwright.sync_api import expect, sync_playwright

VIEWER = Path(__file__).resolve().parents[2] / "entry/src/main/resources/rawfile/viewer"
SITE = "https://www.aiman.world"
BRIDGE = """() => {
  window.links = []; window.late = [];
  window.Harmony = {
    robotLibraryVisible(visible) { window.libVisible = visible; },
    cailemeStatus() {}, robotCancel() {}, robotOpenLink(url) { window.links.push(url); },
    restoreLocalProject() { window.restoredLocal = true; },
    robotRead(id, op, key, page, category, only) {
      if (key === "__late__") { window.late.push(id); return; }
      if (window.failOnce === op) { window.failOnce = null; RobotLibrary.receive(id, "", "网络暂时不可用"); return; }
      window.reply(op, key, page, category, only).then(text => RobotLibrary.receive(id, text, ""));
    }
  };
}"""


def fixture(op, key, page, category, only):
    if op == "metadata":
        return {"classificationTerms":[{"domain":"form_category","code":"robotic_arm","label":"机械臂"}]}
    if op == "list":
        rows = [{"id":f"R{n}", "name":f"Arm {n}", "company":"示例厂商", "isOpenSource":n % 2 == 0,
                 "formCategoryCode":"robotic_arm" if n % 3 else "other"} for n in range(1, 88)]
        rows = [r for r in rows if key.lower() in r["name"].lower() and (not category or category == r["formCategoryCode"]) and (not only or r["isOpenSource"])]
        return {"page": page, "pageSize": 20, "total":len(rows), "robots": rows[20*(page-1):20*page]}
    if op == "detail":
        return {"identity":{"canonicalId":key,"canonicalUrl":SITE+"/robot/arm"},
                "robot":{"id":key, "name":"Arm " + key[1:], "technicalSpecs":"#臂长‡‡30 cm‡‡单位保留",
                         "company":"A <b>Company</b>", "productUrl":"javascript:alert(1)",
                         "repoUrl":"https://github.com/example/arm", "description":"测试夹具"}}
    if op == "passport":
        return {"robot":{"identity":{"canonicalId":key},"openSource":{"resources":{"items":[
            {"name":"重复", "url":"https://github.com/example/arm/"}, {"name":"空链接", "url":""}]}}}}
    return {"robotId":key, "spaces":[{"name":"用户指南","pages":[{"title":"手册","url":"https://example.com/manual"}]}]}


def live(op, key, page, category, only):
    suffix = {"list":"robots", "metadata":"robots/metadata", "detail":"robots/"+key,
              "passport":"robots/"+key+"/passport", "docs":"official-docs/robot/"+key}[op]
    params = {}
    if op == "list":
        params.update(page=page, pageSize=20)
        if key: params["search"] = key
        if category: params["formCategory"] = category
        if only: params["isOpenSource"] = "true"
    result = requests.get(SITE+"/api/"+suffix, params=params, timeout=15)
    result.raise_for_status()
    return result.json()


def run(page, output, use_live):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    def route_local(route):
        path = unquote(urlsplit(route.request.url).path).lstrip("/")
        source = (VIEWER / path).resolve()
        if not source.is_relative_to(VIEWER) or not source.is_file(): return route.abort()
        route.fulfill(path=source)
    page.route("https://cadviewer.local/**", route_local)
    def reply(*args):
        try: return json.dumps((live if use_live else fixture)(*args), ensure_ascii=False)
        except Exception as exc:
            errors.append(str(exc))
            return "null"
    page.expose_function("reply", reply)
    page.goto("https://cadviewer.local/index.html")
    page.evaluate(BRIDGE)
    el = page.locator
    def shot(name):
        page.evaluate("() => document.fonts.ready.then(() => true)")
        page.screenshot(path=output / (name + ".png"))
    def layout():
        assert page.evaluate("""() => ["robot-catalog", "robot-detail", "robot-scroll", "robot-grid", "robot-pages"]
            .every(key => {const e=document.getElementById(key); return !e.clientWidth || e.scrollWidth <= e.clientWidth + 1;})""")
    def query(q):
        el("#robot-search").fill(q)
        el("#robot-search").press("Enter")
    def ensure_images():
        if use_live:
            page.wait_for_function("""() => {
                const visible = [...document.querySelectorAll("#robot-grid img")].filter(i => i.getBoundingClientRect().top < innerHeight - 52);
                return visible.length > 0 && visible.every(i => i.complete && i.naturalWidth > 0);
            }""")
            page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))")
    shot("home")
    if not use_live: page.evaluate("window.failOnce = 'metadata'")
    el("#home-robots").click()
    if not use_live: el("#robot-filters .rl-retry").click()
    expect(el(".rl-top #engineering-fab")).to_be_visible()
    expect(el(".rl-card")).to_have_count(20)
    expect(el("[data-category=robotic_arm]")).to_have_count(1)
    ensure_images(); layout(); shot("phone-dark")
    el("#robot-next").click()
    expect(el("#robot-page")).to_contain_text("2 /")
    el("#robot-scroll").evaluate("e => e.scrollTop = 560")
    chosen = el(".rl-card").nth(8)
    chosen.scroll_into_view_if_needed()
    saved = el("#robot-scroll").evaluate("e => e.scrollTop")
    selected = chosen.locator("strong").inner_text()
    chosen.click()
    expect(el("#robot-detail h2")).to_have_text(selected)
    el("#robot-back").click()
    assert abs(el("#robot-scroll").evaluate("e => e.scrollTop") - saved) < 2
    expect(el("#robot-page")).to_contain_text("2 /")
    el("[data-category=robotic_arm]").click()
    el("#robot-open-only").check()
    expect(el(".rl-open-tag").first).to_be_visible()
    assert el(".rl-open-tag").count() == el(".rl-card").count()
    expect(el("#robot-page")).to_contain_text("1 /")
    el(".rl-card").first.click(); expect(el("#robot-detail h2")).to_be_visible()
    el("#robot-back").click()
    assert el("#robot-open-only").is_checked()
    expect(el("[data-category=robotic_arm]")).to_have_attribute("aria-pressed", "true")
    el("#robot-open-only").uncheck(); el("[data-category='']").click()
    if not use_live:
        query("__late__")
        page.wait_for_function("late.length > 0")
        query("Arm 33")
        expect(el(".rl-card")).to_have_count(1)
        page.evaluate("RobotLibrary.receive(late[0], '{}', '超时')")
        expect(el(".rl-card strong")).to_have_text("Arm 33")
        page.evaluate("window.failOnce = 'list'")
        query("Arm 44"); el("#robot-notice .rl-retry").click()
        expect(el(".rl-card strong")).to_have_text("Arm 44")
        query("no-such-robot")
        expect(el("#robot-notice")).to_contain_text("没有符合")
        el("#robot-notice button").click()
        expect(el(".rl-card")).to_have_count(20)
    query("萝博头" if use_live else "Arm 33")
    expect(el(".rl-card")).to_have_count(1)
    if not use_live: page.evaluate("window.failOnce = 'detail'")
    el(".rl-card").first.click()
    if not use_live:
        page.evaluate("window.failOnce = 'docs'")
        el("#robot-detail .rl-retry").click()
        expect(el(".rl-specs")).to_be_visible()
        el("#robot-detail button", has_text="重新加载官方文档").click()
    expect(el("#robot-detail h2")).to_contain_text("萝博头" if use_live else "Arm 33")
    expect(el(".rl-specs")).to_contain_text("125cm" if use_live else "30 cm")
    expect(el("#robot-detail")).not_to_contain_text("‡‡")
    el(".rl-link", has_text="项目仓库").first.click()
    assert page.evaluate("links[0]").startswith("https://github.com/")
    if not use_live:
        expect(el(".rl-link")).to_have_count(3)
        assert not el(".rl-maker b").count()
        el("#engineering-fab").click(); expect(el("#engineering-chat")).to_be_visible()
        page.evaluate("RobotLibrary.back()")
        expect(el("#engineering-chat")).not_to_be_visible()
        expect(el("#robot-detail")).to_be_visible()
    for width, height, theme in [(390,844,"dark"),(884,1104,"light"),(920,680,"dark"),(320,658,"light")]:
        page.set_viewport_size({"width":width,"height":height})
        page.emulate_media(color_scheme=theme)
        page.evaluate("s => document.documentElement.style.setProperty('--ui-scale',s)", "1.3" if width==320 else "1")
        layout(); shot(f"detail-{width}-{theme}")
    page.keyboard.press("Escape")
    expect(el("#robot-catalog")).to_be_visible(); layout(); shot("small-130")
    assert el("#robot-search").input_value() == ("萝博头" if use_live else "Arm 33")
    page.set_viewport_size({"width":920,"height":680})
    page.evaluate("document.documentElement.style.setProperty('--ui-scale','1')")
    el("#robot-clear").click(); expect(el(".rl-card")).to_have_count(20)
    ensure_images(); layout(); shot("wide-light")
    if use_live:
        for query_name, expected in [("Unitree G1", "开发指南"), ("4NE1", "产品官网"), ("SO-101", "项目仓库")]:
            query(query_name)
            el(".rl-card").filter(has=page.get_by_text(query_name, exact=True)).first.click()
            expect(el("#robot-detail")).to_contain_text(expected)
            assert not el("#robot-detail").get_by_text("打开模型").count()
            shot(query_name.replace(" ","-")); el("#robot-back").click()
    el("#robot-back").click(); expect(el("#robot-library")).not_to_be_visible()
    el("[data-open=local-project-open]").click()
    assert page.evaluate("restoredLocal === true && libVisible === false")
    assert not errors, errors
    print("PASS", "live" if use_live else "fixtures", "pagination, filters, back, search, specs, sources, sizes, local import entry")


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("output", type=Path)
    cli.add_argument("--live", action="store_true")
    args = cli.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    expect.set_options(timeout=18000)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width":390,"height":844}, has_touch=True, color_scheme="dark")
        page.set_default_timeout(19000)
        try: run(page, args.output, args.live)
        except Exception:
            page.screenshot(path=args.output/"failure.png")
            raise
        finally: browser.close()
