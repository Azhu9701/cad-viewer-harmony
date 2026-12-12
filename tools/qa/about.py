"""Exercise the real embedded viewing page offline. No links or real payment images are opened."""
import argparse, json
from pathlib import Path
from urllib.parse import unquote, urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
VIEWER = ROOT / "entry/src/main/resources/rawfile/viewer"
VERSION=json.loads((ROOT/"AppScope/app.json5").read_text())["app"]["versionName"]
PROFILE = "https://github.com/Azhu9701"
REPOS = {
    "github": "https://github.com/Azhu9701/cad-viewer-harmony",
    "gitee": "https://gitee.com/chentai_admin/cad-viewer-harmony",
    "gitcode": "https://gitcode.com/gcw_javqMRzf/cad-viewer-harmony",
}


def check(browser, width, height, theme, large, out):
    page = browser.new_page(viewport={"width":width,"height":height}, color_scheme=theme, has_touch=True,
                            reduced_motion="reduce" if large else "no-preference")
    page.set_default_timeout(5000)
    errors, preloads, outside = [], [], []
    page.on("pageerror", lambda err: errors.append(str(err)))
    def serve(request):
        parsed = urlparse(request.request.url)
        if parsed.netloc != "cadviewer.local":
            outside.append(parsed.netloc)
            return request.abort()
        file = (VIEWER / unquote(parsed.path.lstrip("/"))).resolve()
        if not file.is_relative_to(VIEWER):
            return request.abort()
        if "/positions/" in parsed.path:
            preloads.append(file.name)
        if file.name == "wechat.png":
            # The app icon is an offline fixture and never becomes a payment asset.
            if large:
                return request.fulfill(status=404)
            if not file.is_file():
                file = VIEWER / "linked/about/kantu.png"
        return request.fulfill(path=file) if file.is_file() else request.fulfill(status=404)
    page.route("**/*",serve)
    page.add_init_script("""
      window.aboutLog = [];
      window.Harmony = {
        aboutVisible(b) { aboutLog.push(b);return __ABOUT_VERSION__; },
        aboutAction(id,action) { aboutLog.push([id, action]); }
      };
    """.replace("__ABOUT_VERSION__",json.dumps(VERSION)))
    label = f"{width}-{theme}-{130 if large else 100}"
    def frame(i):
        page.wait_for_function("""i=>{const el=document.getElementById('ka-robot');return el.complete &&
          el.naturalWidth>0 && el.currentSrc.endsWith(`position-${String(i).padStart(2,"0")}.webp`) &&
          +document.getElementById('ka-level').value===i;}""",arg=i)
        return page.locator(".ka-marks circle").evaluate_all("els=>els.map(el=>el.getAttribute('cx'))")
    def action(name):
        page.locator(f"[data-ka-action={name}]").click()
        req=page.evaluate("aboutLog.at(-1)")
        assert req[1]==name,req
        return req[0]
    def back():
        page.evaluate("KantuAbout.back()")
        page.locator("#ka-detail").wait_for(state="hidden")
    def open_panel(name):
        page.locator(f"[data-ka-panel={name}]").click()
        page.locator(f"[data-ka-kind={name}]").wait_for(state="visible")
    try:
        page.goto("https://cadviewer.local/index.html")
        page.wait_for_function("window.KantuAbout && window.KantuPrefs")
        page.locator("#reading-open").click()
        if large:
            page.locator('[data-pref=font][data-value="130"]').click()
        before = page.evaluate("localStorage.getItem('kantu.reading.v1')")
        assert not preloads, preloads
        page.locator("#reading-about").click()
        assert page.locator("#ka-version").inner_text()=="v"+VERSION
        assert page.locator(".ka-handle").inner_text()=="Azhu9701"
        assert page.locator("#kantu-about .engineering-entry-row").count()==0
        assert page.locator(".ka-nav").bounding_box()["height"]<=76
        assert page.locator("#reading-settings [data-engineering-slot] button").count()==1
        initial = frame(24)
        assert len(initial)==2
        page.wait_for_function("document.querySelector('#ka-robot').complete")
        assert page.evaluate("""() => {
          const sc = document.querySelector('.ka-scroll');
          const fields=[...document.querySelectorAll('#kantu-about button, .ka-actions span, .ka-scrub input')].filter(e=>e.offsetWidth);
          return sc.scrollWidth<=sc.clientWidth+1 && fields.every(e=>e.scrollWidth<=e.clientWidth+1) &&
            [...document.querySelectorAll('#kantu-about button')].filter(e=>e.offsetWidth).every(e=>e.offsetHeight>=44);
        }""")
        page.screenshot(path=out / f"{label}.png")
        page.locator('[data-ka-end="0"]').tap(); assert frame(0)!=initial
        slider = page.locator("#ka-level");slider.focus(); page.keyboard.press("Home");frame(0)
        marks=[]
        for i in range(1,25):
            page.keyboard.press("ArrowRight");marks.append(tuple(frame(i)))
        assert len(set(marks))==24 and tuple(initial)==marks[-1]
        box = slider.bounding_box(); x,y=box["x"],box["y"]+box["height"]/2
        page.mouse.move(x+box["width"]-11,y);page.mouse.down();page.mouse.move(x+box["width"]/2,y,steps=12);page.mouse.up()
        frame(12); assert slider.get_attribute("aria-valuetext")=="拆解 50%"
        open_panel("author"); assert page.locator(".ka-address").inner_text()==PROFILE
        old=action("profile"); back(); open_panel("author");new=action("copy")
        page.evaluate("id=>KantuAbout.result(id,'stale')",old)
        assert page.locator("#ka-status").text_content()==""
        page.evaluate("id=>KantuAbout.result(id,'已复制主页地址')",new)
        assert "已复制" in page.locator("#ka-status").inner_text()
        page.keyboard.press("Escape");page.locator("#ka-detail").wait_for(state="hidden");frame(12)
        open_panel("project")
        assert page.locator(".ka-repos button:enabled").count() == len(REPOS)
        assert page.locator(".ka-repos").evaluate("node => node.scrollWidth <= node.clientWidth + 1")
        for name in REPOS:
            request_id = action(name)
            page.evaluate("id => KantuAbout.result(id, '')", request_id)
        # Exercise stand-alone browsers without contacting any external site.
        page.evaluate("""() => {
            window.savedBridge = window.Harmony;
            window.Harmony = undefined;
            window.openedLinks = [];
            window.open = (...args) => openedLinks.push(args);
        }""")
        for name in REPOS:
            page.locator(f".ka-repos [data-ka-action={name}]").click()
        back()
        open_panel("author")
        page.locator('[data-ka-action=profile]').click()
        assert page.evaluate("openedLinks") == [
            [url, "_blank", "noopener,noreferrer"] for url in [*REPOS.values(), PROFILE]
        ]
        page.evaluate("window.Harmony = window.savedBridge")
        back()
        frame(12)
        open_panel("support")
        if large:
            page.wait_for_function("document.querySelector('#ka-status').textContent.includes('无法显示')")
            assert page.locator("#ka-wechat").is_hidden() and page.locator("[data-ka-action=save]").is_disabled()
        else:
            page.locator("#ka-wechat").wait_for(state="visible")
            for outcome in ["已取消保存", "保存失败，请重试", "已保存到相册"]:
                n = action("save"); assert page.locator("[data-ka-action=save]").is_disabled()
                page.evaluate("([id,msg])=>KantuAbout.result(id,msg)",[n,outcome])
                assert page.locator("#ka-status").text_content()==outcome
        back();frame(12);back()
        page.wait_for_function("aboutLog.at(-1)===false")
        assert page.locator("#reading-settings").is_visible()
        assert page.locator("#reading-settings [data-engineering-slot] button").is_visible()
        assert page.evaluate("localStorage.getItem('kantu.reading.v1')")==before
        assert not errors and not outside,(errors,outside)
        assert len(set(preloads))==25
        print("pass", label,flush=True)
    except Exception:
        print("errors",errors,"escaped",outside,flush=True)
        page.screenshot(path=out/f"failure-{label}.png")
        raise
    finally:
        page.close()


if __name__=="__main__":
    opts=argparse.ArgumentParser();opts.add_argument("--output",required=True,type=Path);args=opts.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        chrome=Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
        browser=pw.chromium.launch(headless=True, args=["--enable-unsafe-swiftshader"],**({"executable_path":str(chrome)} if chrome.is_file() else {}))
        for size in [(390,844),(884,1104),(920,680)]:
            for theme in ["light","dark"]:
                for large in [False,True]:
                    check(browser,*size,theme,large,args.output)
        browser.close()
