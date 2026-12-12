// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/model-analysis.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const target=new URL('../../entry/src/main/resources/rawfile/viewer/linked/studio/',import.meta.url);
globalThis.window=globalThis;
for(const name of ['model-analysis.js','model-lab.js']) await import(new URL(name,target));
const A=KantuModelAnalysis, {groupMeshes,exportMesh}=KantuModelLab;
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`);
const wrap=(positions,index,id=0)=>({part:{index:id,name:`件 ${id+1}`},positions,index,first:0,count:index.length});
function block(i=0,x=0,y=0,z=0,L=10,b=10,t=10) {
  return wrap([x,y,z,x+L,y,z,x+L,y+b,z,x,y+b,z,x,y,z+t,x+L,y,z+t,x+L,y+b,z+t,x,y+b,z+t],
    [0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7],i);
}
function ring(n=48,r=6,R=10,t=2){
  const p=[],index=[];
  for(let j=0;j<n;j++){
    const theta=j*2*Math.PI/n;for(const h of [0,t])for(const radius of [R,r])p.push(radius*Math.cos(theta),radius*Math.sin(theta),h);
    const a=j*4,b=((j+1)%n)*4;
    index.push(a,a+1,b+1,a,b+1,b, a+2,b+2,b+3,a+2,b+3,a+3, a,b,b+2,a,b+2,a+2, a+1,a+3,b+3,a+1,b+3,b+1);
  }
  return wrap(p,index);
}
const center=g=>[0,1,2].map(k=>g.vertices.reduce((s,p)=>s+p[k],0)/3);
test('选点从内孔向外壁及反向均取首个出口，不穿过空腔',()=>{
  const m=ring(),[part]=groupMeshes([m]);
  for(const id of [4,6,124,126]) {
    const p=center(A.geometry(part,m,id)), r=A.thickness(part,m,id,p);
    near(r.value,4*Math.cos(Math.PI/48)); near(r.to[2],p[2]);assert.notEqual(r.entry,r.exit);
  }
  near(A.thickness(part,m,2,center(A.geometry(part,m,2))).value,2);
});
test('镜像与非均匀缩放后厚度按装配坐标。棱边、开口和错误面号拒绝',()=>{
  const m=block(0,0,0,0,15,12,2);m.matrix=[0,-1,0,0,-1,0,0,0,0,0,2,0,10,20,30,1];
  const [part]=groupMeshes([m]), face=A.geometry(part,m,2);
  const r=A.thickness(part,m,2,center(face));near(r.value,4);near(r.to[2],30);
  assert.throws(()=>A.thickness(part,m,2,face.vertices[0]),/棱边|面内部/);
  assert.throws(()=>A.thickness(part,m,400,[0,0,0]),/编号/);
  const open=block();open.count-=3;const [sheet]=groupMeshes([open]);
  assert.throws(()=>A.thickness(sheet,open,2,[1,1,10]),/开口/);
});
test('多件扫描区分穿入、内含、接触、孔内悬空与取消',async()=>{
  const parts=groupMeshes([block(0),block(1,5),block(2,15),block(3,60),block(4,1,1,1,2,2,2)]);
  const r=await A.scan(parts);assert.deepEqual([r.total,r.clear,r.overlap,r.contact,r.unknown],[10,7,2,1,0]);
  assert.equal((await A.scan(groupMeshes([ring(),block(1,-1,-1,.5,2,2,1)]))).clear,1);
  await assert.rejects(A.scan(parts,{cancelled:()=>true}),/取消/);
  await assert.rejects(A.scan([parts[0]]),/两个/);
});
test('平板保留圆孔多边形，斜壁、厚块及非闭合件不展开',()=>{
  const p=ring();p.matrix=[1,0,0,0,0,0,1,0,0,-1,0,0,30,50,10,1];
  const r=A.flatPattern(groupMeshes([p])[0]);
  assert.equal(r.rings.length,2);near(r.thickness,2);near(r.area,24*(100-36)*Math.sin(Math.PI/24));
  const slanted=block(0,0,0,0,30,20,2);slanted.positions[12]+=.75;
  const open=block();open.count-=3;
  for (const m of [slanted,block(),open])assert.throws(()=>A.flatPattern(groupMeshes([m])[0]),/平板/);
});
test('网格属性与标量读取，恒定值、上下限、索引和签名校验',()=>{
  const m=block(1,0,0,3,10,20,2),parts=groupMeshes([m]),info=A.meshInfo(parts[0]);
  assert.deepEqual([info.vertices,info.triangles,info.open],[8,12,0]);
  const f=A.field(parts,'z');assert.deepEqual([f.low,f.high],[3,5]);
  const csv=A.scalarCSV(parts,'abc',f), data=A.readScalars(parts,'abc',csv);
  assert.equal(data.get(1)[0],3);assert.equal(data.get(1)[2],5);
  assert.equal(A.field(parts,'csv',data).values.get(m)[0],3);
  assert.throws(()=>A.field(parts,'x',null,[2,2]),/色阶/);
  assert.throws(()=>A.readScalars(parts,'bad',csv),/匹配/);
  assert.throws(()=>A.readScalars(parts,'abc',csv+'\n2,1,5'),/重复/);
  assert.throws(()=>A.readScalars(parts,'abc',csv.split('\n').slice(0,-1).join('\n')),/缺少/);
  assert.deepEqual(A.colorAt(0,1,2),A.colorAt(1,1,2));assert.ok(A.colorAt(3,3,3).every(Number.isFinite));
});
test('实测 GLB 不透明度、金属度、粗糙度、色彩格式和异常输入',()=>{
  const parts=groupMeshes([block(0)]);parts[0].finish={color:0xff8000,opacity:.4,metalness:.8,roughness:.18};
  const file=exportMesh(parts,'glb'),len=new DataView(file.buffer).getUint32(12,true);
  const d=JSON.parse(new TextDecoder().decode(file.slice(20,20+len)));
  const f=d.materials[d.meshes[0].primitives[0].material];
  assert.equal(f.alphaMode,'BLEND');assert.deepEqual(f.pbrMetallicRoughness.baseColorFactor,[1,A.linear(0x008000)[1],0,.4]);
  near(f.pbrMetallicRoughness.metallicFactor,.8);near(f.pbrMetallicRoughness.roughnessFactor,.18);
  assert.equal(A.validFinish({...parts[0].finish,opacity:1.2}),false);
});
test('纯点集不伪造三角面，原始标量按点顺序、世界坐标与 CSV 往返',()=>{
  const data=new Float32Array([.5,1.5,3,-4]);
  const m={points:true,part:{index:0,name:'cloud'},first:0,count:4,positions:[0,0,0,1,0,1,1,1,2,2,3,5],
    matrix:[1,0,0,0,0,1,0,0,0,0,1,0,10,20,30,1],scalarFields:[{name:'应力',unit:'MPa',values:data}]};
  const parts=groupMeshes([m]);assert.equal(parts[0].points,4);assert.equal(parts[0].triangles,0);
  const key=Object.keys(A.fieldOptions(parts)).find(k=>k.startsWith('field:'));
  const r=A.field(parts,key); assert.deepEqual([...r.values.get(m)],[.5,1.5,3,-4]);
  assert.deepEqual([r.min,r.max],[-4,3]);assert.equal(A.field(parts,'z').max,35);
  const csv=A.scalarCSV(parts,'cloud',r); assert.deepEqual([...A.readScalars(parts,'cloud',csv).get(0)],[...data]);
  assert.throws(()=>exportMesh(parts,'glb'),/点集/);
  m.scalarFields[0].values=[1,2,3];assert.throws(()=>A.field(parts,key),/点数/);
});
test('索引网格单分量字段按原始点映射，混合单位不能共享色阶',()=>{
  const a=block(), b=block(1);a.scalarFields=[{name:'位移',unit:'mm',values:[0,1,2,3,4,5,6,7]}];
  b.scalarFields=[{name:'位移',unit:'m',values:[0,1,2,3,4,5,6,7]}];
  const parts=groupMeshes([a,b]), key=Object.keys(A.fieldOptions(parts)).find(k=>k.startsWith('field:'));
  assert.throws(()=>A.field(parts,key),/单位/);
  assert.deepEqual([...A.field([parts[0]],key).values.get(a)].slice(0,3),[0,2,1]);
});
