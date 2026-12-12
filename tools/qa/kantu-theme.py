"""Offline Chromium screenshots and contrast checks for the shipped viewer and its dialogs."""
import argparse
import json
import runpy
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

QA = Path(__file__).resolve().parent
READING = runpy.run_path(str(QA / "reading.py"))
ROBOTS = runpy.run_path(str(QA / "robot-library.py"))
VIEWER = READING["viewer"].resolve()

# Audit rendered HTML text on solid surfaces. Image, SVG and canvas contents need visual inspection.
AUDIT = r"""root => {
  const results = [];
  const rgb = css => css.match(/[\d.]+/g).map(Number);
  const luminance = color => color.slice(0, 3).reduce((sum, c, i) => {
    const v = c / 255;
    return sum + [.2126,.7152,.0722][i] * (v <= .04045 ? v/12.92 : ((v+.055)/1.055) ** 2.4);
  }, 0);
  function check(node, kind, ink, bg, limit) {
    const a = luminance(rgb(ink)), b = luminance(rgb(bg));
    const ratio = (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
    const name = node.id || node.className || node.localName;
    results.push({name, kind, ink, bg, ratio, limit});
  }
  function surface(node) {
    for (let el = node; el; el = el.parentElement) {
      const bg = getComputedStyle(el).backgroundColor;
      const alpha = rgb(bg)[3] ?? 1;
      if (alpha > 0) return alpha === 1 ? bg : null;
    }
    return null;
  }
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (!(el instanceof HTMLElement) || !el.getClientRects().length || el.closest(":disabled, [inert]")) continue;
    const style = getComputedStyle(el), bg = surface(el);
    if (!bg || style.visibility !== "visible" || style.opacity !== "1") continue;
    const text = [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (text || el.matches("select, textarea, input[type=search], input[type=text]")) {
      const ink = !el.value && el.placeholder ? getComputedStyle(el, "::placeholder").color : style.color;
      check(el, "text", ink, bg, 4.5);
    }
    if (el.matches("#engineering-fab, #home-robots, #robot-back, .ka-row, #kt-launch button")) {
      const icon = el.querySelector("svg");
      if (icon) check(el, "icon", getComputedStyle(icon).color, bg, 3);
    }
    if (el.matches(":focus-visible") && style.outlineStyle !== "none") {
      const adjacent = surface(el.parentElement);
      if (adjacent) check(el, "focus", style.outlineColor, adjacent, 3);
    }
  }
  return results;
}"""


def capture(page, output, records, name, scope, primary=None):
    width, height = page.viewport_size["width"], page.viewport_size["height"]
    scheme = page.evaluate("getComputedStyle(document.documentElement).colorScheme")
    label = f"{width}x{height}-{scheme}-{name}"
    target = page.locator(scope)
    expect(target).to_be_visible()
    page.evaluate("() => document.fonts.ready.then(() => true)")
    page.screenshot(path=output / (label + ".png"), animations="disabled")
    if primary:
        button = page.locator(primary).first
        expect(button).to_be_visible()
        expect(button).to_have_css("background-color", "rgb(32, 84, 237)")
        expect(button).to_have_css("color", "rgb(255, 255, 255)")
    overflow = target.evaluate("el => Math.max(0, el.scrollWidth - el.clientWidth)")
    checks = target.evaluate(AUDIT)
    assert checks and overflow <= 2, (label, overflow, len(checks))
    records[label] = checks


