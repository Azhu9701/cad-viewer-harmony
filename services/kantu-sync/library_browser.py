"""Browser acceptance for local QR, ZIP, full restore, favorites and private contacts."""

import zipfile

from playwright.sync_api import expect, sync_playwright

from browser_smoke import click, ready, width_ok
from preview_browser import dxf
from test_voice import local_service


def run(browser, site):
    issues, requests = [], []

    def login(name, width):
        page = browser.new_page(viewport={"width":width, "height":880})
        page.set_default_timeout(8000)
        page.on("pageerror", lambda e: issues.append(str(e)))
        page.on("request", lambda r: requests.append(r.url))
        page.goto(site.base)
        page.get_by_label("用户名", exact=True).fill(name)
        page.get_by_label("密码", exact=True).fill(site.password)
        click(page, "登录")
        return page

    owner = login("caller", 1080)
    owner.get_by_label("文件夹名称").fill("采购图")
    click(owner, "建文件夹")
    contents = dxf(True).encode()
    owner.get_by_label("选择新图纸").set_input_files({"name":"part.dxf", "mimeType":"text/plain", "buffer":contents})
    click(owner, "上传图纸")
    expect(owner.locator("#ksp-status")).to_contain_text("2 个图元")
    click(owner, "收藏图纸")
    owner.get_by_text("最近打开、收藏和联系人").click()
    owner.get_by_label("联系人账号").fill("reviewer")
    owner.get_by_label("私人备注").fill("私人联系人备注")
    click(owner, "保存联系人")
    expect(owner.get_by_text("私人联系人备注", exact=True)).to_be_visible()
    expect(owner.get_by_role("button",name="打开所在目录").first).to_be_visible()
    owner.get_by_text("最近打开、收藏和联系人").click()
    owner.get_by_text("只读分享",exact=True).click()
    click(owner, "生成链接")
    original = owner.locator("#share-url").input_value()
    click(owner, "显示二维码")
    expect(owner.get_by_label("分享二维码")).to_be_visible()
    assert owner.locator(".ks-qr").evaluate("c => c.width === 390 && c.height === 390")
    assert owner.request.get(original).body() == contents
    viewer = login("reviewer", 375)
    viewer.get_by_label("当前目录").select_option(label="根目录 / 采购图")
    ready(viewer)
    expect(viewer.locator("#filename")).to_contain_text("part.dxf")
    expect(viewer.get_by_role("button",name="回收当前文件夹")).to_have_count(0)
    viewer.get_by_label("勾选 part.dxf").check()
    for label in ("打包勾选图纸", "打包当前目录"):
        with viewer.expect_download() as received:
            click(viewer,label)
        with zipfile.ZipFile(received.value.path()) as archive:
            assert archive.read("采购图/part.dxf") == contents and archive.testzip() is None
    viewer.get_by_text("最近打开、收藏和联系人").click()
    expect(viewer.get_by_label("联系人账号")).to_be_visible()
    expect(viewer.get_by_text("私人联系人备注")).to_have_count(0)
    width_ok(viewer)
    owner.once("dialog", lambda dialog: dialog.accept())
    click(owner,"回收当前文件夹")
    assert owner.request.get(original).status == 410
    owner.get_by_text("回收站",exact=True).click()
    expect(owner.get_by_text("1 个目录 · 1 张图纸")).to_be_visible()
    click(owner,"原位还原整批")
    expect(owner.locator("#filename")).to_contain_text("part.dxf")
    expect(owner.get_by_role("button",name="取消收藏")).to_be_visible()
    assert owner.request.get(original).status == 410
    click(owner,"生成链接")
    fresh = owner.locator("#share-url").input_value()
    assert fresh != original and owner.request.get(fresh).body() == contents
    owner.get_by_text("最近打开、收藏和联系人").click()
    expect(owner.get_by_role("button",name="移除联系人")).to_be_visible()
    click(owner,"移除联系人")
    assert all(url.startswith(site.base + "/") for url in requests)
    assert not issues, issues
    print("PASS library: private contacts, favorites, local QR, viewer ZIP, trash and reauthorization")


if __name__ == "__main__":
    with local_service() as site, sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            run(browser, site)
        finally:
            browser.close()
