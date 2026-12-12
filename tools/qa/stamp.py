#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Exercise the shipped review UI on generated solid-color images. No private inputs."""
from pathlib import Path
from urllib.parse import urlparse, unquote
import base64
import io
import json
import argparse
from PIL import Image
from playwright.sync_api import sync_playwright, expect

VIEWER=Path(__file__).resolve().parents[2]/"entry/src/main/resources/rawfile/viewer"


def picture(color):
    img=Image.new("RGB",(720,480),color)
    tags=Image.Exif(); tags[270]="EXIF-must-not-be-in-the-stamped-copy"
    f=io.BytesIO();img.save(f,format="JPEG",quality=96,exif=tags)
    return f.getvalue()


def load(page):
    def serve(route):
        u=urlparse(route.request.url)
        path=(VIEWER/unquote(u.path).lstrip("/")).resolve()
        if u.netloc!="cadviewer.local" or not path.is_relative_to(VIEWER): return route.abort()
        return route.fulfill(path=path) if path.is_file() else route.fulfill(status=404)
    page.route("**/*",serve)
    page.goto("https://cadviewer.local/index.html")
    page.set_default_timeout(5000)
    page.locator('[data-kt="drawing"]').first.click()
    page.get_by_text("新建图纸",exact=True).click()
    page.locator('[data-kd="more"]').first.click()
    page.get_by_text("图纸批注",exact=True).click()
    expect(page.get_by_label("批注画布")).to_be_visible()


def tool(p,text):
    p.locator(".km-ui").get_by_role("button",name=text,exact=True).click()


def panel(p):
    return p.locator("dialog[open]").last


def press(p,text):
    panel(p).get_by_role("button",name=text,exact=True).click()


def place(p,x=.28,y=.51):
    box=p.get_by_label("批注画布").bounding_box()
    p.touchscreen.tap(box["x"]+x*box["width"],box["y"]+y*box["height"])


def choose(p,label,data):
    with p.expect_file_chooser() as choose:
        panel(p).get_by_text(label,exact=True).click()
    choose.value.set_files({"name":"现场.jpg","mimeType":"image/jpeg","buffer":data})


def output(p,text):
    with p.expect_download() as result:
        press(p,text)
    return result.value.path().read_bytes()


def export(p):
    with p.expect_download() as result:
        p.locator(".km-ui").get_by_role("button",name="导出审阅").click()
    return json.loads(result.value.path().read_bytes())