def pages(browser, output, records, size, scheme):
    page = browser.new_page(viewport=size, color_scheme=scheme, reduced_motion="reduce", has_touch=True)
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))

    def local(route):
        url = urlsplit(route.request.url)
        path = (VIEWER / unquote(url.path.lstrip("/"))).resolve()
        if url.netloc == "cadviewer.local" and path.is_relative_to(VIEWER) and path.is_file():
            return route.fulfill(path=path)
        errors.append(url.path)
        route.abort()

    def shot(name, scope, primary=None):
        capture(page, output, records, name, scope, primary)

    try:
        page.route("**/*", local)
        page.expose_function("reply", lambda *args: json.dumps(ROBOTS["fixture"](*args), ensure_ascii=False))
        page.goto("https://cadviewer.local/index.html")
        page.evaluate(ROBOTS["BRIDGE"])
        expect(page.locator("html")).to_have_css("color-scheme", scheme)
        el = page.locator
        shot("home", "body", "#home-open")
        page.keyboard.press("Tab")
        expect(el("#home-open")).to_be_focused()
        assert el("#home-open").evaluate("e=>getComputedStyle(e).outlineStyle !== 'none'")
        assert el("#appbar").evaluate("e=>e.scrollWidth <= e.clientWidth + 2")
        shot("focus", "#appbar", "#home-open")
        el("#reading-open").click()
        font = el('[data-pref=font][data-value="130"]')
        font.click()
        expect(font).to_have_attribute("aria-pressed", "true")
        shot("settings-130", "#reading-settings", '[data-pref=font][aria-pressed=true]')
        el("#reading-about").click()
        page.wait_for_function("document.querySelector('#ka-robot').naturalWidth > 0")
        shot("about-130", "#kantu-about", "#kantu-about [data-ka-panel=support]")
        el(".ka-nav [data-ka-back]").click()
        el('[data-pref=font][data-value="100"]').click()
        el("#reading-settings [data-close-panel]").click()
        el("#engineering-fab").click()
        expect(el("#engineering-chat")).to_have_attribute("data-theme", scheme)
        shot("assistant", "#engineering-chat", "#engineering-send")
        opposite = "dark" if scheme == "light" else "light"
        el("#engineering-theme").select_option(opposite)
        expect(el("#engineering-chat")).to_have_css("color-scheme", opposite)
        shot("assistant-override", "#engineering-chat", "#engineering-send")
        el("#engineering-close").click()
        el("#home-robots").click()
        expect(el(".rl-card")).to_have_count(20)
        shot("robots", "#robot-library", "#robot-filters [aria-pressed=true]")
        el("#robot-search").fill("NoMatchingRobot")
        expect(el(".rl-state")).to_contain_text("没有符合条件的机器人")
        shot("empty", "#robot-library")
        el("#robot-back").click()
        el("#home-review").click()
        expect(el(".review-drawing button").first).to_be_visible()
        expect(el("#review-verdict")).to_have_text("公差带外")
        expect(el("#review-verdict")).to_have_css(
            "color", "rgb(166, 48, 41)" if scheme == "light" else "rgb(255, 180, 171)")
        shot("review", "#review-screen", ".review-drawing button")
        el("[data-review-case=pin]").click()
        expect(el("#review-verdict")).to_have_text("待复核")
        expect(el("#review-verdict")).to_have_css(
            "color", "rgb(146, 66, 16)" if scheme == "light" else "rgb(255, 193, 133)")
        el("#review-model-tab").click()
        expect(el("#review-model")).to_be_visible()
        candidates = el("#review-features button")
        candidates.nth(1).click()
        expect(candidates.nth(1)).to_have_attribute("aria-pressed", "true")
        backgrounds = candidates.evaluate_all("els=>els.map(e=>getComputedStyle(e).backgroundColor)")
        assert backgrounds[0] != backgrounds[1], backgrounds
        shot("review-model", "#review-screen")
        el("#review-close").click()
        # Compare the same packaged workbook twice, then exercise an explicit file-read error.
        page.evaluate("""async () => {
          const bytes = await fetch("linked/parts.xlsx").then(r => r.arrayBuffer());
          const first = LinkedDocs.readWorkbook(bytes);
          const book = first.sheets.map(s => s === first.active ? first : LinkedDocs.readWorkbook(bytes, s));
          VersionDiff.open({files: [{id:1,path:"清单-A.xlsx"}, {id:2,path:"清单-B.xlsx"}],
                            workbook: async () => book});
        }""")
        el(".vd-start").click()
        expect(el("#version-diff h3")).to_contain_text("新增 0 · 移除 0 · 数量变化 0")
        shot("diff", "#version-diff", ".vd-start")
        page.evaluate("""() => VersionDiff.open({
          files: [{id:1,path:"基准.xlsx"}, {id:2,path:"新版.xlsx"}],
          workbook: async () => { throw Error("示例清单无法读取"); }
        })""")
        el(".vd-start").click()
        expect(el(".vd-status[data-error]")).to_be_visible()
        shot("diff-error", "#version-diff", ".vd-start")
        assert not errors, errors
    finally:
        page.close()


def workspace(browser, output, records):
    # Reuse the shipped PDF, native rendering stub and synthetic assembly from the reading regression.
    page, errors = READING["boot"](browser, output)
    try:
        for scheme in ("dark", "light"):
            page.emulate_media(color_scheme=scheme)
            expect(page.locator("html")).to_have_css("color-scheme", scheme)
            capture(page, output, records, "workspace", "body", "#linked-dock-tabs [aria-pressed=true]")
            page.locator("#arm-model-head [data-measure]").click()
            capture(page, output, records, "measure", "#feature-measure")
            page.locator("#feature-measure").get_by_text("完成", exact=True).click()
        page.emulate_media(color_scheme="dark")
        expect(page.locator("body")).to_have_css("background-color", "rgb(16, 22, 34)")
        assert not errors, errors
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    out = parser.parse_args().output
    out.mkdir(parents=True, exist_ok=True)
    records = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            for width, height in [(375, 812), (1280, 800)]:
                for scheme in ["light", "dark"]:
                    pages(browser, out, records, {"width": width, "height": height}, scheme)
            workspace(browser, out, records)
        finally:
            browser.close()
    (out / "contrast.json").write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
    failed = [(name, row) for name, rows in records.items() for row in rows if row["ratio"] < row["limit"]]
    print(f"{len(records)} screenshots / {sum(map(len, records.values()))} computed contrast checks")
    for kind in ["text", "icon", "focus"]:
        ratios = [row["ratio"] for rows in records.values() for row in rows if row["kind"] == kind]
        print(f"{kind}: min {min(ratios):.2f}:1 ({len(ratios)} checks)")
    assert not failed, failed[:10]
