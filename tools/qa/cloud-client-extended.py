# SPDX-License-Identifier: GPL-3.0-or-later
"""Two isolated browsers, one temporary local server, only generated files."""
import argparse
import base64
import importlib.util
import io
import json
from pathlib import Path
import re
import sys
import zipfile

from PIL import Image
from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("clients", Path(__file__).with_name("cloud-client.py"))
clients = importlib.util.module_from_spec(spec)
spec.loader.exec_module(clients)


def choose(client, content, name="机架.bin"):
    with client.p.expect_file_chooser() as picker:
        client.click("选择原件")
    picker.value.set_files({"name": name, "mimeType": "application/octet-stream", "buffer": content})
    client.see(name)


def restart(client, user):
    client.p.reload()
    client.install()
    client.open()
    client.login(user)
    client.click("结构设计")
    client.see("根目录")


def transfer(client, folder):
    a = client
    source = bytes(range(256)) * 8192 + b"last-part"
    block = 1024 * 1024
    calls, repeats, segments = [], [], []
    chunk = re.compile(r"/v1/uploads/[a-f0-9]+/chunks[?]index=(\d+)")
    download = re.compile(r"/v1/files/[a-f0-9]+/download[?]version=1$")

    def interrupt(route):
        if route.request.method != "POST":
            return route.continue_()
        n = int(chunk.search(route.request.url)[1])
        calls.append(n)
        if n == 1:
            return route.abort()
        return route.continue_()

    a.p.route(chunk, interrupt)
    a.click("分块上传")
    choose(a, source)
    a.click("确认分块上传")
    a.see("无法连接团队服务")
    assert calls == [0, 1, 1, 1], calls
    a.p.unroute(chunk, interrupt)
    restart(a, "bob")
    a.click("断点传输")
    a.see("暂无待传文件")
    restart(a, "alice")
    a.click("断点传输")
    a.see("待上传 · 1.0 MiB")
    a.no_overflow()
    if folder:
        a.p.screenshot(path=folder / "pending.png")
    a.click("继续上传")
    choose(a, source[:-1] + b"Z")
    a.click("确认续传")
    a.see("文件摘要不同")

    def log(req):
        if req.method == "POST" and (match := chunk.search(req.url)):
            repeats.append(int(match[1]))

    a.p.on("request", log)
    choose(a, source)
    a.click("确认续传")
    a.see("已核验并提交 机架.bin · V1")
    assert repeats == [1, 2], repeats
    a.p.remove_listener("request", log)
    print("PASS 按账号隔离，断网后重新登录去重续传，拒绝等长不同内容", flush=True)
    a.click("返回")
    a.click("刷新")
    a.click("机架.bin")

    def corrupt(route):
        header = route.request.headers.get("range")
        if not header:
            return route.continue_()
        segments.append(header)
        if len(segments) == 2:
            response = route.fetch()
            headers = {**response.headers, "x-chunk-sha256": "0" * 64}
            return route.fulfill(response=response, headers=headers)
        return route.continue_()

    a.p.route(download, corrupt)
    a.click("断点下载")
    a.click("下载并另存")
    a.see("下载块摘要不符")
    restart(a, "bob")
    a.click("断点传输")
    a.see("暂无待传文件")
    restart(a, "alice")
    a.click("断点传输")
    a.click("继续下载")
    with a.p.expect_download() as saved:
        a.click("下载并另存")
    assert saved.value.path().read_bytes() == source
    a.see("已核验文件")
    a.see("暂无待传文件")
    a.p.unroute(download, corrupt)
    assert segments == [f"bytes=0-{block-1}", f"bytes={block}-{2*block-1}",
                        f"bytes={block}-{2*block-1}", f"bytes={2*block}-{len(source)-1}"], segments
    print("PASS 篡改块被拒绝，重启后仅下载缺块，另存文件与原件逐字节一致", flush=True)
    a.click("返回")
    a.click("机架.bin")
    a.click("分块提交新版本")
    choose(a, source + b"V2")
    a.click("确认分块上传")
    a.see("已核验并提交 机架.bin · V2")
    a.click("版本记录")
    with a.p.expect_download() as saved:
        a.box.locator(".kc-item").filter(has_text="V1").get_by_text("断点下载", exact=True).click()
        a.click("下载并另存")
    assert saved.value.path().read_bytes() == source
    a.see("已核验文件")
    print("PASS 新版本保留历史，历史版本分段读取锁定版本", flush=True)


