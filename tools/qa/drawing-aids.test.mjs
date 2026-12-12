// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/drawing-aids.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
globalThis.window=globalThis;
const root=new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
for (const name of ["dxf","measurement","drawing","dimensions","drawing-aids"]) await import(new URL(name+".js",root));
const A=KantuDrawingAids, D=KantuDxf, M=KantuDimensions;
const near=(a,b,d=.1)=>assert.ok(Math.abs(a-b)<d,`${a} ≠ ${b}`);
const circle=(radius=40,span=Math.PI*2)=>Array.from({length:91},(_,i)=>{
  const a=span*i/90,r=radius+Math.sin(i*.86);return [90+r*Math.cos(a),180+r*Math.sin(a)];
});
const rect=[[0,0],[110,0],[110,60],[0,60],[0,1]];
const turn=(points,t)=>points.map(([x,y])=>[30+x*Math.cos(t)-y*Math.sin(t),35+y*Math.cos(t)+x*Math.sin(t)]);
test("variable-speed lines, rotated rectangles and noisy circles",()=>{
  const line=Array.from({length:50},(_,i)=>[i*i/20,Math.cos(i*1.3)]);
  assert.equal(A.recognize(line).type,"line");
  for(const angle of [0,.23,1.17,2.06]){
    const box=A.recognize(turn(rect,angle));assert.equal(box.type,"polyline");assert.equal(box.closed,true);
    near(KantuMeasurements.measures(box).area,6600,200);
  }
  for(const trace of [circle(),circle().reverse()]) {
    const result=A.recognize(trace);assert.equal(result.type,"circle");near(result.r,40,.6);near(result.points[0][0],90,.7);
  }
});
test("rejects taps, short marks, zigzags, triangles, open arcs and crossed paths",()=>{
  for(const p of [[],[[0,0]],[[0,1],[5,0]],[[0,0],[40,50],[80,0]],[[0,0],[50,80],[100,0],[0,0]],circle(50,Math.PI),
    [[0,0],[30,70],[60,0],[90,70],[120,0]],[[0,0],[100,70],[100,0],[0,70],[0,0]]])assert.throws(()=>A.recognize(p));
});
test("through-point offset uses normal distance, with the correct side and no zero-radius output",()=>{
  const g=KantuDrawing.geometry, p=[14,-4], line={type:"line",points:[[0,0],[10,0]]};
  near(A.offsetDistance(line,p),4);assert.deepEqual(g.offset(line,A.offsetDistance(line,p),p).points,[[0,-4],[10,-4]]);
  const disk={type:"circle",points:[[0,0]],r:8};
  near(A.offsetDistance(disk,[0,3]),5);near(g.offset(disk,5,[0,3]).r,3);
  assert.throws(()=>g.offset(disk,8,[0,0]),/半径/);
  assert.throws(()=>A.offsetDistance({...line,type:"polyline",bulges:[1,0]},p));
});
function fixture(){
  const doc=D.create(), line={type:"line",layer:"主体",id:"line",points:[[0,0],[12,0]]};
  doc.layers.push({name:"主体",color:"#ba3030",visible:true,locked:false});
  doc.entities.push(line,{id:"t1",type:"text",points:[[2,2]],text:"标准件 AB12",height:2,layer:"主体"},
    {id:"t2",type:"text",points:[[5,2]],text:"标准件 AB12",height:2,layer:"主体",color:"#00ff00"},
    {id:"t3",type:"text",points:[[5,9]],text:"标准件 AB12",height:2,layer:"主体",hidden:true});
  const dim=M.build("aligned",[line],{height:1,offset:3,precision:3});
  doc.entities.push(...dim.parts.map((e,i)=>({...e,id:"dim"+i})));
  doc.layers.push({name:dim.parts[0].layer,visible:true,locked:false});
  return doc;
}
test("layer filter combines text and inherited or explicit colour, respecting hidden layers",()=>{
  const doc=fixture();
  assert.deepEqual(A.filterLayer(doc,{layer:"主体",text:"ab",color:"#BA3030"}).map(e=>e.id),["t1"]);
  assert.deepEqual(A.filterLayer(doc,{layer:"主体",text:"件",color:"#00FF00"}).map(e=>e.id),["t2"]);
  assert.equal(A.filterLayer(doc,{layer:"主体"},()=>false).length,0);
  doc.layers.find(l=>l.name==="主体").visible=false;assert.equal(A.filterLayer(doc,{layer:"主体"}).length,0);
});
test("DXF table rename rebinds linked dimensions after ID changes without changing the input",()=>{
  const doc=fixture();
  assert.throws(()=>A.renameLayer(doc,"0","另一个"));assert.throws(()=>A.renameLayer(doc,"主体","0"));
  assert.throws(()=>A.renameLayer(doc,"主体","a/b"));
  const moved=A.renameLayer(doc,"主体","装配"), again=D.parse(D.encode(moved));
  assert.ok(doc.layers.some(l=>l.name==="主体"));
  assert.ok(again.layers.some(l=>l.name==="装配"));assert.ok(!again.layers.some(l=>l.name==="主体"));
  assert.equal(again.entities.filter(e=>e.layer==="装配").length,4);
  const changed={...again,entities:again.entities.map(e=>e.type==="line"&&e.layer==="装配"?{...e,points:[[0,0],[21,0]]}:e)};
  const r=M.reconcile(again,changed);assert.equal(r.entities.find(e=>e.kantuDim).text,"21.000",r.message);
  doc.layers.find(l=>l.name==="主体").locked=true;assert.throws(()=>A.renameLayer(doc,"主体","重命名"),/解锁/);
});
