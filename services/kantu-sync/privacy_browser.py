"""Compare public PNG pixels, not just the member-side list of visible shapes."""

import json
import secrets
from playwright.sync_api import expect, sync_playwright

from browser_smoke import click
from test_voice import local_service


def drawing(extra):
    records = [0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",0,"ENDSEC",
               0,"SECTION",2,"TABLES",0,"TABLE",2,"LAYER",70,5]
    for layer, flags, color in [("0",0,7), ("ON",0,7), ("OFF",0,-7), ("ICE",1,7), ("KT-审阅",0,7)]:
        records += [0,"LAYER",2,layer,70,flags,62,color,6,"CONTINUOUS"]
    records += [0,"ENDTAB",0,"ENDSEC",0,"SECTION",2,"BLOCKS",
                0,"BLOCK",2,"PRIVATE",70,0,10,0,20,0,
                0,"LINE",8,"ON",10,0,20,0,11,20,21,0,0,"ENDBLK",
                0,"BLOCK",2,"NESTED",70,0,10,0,20,0,
                0,"INSERT",8,"ICE",2,"PRIVATE",10,0,20,0,
                0,"LINE",8,"ON",10,0,20,8,11,20,21,8,0,"ENDBLK",0,"ENDSEC",
                0,"SECTION",2,"ENTITIES",0,"LINE",8,"ON",10,0,20,0,11,100,21,70]
    if extra:
        for layer, y in [("OFF",7),("ICE",14),("KT-审阅",21)]:
            records += [0,"LINE",8,layer,10,10,20,y,11,70,21,y]
        records += [0,"LINE",8,"ON",60,1,10,10,20,28,11,80,21,28,
                    0,"INSERT",8,"OFF",2,"PRIVATE",10,10,20,35,
                    0,"INSERT",8,"ON",2,"NESTED",10,10,20,42]
    else:
        # Visible sibling of the frozen nested insert, expressed in final model coordinates.
        records += [0,"LINE",8,"ON",10,10,20,50,11,30,21,50]
    return "\n".join(map(str,records+[0,"ENDSEC",0,"EOF",""]))


def review():
    mark = {"id":"mark","layout":"Model","size":3,"width":2,"hidden":False,
            "kind":"text","points":[[15,53]],"note":"INTERNAL-MARKUP","color":"#ff0000"}
    media = {**mark, "id":"secret","kind":"photo","asset":"internal","note":"PRIVATE-PHOTO"}
    return json.dumps({"format":"org.kantu.review","version":1,"layout":"Model","dxf":drawing(True),
                       "review":{"cursor":1,"events":[{"put":[mark,media], "drop":[]}],
                                 "assets":[{"id":"internal","data":"unused"}]}}).encode()


def png(owner, public):
    owner.get_by_label("仅分享当前画面").check()
    click(owner, "生成链接")
    link = owner.locator("#share-url").input_value()
    public.goto(link)
    public.get_by_role("button",name="查看说明与授权批注").click()
    expect(public.locator("#result canvas")).to_be_visible()
    assert "PRIVATE" not in public.locator("body").inner_text()
    return public.locator("#result canvas").evaluate("""async canvas => {
      const pixels = canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
      if (!pixels.some((v,i) => i%4===0 && v !== pixels[0])) throw new Error("blank snapshot");
      return [...new Uint8Array(await crypto.subtle.digest("SHA-256",pixels))];
    }""")


def independent_grants(owner, public, site, file_id):
    limited = owner.locator("#share-url").input_value()
    f = "/v1/files/" + file_id
    site.post(f + "/comments", "caller", {"text":"approved-v1"})
    grant_code = secrets.token_hex(16)
    owner.get_by_label("允许下载").check()
    owner.get_by_label("显示文件名").check()
    owner.get_by_label("公开本版批注与回复").check()
    owner.get_by_label("分享口令").fill(grant_code)
    click(owner, "生成链接")
    full = owner.locator("#share-url").input_value()
    assert full != limited
    site.post(f + "/versions?baseVersion=1", "caller", b"unpublished revision")
    site.post(f + "/comments", "caller", {"text":"private-v2"})
    site.post(f, "caller", {"name":"new-private.dxf"}, method="PATCH")
    public.goto(full)
    public.get_by_label("分享口令").fill(grant_code)
    public.get_by_role("button",name="查看说明与授权批注").click()
    expect(public.locator("#result")).to_contain_text("approved-v1")
    expect(public.locator("#result")).to_contain_text("00.dxf")
    expect(public.locator("#result")).not_to_contain_text("private")
    expect(public.locator("#result canvas")).to_have_count(0)
    with public.expect_download() as downloaded:
        public.get_by_role("button",name="下载图纸").click()
    assert downloaded.value.suggested_filename == "00.dxf"
    assert downloaded.value.path().read_bytes() == drawing(False).encode()
    public.goto(limited)
    public.get_by_role("button",name="查看说明与授权批注").click()
    expect(public.locator("#result canvas")).to_be_visible()
    expect(public.get_by_role("button",name="下载图纸")).to_have_count(0)
    displayed = public.locator("body").inner_text()
    assert all(value not in displayed for value in ("00.dxf", "private", "approved-v1"))
    assert public.request.post(limited + "/open", data={"download":True,"password":grant_code}).status == 403
    print("PASS grants: same revision, different permissions, V1 name and bytes pinned, no grant carried across URLs")


if __name__ == "__main__":
    with local_service() as site, sync_playwright() as playwright:
        for name, data in (("00.dxf",drawing(False).encode()), ("01.kantureview",review())):
            created = site.post(site.room + "/files?name=" + name, "caller", data)
            if name == "00.dxf":
                first_id = created["id"]
        browser = playwright.chromium.launch(headless=True)
        try:
            owner, public = browser.new_page(), browser.new_page()
            owner.goto(site.base)
            owner.get_by_label("用户名",exact=True).fill("caller")
            owner.get_by_label("密码",exact=True).fill(site.password)
            click(owner,"登录")
            expect(owner.locator("#ksp-status")).to_contain_text("2 个图元")
            owner.get_by_text("只读分享",exact=True).click()
            reference = png(owner, public)
            independent_grants(owner, public, site, first_id)
            click(owner,"01.kantureview · V1")
            expect(owner.locator("#ksp-status")).to_contain_text("1 条可见批注")
            expect(owner.locator("#ksp-notes")).to_contain_text("INTERNAL-MARKUP")
            expect(owner.locator("#ksp-notes")).not_to_contain_text("PRIVATE-PHOTO")
            parsed = owner.evaluate("""source => {
                const doc = KantuDxf.parse(source);
                return [doc.entities.length, doc.inserts.length, doc.layers.some(l => l.frozen),
                        doc.entities.some(e => e.hidden), doc.entities.some(e => e.parentLayers?.includes("ICE"))];
            }""", drawing(True))
            assert parsed[0] >= 8 and parsed[1] >= 3 and all(parsed[2:]), parsed
            assert png(owner, public) == reference, "Private content changed the public pixels"
            print("PASS privacy: same public pixels after hidden/frozen entities, parent blocks, nested inserts, review and media")
        finally:
            browser.close()