def setup(a, b):
    a.open(20)
    a.login("alice")
    a.fill("项目名称", "结构设计")
    a.click("创建项目")
    a.click("结构设计")
    a.upload()
    a.see("已同步 支架.dxf · V1")
    a.click("管理成员")
    a.fill("已有账号", "bob")
    a.box.get_by_label("项目权限").select_option("editor")
    a.click("添加或修改成员")
    a.click("确认设置")
    a.see("bob")
    a.click("返回")
    b.open()
    b.login("bob")
    b.click("结构设计")
    b.see("支架.dxf")


def review(a, b, folder):
    for client in [a, b]:
        client.open()
        client.visit()
        client.click("支架.dxf")
        client.click("同步审图")
        client.see("我正在主持" if client is a else "跟随主持人 alice")
        client.no_overflow()
    a.see("在线 2 人")
    a.click("放大")
    b.see("125%")
    b.click("自主看图")
    b.click("缩小")
    b.see("100%")
    a.click("放大")
    a.see("156%")
    b.see("100%")
    b.click("恢复跟随")
    b.see("156%")
    a.click("激光笔")
    a.box.locator(".kc-board canvas").click(position={"x": 60, "y": 40})
    expect(b.box.locator(".kc-laser")).to_be_visible()
    if folder:
        b.p.screenshot(path=folder / "review-dark.png")
    a.click("移交主持")
    b.see("我正在主持")
    a.see("跟随主持人 bob")
    b.click("结束审图")
    b.click("确认结束")
    a.see("同步审图已结束")
    a.click("退出审图")
    b.click("退出审图")
    print("PASS 两端锁定同一 DXF 版本，缩放跟随、自主、激光笔、转交和结束", flush=True)
    a.click("安全分享")
    a.box.get_by_label("允许下载原文件").check()
    a.box.get_by_label("显示图纸评论").check()
    a.click("选择预览画面")
    a.click("放大")
    a.see("125%")
    a.no_overflow()
    if folder:
        a.p.screenshot(path=folder / "preview.png")
    a.click("确认使用此画面")
    expect(a.box.locator(".kc-thumb")).to_be_visible()
    for label in ["允许下载原文件", "显示图纸评论", "显示文件名"]:
        expect(a.box.get_by_label(label)).to_be_disabled()
        expect(a.box.get_by_label(label)).not_to_be_checked()
    a.fill("访问次数（0 不限）", "4")
    a.click("创建分享链接")
    a.see("分享链接已生成")
    expect(a.box.locator(".kc-qr")).to_be_visible()
    with a.p.expect_download() as saved:
        a.click("保存二维码")
    assert Image.open(saved.value.path()).format == "PNG"
    url = a.box.locator("input").input_value()
    response = b.context.request.post(url+"/open", data={"download": False})
    assert response.ok
    payload = response.json()
    assert payload["version"] == 1 and not payload["allowDownload"]
    assert "name" not in payload and "comments" not in payload
    png = base64.b64decode(payload["preview"]["data"])
    image = Image.open(io.BytesIO(png))
    assert image.size == (1400, 1000) and image.mode == "RGB" and image.getextrema()[0][0] < 30
    assert clients.drawing(20).encode() not in png
    assert b.context.request.post(url + "/open", data={"download": True}).status == 403
    a.click("返回")
    a.click("撤销链接")
    a.click("确认撤销")
    a.see("已撤销")
    assert b.context.request.post(url + "/open", data={"download": False}).status == 410
    print("PASS 只公开受控像素，原件、文件名和批注均未公开，二维码另存，撤销生效", flush=True)


