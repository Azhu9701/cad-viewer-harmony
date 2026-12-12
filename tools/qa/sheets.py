#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Drive the shipped viewer, generate all offline fixtures in memory, optionally check public CAD files."""
import argparse, base64, hashlib, io, zipfile, urllib.request, runpy
from pathlib import Path
from urllib.parse import urlparse,unquote
import pymupdf as fitz
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
VIEWER=ROOT/"entry/src/main/resources/rawfile/viewer"
URLS=["https://raw.githubusercontent.com/groupdocs-conversion/GroupDocs.Conversion-for-.NET/master/Examples/GroupDocs.Conversion.Examples.CSharp/Resources/SampleFiles/sample.dwfx","https://raw.githubusercontent.com/Developer-Autodesk/viewer-javascript-tutorial/master/Sample%20files/House.dwfx"]
SUMS=["053b5fee25a04e832a9179b016deaeb38ef2fac2ad99287fc6091e65242dbda1","e7fdcd09b9accfa7546643cf8db30f969561129c6e2ed0be2ba330dc89de983f"]
NS="http://schemas.microsoft.com/xps/2005/06"


def package(case="good"):
    buf=io.BytesIO()
    paths={
        "[Content_Types].xml":'<Types><Default Extension="dwfx" ContentType="application/vnd.autodesk-package.dwfx-dwfdocumentsequence+xml"/></Types>',
        "_rels/.rels":f'<Relationships><Relationship Target="doc.fds" Type="{NS}/fixedrepresentation" /></Relationships>',
        "doc.fds":f'<FixedDocumentSequence xmlns="{NS}"><DocumentReference Source="/paper.fdoc"/></FixedDocumentSequence>',
        "paper.fdoc":f'<FixedDocument xmlns="{NS}"><PageContent Source="/a.fpage"/><PageContent Source="/b.fpage"/></FixedDocument>',
        "b.fpage":f'<FixedPage Width="400" Height="200" xmlns="{NS}"><Glyphs OriginX="20" OriginY="45" Fill="#123456" FontRenderingEmSize="20" UnicodeString="复核尺寸"/></FixedPage>',
        "a.fpage":f'<FixedPage Width="960" Height="480" xmlns="{NS}"><Canvas RenderTransform="1,0,0,1,10,20" Clip="M0,0 L192,0 192,200 0,200 z"><Path Stroke="#123456" Data="M0,0 L96,0 96,96 0,96 Z"/><Path Stroke="#ff0000" Data="M120,10 A40,40 0 0 1 150,80"/><Path Stroke="#ffff0000" Data="M120,120 H310"/></Canvas><Canvas Opacity="0"><Path Data="M1,2 L4,8" Stroke="#ffffff"/></Canvas><Path Fill="#00000000" Data="M0,0 H50 V70 Z"/></FixedPage>',
    }
    if case=="escape": paths["../outside.fpage"]="never"
    if case=="entity": paths["a.fpage"]='<!DOCTYPE elem><FixedPage/>'
    if case=="external":paths["doc.fds"]=paths["doc.fds"].replace("/paper.fdoc","https://example.invalid/s.fdoc")
    if case=="size": paths["large"]="a"*300000
    if case=="broken": paths["a.fpage"]="<FixedPage>"
    with zipfile.ZipFile(buf,"w",compression=zipfile.ZIP_DEFLATED) as writer:
        for name,text in paths.items():writer.writestr(name,text)
    raw=buf.getvalue()
    return raw[:-24] if case=="cut" else raw


def document():
    doc=fitz.open()
    for i in range(4):
        p=doc.new_page(width=200,height=140)
        p.insert_text((22,38),f"PAGE-{i+1}",fontsize=16)
        p.draw_rect((15,12,185,110),color=(0,0,1))
    first=doc[0]
    first.insert_link({"kind":fitz.LINK_GOTO,"from":fitz.Rect(18,20,98,42),"page":2,"to":fitz.Point(0,0)})
    first.insert_link({"kind":fitz.LINK_URI,"from":fitz.Rect(18,50,98,66),"uri":"https://example.invalid/do-not-follow"})
    annot=first.add_rect_annot(fitz.Rect(30,84,158,100));annot.set_colors(stroke=(1,0,0),fill=(1,0,0));annot.update()
    return doc.tobytes()


