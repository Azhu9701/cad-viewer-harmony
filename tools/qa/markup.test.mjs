// SPDX-License-Identifier: GPL-3.0-or-later
// node tools/qa/markup.test.mjs
import assert from "node:assert/strict";
globalThis.window = globalThis;
const root = new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
await import(new URL("dxf.js",root));
await import(new URL("markup.js",root));
const M = window.KantuMarkup, DX = window.KantuDxf;
const doc = DX.create();
doc.entities.push({id:"base",type:"line",layer:"0",points:[[2,3],[15,9]]});
doc.layers.push({name:"KT-审阅",visible:true,color:"#0044cc"});
const mark=(id,kind,points,note="复核",asset="")=>({id,kind,points,note,asset,layout:"Model",category:"质检",color:"#cb402a",width:2,size:1.5,hidden:false});
const line = mark("a","arrow",[[1,4],[6,7]]);
const png=Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRmgAAAAASUVORK5CYII=","base64"));
const image=M.attachment("photo","现场.png",png);
const photo=mark("b","photo",[[4,5]],"接头",image.id);
let s=M.edit(M.blank(),"首批",[line,photo],[],[image]);
const shapes=["rect","ellipse","cloud","pen","leader"].map(kind=>mark(kind,kind,[[1,1],[12,8]]));
shapes.push(mark("number","number",[[10,2]],"12"), mark("text","text",[[0,0]],"复核\n尺寸"));
s=M.edit(s,"几何",shapes);
s=M.edit(s,"隐藏",[{...line,hidden:true}]);
s=M.edit(s,"删除",[],[photo.id]);
const beforeDelete={...s,cursor:s.cursor-1};
const compiled=M.compile(doc,beforeDelete);
assert.equal(compiled.entities.some(e=>e.ktReviewId==="a"),false);
assert.equal(compiled.entities.filter(e=>e.ktReviewId==="text").length,2);
assert.equal(compiled.layers.at(-1).name,"KT-审阅-1");
assert.equal(compiled.layers.at(-1).locked,true);
assert.equal(M.compile(compiled,beforeDelete).entities.length,compiled.entities.length);
assert.equal(doc.entities.length,1);
const printed=DX.parse(DX.write(compiled));
assert.equal(printed.entities.length,compiled.entities.length);
assert.ok(printed.entities.some(e=>e.text==="尺寸"));
const bytes=await M.encode(compiled,"装配图.dxf",beforeDelete).arrayBuffer();
const raw=JSON.parse(new TextDecoder().decode(bytes));
assert.equal(raw.format,"org.kantu.review");
assert.equal(raw.version,1);
assert.deepEqual(Buffer.from(raw.review.assets[0].data,"base64"),Buffer.from(png));
const decoded=M.decode(bytes);
assert.equal(decoded.doc.entities.length,1);
assert.deepEqual(decoded.doc.entities[0].points,[[2,3],[15,9]]);
assert.deepEqual(decoded.state,beforeDelete);
assert.equal(M.materialize(decoded.state).length,9);
assert.equal(M.materialize({...decoded.state,cursor:4}).some(m=>m.id==="b"),false);
const replaced=M.edit({...s,cursor:1},"分支",[mark("new","text",[[0,0]])]);
assert.equal(replaced.events.length,2);
assert.equal(M.materialize(replaced).length,3);
assert.equal(M.edit({...s,cursor:0},"新内容",[line]).assets.length,0);
for(const transform of [o=>o.version=5,o=>o.review.assets=[],o=>o.review.cursor=99,o=>o.review.events[0].put[0].points=[["NaN",0]],
  o=>o.review.assets[0].mime="image/svg+xml",o=>o.review.events[0].put[0].color="url(x)",o=>o.dxf="unrelated"]) {
  const bad=structuredClone(raw); transform(bad);
  assert.throws(()=>M.decode(new TextEncoder().encode(JSON.stringify(bad))));
}
assert.throws(()=>M.attachment("video","wrong.mp4",png));
assert.throws(()=>M.decode(new TextEncoder().encode("KKF")));
console.log(`Markup roundtrip OK: ${compiled.entities.length} DXF entities, ${decoded.state.events.length} revisions, embedded PNG equality, 9 rejection checks`);
