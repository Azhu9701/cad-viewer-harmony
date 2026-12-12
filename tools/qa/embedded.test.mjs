// SPDX-License-Identifier: GPL-3.0-or-later
import test from "node:test";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
globalThis.window=globalThis;
const base=new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
await import(new URL("dxf.js",base));await import(new URL("embedded.js",base));
const D=KantuDxf,E=KantuEmbedded;
const fixture=kind=>execFileSync("python3",["-B",fileURLToPath(new URL("embedded_fixture.py",import.meta.url)),kind]);
for(const [kind,mime] of [["png","image/png"],["jpeg","image/jpeg"],["bmp","image/bmp"],["dib","image/bmp"]]) {
  test(`只取连续的 ${kind} 预览，未修改原始对象`,()=>{
    const source=fixture(kind),doc=D.parse(source);const [item]=doc.embedded;
    assert.equal(item.reason,undefined);assert.equal(item.mime,mime);assert.deepEqual([item.width,item.height],[8,6]);
    assert.deepEqual(item.points,[[0,0],[80,0],[0,60]]);assert.equal(doc.entities.length,1);
    assert.deepEqual(Buffer.from(D.encode(doc)),source);
    doc.entities[0].points[1]=[77,-10];const next=D.parse(D.write(doc));
    assert.deepEqual(next.embedded[0].bytes,item.bytes);
    const loss=D.exportPlan(doc,{format:"dwg",version:"R14"}).report.items;
    assert.ok(loss.some(i=>i.type==="OLE2FRAME" && i.handle==="21" && i.action==="省略"));
  });
}
test("拒绝链接、嵌入脚本、截断和坏 CRC，不触发外部请求",()=>{
  const raw=fixture("png").toString(),unknown=fixture("unknown").toString();
  const items=[raw.replace("71\n2\n","71\n1\n"),raw.replace(/90\n[0-9]+\n310/,"90\n99999999\n310"),
    raw.replace("49444154","49444155"),raw.replace("89504E47","ZZZZZZZZ"),unknown,
    unknown.replace("unknown-data", "https://example.invalid/image.bmp")];
  const attempted=[];globalThis.fetch=uri=>{attempted.push(uri);throw Error("unexpected");};
  for(const text of items){const doc=D.parse(text);assert.ok(doc.embedded[0].reason);assert.equal(doc.embedded[0].bytes,undefined);assert.equal(D.write(doc),text);}
  assert.deepEqual(attempted,[]);
});
test("按层继承、显式覆盖、比例、点划线和图层开关互不污染",()=>{
  const d=D.parse(fixture("png")),e=d.entities[0];
  assert.deepEqual(E.dash(d,e,1),[12,6]);assert.deepEqual(E.dash(d,e,2),[24,12]);
  assert.deepEqual(E.dash(d,{...e,lineType:"CONTINUOUS"},2),[]);
  assert.deepEqual(E.dash(E.setLayer(d,"虚线",{lineTypeEnabled:false}),e,2),[]);
  assert.deepEqual(E.dash(d,e,2),[24,12]);
  const hidden=E.setLayer(d,"预览",{visible:false});
  assert.equal(D.parse(D.write(hidden)).layers.find(l=>l.name==="预览").visible,false);
  const solid=E.setLayer(d,"虚线",{lineType:"CONTINUOUS"});
  assert.deepEqual(E.dash(D.parse(D.write(solid)),e),[]);
  const dot={...d,lineTypes:[{name:"DASHED",pattern:[4,-2,0,-2]}]};
  assert.deepEqual(E.dash(dot,e),[12,6,1,6]);
  const complex={...d,lineTypes:[{name:"DASHED",complex:true,pattern:[4,-2]}]};
  assert.deepEqual(E.dash(complex,e),[]);
  const rebuilt=D.parse(D.encode(d,{version:"2018"})); assert.deepEqual(E.dash(rebuilt,rebuilt.entities[0]),[12,6]);
});
test("图层改名更新表、图元、块和层引用，同时保留标注原字符串",()=>{
  const d=D.create();d.layers.push({name:"旧图层",lineType:"CONTINUOUS",color:"#ff0000",visible:true});
  const meta=JSON.stringify({ref:"S-11"});
  d.entities=[{type:"text",points:[[0,0]],height:2,layer:"旧图层",text:"长度",kantuDim:meta}];
  const withBlock=D.insertBlock(d,{name:"组件",entities:[{type:"line",layer:"旧图层",points:[[0,0],[3,4]]}]});
  const renamed=D.renameLayer(withBlock,"旧图层","新图层");const raw=D.write(renamed);
  assert.doesNotMatch(raw,/旧图层/);assert.ok(renamed.entities.every(e=>e.layer==="新图层"));
  assert.equal(renamed.entities[0].kantuDim,meta);assert.equal(D.blockDefinition(renamed,"组件").entities[0].layer,"新图层");
  assert.throws(()=>D.renameLayer(withBlock,"旧图层","0"),/同名/);
});