def manage(a, b):
    a.open()
    a.click("团队项目")
    a.click("常用联系人")
    a.fill("联系人账号", "bob")
    a.fill("联系人备注", "质检组")
    a.click("保存联系人")
    a.see("质检组")
    a.click("返回")
    a.click("结构设计")
    a.click("支架.dxf")
    a.click("收藏文件")
    a.see("取消收藏")
    a.click("发起审批")
    a.click("从联系人选择")
    a.click("选用账号")
    expect(a.box.get_by_label("审批人账号")).to_have_value("bob")
    a.click("提交审批")
    a.see("待审批")
    a.box.get_by_label("审批状态").select_option("approved")
    a.see("暂无审批记录")
    a.box.get_by_label("审批状态").select_option("pending")
    a.see("alice → bob")
    a.click("返回")
    a.click("图纸评论")
    a.fill("评论内容", "原始说明")
    a.click("发表评论")
    a.click("修改评论")
    a.fill("修改内容", "尺寸修改")
    a.fill("位置或图号", "A-32")
    a.click("保存修改")
    a.see("A-32")
    a.fill("回复 alice", "完成")
    a.click("回复")
    a.click("修改回复")
    a.fill("修改内容", "更正说明")
    a.click("保存修改")
    a.see("更正说明")
    a.click("删除回复")
    a.click("确认删除回复")
    expect(a.box).not_to_contain_text("更正说明")
    a.open()
    a.click("团队项目")
    a.click("我的收藏")
    a.see("支架.dxf")
    a.click("返回")
    a.click("最近打开")
    a.see("支架.dxf")
    a.click("返回")
    a.click("结构设计")
    a.click("全部批注")
    a.fill("作者账号（可选）", "bob")
    a.click("查找批注")
    a.see("没有匹配的批注")
    a.fill("作者账号（可选）", "alice")
    a.click("查找批注")
    a.see("尺寸修改")
    a.click("查看讨论")
    a.click("删除评论")
    a.click("确认删除评论")
    a.see("此版本暂无评论")
    print("PASS 联系人选择、审批筛选、版本评论和回复增删改、全项目按作者查找、收藏和最近", flush=True)
    a.open()
    a.visit()
    b.open()
    b.visit()
    b.context.set_offline(True)
    expect(b.box).to_contain_text("秒后重连", timeout=10000)
    a.click("项目设置")
    a.fill("项目说明", "临时验证项目")
    a.box.get_by_label("项目状态").select_option("paused")
    a.click("保存项目设置")
    a.see("已保存项目设置")
    a.click("新建文件夹")
    a.fill("文件夹名称", "已核对")
    a.click("创建")
    a.see("已核对")
    a.click("支架.dxf")
    a.click("移动或重命名")
    a.fill("文件名称", "复检支架.dxf")
    a.box.get_by_label("目标目录").select_option(index=1)
    a.click("保存位置和名称")
    a.see("已保存 · 根目录 / 已核对")
    b.context.set_offline(False)
    expect(b.box).to_contain_text("已核对", timeout=12000)
    b.see("暂停")
    b.fill("查找项目文件", "复检支架")
    b.see("复检支架.dxf")
    b.box.get_by_label("排序").select_option("size")
    b.no_overflow()
    print("PASS 断线重连后自动拉取项目变更、移动及改名，跨目录检索与排序", flush=True)
    a.click("批量管理")
    a.box.get_by_label("目录 · 已核对").check()
    with a.p.expect_download() as saved:
        a.click("打包下载 ZIP")
    with zipfile.ZipFile(saved.value.path()) as archive:
        original = next(n for n in archive.namelist() if n.endswith("复检支架.dxf"))
        assert archive.read(original) == clients.drawing(20).encode()
    a.click("移入回收站")
    a.click("确认移入")
    a.see("已移入项目回收站")
    a.click("项目回收站")
    a.see("复检支架.dxf")
    a.click("整批恢复")
    a.click("确认整批恢复")
    a.see("回收站为空")
    a.click("返回")
    a.click("已核对")
    a.click("复检支架.dxf")
    a.click("打开图纸")
    a.verify_editor(20)
    print("PASS 包含子目录的 ZIP 原件一致，整批回收恢复后从编辑器读回", flush=True)


def media(a, output):
    import pymupdf as fitz
    with fitz.open() as doc:
        p = doc.new_page(width=300, height=200)
        p.insert_text((40, 65), "PAGE ONE", fontsize=22)
        p = doc.new_page(width=300, height=200)
        p.draw_rect((60, 40, 240, 160), fill=(1, 0, 0))
        pdf = doc.tobytes()
    image = io.BytesIO()
    Image.new("RGB", (60, 32), (27, 90, 168)).save(image, "PNG")
    for name, data in [("现场.png", image.getvalue()), ("工艺.pdf", pdf)]:
        a.open()
        a.visit()
        a.click("分块上传")
        choose(a, data, name)
        a.click("确认分块上传")
        a.see("已核验并提交 " + name)
        a.click(name)
        a.click("安全分享")
        a.click("选择预览画面")
        canvas = a.box.locator(".kc-board canvas")
        if name.endswith("pdf"):
            a.see("第 1 / 2 页")
            assert canvas.evaluate("c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(b=>b<100)")
            a.fill("PDF 页码", "2")
            a.click("切换页面")
            a.see("第 2 / 2 页")
            if output:
                a.p.screenshot(path=output / "pdf-reviewed.png")
            expected = [255, 0, 0, 255]
        else:
            a.see("图像 · 100%")
            expected = [27, 90, 168, 255]
        assert canvas.evaluate("c=>Array.from(c.getContext('2d').getImageData(700,500,1,1).data)") == expected
        a.click("确认使用此画面")
        expect(a.box.locator(".kc-thumb")).to_be_visible()
        assert a.box.locator(".kc-thumb").evaluate("c=>Array.from(c.getContext('2d').getImageData(700,500,1,1).data)") == expected
    print("PASS 图片和多页 PDF 的纯文字页与彩色矢量页，选定画面像素一致", flush=True)


