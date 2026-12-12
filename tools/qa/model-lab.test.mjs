// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/model-lab.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const viewer=new URL('../../entry/src/main/resources/rawfile/viewer/',import.meta.url);
globalThis.window=globalThis;
for (const f of ['linked/feature-measure.js','linked/studio/model-lab.js','assets/part-mesh.js','assets/review/pin-mesh.js'])
  await import(new URL(f,viewer));
const {groupMeshes,analyze,interference,section,profile,exportMesh,exportReport,exportProfile}=KantuModelLab;
const approx=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<=e,`${x} ≠ ${y}`);
const close=(a,b,e)=>a.forEach((v,i)=>approx(v,b[i],e));
const mesh=(positions,index,id=0,name)=>({part:{index:id,name},positions,index,first:0,count:index?.length??positions.length/3});
const asPart=m=>groupMeshes([m])[0];
const indices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
function box(id=0,x=0,y=0,z=0,w=10,h=10,d=10) {
  return mesh([x,y,z,x+w,y,z,x+w,y+h,z,x,y+h,z,x,y,z+d,x+w,y,z+d,x+w,y+h,z+d,x,y+h,z+d],indices.slice(),id);
}
test('闭合实体、反向法线、重复顶点、镜像和远离原点的位姿',()=>{
  const m=box(0,0,0,0,10,5,3);
  const unindexed=mesh(m.index.flatMap(i=>m.positions.slice(i*3,i*3+3)));
  for (const part of [m,unindexed,{...m,index:m.index.slice().reverse()}]) {
    const r=analyze(groupMeshes([part]));
    approx(r.volume,150); approx(r.area,190); approx(r.mass,1.1775); close(r.centroid,[5,2.5,1.5]);
  }
  m.matrix=[0,-2,0,0,-1,0,0,0,0,0,1,0,1e8,2e8,1e8,1];
  const r=analyze(groupMeshes([m]),2.7);
  approx(r.volume,300); approx(r.mass,.81); close(r.centroid,[1e8-2.5,2e8-10,1e8+1.5]); close(r.size,[5,20,3]);
});
test('同色合并装配按索引段计算并按各零件密度加权',()=>{
  const p=box(), q=box(1,20), positions=[...p.positions,...q.positions];
  const shared=[...p.index,...q.index.map(i=>i+8)];
  const parts=groupMeshes([p,q].map((m,i)=>({...m,positions,index:shared,first:36*i})));
  const r=analyze(parts,part=>part.index===0?1:3);
  approx(r.volume,2000); approx(r.area,1200); approx(r.mass,4); close(r.centroid,[20,5,5]);
  assert.deepEqual(parts[1].size,[10,10,10]); assert.deepEqual(r.size,[30,10,10]);
  assert.throws(()=>analyze(parts,0),/密度/);
});
test('开口、朝向错误、非流形、无效坐标均不输出虚假体积',()=>{
  const m=box(); m.count-=3;
  const r=analyze(groupMeshes([m,box(1,20)]));
  assert.equal(r.rows[0].open,3); assert.equal(r.volume,null); assert.equal(r.mass,null); assert.equal(r.centroid,null);
  approx(r.area,1150);
  const n=box(); n.index.splice(0,3,0,1,2); assert.equal(analyze([asPart(n)]).volume,null);
  const k=box(); k.index.push(0,2,1); k.count+=3; assert.equal(analyze([asPart(k)]).volume,null);
  assert.throws(()=>groupMeshes([mesh([1,2,3],[0,1,2])]),/坐标/);
});
test('三角面干涉、内含、共面贴合、边接触与开口面相交',()=>{
  const a=asPart(box());
  for (const [other,want] of [[box(1,5,1,-1),'overlap'],[box(1,5),'overlap'],[box(1,1,1,1,2,3,4),'overlap'],
    [box(1,0),'overlap'],[box(1,10),'contact'],[box(1,10,10,10),'contact'],[box(1,10.001),'clear']]) {
    const b=asPart(other);
    assert.equal(interference(a,b).kind,want,`${b.min}`); assert.equal(interference(b,a).kind,want);
  }
  const sheet=mesh([1,2,1,1,8,1,20,8,1],null,1);
  assert.equal(interference(a,asPart(sheet)).kind,'surface');
  assert.throws(()=>interference(a,a),/不同零件/);
});
test('包围盒重叠但实体相离的四面体和小方块',()=>{
  const t=mesh([0,0,0,10,0,0,0,10,0,0,0,10],[0,2,1,0,1,3,0,3,2,1,2,3]);
  const part=asPart(t); approx(analyze([part]).volume,1000/6);
  assert.equal(interference(part,asPart(box(1,6,6,6,1,1,1))).kind,'clear');
  assert.equal(interference(part,asPart(box(1,2,2,2,5,5,5))).kind,'overlap');
  const cut=section([part],2,5); approx(cut.area,12.5); approx(cut.perimeter,10+Math.sqrt(50));
});
test('截面真实轮廓，扣除孔洞，开口不报面积，多件保留独立轮廓',()=>{
  const parts=groupMeshes([box(),box(1,20,0,0,2,5,8)]);
  const cut=section(parts,2,3); approx(cut.perimeter,54); approx(cut.area,110);
  const ring=(a,b)=>[[a,a,0],[b,a,0],[b,b,0],[a,b,0]].map((p,i,v)=>[p,v[(i+1)%4]]);
  approx(profile([...ring(0,10),...ring(2,8),...ring(4,6)],2).area,68);
  assert.equal(profile(ring(0,10).slice(1),2).area,null);
  assert.throws(()=>section(parts,2,11),/未切到/);
  window.KantuDxf={write:doc=>doc}; const doc=exportProfile(cut); delete window.KantuDxf;
  assert.equal(doc.layers.length,2); assert.equal(doc.entities.length,cut.lines.length);
  close(doc.entities[0].points[0],cut.lines[0][0].slice(0,2));
});
test('二进制 STL、OBJ、GLB 结构、长度、顶点坐标和毫米到米转换',()=>{
  const a=box(0,10), b=box(1,30); b.part.name='=1+1';
  const p=groupMeshes([a,b]), stl=exportMesh(p,'stl'), obj=exportMesh(p,'obj'), glb=exportMesh(p,'glb');
  assert.equal(stl.length,84+50*24); const d=new DataView(stl.buffer);
  assert.equal(d.getUint32(80,true),24); approx(d.getFloat32(96,true),10);
  assert.equal(obj.match(/^o /gm).length,2); assert.equal(obj.match(/^f /gm).length,24); assert.match(obj,/f 70 71 72/);
  const v=new DataView(glb.buffer), size=v.getUint32(12,true);
  assert.equal(v.getUint32(0,true),0x46546c67); assert.equal(v.getUint32(8,true),glb.length);
  const json=JSON.parse(new TextDecoder().decode(glb.slice(20,20+size)));
  assert.equal(json.nodes.length,2); assert.equal(json.accessors[2].count,36); approx(json.accessors[2].max[0],.04);
  approx(v.getFloat32(28+size,true),.01); approx(v.getFloat32(28+size+json.bufferViews[1].byteOffset,true),.03);
  assert.match(exportReport(analyze(p)),/'=1\+1/);
});
test('公开检具 KT102 与 KT101 交叉核对',()=>{
  const from=source=>groupMeshes(source.map(({p,i},n)=>mesh(p,i,n)));
  const r=analyze(from(PIN_MESH));
  close(r.size,[12,11.99627,36],.0001);
  approx(r.volume,2688.0888987,.001); approx(r.area,1306.696834,.001);
  close(r.centroid,[0,0,17.672897],.0001);
  // Two Ø8 lands spanning 22 mm and a central Ø12 section spanning 14 mm.
  assert.ok(Math.abs(r.volume - Math.PI*(16*22+36*14)) < 1.2);
  const plate=analyze(from(ARM_MESH));
  assert.equal(plate.triangles,2568); close(plate.size,[88,64,12],.0001);
  approx(plate.area,14534.40895,.002);
});
