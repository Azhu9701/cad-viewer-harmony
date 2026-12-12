# SPDX-License-Identifier: GPL-3.0-or-later
"""Real browser + isolated loopback Kantu server. No account, token or drawing is logged."""
import argparse
import json
from pathlib import Path
import re
import secrets
import sys
import tempfile
import threading
from contextlib import contextmanager

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BUNDLE = ROOT / "entry/src/main/resources/rawfile/viewer/linked/studio"
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / "services/kantu-sync"))
from server import Server  # noqa: E402
from storage import Config, initialize, set_password  # noqa: E402


@contextmanager
def service():
    with tempfile.TemporaryDirectory(prefix="kantu-client-") as tmp:
        fixture = Path(tmp) / "viewer.html"
        fixture.write_text("<!DOCTYPE html><html lang=zh><meta charset=utf-8><body></body></html>", encoding="utf-8")
        cfg = Config(Path(tmp) / "data.db", port=0, allow_origins=("null",))
        initialize(cfg)
        accounts = {k: secrets.token_hex(16) for k in ("alice", "bob", "eve")}
        for name, password in accounts.items():
            set_password(cfg, name, password)
        with Server(cfg) as server:
            thread = threading.Thread(target=server.serve_forever, args=(0.05,), daemon=True)
            thread.start()
            try:
                yield "http://127.0.0.1:" + str(server.server_port), accounts, fixture.as_uri()
            finally:
                server.shutdown()
                thread.join(3)


def drawing(x):
    return "0\nSECTION\n2\nENTITIES\n0\nLINE\n8\n0\n10\n0\n20\n0\n11\n%d\n21\n20\n0\nENDSEC\n0\nEOF\n" % x


class Client:
    def __init__(self, browser, base, users, width=375, dark=False):
        self.base, self.users = base, users
        self.errors = []
        self.calls = []
        self.context = browser.new_context(viewport={"width": width, "height": 740}, has_touch=True)
        self.p = p = self.context.new_page()
        p.set_default_timeout(5500)
        p.on("pageerror", lambda e: self.errors.append(e.name))
        p.on("request", lambda req: self.calls.append(req.method) if req.url.startswith(("http:", "https:")) else None)
        # File origin is local to this temporary profile, as in an offline ArkWeb page.
        p.goto(fixture_uri)
        self.dark = dark
        self.install()

    def install(self):
        p, dark = self.p, self.dark
        colors = "--bg:#141828;--panel:#22283b;--line:#485168;--text:#fff;--muted:#bbc2d8;--accent:#aac6ff;--selected:#303c53" if dark else (
            "--bg:#f5f7fa;--panel:white;--line:#d0d8eb;--text:#152036;--muted:#586577;--accent:#2054ed;--selected:#e9efff")
        p.add_style_tag(content=":root {--primary:#2054ed;--on-primary:white;" + colors + "} body{font:16px system-ui;background:var(--bg)}")
        for name in ("studio.css", "drawing.css", "cloud.css"):
            if (BUNDLE / name).is_file():
                p.add_style_tag(path=BUNDLE / name)
        for name in ("files.js", "studio.js", "dxf.js", "drawing.js", "plot.js", "qr.js", "cloud-transfer.js", "cloud.js"):
            p.add_script_tag(url=(BUNDLE / name).as_uri())

    @property
    def box(self):
        return self.p.locator("dialog.kc-panel[open]").last

    def open(self, x=None, name="支架.dxf"):
        self.p.evaluate("([data,name]) => { KantuUI.closeAll(); KantuCloud.open(data ? {name,bytes:new TextEncoder().encode(data)} : undefined) }",
                        [drawing(x) if x else None, name])
        self.see("项目协作")

    def see(self, text):
        expect(self.box).to_contain_text(text)

    def click(self, text):
        button = self.box.get_by_role("button", name=re.compile("^" + re.escape(text) + "(?:$| )"))
        button.first.click()

    def fill(self, label, value):
        self.box.get_by_label(label, exact=True).fill(value)

    def login(self, user):
        self.click("连接团队服务")
        self.fill("服务地址", self.base)
        self.fill("账号", user)
        self.fill("密码", self.users[user])
        self.click("连接并登录")
        self.see("已创建")

    def visit(self):
        self.click("团队项目")
        self.click("结构设计")
        self.see("根目录")

    def upload(self, revision=False):
        self.click("提交新版本" if revision else "上传新文件")
        self.click("使用当前内容")
        self.click("确认提交" if revision else "确认上传")

    def no_overflow(self):
        assert self.box.evaluate("d => [d, d.querySelector('.kt-body')].every(el => el.scrollWidth <= el.clientWidth + 1)")

    def verify_editor(self, x):
        self.p.wait_for_function("x => window.KantuDrawing?.getDocument()?.entities?.[0]?.points?.[1]?.[0] === x", arg=x)
        assert self.p.evaluate("() => new TextDecoder().decode(KantuFiles.current().bytes)") == drawing(x)
        self.p.evaluate("() => KantuDrawing.close()")