def native_stream(a):
    # Real files.js with a temporary in-memory Harmony bridge. The device file manager is not involved.
    a.p.reload()
    a.p.evaluate("""() => {
      const source=Uint8Array.from({length:1048621},(_,i)=>(i*127)%251);
      let channel=0, written=0;
      window.metrics={opened:0,closed:0,bad:0,cancel:true,stored:false};
      function start(id){if(channel)metrics.bad++;channel=id;metrics.opened++;}
      window.Harmony={studioRequest(id,action,name){
        if (action==="stream") { start(id);queueMicrotask(()=>KantuFiles.receive(id,"传输样件.bin",source.length)); }
        else if (action==="save") {
          if (written!==source.length || channel!==id) metrics.bad++;
          if (metrics.cancel) {metrics.cancel=false; queueMicrotask(()=>KantuFiles.receive(id,"",0));}
          else {metrics.stored=true;queueMicrotask(()=>KantuFiles.receive(id,name,written));}
        } else metrics.bad++;
      },studioChunk(id,op,value){
        if(op==="stream-begin"){start(id); written=0;return "";}
        if(channel!==id)metrics.bad++;
        if(op==="range") {const [start,n]=value.split(",").map(Number);return btoa(String.fromCharCode(...source.subarray(start,start+n)));}
        if(op==="close"){metrics.closed++;channel=0;return "";}
        if(op==="write"){const s=atob(value);for(let i=0;i<s.length;i++) if(s.charCodeAt(i)!==source[written++])metrics.bad++;return "";}
        metrics.bad++;return "";
      }};
    }""")
    a.install()
    a.open()
    a.login("alice")
    a.click("结构设计")
    a.click("分块上传")
    a.click("选择原件")
    a.see("传输样件.bin")
    a.click("返回")
    a.click("分块上传")
    a.click("选择原件")
    a.click("确认分块上传")
    a.see("已核验并提交 传输样件.bin")
    a.click("传输样件.bin")
    a.click("断点下载")
    a.click("下载并另存")
    a.see("已取消另存，断点仍保留")
    a.click("下载并另存")
    a.see("已核验文件")
    stats = a.p.evaluate("window.metrics")
    assert stats == {"opened": 4, "closed": 4, "bad": 0, "cancel": False, "stored": True}, stats
    print("PASS 模拟原生桥验证顺序分块、返回关闭、取消另存后恢复、逐字节比对及通道互斥", flush=True)


def recovery(a):
    source = b"RECOVERY" * 4096
    complete = re.compile(r"/v1/uploads/[a-f0-9]+/complete$")
    seen = []

    def lose_confirmation(route):
        if route.request.method != "POST":
            return route.continue_()
        response = route.fetch()
        seen.append((response.status, response.json()["version"]))
        route.abort()

    a.p.route(complete, lose_confirmation)
    a.open()
    a.visit()
    a.click("分块上传")
    choose(a, source, "断点确认.bin")
    a.click("确认分块上传")
    a.see("无法连接团队服务")
    a.p.unroute(complete, lose_confirmation)
    assert seen == [(200, 1)] * 3, seen
    restart(a, "alice")
    a.click("断点传输")
    a.click("检查结果")
    a.see("已经提交至 V1")
    a.see("暂无待传文件")
    a.click("返回")
    a.click("断点确认.bin")
    a.click("版本记录")
    expect(a.box.locator(".kc-item")).to_have_count(1)
    print("PASS 完成确认响应三次丢失，重启核对只有一个版本", flush=True)
    a.open()
    a.visit()
    a.click("分块上传")
    choose(a, source, "取消样件.bin")
    chunk = re.compile(r"/v1/uploads/[a-f0-9]+/chunks[?]")
    a.p.route(chunk, lambda route: route.abort())
    a.click("确认分块上传")
    a.see("正在重试")
    a.click("暂停传输")
    a.see("已暂停")
    a.p.unroute(chunk)
    a.click("返回")
    a.click("断点传输")
    a.see("取消样件.bin")
    a.click("取消上传")
    a.click("确认取消上传")
    a.see("暂无待传文件")
    a.click("返回")
    a.click("刷新")
    a.see("根目录")
    expect(a.box).not_to_contain_text("取消样件.bin")
    print("PASS 暂停后取消上传，服务器与本机待传记录清空，未提交原件", flush=True)