def review(p,folder):
    red,blue=picture((199,27,36)),picture((26,64,207))
    tool(p,"水印");choose(p,"选择本机照片",red)
    expect(panel(p).get_by_label("位置",exact=True)).to_have_value("")
    press(p,"取消")
    expect(p.locator(".km-status")).to_contain_text("0/0")
    tool(p,"水印");choose(p,"选择本机照片",red)
    vals={"工程":"电机座复核","位置":"北侧车间","编号":"M-027","时间":"2026-01-02 08:30","说明":"调整底座间隙"}
    for k,v in vals.items(): panel(p).get_by_label(k,exact=True).fill(v)
    for width,height,theme in [(320,650,"light"),(390,844,"dark"),(820,960,"light"),(800,400,"dark")]:
        p.set_viewport_size({"width":width,"height":height});p.emulate_media(color_scheme=theme)
        assert panel(p).locator(".kt-body").evaluate("e=>e.scrollWidth<=e.clientWidth+1"),(width,height)
        if folder and width in (390,820):
            folder.mkdir(parents=True,exist_ok=True)
            p.screenshot(path=str(folder/f"watermark-{width}.png"))
    p.set_viewport_size({"width":390,"height":844})
    jpeg=output(p,"保存水印照片")
    with Image.open(io.BytesIO(jpeg)) as img:
        assert img.format=="JPEG" and img.size==(720,480) and not img.getexif()
        assert img.getpixel((10,10))[0]>180 and img.getpixel((25,430))[0]<110
        assert img.crop((20,280,340,460)).convert("L").getextrema()[1]>200
    press(p,"点图放置");expect(p.locator(".km-status")).to_contain_text("点图放置");place(p)
    expect(p.locator(".km-status")).to_contain_text("1/1")
    tool(p,"批注列表");query=panel(p).get_by_label("检索批注")
    query.fill("none-existing");expect(panel(p).locator(".km-mark-row")).to_have_count(0)
    query.fill("m-027 底座");expect(panel(p).locator(".km-mark-row")).to_have_count(1)
    press(p,"定位");expect(p.locator(".km-status")).to_contain_text("已选 1 项")
    tool(p,"详情与属性");p.wait_for_function("document.querySelector('.km-attachment')?.naturalWidth===720")
    assert panel(p).get_by_label("内容或备注").input_value()==" · ".join(vals.values())
    press(p,"关闭");tool(p,"对比");choose(p,"本机选择右图",blue)
    panel(p).get_by_label("显示方式").select_option("wipe")
    panel(p).get_by_label("对比分界").fill("55")
    pair=output(p,"保存对比图")
    with Image.open(io.BytesIO(pair)) as img:
        assert img.size==(1920,1280) and img.getpixel((420,320))[0]>160 and img.getpixel((1480,320))[2]>160
    press(p,"交换左右");panel(p).get_by_label("显示方式").select_option("pair")
    with Image.open(io.BytesIO(output(p,"保存对比图"))) as img:
        assert img.size==(1920,960) and img.getpixel((440,360))[2]>160 and img.getpixel((1440,360))[0]>160
    press(p,"关闭");tool(p,"复制");source=export(p);tool(p,"应用到图纸")
    assert base64.b64decode(source["review"]["assets"][0]["data"])==jpeg
    print("PASS  watermark cancellation, five editable fields, metadata stripped, compare modes, search and locate, 4 viewports")
    # Force an ID collision by copying the review and changing the target bytes only.
    target=source;target["name"]="另一个项目.dxf"
    target["review"]["assets"][0]["data"]=base64.b64encode(blue).decode()
    origin=target["review"]["events"][0]["put"][0];origin["note"]="目标照片"
    target["review"]["events"][0]["put"].append(dict(origin,id="extra-space",note="竣工核验",layout="施工图"))
    p.evaluate("()=>KantuStudio.drawing() && true")
    with p.expect_file_chooser() as choose_review: panel(p).get_by_text("打开审阅文件",exact=True).click()
    choose_review.value.set_files({"name":"现场.kantureview","mimeType":"application/json","buffer":json.dumps(target).encode()})
    press(p,"切换图纸");expect(p.locator(".km-status")).to_contain_text("1/1")
    tool(p,"批注列表");panel(p).get_by_label("检索范围").select_option("all");panel(p).get_by_label("检索批注").fill("竣工")
    press(p,"定位");expect(p.get_by_label("图纸布局")).to_have_value("施工图")
    p.get_by_label("图纸布局").select_option("Model")
    for x in (.36,.75): tool(p,"粘贴");place(p,x,.57)
    expect(p.locator(".km-status")).to_contain_text("3/3")
    saved=export(p);assets=saved["review"]["assets"]
    assert len(assets)==2 and len({a["id"] for a in assets})==2
    assert {base64.b64decode(a["data"]) for a in assets}=={blue,jpeg}
    assert saved["review"]["events"][-1]["put"][0]["asset"]==saved["review"]["events"][-2]["put"][0]["asset"]
    assert p.evaluate("doc=>KantuMarkup.decode(new TextEncoder().encode(JSON.stringify(doc))).state.assets.length",saved)==2
    tool(p,"撤销");tool(p,"重做");tool(p,"附件");press(p,"仅粘贴说明");place(p,.5,.15)
    final=export(p);last=final["review"]["events"][-1]["put"][0]
    assert last["kind"]=="text" and last["asset"]=="" and len(final["review"]["assets"])==2
    tool(p,"附件");press(p,"清空剪贴板");expect(p.locator(".km-ui").get_by_role("button",name="粘贴",exact=True)).to_be_disabled()
    tool(p,"附件")
    with p.expect_download() as save_current: panel(p).get_by_text("另存当前审阅副本",exact=True).click()
    compact=json.loads(save_current.value.path().read_bytes())["review"]
    assert len(compact["events"])==1 and len(compact["assets"])==2
    press(p,"关闭")
    tool(p,"批注列表");panel(p).get_by_label("检索批注").fill("M-027")
    press(p,"全选");panel(p).get_by_role("button",name="返回画布").click()
    tool(p,"删除");with_history=export(p)
    assert len(with_history["review"]["assets"])==2
    tool(p,"附件")
    with p.expect_download() as saved_now: panel(p).get_by_text("另存当前审阅副本",exact=True).click()
    snapshot=json.loads(saved_now.value.path().read_bytes())
    kept=snapshot["review"]["assets"]
    assert len(kept)==1 and base64.b64decode(kept[0]["data"])==blue
    assert p.evaluate("s=>KantuMarkup.decode(new TextEncoder().encode(JSON.stringify(s))).state.assets.length",snapshot)==1
    print("PASS  cross-layout location, remapped collisions, deduplication, clipboard, notes only, history and current copy")


def main():
    args=argparse.ArgumentParser();args.add_argument("--screenshots",type=Path);settings=args.parse_args()
    with sync_playwright() as engine:
        browser=engine.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            page=browser.new_page(viewport={"width":390,"height":844},has_touch=True,accept_downloads=True)
            errors=[];page.on("pageerror",lambda ex:errors.append(str(ex)))
            load(page);review(page,settings.screenshots);assert not errors,errors
        finally: browser.close()


if __name__=="__main__":
    main()