def upload(page,data):
    page.evaluate("window.__qaParts=[]")
    for offset in range(0,len(data),300000):
        page.evaluate("s=>{__qaParts.push(s)}",base64.b64encode(data[offset:offset+300000]).decode())
    page.evaluate("()=>{window.__qaBytes=Uint8Array.from(atob(__qaParts.join('')),c=>c.charCodeAt(0));__qaParts=[]}")

def start(browser,requests,errors):
    p=browser.new_page(viewport={"width":390,"height":844},has_touch=True,accept_downloads=True)
    p.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        u=urlparse(r.request.url)
        path=(VIEWER/unquote(u.path).lstrip("/")).resolve()
        if u.netloc!="cadviewer.local" or not path.is_relative_to(VIEWER):
            requests.append(u.hostname);return r.abort()
        return r.fulfill(path=path) if path.is_file() else r.fulfill(status=404)
    p.route("**/*",route);p.goto("https://cadviewer.local/index.html");p.set_default_timeout(6000)
    assert p.evaluate("!!window.KantuSheets")
    return p


def pick(p,name,data):
    p.locator('[data-kt="tools"]').first.click()
    with p.expect_file_chooser() as result:p.get_by_text("图页与链接",exact=True).click()
    result.value.set_files({"name":name,"mimeType":"application/octet-stream","buffer":data})
    p.locator(".ks-page").first.wait_for()


def panel(p):return p.locator("dialog[open]").last
def click(p,name):panel(p).get_by_role("button",name=name,exact=True).click()


def download(p,name):
    with p.expect_download() as output:click(p,name)
    return output.value.path().read_bytes()


def verify_pdf(p):
    raw=document();pick(p,"索引.pdf",raw)
    assert download(p,"另存原件")==raw
    expect(p.locator(".ks-link")).to_have_count(1)
    p.locator(".ks-link").click();expect(p.locator(".ks-current")).to_have_attribute("data-page","3")
    expect(p.get_by_text("第 3 页未发现超链接。",exact=True)).to_be_visible()
    click(p,"查找文字");panel(p).get_by_label("文字关键词").fill("page-2");click(p,"开始检索")
    panel(p).get_by_text("PAGE-2",exact=True).click();p.locator(".ks-hit").wait_for()
    expect(p.locator(".ks-current")).to_have_attribute("data-page","2")
    panel(p).get_by_label("阅读").select_option("many");expect(p.locator(".ks-page")).to_have_count(3)
    for w,h,theme in [(320,640,"light"),(390,844,"dark"),(820,910,"light")]:
        p.set_viewport_size({"width":w,"height":h});p.emulate_media(color_scheme=theme)
        assert panel(p).locator(".kt-body").evaluate("e=>e.scrollWidth<=e.clientWidth+1"),w
    png=[]
    for enabled in (True,False):
        click(p,"批量导出");panel(p).get_by_label("页码范围").fill("1,3-4")
        panel(p).get_by_label("PNG 随页输出可见 PDF 批注").set_checked(enabled)
        archive=zipfile.ZipFile(io.BytesIO(download(p,"导出所选页")))
        assert archive.namelist()==["page-0001.png","page-0003.png","page-0004.png"]
        png.append(Image.open(io.BytesIO(archive.read("page-0001.png"))).convert("RGB"))
        click(p,"关闭")
    assert png[0].getpixel((700,830))[1]<60 and png[1].getpixel((700,830))[1]>220
    print("PASS  original PDF bytes, actual internal link, no link, search highlight, 3-page continuous view, PNG ZIP and annotations on/off")


