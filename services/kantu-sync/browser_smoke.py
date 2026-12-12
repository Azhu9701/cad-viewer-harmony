"""Optional browser acceptance test. Requires Python Playwright with Chromium installed."""

import os
import secrets
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from server import Server
from storage import Config, initialize, set_password


def ready(page):
    expect(page.locator("main")).not_to_have_attribute("inert", "")
    assert not page.locator("#status.error").count(), page.locator("#status").inner_text()


def click(page, label):
    page.get_by_role("button", name=label, exact=True).click()
    ready(page)


def width_ok(page):
    bounds = page.evaluate("[document.documentElement.scrollWidth, innerWidth]")
    assert bounds[0] <= bounds[1], bounds


def exercise(browser, base, password):
    errors = []
    pages = []
    for name, width, theme in (("owner", 1280, "light"), ("reviewer", 375, "dark")):
        page = browser.new_page(viewport={"width": width, "height": 820}, color_scheme=theme)
        page.set_default_timeout(4500)
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("requestfailed", lambda req: errors.append(req.failure))
        page.on("response", lambda res: errors.append(res.status) if res.status >= 500 else None)
        page.goto(base)
        username = page.get_by_label("用户名", exact=True)
        username.focus()
        page.keyboard.press("Tab")
        expect(page.get_by_label("密码", exact=True)).to_be_focused()
        username.fill(name)
        if name == "owner":
            page.get_by_label("密码", exact=True).fill("invalid")
            page.get_by_role("button", name="登录").click()
            expect(page.locator("#status")).to_have_text("用户名或密码错误")
            expect(username).to_have_value(name)
        page.get_by_label("密码", exact=True).fill(password)
        click(page, "登录")
        expect(page.get_by_text("还没有收到图纸")).to_be_visible()
        width_ok(page)
        pages.append(page)
    a, b = pages
    a.get_by_label("工作区名称").fill("精密装配夹具设计协同 · " + "长名称" * 24)
    click(a, "创建工作区")
    a.get_by_label("文件夹名称").fill("总装图")
    click(a, "建文件夹")
    name = "支撑座" * 18 + ".svg"
    data = b"<svg onload=alert(1)></svg>"
    a.get_by_label("选择新图纸").set_input_files({"name": name, "mimeType": "image/svg+xml", "buffer": data})
    click(a, "上传图纸")
    expect(a.locator("#filename")).to_contain_text("V1")
    expect(a.locator("#voice-review")).to_be_visible()
    a.get_by_label("选择新版本").set_input_files({"name": name, "mimeType": "image/svg+xml", "buffer": b"v2"})
    click(a, "提交新版本")
    expect(a.locator("#filename")).to_contain_text("V2")
    click(a, "恢复为新版")
    expect(a.locator("#filename")).to_contain_text("V3")
    a.get_by_label("新的批注").fill("<script>bad()</script>请复核")
    click(a, "发布批注")
    expect(a.locator("#comments script")).to_have_count(0)
    a.get_by_label("回复", exact=True).fill("已核对")
    click(a, "回复")
    click(a, "归档")
    a.get_by_text("只读分享", exact=True).click()
    a.get_by_label("分享口令").fill(password)
    a.get_by_label("允许下载").uncheck()
    a.get_by_label("公开本版批注与回复").check()
    click(a, "生成链接")
    link = a.locator("#share-url").input_value()
    assert link.startswith(base + "/s/")
    public = browser.new_page(viewport={"width": 375, "height": 820})
    public.goto(link)
    public.get_by_label("分享口令").fill(password)
    public.get_by_role("button", name="查看说明与授权批注").click()
    expect(public.locator("#result")).to_contain_text("请复核")
    expect(public.locator("#result script")).to_have_count(0)
    expect(public.get_by_role("button", name="下载图纸")).to_have_count(0)
    width_ok(public)
    public.close()
    click(a, "撤销")
    a.get_by_text("定向发放", exact=True).click()
    a.get_by_label("接收人用户名").fill("reviewer")
    click(a, "发放当前版")
    click(b, "刷新")
    click(b, "领取")
    with b.expect_download() as event:
        click(b, "下载")
    assert event.value.path().read_bytes() == data
    click(a, "回收")
    click(b, "刷新")
    expect(b.locator("#received")).to_contain_text("已撤销")
    click(a, "团队与审批")
    a.get_by_label("成员用户名", exact=True).fill("reviewer")
    a.get_by_label("成员角色").select_option("commenter")
    click(a, "添加或调整")
    a.get_by_label("消息内容").fill("审核这张图")
    click(a, "发送")
    with a.expect_download() as exported:
        click(a, "导出消息")
    assert "审核这张图" in exported.value.path().read_text(encoding="utf-8")
    click(a, "图纸")
    a.get_by_text("发起审批", exact=True).click()
    a.get_by_label("审批人用户名").fill("reviewer")
    click(a, "提交审批")
    click(b, "刷新")
    click(b, "团队与审批")
    expect(b.locator("#messages")).to_contain_text("审核这张图")
    b.once("dialog", lambda dialog: dialog.accept("尺寸核对通过"))
    click(b, "通过")
    click(a, "刷新")
    expect(a.locator("#approvals")).to_contain_text("尺寸核对通过")
    expect(a.locator("#stats")).to_contain_text("待审批")
    for page in pages:
        width_ok(page)
    if os.environ.get("KANTU_TEST_SNAPSHOTS") == "1":
        folder = Path(__file__).resolve().parent / ".test-browser"
        folder.mkdir(exist_ok=True)
        a.screenshot(path=folder / "desktop.png")
        b.screenshot(path=folder / "mobile.png")
    a.get_by_text("移交工作区", exact=True).click()
    a.get_by_label("接任成员用户名").fill("reviewer")
    a.once("dialog", lambda dialog: dialog.accept())
    click(a, "移交所有权")
    click(b, "刷新")
    expect(b.locator("#admin")).to_be_visible()
    click(b, "图纸")
    b.get_by_label("当前目录").select_option(index=1)
    expect(b.locator("#filename")).to_contain_text("V3")
    width_ok(b)
    click(b, "退出")
    expect(b.locator("#login")).to_be_visible()
    assert not errors, errors
    print("PASS browser: 2 sessions, 1280 light / 375 dark, share, versions, review, inbox, transfer")


def main():
    root = Path(__file__).resolve().parent
    with tempfile.TemporaryDirectory(prefix=".test-", dir=root) as temp:
        os.environ["TMPDIR"] = temp
        config = Config(Path(temp) / "browser.db", port=0)
        initialize(config)
        password = secrets.token_urlsafe(18)
        for name in ("owner", "reviewer"):
            set_password(config, name, password)
        with Server(config) as server:
            worker = threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True)
            worker.start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(headless=True)
                    try:
                        exercise(browser, f"http://127.0.0.1:{server.server_port}", password)
                    finally:
                        browser.close()
            finally:
                server.shutdown()
                worker.join(timeout=3)


if __name__ == "__main__":
    main()
