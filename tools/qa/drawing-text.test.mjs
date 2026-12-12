// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/drawing-text.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
globalThis.window=globalThis;
await import("../../entry/src/main/resources/rawfile/viewer/linked/studio/drawing-text.js");
const T=KantuDrawingText;
const tri=[[0,0],[20,0],[0,20]];
const item=(text,x,y,more={})=>({type:"text",points:[[x,y]],height:2,text,layer:"MAIN",...more});
const doc={layers:[{name:"MAIN"},{name:"OFF",visible:false},{name:"FROZEN",frozen:true},{name:"LOCK",locked:true}],
  entities:[item("A",3,3),item("B",12,12),item("edge",10,10),item("locked",2,8,{layer:"LOCK"}),
    item("frozen",1,1,{layer:"FROZEN"}),item("off",2,1,{layer:"OFF"}),item("other",1,1,{layout:"Layout1"}),item("hidden",2,6,{hidden:true})]};
test("triangle excludes its bounding-box corners, includes edges and filters the active layout",()=>{
  assert.deepEqual(T.selectText(doc,"Model",tri).map(e=>e.text),["edge","locked","A"]);
  assert.equal(T.selectText(doc,"Layout1",tri).length,1);
  assert.deepEqual(T.selectText(doc,"Model",tri,{query:"EdGe"}).map(e=>e.text),["edge"]);
  assert.equal(T.selectText(doc,"Model",tri,{visible:()=>false}).length,0);
});
test("concave area, notch, rotated crossing and full containment use the actual polygon",()=>{
  const shape=[[0,0],[8,0],[8,8],[5,8],[5,3],[3,3],[3,8],[0,8]];
  assert.ok(T.inside([1,6],shape));assert.ok(!T.inside([4,6],shape));
  const word=item("012345",2,5,{height:1});
  const data={entities:[word],layers:[]};
  assert.equal(T.selectText(data,"Model",shape,{mode:"inside"}).length,0);
  assert.equal(T.selectText(data,"Model",shape,{mode:"cross"}).length,1);
  const rotated={...data,entities:[item("Vertical",5,-2,{height:2,rotation:Math.PI/2})]};
  assert.equal(T.selectText(rotated,"Model",tri,{mode:"anchor"}).length,0);
  assert.equal(T.selectText(rotated,"Model",tri,{mode:"cross"}).length,1);
  assert.throws(()=>T.polygon([[0,0],[12,12],[0,12],[12,0]]),/交叉/);
  assert.throws(()=>T.polygon([[0,0],[1,1]]),/顶点/);
});
test("font diagnostics and malformed sfnt rejection avoid loading drawing paths",()=>{
  const d={textStyles:[{name:"A",font:"Folder/Missing.ttf"},{name:"B",font:"hztxt.shx",bigFont:"gbcbig.shx"}],
    entities:[item("a",0,0,{textStyle:"A"}),item("b",0,0,{textStyle:"B"}),item("c",0,0,{textStyle:"Unknown"})]};
  assert.deepEqual(T.fontReport(d).map(x=>x.missing),[true,true,true]);
  assert.equal(T.fontReport(d,name=>name==="Missing")[0].missing,false);
  assert.equal(T.fontReport(d)[0].filename,"Missing.ttf");
  assert.throws(()=>T.fontFile(new Uint8Array(5)),/长度/);
  assert.throws(()=>T.fontFile(Uint8Array.from([116,116,99,102,0,1,0,0,0,0,0,200])),/数量/);
  const bad=Uint8Array.from([116,116,99,102,0,1,0,0,0,0,0,1,255,255,255,255]);
  assert.throws(()=>T.fontFile(bad).extract(0),/越界/);
});
test("cleanup preserves imported layers, locked layers, hidden references, blocks, hatches and objects",()=>{
  const data={layers:["empty","legacy","used","locked","block","ink","pic","0"].map(name=>({name,userCreated:true,locked:name==="locked"})),
    entities:[item("a",0,0,{layer:"used",hidden:true})],blocks:{B:{entities:[{layer:"block"}]}},hatches:[{layer:"ink"}],embedded:[{layer:"pic"}]};
  const initial=new Map([["legacy",{name:"legacy",visible:true,frozen:false,color:"#334455"}]]);
  assert.deepEqual(T.emptyLayers(data,initial).map(l=>l.name),["empty"]);
  assert.equal(T.restore(data,initial).layers[1].color,"#334455");assert.equal(data.layers[1].color,undefined);
  assert.ok(T.annotation({ktReviewId:"A"}));assert.ok(T.annotation({layer:"KT-DIM-aligned-001"}));assert.ok(!T.annotation({layer:"0"}));
});
