// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const root=new URL('../../entry/src/main/resources/rawfile/viewer/linked/',import.meta.url);
await import(new URL('feature-measure.js',root));await import(new URL('studio/spatial-measure.js',root));
const S=KantuSpatialMeasure, {pair,plane,line}=S;
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} ≠ ${b}`);
const pt=(x,y,z)=>({kind:'point',point:[x,y,z]});
const ex=[1,0,0],ey=[0,1,0],zero=[0,0,0], l=line(zero,ex),xy=plane(zero,ex,ey);
test('点到延长直线和点到平面，垂足不被截到有限边段上',()=>{
  const a=pair(pt(5,3,4),l),b=pair(pt(5,3,4),xy);near(a.distance,5);near(b.distance,4);
  assert.deepEqual(a.points[1],[5,0,0]);assert.deepEqual(b.points[1],[5,3,0]);
  assert.throws(()=>line(ex,ex),/退化/);assert.throws(()=>plane(zero,ex,[3,0,0]),/退化/);
  assert.throws(()=>line([1,NaN,2],ex),/无效/);
});
test('异面公垂线、平行和相交，方向反转不改变锐角',()=>{
  const skew=pair(l,line([3,4,5],[3,-6,5]));near(skew.distance,5);near(skew.angle,90);
  assert.deepEqual(skew.points,[[3,0,0],[3,0,5]]);
  const parallel=pair(l,line([3,4,5],[-6,4,5]));near(parallel.distance,Math.sqrt(41));near(parallel.angle,0);
  const meet=pair(l,line([3,4,0],[0,1,0]));near(meet.distance,0);near(meet.angle,45);
});
test('线面角、平面夹角，平行、垂直和交线',()=>{
  const a=pair(line([0,0,5],[1,0,6]),xy);near(a.angle,45);near(a.distance,0);near(a.points[0][0],-5);
  const b=pair(line([0,0,3],[4,0,3]),xy);near(b.distance,3);near(b.angle,0);
  near(pair(line([1,0,2],[1,0,-3]),xy).angle,90);
  const c=pair(xy,plane([1,0,2],[1,1,2],[2,0,3]));near(c.distance,0);near(c.angle,45);near(c.points[0][0],-1);
  const d=pair(xy,plane([0,0,3],[1,0,3],[1,1,3]));near(d.distance,3);near(d.angle,0);
});
function pipe(n=48){
  const positions=[],index=[];
  for(let i=0;i<n;i++){
    const angle=i*2*Math.PI/n;for(const z of [0,4])for(const r of [10,5])positions.push(r*Math.cos(angle),r*Math.sin(angle),z);
    const a=i*4,b=(i+1)%n*4;
    index.push(a,a+1,b+1,a,b+1,b,a+2,b+2,b+3,a+2,b+3,a+3,a,b,b+2,a,b+2,a+2,a+1,a+3,b+3,a+1,b+3,b+1);
  }
  return CadFeatureMeasure.topology({positions,index,first:0,count:index.length});
}
test('内孔轴须有圆心和法向，拒绝外圆、断口、圆边当直线',()=>{
  const t=pipe(),h={point:[5,0,4],part:{index:0},triangle:3,tolerance:.25};
  const axis=S.pick('axis',t,h);near(axis.point[0],0);near(axis.point[1],0);near(Math.abs(axis.direction[2]),1);
  near(pair(pt(3,4,99),axis).distance,5);
  near(S.pick('curve',t,h).length,48*10*Math.sin(Math.PI/48));
  assert.throws(()=>S.pick('axis',t,{...h,point:[10,0,4]}),/内孔/);
  assert.throws(()=>S.pick('line',t,h),/曲线/);
  assert.throws(()=>S.pick('axis',pipe(6),h));
});
test('曲线在折角终止，不越过倒角或分叉',()=>{
  const points=[[0,0,0],[2,0,0],[3,0,0],[4,1,0],[4,5,0]];
  const t={points,adjacent:[[1],[0,2],[1,3],[2,4],[3]]};
  near(S.chain(t,0,1).length,3);near(S.chain(t,2,3).length,Math.sqrt(2));
  points.push([3,.1,0]);t.adjacent[1].push(5);t.adjacent[5]=[1];near(S.chain(t,0,1).length,2);
});
test('球面半径平移不变，椭球、共面点集和离散异常不报告半径',()=>{
  const points=[];for (let i=1;i<12;i++)for (let j=0;j<24;j++){
    const a=i*Math.PI/12,b=j*Math.PI/12;points.push([1e6+7*Math.sin(a)*Math.cos(b),2+7*Math.sin(a)*Math.sin(b),-3+7*Math.cos(a)]);
  }
  const fit=S.sphere(points);near(fit.radius,7,1e-6);near(fit.point[2],-3,1e-6);
  assert.throws(()=>S.sphere(points.map(([x,y,z])=>[x,y,z*1.2])),/拟合/);
  assert.throws(()=>S.sphere(points.slice(0,24)),/共面/);
  points[4][0]+=2;assert.throws(()=>S.sphere(points),/拟合/);
});
test('四种形状的三维锚点序列化，失真朝向与跨零件位置拒绝',()=>{
  const a={point:[1,2,3],id:3},b={point:[5,2,3],id:3};
  for(const kind of Object.keys(S.shapes)){
    const n=JSON.parse(JSON.stringify(S.construct(kind,a,b,[0,0,1])));assert.equal(S.validShape(n),true);
    const paths=S.paths(n,[a.point,b.point]);
    if(kind==='circle3d')for(const p of paths[0])near(Math.hypot(p[0]-1,p[1]-2,p[2]-3),4);
    if(kind==='square3d')for(let i=0;i<4;i++)near(Math.hypot(...paths[0][i].map((v,k)=>v-paths[0][i+1][k])),Math.sqrt(8));
    if(kind==='arrow3d')assert.equal(paths.length,2);
    n.orientation=[1,0,0];assert.equal(S.validShape(n),false);
  }
  assert.throws(()=>S.construct('line3d',a,{...b,id:4},[0,0,1]),/同一零件/);
  assert.throws(()=>S.construct('circle3d',a,a,[0,0,1]),/退化/);
});
test('双环薄圆柱顶点即使共球，侧面也不能当球面报告',()=>{
  const t=pipe();for(const p of t.points)p[2]*=.05;
  assert.throws(()=>S.spherePatch(t,t.faces[4]),/单向弯曲|球面/);
});