def run(browser, base, users, shots):
    a = Client(browser, base, users, width=340)
    b = Client(browser, base, users, width=820, dark=True)
    a.open(10)
    a.click("保存当前图纸到本机")
    a.see("已存入本机离线档")
    a.context.set_offline(True)
    a.p.reload()
    a.install()
    a.open()
    a.click("本机离线档")
    a.see("支架.dxf")
    a.no_overflow()
    a.click("打开图纸")
    a.verify_editor(10)
    a.context.set_offline(False)
    a.open(11)
    a.click("连接团队服务")
    a.fill("服务地址", "http://test.invalid")
    a.click("连接并登录")
    a.see("仅本机回环地址允许 HTTP")
    a.fill("服务地址", "https://account@example.invalid")
    a.click("连接并登录")
    a.see("去掉账号")
    assert not a.calls
    print("PASS 本机保存重开、拒绝非回环明文与嵌入身份地址、连接前零请求", flush=True)
    a.open(11)
    a.login("alice")
    a.fill("项目名称", "结构设计")
    a.click("创建项目")
    a.click("结构设计")
    a.click("上传新文件")
    a.click("使用当前内容")
    a.click("确认上传")
    a.see("已同步 支架.dxf · V1")
    a.no_overflow()
    if shots:
        a.p.screenshot(path=shots / "project-phone.png")
    a.click("支架.dxf")
    a.click("打开图纸")
    a.verify_editor(11)
    print("PASS 编辑内容优先、上传并在真实二维编辑器逐字节重开", flush=True)
    a.open(12)
    a.visit()
    a.click("支架.dxf")
    a.context.set_offline(True)
    a.upload(True)
    a.see("原稿已保存在团队草稿中")
    a.open()
    a.click("团队草稿")
    a.see("基于 V1")
    if shots:
        a.p.screenshot(path=shots / "draft.png")
    a.context.set_offline(False)
    a.open()
    a.click("退出登录")
    a.see("连接团队服务")
    a.login("eve")
    a.see("还没有项目")
    expect(a.box).not_to_contain_text("结构设计")
    a.click("团队草稿")
    a.see("没有待同步的草稿")
    expect(a.box).not_to_contain_text("支架.dxf")
    a.open()
    a.click("退出登录")
    a.see("连接团队服务")
    a.login("alice")
    a.click("团队草稿")
    a.click("重新同步")
    a.see("没有待同步的草稿")
    a.open()
    a.visit()
    a.click("支架.dxf")
    a.see("V2")
    a.click("打开图纸")
    a.verify_editor(12)
    print("PASS 断网保留待同步字节、同浏览器换账号隔离、重登录同步 V2", flush=True)
    a.open()
    a.visit()
    a.click("管理成员")

    def change_role(value):
        a.fill("已有账号", "bob")
        a.box.get_by_label("项目权限").select_option(value)
        a.click("添加或修改成员")
        a.click("确认设置")
        a.see("bob")

    change_role("editor")
    b.open(14)
    b.login("bob")
    b.click("结构设计")
    b.click("支架.dxf")
    b.see("V2")
    b.no_overflow()
    if shots:
        b.p.screenshot(path=shots / "project-wide-dark.png")
    change_role("viewer")
    b.upload(True)
    b.see("没有操作权限")
    b.open()
    b.visit()
    b.click("支架.dxf")
    expect(b.box).not_to_contain_text("提交新版本")
    expect(b.box).not_to_contain_text("安全分享")
    b.open()
    b.click("团队草稿")
    b.see("基于 V2")
    change_role("editor")
    a.open(13)
    a.visit()
    a.click("支架.dxf")
    a.upload(True)
    a.see("已同步 支架.dxf · V3")
    b.click("重新同步")
    b.see("线上已更新至 V3")
    b.click("打开线上最新版本")
    b.verify_editor(13)
    b.open()
    b.click("团队草稿")
    b.click("打开图纸")
    b.verify_editor(14)
    print("PASS 撤权后服务拒绝上传、角色隐藏、409 不覆盖且双版本可读", flush=True)
    a.click("版本记录")
    a.click("恢复此版")
    a.click("确认恢复")
    a.see("已恢复为 V4")
    a.click("打开图纸")
    a.verify_editor(12)
    print("PASS 版本回滚生成 V4 并重新读取 V2 原始内容", flush=True)
    a.open()
    a.visit()
    a.click("支架.dxf")
    a.click("图纸评论")
    a.fill("评论内容", "<em>检查圆角</em>")
    a.click("发表评论")
    a.see("<em>检查圆角</em>")
    assert a.box.locator("em").count() == 0
    a.fill("回复 alice", "复核完成")
    a.click("回复")
    a.see("复核完成")
    a.click("归档")
    a.see("已归档")
    a.click("重新打开")
    a.click("返回")
    a.click("安全分享")
    phrase = secrets.token_hex(8)
    a.fill("访问口令（可选，4 至 128 个字符）", phrase)
    a.fill("访问次数（0 不限）", "2")
    a.click("创建分享链接")
    a.see("分享链接已生成")
    address = a.box.locator("input").input_value()
    assert address.startswith(base + "/s/")
    assert b.context.request.post(address + "/open",data={"password":"wrong","download":False}).status == 403
    private = b.context.request.post(address + "/open",data={"password":phrase,"download":False})
    assert private.ok and private.json()["allowDownload"] is False
    assert b.context.request.post(address + "/open",data={"password":phrase,"download":True}).status == 403
    a.click("返回")
    a.click("撤销链接")
    a.click("确认撤销")
    a.see("已撤销")
    assert b.context.request.post(address + "/open",data={"password":phrase,"download":False}).status == 410
    a.click("返回")
    a.click("发起审批")
    a.fill("审批人账号", "bob")
    a.fill("审批说明", "复核尺寸")
    a.click("提交审批")
    a.see("待审批")
    b.open()
    b.visit()
    b.click("审批记录")
    b.see("复核尺寸")
    b.fill("处理意见", "确认尺寸")
    b.click("通过")
    b.click("确认通过")
    b.see("已通过")
    a.click("刷新")
    a.see("确认尺寸")
    a.click("返回")
    a.click("定向发放")
    a.fill("收件账号", "eve")
    a.click("发放图纸")
    a.click("确认发放")
    a.see("待领取")
    e = Client(browser,base,users)
    e.open()
    e.login("eve")
    e.click("收件箱")
    e.click("领取")
    e.click("打开收件")
    e.verify_editor(12)
    e.open()
    e.click("团队项目")
    e.click("收件箱")
    e.see("已领取")
    a.click("刷新")
    a.see("已领取")
    a.click("回收")
    a.click("确认回收")
    a.see("已回收")
    e.click("打开收件")
    e.see("发放已过期或已被收回")
    e.click("刷新")
    e.see("已回收")
    expect(e.box).not_to_contain_text("打开收件")
    assert not e.errors, e.errors
    print("PASS 批注安全展示、回复归档、限权分享与撤销、审批、跨项目收件与回收", flush=True)
    # Drop a successful server response. Reload the page, losing all in-memory state.
    a.open(15)
    a.visit()
    a.click("支架.dxf")
    a.see("V4")
    before = []

    def lose_response(route):
        response = route.fetch()
        before.append(response.status)
        route.abort()

    a.p.route(re.compile(r"/v1/files/[a-f0-9]+/versions[?]baseVersion=4$"), lose_response, times=1)
    a.upload(True)
    a.see("原稿已保存在团队草稿中")
    assert before == [200]
    a.p.reload()
    a.install()
    a.open()
    a.see("连接团队服务")
    assert a.p.evaluate("() => localStorage.length === 0 && sessionStorage.length === 0")
    a.login("alice")
    a.click("团队草稿")
    a.click("重新同步")
    a.see("没有待同步的草稿")
    a.open()
    a.visit()
    a.click("支架.dxf")
    a.see("V5")
    a.click("版本记录")
    a.see("V1")
    expect(a.box.locator(".kc-item")).to_have_count(5)
    expect(a.box).not_to_contain_text("V6")
    a.click("返回")
    a.click("打开图纸")
    a.verify_editor(15)
    print("PASS 网络丢失响应后重载，账号令牌未落盘，相同请求重试无重复版本", flush=True)
    a.open()
    a.visit()
    a.click("项目消息")
    a.fill("消息内容", "未提交的测试内容")
    a.p.evaluate("KantuStudio.back()")
    a.see("放弃未发送的文字")
    a.click("取消")
    expect(a.box.get_by_label("消息内容")).to_have_value("未提交的测试内容")
    a.click("发送消息")
    a.see("未提交的测试内容")
    a.click("返回")
    a.click("项目动态")
    a.see("个版本")
    a.no_overflow()
    print("PASS 返回保留未发送消息、发送消息和项目动态", flush=True)
    a.click("返回")
    a.click("新建文件夹")
    a.fill("文件夹名称", "零件库")
    a.click("创建")
    a.click("零件库")
    a.see("此目录还没有文件")
    a.click("上级目录")
    a.see("支架.dxf")
    # Archive keeps version access, shares and targeted deliveries intact.
    b.open(16)
    b.visit()
    b.click("支架.dxf")
    b.see("V5")
    a.click("支架.dxf")
    a.click("安全分享")
    a.fill("访问次数（0 不限）", "0")
    a.box.get_by_label("允许下载原文件").check()
    a.click("创建分享链接")
    a.see("分享链接已生成")
    archive_link = a.box.locator("input").input_value()
    assert archive_link.startswith(base + "/s/")
    a.click("返回")
    a.click("返回")
    a.click("定向发放")
    a.fill("收件账号", "eve")
    a.click("发放图纸")
    a.click("确认发放")
    a.see("待领取")
    a.click("返回")
    a.click("归档文件")
    a.see("不会撤销分享或回收已发放的图纸")
    a.click("确认归档")
    a.see("已有分享和发放仍按原授权生效")
    expect(a.box).not_to_contain_text("支架.dxf")
    a.click("项目动态")
    a.see("1 个文件（已归档 1）")
    a.click("返回")
    a.click("已归档文件")
    a.see("根目录 · V5 · alice")
    a.click("支架.dxf")
    a.see("已归档 · alice")
    a.no_overflow()
    expect(a.box.get_by_role("button", name=re.compile("^提交新版本"))).to_have_count(0)
    if shots:
        a.p.screenshot(path=shots / "archive-phone.png")
    a.click("版本记录")
    a.see("V1")
    expect(a.box.get_by_role("button", name="恢复此版")).to_have_count(0)
    a.click("返回")
    b.upload(True)
    b.see("文件已归档")
    b.see("原稿已保存在团队草稿中")
    b.open()
    b.click("团队草稿")
    b.see("基于 V5")
    response = e.context.request.get(archive_link)
    assert response.ok and response.body() == drawing(15).encode()
    e.open()
    e.click("团队项目")
    e.click("收件箱")
    e.click("领取")
    e.click("打开收件")
    e.verify_editor(15)
    a.click("安全分享")
    a.click("撤销链接")
    a.click("确认撤销")
    a.see("安全分享")
    expect(a.box.get_by_role("button", name="撤销链接")).to_have_count(0)
    assert e.context.request.get(archive_link).status == 410
    a.click("返回")
    a.click("定向发放")
    a.click("回收")
    a.click("确认回收")
    a.see("定向发放")
    expect(a.box.get_by_role("button", name="回收", exact=True)).to_have_count(0)
    a.click("返回")
    a.click("取消归档")
    a.click("确认取消归档")
    a.see("已取消归档，文件已回到原目录")
    a.see("项目中没有已归档文件")
    a.click("返回")
    a.click("项目动态")
    a.see("1 个文件（已归档 0）")
    a.click("返回")
    a.see("支架.dxf")
    a.click("支架.dxf")
    a.see("V5")
    a.see("提交新版本")
    a.click("返回")
    b.box.locator(".kc-item").filter(has_text="基于 V5").get_by_role("button", name="重新同步").click()
    expect(b.box).not_to_contain_text("基于 V5")
    a.click("刷新")
    a.see("V6")
    a.click("支架.dxf")
    a.click("打开图纸")
    a.verify_editor(16)
    a.open()
    a.visit()
    print("PASS 文件归档后链接和发放持续有效、旧页面提交被拒并保留草稿、显式撤销、取消归档后重新同步", flush=True)
    a.click("管理成员")
    a.click("转交所有权")
    a.click("确认转交")
    a.click("结构设计")
    a.see("我的权限 · 编辑")
    expect(a.box).not_to_contain_text("管理成员")
    b.open()
    b.visit()
    b.see("我的权限 · 所有者")
    b.click("管理成员")
    b.see("alice")
    print("PASS 目录导航、所有权转交和原所有者降级", flush=True)
    assert not a.errors and not b.errors, (a.errors, b.errors)
    return {"status": "passed", "engine": "Playwright Chromium", "origin": "file",
            "viewport": ["340x740", "820x740 dark"], "synthetic_accounts": 3, "page_errors": 0,
            "checks": ["local_reopen", "no_implicit_fetch", "https_or_loopback", "editor_roundtrip",
                       "draft_offline", "account_isolation", "forbidden_after_demotion", "stale_version_409",
                       "restore_as_new_version", "comment_reply_archive", "share_password_no_download_revoke",
                       "approval_event", "distribution_recall", "retry_after_lost_response", "back_guard", "messages_dashboard",
                       "folder_navigation", "ownership_transfer", "file_archive_and_restore",
                       "active_shares_and_deliveries_survive_archive", "archived_upload_draft_retry", "archive_dashboard"]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", type=Path, help="Optional local folder for synthetic screenshots and results")
    output = parser.parse_args().evidence
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with service() as (base, users, fixture_uri), sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            summary = run(browser, base, users, output)
            if output:
                (output / "results.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
            print(json.dumps(summary, ensure_ascii=False))
        finally:
            browser.close()
