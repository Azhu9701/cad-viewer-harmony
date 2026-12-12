// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
globalThis.window=globalThis;
await import(new URL('../../entry/src/main/resources/rawfile/viewer/linked/studio/model-appearance.js',import.meta.url));
const {outline,surface,channel,sources}=KantuModelAppearance;
const v=new Float32Array([0,0,0, 6,0,0, 6,3,0, 0,0,0, 6,3,0, 0,3,0]);
test('平面边界去除内部对角线，零阈值可显示完整网格',()=>{
  assert.equal(outline(v,35).length,4*6); assert.equal(outline(v,0).length,5*6);
  const folded=v.slice();folded[17]=9;assert.equal(outline(folded,25).length,5*6);
});
test('收缩保持各自质心、面积缩放与原始顶点不变',()=>{
  const prev=v.slice(), result=surface(v,.5);assert.deepEqual(v,prev);
  assert.deepEqual([...result.points.slice(0,9)],[2,.5,0,5,.5,0,5,2,0]);
  assert.equal((result.points[3]-result.points[0])*(result.points[7]-result.points[4])/2,2.25);
  assert.throws(()=>surface(v,1),/收缩/);
});
test('单面光滑不会改变相邻面的平面法向',()=>{
  const folded=v.slice();folded[17]=9;
  const flat=surface(folded,0), a=surface(folded,0,new Map([[0,true]]));
  assert.deepEqual(a.normals.slice(9),flat.normals.slice(9));assert.notDeepEqual(a.normals.slice(0,3),flat.normals.slice(0,3));
  const again=surface(folded,0,new Map([[1,false]]),true);assert.deepEqual(again.normals.slice(9),flat.normals.slice(9));
});
test('PBR 分量与 UV 选择符合 glTF ORM 排列',()=>{
  const texture={channel:1},m={map:texture,roughnessMap:texture,metalnessMap:texture,aoMap:texture};
  assert.deepEqual(['aoMap','roughnessMap','metalnessMap','alphaMap'].map(k=>channel(m,k).component),['R','G','B','A']);
  assert.equal(channel(m,'map').uv,'uv1');assert.equal(channel({...m,alphaMap:texture},'alphaMap').component,'G');
});
test('隐藏的装配索引段和未启用的分组材质均不加入可见件',()=>{
  const obj={isMesh:true,material:[{visible:true},{visible:false}],geometry:{
    getAttribute:()=>({count:6,itemSize:3,array:v}),attributes:{},groups:[{start:0,count:3,materialIndex:0},{start:3,count:3,materialIndex:1}]},
    matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}};
  const s={visibility:()=>[true,false],model:{updateMatrixWorld(){},children:[{traverseVisible:visit=>visit(obj)},{traverseVisible:()=>assert.fail('hidden')}]}};
  assert.equal(sources(s).length,1);assert.equal(sources(s)[0].count,3);
  s.meshes=()=>[{part:{index:0}},{part:{index:1}}]; assert.deepEqual(sources(s),[{part:{index:0}}]);
});
