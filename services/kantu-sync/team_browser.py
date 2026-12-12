"""Chromium integration for live review, public PNG-only shares and interrupted transfers."""

import secrets
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from browser_smoke import click, ready, width_ok
from preview_browser import dxf
from test_sync import send_http
from test_voice import local_service


def session(browser, site, name, errors, width=1080):
    page = browser.new_page(viewport={"width": width, "height": 900}, color_scheme="dark" if width < 600 else "light")
    page.set_default_timeout(8000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(site.base)
    page.get_by_label("用户名", exact=True).fill(name)
    page.get_by_label("密码", exact=True).fill(site.password)
    click(page, "登录")
    expect(page.locator("#ksp-status")).to_contain_text("2 个图元")
    width_ok(page)
    return page


def live_checks(owner, editor, reader, site):
    click(owner, "加入同步审图")
    click(editor, "加入同步审图")
    click(reader, "加入同步审图")
    expect(owner.locator(".ks-live")).to_contain_text("3 人在线")
    click(owner, "放大预览")
    for page in (editor, reader):
        page.wait_for_function("() => KantuPreview.view().zoom > 1.3")
    click(reader, "自主看图")
    click(owner, "放大预览")
    editor.wait_for_function("() => KantuPreview.view().zoom > 1.8")
    assert reader.evaluate("KantuPreview.view().zoom") < 1.5
    click(owner, "激光笔")
    owner.locator("#ksp-canvas").click(position={"x": 90, "y": 80})
    expect(editor.locator(".ks-laser")).to_be_visible()
    expect(reader.locator(".ks-laser")).to_be_hidden()
    click(reader, "跟随主持人")
    reader.wait_for_function("() => KantuPreview.view().zoom > 1.8")
    owner.locator("#ksp-canvas").click(position={"x":225, "y":120})
    reader.wait_for_function("() => !document.querySelector('.ks-laser').hidden")
    reader.wait_for_function("() => parseFloat(document.querySelector('.ks-laser').style.left) > 25")
    def point_on_drawing(page):
        return page.evaluate("""() => {
          const frame = KantuPreview.view().frame;
          const dot = document.querySelector(".ks-laser").getBoundingClientRect();
          const c = document.querySelector("#ksp-canvas").getBoundingClientRect();
          return [((dot.x+dot.width/2-c.x)/c.width-.5)/frame[0],
                  ((dot.y+dot.height/2-c.y)/c.height-.5)/frame[1]];
        }""")
    a, b = point_on_drawing(owner), point_on_drawing(reader)
    assert max(abs(x-y) for x,y in zip(a,b)) < .015, (a,b)
    expect(editor.locator(".ks-laser")).to_be_hidden(timeout=4500)
    click(owner, "移交主持")
    expect(editor.locator(".ks-live")).to_contain_text("正在主持")
    expect(owner.locator(".ks-live")).to_contain_text("跟随主持人")
    click(editor, "适合窗口")
    owner.wait_for_function("() => KantuPreview.view().zoom === 1")
    reader.get_by_label("预览版本").select_option("1")
    expect(reader.locator("#ksp-status")).to_contain_text("1 个图元")
    expect(editor.locator(".ks-live")).to_contain_text("2 人在线")
    reader.get_by_role("button", name="加入同步审图").click()
    expect(reader.locator("#status")).to_contain_text("主持人正在查看 V2")
    reader.get_by_label("预览版本").select_option("2")
    expect(reader.locator("#ksp-status")).to_contain_text("2 个图元")
    click(reader, "加入同步审图")
    site.post(site.room + "/members/" + site.reviewer, "caller", {}, method="DELETE")
    expect(owner.locator(".ks-live")).to_contain_text("正在主持")
    expect(editor.locator("#ksp-screen")).to_be_hidden()
    click(owner, "结束审图")
    expect(reader.get_by_role("button", name="加入同步审图")).to_be_visible()
    width_ok(reader)
    print("PASS live: three browsers, following, independent view, laser timeout, version mismatch, host removal")


def share_checks(browser, owner, site, errors):
    owner.get_by_text("只读分享", exact=True).click()
    owner.get_by_label("仅分享当前画面").check()
    expect(owner.get_by_label("允许下载")).to_be_disabled()
    expect(owner.get_by_label("显示文件名")).not_to_be_checked()
    click(owner, "生成链接")
    link = owner.locator("#share-url").input_value()
    public = browser.new_page(viewport={"width": 375, "height": 820})
    public.on("pageerror", lambda error: errors.append(str(error)))
    requests = []
    public.on("request", lambda req: requests.append((req.url, req.headers.get("authorization"))))
    public.goto(link)
    expect(public.get_by_role("button", name="下载图纸")).to_have_count(0)
    with public.expect_response(link + "/open") as receipt:
        public.get_by_role("button", name="查看说明与授权批注").click()
    data = receipt.value.json()
    assert set(data) == {"preview", "version", "uses", "maxUses", "allowDownload"}
    assert data["allowDownload"] is False and data["version"] == 2
    expect(public.locator("#result canvas")).to_be_visible()
    assert public.locator("#result canvas").evaluate("""c => {
      const a = c.getContext("2d").getImageData(0,0,c.width,c.height).data;
      return a.some((v,i) => i%4===0 && v !== a[0]);
    }""")
    assert all(url.startswith(site.base) and "/v1/" not in url and not auth for url, auth in requests)
    width_ok(public)
    assert public.request.post(link + "/open", data={"download": True}).status == 403
    click(owner, "撤销")
    assert public.request.post(link + "/open", data={"download": False}).status == 410
    public.close()
    print("PASS restricted share: cross-session rendered raster, no file request or auth, original denied, revocation")


def transfer_checks(browser, site, owner, errors):
    content = secrets.token_bytes(2 * 1048576 + 131)
    selection = {"name": "resume.bin", "mimeType": "application/octet-stream", "buffer": content}
    attempts = []

    def interrupt(route):
        index = int(parse_qs(urlsplit(route.request.url).query)["index"][0])
        attempts.append(index)
        if index == 0 and attempts.count(0) == 1:
            assert route.fetch().status == 200
            route.abort()
        elif index == 1:
            route.abort()
        else:
            route.continue_()

    owner.route("**/chunks?*", interrupt)
    owner.get_by_label("选择新图纸").set_input_files(selection)
    owner.get_by_role("button", name="上传图纸").click()
    expect(owner.locator("#status")).to_contain_text("上传未完成", timeout=12000)
    assert attempts == [0,0,1,1,1], attempts
    progress = send_http(site, "GET", site.room + "/uploads", "caller")["items"]
    assert len(progress) == 1 and progress[0]["received"] == [0]
    resumed = session(browser, site, "caller", errors)
    expect(resumed.get_by_text("未完成 · resume.bin")).to_be_visible()
    indices, commits, ranges = [], [], []

    def observe(req):
        if "/chunks?" in req.url:
            indices.append(int(parse_qs(urlsplit(req.url).query)["index"][0]))
        if req.headers.get("range"):
            ranges.append(req.headers["range"])

    def lose_receipt(route):
        commits.append(True)
        if len(commits) == 1:
            assert route.fetch().status == 200
            route.abort()
        else:
            route.continue_()

    resumed.on("request", observe)
    resumed.route("**/uploads/*/complete", lose_receipt)
    resumed.get_by_label("选择新图纸").set_input_files(selection)
    click(resumed, "上传图纸")
    expect(resumed.locator("#filename")).to_contain_text("resume.bin")
    assert indices == [1,2] and len(commits) == 2, (indices, commits)
    with resumed.expect_download() as receipt:
        click(resumed, "下载")
    assert receipt.value.path().read_bytes() == content
    assert len(ranges) == 3, ranges
    objects = send_http(site, "GET", site.room + "/files", "caller")["items"]
    assert len([f for f in objects if f["name"] == "resume.bin"]) == 1
    print("PASS uploads: receipt loss, offline retry, second session skips first block, three verified ranges")


def manage(owner, reader):
    click(owner, "团队与审批")
    owner.get_by_text("编辑项目状态", exact=True).click()
    owner.get_by_label("项目状态", exact=True).select_option("paused")
    owner.get_by_label("项目说明", exact=True).fill("复核孔径")
    click(owner, "更新项目")
    reader.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(reader.get_by_text("项目有新动态，点击刷新", exact=True)).to_be_visible()
    click(reader, "团队与审批")
    expect(reader.locator("#team .ks-project").first).to_contain_text("已暂停")
    expect(reader.get_by_text("编辑项目状态")).to_have_count(0)
    click(owner, "图纸")
    owner.get_by_label("新的批注").fill("请核对 R3")
    click(owner, "发布批注")
    reader.get_by_text("跨图纸批注", exact=True).click()
    click(reader, "查找批注")
    expect(reader.get_by_text("请核对 R3", exact=True)).to_be_visible()
    click(reader, "定位图纸")
    expect(reader.locator("#filename")).to_contain_text("00.dxf")
    print("PASS team: cross-device sync, owner project edit, viewer comment search and navigation")


if __name__ == "__main__":
    with local_service() as site, sync_playwright() as playwright:
        site.post(site.room + "/members", "caller", {"username": "reviewer", "role": "editor"})
        drawing = site.post(site.room + "/files?name=00.dxf", "caller", dxf().encode())
        site.post("/v1/files/" + drawing["id"] + "/versions?baseVersion=1", "caller", dxf(True).encode())
        browser = playwright.chromium.launch(headless=True)
        try:
            errors = []
            owner = session(browser, site, "caller", errors)
            editor = session(browser, site, "reviewer", errors)
            reader = session(browser, site, "observer", errors, 375)
            live_checks(owner, editor, reader, site)
            share_checks(browser, owner, site, errors)
            manage(owner, reader)
            transfer_checks(browser, site, owner, errors)
            assert not errors, errors
        finally:
            browser.close()
