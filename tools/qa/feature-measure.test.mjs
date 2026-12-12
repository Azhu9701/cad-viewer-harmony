// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Azhu9701
// Run with node --test tools/qa/feature-measure.test.mjs. No npm dependencies.
import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const viewer = new URL("../../entry/src/main/resources/rawfile/viewer/",import.meta.url);
globalThis.window=globalThis;
await import(new URL("linked/feature-measure.js",viewer));
await import(new URL("assets/part-mesh.js",viewer));
await import(new URL("assets/review/pin-mesh.js",viewer));
const {topology,snap,result,fitCircle,section,sectionPoint,stepEvidence}=globalThis.CadFeatureMeasure;
const part={index:0,name:"测试件"};
const mesh=(positions,index=null) => ({positions,index,part,first:0,count:index?.length ?? positions.length/3});
const approx=(a,b,e=1e-5) => assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
const hit=(point,triangle=0,tolerance=.3) => ({point,triangle,tolerance,part});
const circle=(r,s=r,n=32) => Array.from({length:n},(_,i) => [r*Math.cos(i*2*Math.PI/n),s*Math.sin(i*2*Math.PI/n),0]);
const plate=mesh([0,0,0, 10,0,0, 10,5,0, 0,5,0],[0,1,2,0,2,3]);
const cube=mesh([...plate.positions,...plate.positions.map((v,i) => i%3===2?3:v)],
  [...plate.index,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]);
function annulus(x,z) {
  const positions=[], inner=circle(4), outer=circle(10);
  for (let i=0;i<inner.length;i++) {
    const j=(i+1)%inner.length;
    for (const [u,v] of [inner[i],outer[i],outer[j],inner[i],outer[j],inner[j]]) positions.push(u+x,v,z);
  }
  return topology(mesh(positions));
}
test("边吸附不选三角对角线，面吸附覆盖整个共面区域",() => {
  const t=topology(plate);
  const edge=snap("edge",t,hit([4,.1,0]));
  assert.deepEqual(edge.point,[4,0,0]);
  assert.equal(result("edge",[edge]).value,10);
  assert.throws(() => snap("edge",t,hit([5,2.5,0])),/棱边/);
  assert.throws(() => snap("edge",t,{...hit([4,.1,0]),visible:()=>false}),/棱边/);
  const face=snap("face",t,hit([5,2.5,0]));
  assert.equal(face.triangles,2); assert.equal(result("face",[face]).value,50);
  assert.throws(() => snap("face",topology(mesh([0,0,0, 0,1,0, 0,2,0])),hit([0,1,0])),/退化/);
});
test("孔径、圆心、平行轴投影距，拒绝同轴与假圆",() => {
  const t=annulus(100,8);
  const a=snap("diameter",t,hit([104.01,0,8])), b=snap("centerDistance",annulus(130,17),hit([134.01,0,17]));
  assert.equal(a.side,"内孔边"); approx(result("diameter",[a]).value,8);
  result("center",[a]).value.forEach((x,i)=>approx(x,[100,0,8][i]));
  approx(result("centerDistance",[a,b]).value,30);
  assert.throws(()=>result("centerDistance",[a,a]),/同轴/);
  assert.throws(()=>fitCircle(circle(6,4)),/圆/);
  assert.throws(()=>fitCircle(circle(6).slice(0,20)),/缺口/);
  assert.throws(()=>fitCircle(circle(6,6,5)),/不足/);
  assert.throws(()=>fitCircle(circle(6).map(([x,y],i)=>[x,y,i===6?.5:0])),/共面/);
  const oblique=circle(3).map(([x,y])=>[1e5+x,2e5+y*.6,3e5+y*.8]);
  approx(fitCircle(oblique).radius,3);
});
test("平面法向间距，拒绝重合和不平行平面",() => {
  const t=topology(cube);
  const a=snap("planeDistance",t,hit([1,2,0])),b=snap("planeDistance",t,hit([9,4,3],2));
  const c=snap("planeDistance",t,hit([5,0,1],4));
  approx(result("planeDistance",[a,b]).value,3);
  assert.throws(()=>result("planeDistance",[a,a]),/重合/);
  assert.throws(()=>result("planeDistance",[a,{...a,point:[2,1,0.000012]}]),/低于显示精度/);
  approx(result("planeDistance",[a,{...a,point:[2,1,0.0001]}]).value,0.0001);
  assert.throws(()=>result("planeDistance",[a,c]),/不平行/);
});
test("截面为实际三角形交线，支持边上吸附，越界不报假结果",() => {
  const cut=section([cube],"z",1.5);
  assert.deepEqual(cut.evidence.size,[10,5]); approx(cut.evidence.total,30);
  assert.deepEqual(sectionPoint(cut,[.1,3,1.5],.2),[0,3,1.5]);
  assert.throws(()=>section([cube],"x",-1),/未切到/);
  assert.throws(()=>sectionPoint(cut,[5,2,1.5],.2),/交线/);
  const wedge=mesh([0,0,0, 10,0,0, 0,5,0, 0,0,4],[0,1,2,0,1,3,0,2,3,1,2,3]);
  assert.deepEqual(section([wedge],"z",2).evidence.size,[5,2.5]);
});
// KT101 has an undersized R18.70 bore. KT102 has two distinct coaxial Ø8 lands.
for (const [name,raw,target,diameter] of [["r19",ARM_MESH[0],[18.7,0,12],37.4],
  ["pin",PIN_MESH[0],[4,0,36],8]]) {
  test(`真实 ${name} 网格拟合与同源 STEP 实体匹配`,async () => {
    const bytes=await readFile(new URL(`assets/review/${name}.step`,viewer));
    const source=stepEvidence(bytes);
    const t=topology(mesh(raw.p,raw.i));
    const triangle=t.faces.findIndex(f=>f?.edges.some(e=>Math.hypot(...t.points[e.u].map((v,i)=>v-target[i]))<.01));
    assert.ok(triangle>=0,`${name} lacks a rim vertex at ${target}`);
    const p=hit(target,triangle,.1);
    const estimate=result("diameter",[snap("diameter",t,p)]);
    const native=result("diameter",[snap("diameter",t,p,source)]);
    assert.equal(estimate.source,"mesh"); approx(estimate.value,diameter,.001);
    assert.equal(native.source,"native"); approx(native.value,diameter);
    assert.ok(native.entities.length);
    const center=result("center",[snap("center",t,p,source)]);
    assert.equal(center.source,"native");
    assert.equal(center.value.length,3);
    center.value.forEach((v,i)=>approx(v,[0,0,target[2]][i]));
    const shifted=source.map(s=>({...s,point:[s.point[0]+1,...s.point.slice(1)]}));
    assert.equal(result("diameter",[snap("diameter",t,p,shifted)]).source,"mesh");
    console.log({name,triangle,estimate:estimate.value,nominal:native.value,entities:native.entities});
  });
}