def visibility(a, b):
    # Keep the black diagonal and the green sibling of a private block. No red may escape.
    rows = [0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LAYER", 70, 4]
    for name, flags, color in [("0", 0, 7), ("FROZEN", 1, 1), ("DISABLED", 0, -1), ("KT-审阅", 0, 1)]:
        rows.extend([0, "LAYER", 2, name, 70, flags, 62, color, 6, "CONTINUOUS"])
    rows.extend([0, "ENDTAB", 0, "ENDSEC", 0, "SECTION", 2, "BLOCKS",
                 0, "BLOCK", 2, "PART", 70, 0, 10, 0, 20, 0,
                 0, "CIRCLE", 8, "PUBLIC", 62, 1, 10, 50, 20, 50, 40, 44,
                 0, "ENDBLK", 0, "BLOCK", 2, "ROOT", 70, 0, 10, 0, 20, 0,
                 0, "INSERT", 8, "FROZEN", 2, "PART", 10, 0, 20, 0,
                 0, "CIRCLE", 8, "PUBLIC", 62, 3, 10, 50, 20, 50, 40, 36,
                 0, "ENDBLK", 0, "ENDSEC", 0, "SECTION", 2, "ENTITIES",
                 0, "LINE", 8, "0", 10, 0, 20, 0, 11, 100, 21, 100,
                 0, "INSERT", 8, "0", 2, "ROOT", 10, 0, 20, 0])
    for layer, radius, hidden in [("FROZEN", 10, 0), ("DISABLED", 20, 0), ("0", 30, 1), ("KT-审阅", 40, 0)]:
        rows.extend([0, "CIRCLE", 8, layer, 62, 1, 60, hidden, 10, 50, 20, 50, 40, radius])
    rows.extend([0, "ENDSEC", 0, "EOF", ""])
    data = "\n".join(map(str, rows))
    parsed = a.p.evaluate("""s=>{const d=KantuDxf.parse(new TextEncoder().encode(s));return [
      d.layers.some(l=>l.frozen), d.layers.some(l=>l.visible===false),d.entities.some(e=>e.hidden),
      d.entities.filter(e=>e.type==="circle").length,d.inserts.length,d.layers.some(l=>l.name==="KT-审阅")] }""", data)
    assert parsed == [True, True, True, 6, 2, True], parsed
    a.open()
    a.visit()
    a.click("分块上传")
    choose(a, data.encode(), "图层.dxf")
    a.click("确认分块上传")
    a.see("已核验并提交 图层.dxf")
    a.click("图层.dxf")
    a.click("安全分享")
    a.click("选择预览画面")
    a.click("确认使用此画面")
    a.click("创建分享链接")
    a.see("分享链接已生成")
    url = a.box.locator("input").input_value()
    response = b.context.request.post(url+"/open", data={"download": False})
    assert response.ok
    image = Image.open(io.BytesIO(base64.b64decode(response.json()["preview"]["data"])))
    assert image.getextrema()[0][0] < 50
    colors = image.getcolors(maxcolors=4096)
    assert any(g > r + 10 for count, (r, g, b) in colors)
    assert not any(r > g + 5 for count, (r, g, b) in colors)
    print("PASS 匿名 PNG 有可见图形，无冻结层、关闭层、隐藏图元、冻结父块或审阅层的红色像素", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", type=Path)
    output = parser.parse_args().evidence
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with clients.service() as (base, users, clients.fixture_uri), sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            a = clients.Client(browser, base, users, width=340)
            b = clients.Client(browser, base, users, width=820, dark=True)
            for client in [a, b]:
                client.p.set_default_timeout(8500)
            setup(a, b)
            transfer(a, output)
            review(a, b, output)
            manage(a, b)
            recovery(a)
            visibility(a, b)
            media(a, output)
            native_stream(a)
            assert not a.errors and not b.errors, (a.errors, b.errors)
            result = {"status": "passed", "viewports": ["340x740", "820x740 dark"], "page_errors": 0,
                      "checks": ["upload_resume", "identity", "range_integrity", "prior_version",
                                 "live_follow", "handoff", "laser", "preview_only", "qr", "contacts",
                                 "approvals", "comments", "auto_reconnect", "project_settings", "move",
                                 "zip_roundtrip", "trash_restore", "lost_ack", "cancel", "layer_privacy",
                                 "image_pixels", "pdf_pages", "native_stream_simulated"]}
            if output:
                (output / "results.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
            print(json.dumps(result))
        finally:
            browser.close()