def verify_fixed(p):
    for case in ("escape","entity","external","size","broken","cut"):
        upload(p,package(case));assert p.evaluate("()=>{try{KantuSheets.openDwfx(__qaBytes).read(1);return false;}catch{return true;}}"),case
    data=package();upload(p,data)
    out=p.evaluate("""()=>{const d=KantuSheets.openDwfx(__qaBytes),pg=d.read(1),line=pg.doc.entities.at(-1);
      const m=KantuMeasurements.measures(pg.doc.entities[0]);
      return [d.numPages,pg.doc.entities.length,m.area,m.length,line.points.at(-1)[0],d.read(2).doc.entities[0].text]}""")
    assert out[:2]==[2,3] and abs(out[2]-645.16)<.01 and abs(out[3]-101.6)<.01 and abs(out[4]-202*25.4/96)<1e-4 and out[5]=="复核尺寸",out
    pick(p,"装配.dwfx",data);assert download(p,"另存原件")==data
    click(p,"批量导出");click(p,"选择全部");panel(p).get_by_label("格式").select_option("dxf")
    result=zipfile.ZipFile(io.BytesIO(download(p,"导出所选页")))
    assert len(result.namelist())==2
    upload(p,result.read("page-0002.dxf"))
    assert p.evaluate("KantuDxf.parse(__qaBytes).entities[0].text")=="复核尺寸"
    click(p,"关闭");click(p,"编辑当前页")
    p.locator('[data-kd="more"]').first.wait_for()
    assert p.evaluate("KantuDrawing.getDocument().entities.length")==3
    print("PASS  six malformed packages rejected, 2 fixed pages, closed 25.4 mm square, crop and opacity, editor and ZIP/DXF readback")


def verify_visible(p):
    result=p.evaluate("""()=>{const d=KantuDxf.create();d.unit="mm";
      for(const [name,visible,frozen] of [["on",true,false],["off",false,false],["cold",true,true]])d.layers.push({name,visible,frozen});
      const l={type:"line",points:[[-2,4],[20,4]],layer:"on",layout:"Model"};
      d.entities=[l,{...l,layer:"off"},{...l,layer:"cold"},{...l,layout:"Sheet"},{...l,ktReviewId:"review",points:[[0,8],[9,8]]},
        {type:"polyline",id:"frame",points:[[0,0],[10,0],[10,10],[0,10]],closed:true,layer:"on"},
        {type:"text",id:"word",text:"轴承 306",height:1,layer:"on",points:[[3,2]]}];
      for(const [i,e] of d.entities.entries()) e.id ||=String(i+1);
      const a=KantuSheets.splitDoc(d,"Model",[0,0,10,10],false);
      const b=KantuSheets.splitDoc(d,"Model",[0,0,10,10],true);
      const hidden=KantuSheets.splitDoc(d,"Model",null,true,new Set(["off"]));
      const pdf=[true,false].map(annotations=>Array.from(KantuPlot.exportPdf(d,{annotations})));
      KantuStudio.openDocument(d,"图框.dxf");return [a.entities.length,b.entities.length,hidden.entities.length,a.entities[0].points,pdf];
    }""")
    assert result[:4]==[3,4,0,[[0,4],[10,4]]],result[:4]
    assert [len(fitz.open(stream=bytes(raw),filetype="pdf")[0].get_drawings()) for raw in result[4]]==[3,2]
    p.locator('[data-kd="more"]').first.click();p.get_by_text("当前分图与定位",exact=True).click()
    panel(p).get_by_label("分图范围").select_option("0")
    panel(p).get_by_label("包含已应用的审阅批注").uncheck()
    upload(p,download(p,"保存当前分图"))
    assert p.evaluate("KantuDxf.parse(__qaBytes).entities.length")==3
    panel(p).get_by_label("在当前分图中定位文字").fill("306")
    panel(p).get_by_text("轴承 306",exact=True).click()
    expect(p.locator(".ks-sheet[open]")).to_have_count(0)
    print("PASS  current frame, text selection, cut geometry, hidden/frozen layers, selected layout and review filtering")


def real(p):
    for url,sha,n in zip(URLS,SUMS,[1,19]):
        with urllib.request.urlopen(url,timeout=25) as response:data=response.read()
        assert hashlib.sha256(data).hexdigest()==sha
        upload(p,data)
        counts=p.evaluate("""()=>{const d=KantuSheets.openDwfx(__qaBytes);const counts=[];
          for(let i=1;i<=d.numPages;i++){const doc=d.read(i).doc;counts.push(doc.entities.length);}return counts;}""")
        assert len(counts)==n and min(counts)>0,counts
        print("PASS  public sample",url.split("/")[-1],len(counts),"pages",sum(counts),"editable entities")


def main():
    cli=argparse.ArgumentParser();cli.add_argument("--public-samples",action="store_true");args=cli.parse_args()
    errors=[];requests=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            for fn in [verify_pdf,verify_fixed,verify_visible]+([real] if args.public_samples else []):
                p=start(browser,requests,errors);fn(p);p.close()
                assert not requests and not errors,(requests,errors)
        finally: browser.close()


if __name__=="__main__":main()
