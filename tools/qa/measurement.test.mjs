// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/measurement.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
globalThis.window=globalThis;
const dir=new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
for(const script of ["dxf","measurement","drawing","dimensions"]) await import(new URL(script+".js",dir));
const M=KantuMeasurements, D=KantuDxf, A=KantuDimensions, g=KantuDrawing.geometry;
const pi=Math.PI, near=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<t,`${x} ≠ ${y}`);
const line={id:"src",type:"line",points:[[0,0],[3,4]],layer:"0"};
const poly={type:"polyline",id:"arc",points:[[0,0],[2,0]],vertices:[[0,0],[2,0]],bulges:[1,0],closed:true,constantWidth:1.5,layer:"0"};
const ellipse={type:"ellipse",points:[[0,0],[2,0]],ratio:.5,start:0,end:2*pi};
test("SHA-256 matches standard digests at padding boundaries and on a DXF round trip",()=>{
  for(const n of [0,3,55,56,63,64,65,127,256,1024]) {
    const bytes=Uint8Array.from({length:n},(_,i)=>i%256);
    assert.equal(M.digest(bytes),createHash("sha256").update(bytes).digest("hex"));
  }
  const doc=D.create();doc.entities.push(line);
  const bytes=D.encode(doc);assert.equal(M.fingerprint(doc),createHash("sha256").update(bytes).digest("hex"));
  assert.equal(M.fingerprint(doc),M.fingerprint(D.parse(bytes)));
  assert.notEqual(M.fingerprint(doc),M.fingerprint(D.create()));
});
test("signed bulges include arc segments and closure, even at large coordinates",()=>{
  for(const b of [1,-1]){
    const result=M.measures({...poly,vertices:[[1e9,5e8],[1e9+2,5e8]],bulges:[b,0]});
    near(result.length,pi+2);near(result.area,pi/2);near(result.segments[0],pi);
  }
  near(M.measures({...poly,bulges:[1,1]}).area,pi);
  const mirror=g.transform(poly,"mirror",[0,0],[0,1]);assert.equal(mirror.bulges[0],-1);
  const twice=g.transform(mirror,"scale",[0,0],2);near(M.measures(twice).area,2*pi);near(twice.constantWidth,3);
  const p=M.divide({...poly,closed:false},2)[0];near(p[0],1);near(p[1],-1);
  assert.equal(M.divide({...line,points:[[0,0],[12,0]]},4).length,3);
  assert.throws(()=>M.divide(line,1),/等分/);
});
test("ellipse integral, open arc without closing chord and exact ellipse area",()=>{
  near(M.measures(ellipse).length,9.688448220547676,1e-10);near(M.measures(ellipse).area,2*pi);
  const open=M.measures({...ellipse,start:1.5*pi,end:.5*pi});near(open.length,4.844224110273838);assert.equal(open.area,0);
  const quarter=M.divide(ellipse,4)[1];near(quarter[0],0);near(quarter[1],1);
  const arc=M.measures({type:"arc",start:1.5*pi,end:.5*pi,r:5});near(arc.length,5*pi);
});
test("rational quadratic quarter-circle and closed spline area use control data",()=>{
  const spline={degree:2,controlPoints:[[1,0],[1,1],[0,1]],knots:[0,0,0,1,1,1],weights:[1,Math.SQRT1_2,1]};
  const e={type:"polyline",sourceType:"SPLINE",spline,points:[[1,0],[0,1]]};
  near(M.measures(e).length,pi/2,1e-10);near(M.measures(g.transform(e,"scale",[0,0],3)).length,3*pi/2);
  const square={degree:1,controlPoints:[[0,0],[5,0],[5,6],[0,6],[0,0]],knots:[0,0,1,2,3,4,4],closed:true};
  near(M.measures({...e,spline:square}).area,30);
  assert.equal(M.measures({...e,spline:null}).approximate,true);
});
test("linked dimensions follow source, protect hidden/locked layers and survive DXF",()=>{
  const doc=D.create(), dim=A.build("aligned",[line],{height:1,offset:2,style:"tick",precision:3});
  assert.equal(dim.linked,true);doc.entities=[line,...dim.parts.map((e,i)=>({...e,id:"d"+i}))];
  doc.layers.push({name:dim.parts[0].layer,color:"#2054ed",visible:true,locked:false});
  for(const model of [doc,D.parse(D.encode(doc))]) {
    const target=model.entities.find(e=>e.layer==="0" && e.type==="line");
    assert.ok(model.entities.find(e=>e.kantuDim),"missing XDATA");
    const next={...model,entities:model.entities.map(e=>e===target?{...e,points:[[0,0],[6,8]]}:e)};
    const result=A.reconcile(model,next);
    assert.equal(result.entities.find(e=>e.type==="text").text,"10.000",result.message);
    assert.equal(model.entities.find(e=>e.type==="text").text,"5.000");
    for(const props of [{locked:true},{visible:false}]) {
      const guarded=A.reconcile(model,{...next,layers:model.layers.map(l=>l.name===dim.parts[0].layer?{...l,...props}:l)});
      assert.match(guarded.message,/锁定|隐藏/);assert.equal(guarded.entities.find(e=>e.type==="text").text,"5.000");
    }
    assert.match(A.reconcile(model,{...next,entities:next.entities.filter(e=>e.id!==target.id)}).message,/缺失/);
  }
  assert.equal(A.build("radius",[{type:"circle",points:[[0,0]],r:2}]).linked,false);
});
test("measurement packages reject wrong drawing, forged values, corrupted JSON and duplicate ids",()=>{
  const doc=D.create();doc.entities.push(line);const fp=M.fingerprint(doc);
  const row={id:M.token(),created:1,type:"distance",label:"板长",points:line.points,layout:"Model",ratio:2,precision:3,
    unit:doc.unit||"单位",drawingValue:5,value:10,reviews:[]};
  const pack=rows=>M.encode(fp,doc.unit,rows);
  const result=M.validate(pack([row]),doc,fp);assert.deepEqual(result,[row]);
  assert.throws(()=>M.validate(pack([row]),doc,M.fingerprint(D.create())),/指纹/);
  assert.throws(()=>M.validate(pack([{...row,value:11}]),doc,fp),/测量值/);
  assert.throws(()=>M.validate(pack([row,row]),doc,fp),/记录/);
  assert.throws(()=>M.validate(pack([row]).replace("板长","错误"),doc,fp),/校验/);
  assert.throws(()=>M.validate("{",doc,fp),/JSON/);
  const later={...row,reviews:[{id:M.token(),created:2,reviewer:"甲",note:"复测",verdict:"recheck"}]};
  assert.deepEqual(M.merge([row],[later,later]),[later]);
  assert.throws(()=>M.merge([row],[{...row,value:99}]),/冲突/);
});
