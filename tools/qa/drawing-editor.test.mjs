// node --test tools/qa/drawing-editor.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
globalThis.window = globalThis;
await import("../../entry/src/main/resources/rawfile/viewer/linked/studio/drawing.js");
const g = KantuDrawing.geometry;
const line = (a,b) => ({type: "line", points:[a,b]});
const circle = (c,r) => ({type: "circle", points:[c], r});
const box = {type: "polyline", points:[[0,0],[12,0],[12,8],[0,8]],closed:true};
const baseline = line([0,0],[10,0]);
const vertical = x => line([x,-4],[x,4]);
const approx = (a,b) => assert.ok(Math.abs(a-b)<1e-7, `${a} ≠ ${b}`);
const near = (p,q) => { approx(p[0],q[0]); approx(p[1],q[1]); };

test("三点圆弧方向、跨零点和弧外最近端点", () => {
  for (const input of [[[0,-2],[2,0],[0,2]],[[0,2],[2,0],[0,-2]]]) {
    const arc = g.arcThrough(...input);
    near(arc.points[0],[0,0]); approx(arc.r,2); approx(g.ccw(arc.start,arc.end),Math.PI);
    assert.equal(g.inSweep(arc,0),true); assert.equal(g.inSweep(arc,Math.PI),false);
    near(g.nearPath([-1,2],g.shape(arc)).p,[0,2]);
    near(g.shape(arc).box.slice(0,2),[0,-2]); near(g.shape(arc).box.slice(2),[2,2]);
  }
  assert.throws(() => g.arcThrough([0,0],[2,2],[4,4]),/不共线/);
  assert.throws(() => g.created("rect",[[3,3],[3,5]]),/宽度/);
});

test("线线、线圆、圆圆交点和切点去重", () => {
  const c = circle([4,0],2);
  assert.deepEqual(g.intersections(baseline,vertical(5)),[[5,0]]);
  assert.equal(g.intersections(baseline,vertical(20)).length,0);
  assert.equal(g.intersections(baseline,vertical(20),true).length,1);
  assert.equal(g.intersections(baseline,line([0,3],[10,3])).length,0);
  assert.equal(g.intersections(c,baseline).length,2);
  assert.deepEqual(g.intersections(c,vertical(6)),[[6,0]]);
  assert.deepEqual(g.intersections(c,circle([8,0],2)),[[6,0]]);
  assert.equal(g.intersections(c,circle([6,0],2)).length,2);
  assert.equal(g.intersections(c,c).length,0);
});

test("吸附交点、圆心、中点和边，超出半径保留指针", () => {
  const items = [baseline,vertical(3),circle([20,20],2)].map(g.shape);
  assert.deepEqual(g.snapPoint([3.1,.1],items,.3),{p:[3,0],label:"交点"});
  assert.deepEqual(g.snapPoint([20.1,20.1],items,.3).p,[20,20]);
  assert.equal(g.snapPoint([5,.1],items,.3).label,"中点");
  assert.equal(g.snapPoint([7,.1],items,.3).label,"边上");
  assert.deepEqual(g.snapPoint([7,1],items,.3).p,[7,1]);
});

test("移动、复制、绕点旋转、缩放、镜像后弧向正确且源对象不变", () => {
  assert.deepEqual(g.transform(baseline,"copy",[1,1],[4,0]).points,[[3,-1],[13,-1]]);
  assert.deepEqual(g.transform(baseline,"move",[1,1],[3,3]).points,[[2,2],[12,2]]);
  near(g.transform(baseline,"rotate",[1,1],Math.PI/2).points[0],[2,0]);
  const c = g.transform(circle([2,3],4),"scale",[1,1],2);
  near(c.points[0],[3,5]); approx(c.r,8);
  const arc = {...circle([1,2],2),type:"arc",start:0,end:Math.PI/2};
  const a = g.transform(arc,"mirror",[1,0],[1,1]);
  near(g.at(a,a.start),[1,4]); near(g.at(a,a.end),[-1,2]); approx(g.ccw(a.start,a.end),Math.PI/2);
  assert.deepEqual(baseline.points,[[0,0],[10,0]]);
  assert.throws(() => g.transform(arc,"mirror",[1,1],[1,1]),/两点过近/);
  assert.throws(() => g.transform(c,"scale",[0,0],0),/正数/);
});

test("偏移取指向一侧，保留封闭线交接点，拒绝边消失", () => {
  assert.deepEqual(g.offset(baseline,2,[5,-1]).points,[[0,-2],[10,-2]]);
  assert.deepEqual(g.offset(box,1,[6,2]).points,[[1,1],[11,1],[11,7],[1,7]]);
  assert.deepEqual(g.offset(box,1,[6,-2]).points,[[-1,-1],[13,-1],[13,9],[-1,9]]);
  assert.equal(g.offset(circle([0,0],3),1,[1,0]).r,2);
  assert.throws(() => g.offset(circle([0,0],3),3,[1,0]),/半径/);
  assert.throws(() => g.offset(box,5,[6,2]),/消失/);
});

test("按落点剪掉内部，双切点保留两段，闭合图元变为开路径", () => {
  assert.deepEqual(g.cut(baseline,vertical(4),[1,0])[0].points,[[4,0],[10,0]]);
  assert.deepEqual(g.cut(baseline,vertical(4),[9,0])[0].points,[[0,0],[4,0]]);
  assert.deepEqual(g.cut(baseline,circle([5,0],2),[5,0]).map(e => e.points),[[[0,0],[3,0]],[[7,0],[10,0]]]);
  const arc = g.cut(circle([0,0],2),vertical(0),[2,0])[0];
  approx(g.ccw(arc.start,arc.end),Math.PI); assert.equal(g.inSweep(arc,Math.PI),true);
  const open = g.cut(box,line([4,-2],[4,10]),[12,3])[0];
  assert.equal(open.closed,false); assert.deepEqual(open.points,[[4,8],[0,8],[0,0],[4,0]]);
  assert.throws(() => g.cut(circle([0,0],2),vertical(2),[2,0]),/两个不同交点/);
});

test("延伸只改变指定一端，不跨越有限边界、反向端或封闭路径", () => {
  assert.deepEqual(g.cut(baseline,vertical(15),[9,0],true)[0].points,[[0,0],[15,0]]);
  assert.deepEqual(g.cut(baseline,vertical(-5),[1,0],true)[0].points,[[-5,0],[10,0]]);
  assert.throws(() => g.cut(baseline,vertical(15),[1,0],true),/未碰到/);
  assert.throws(() => g.cut(box,vertical(15),[1,0],true),/封闭/);
  assert.throws(() => g.cut(baseline,line([15,2],[15,8]),[9,0],true),/未碰到/);
  const a = {...circle([0,0],2),type:"arc",start:0,end:Math.PI/2};
  const next = g.cut(a,vertical(-1),[0,2],true)[0]; approx(next.end,Math.PI*2/3);
});

test("保留指定侧，倒角等距、圆角与两条直线相切，平行或不足时报错", () => {
  const up = line([0,0],[0,10]);
  const [x,y,arc] = g.corner(baseline,up,[8,0],[0,7],2,true);
  near(x.points[0],[2,0]); near(y.points[0],[0,2]); near(arc.points[0],[2,2]);
  approx(g.ccw(arc.start,arc.end),Math.PI/2);
  const join = g.corner(baseline,up,[8,0],[0,7],2,false)[2];
  assert.deepEqual(join.points,[[2,0],[0,2]]);
  assert.throws(() => g.corner(baseline,up,[8,0],[0,7],12,false),/太短/);
  assert.throws(() => g.corner(baseline,baseline,[8,0],[9,0],2,true),/平行/);
});

test("坐标偏移不使面积失真，拒绝自交，角度以第二个点为顶点", () => {
  approx(g.measure("area",box.points.map(([x,y]) => [x+1e9,y-1e9])),96);
  approx(g.measure("angle",[[1,0],[0,0],[0,2]]),90);
  approx(g.measure("distance",[[1,1],[4,5]]),5);
  assert.throws(() => g.measure("area",[[0,0],[2,2],[0,2],[2,0]]),/自交/);
  const dims = g.dimension([0,0],[3,4],[4,0],1);
  assert.equal(dims.find(e => e.type === "text").text,"5");
  assert.equal(dims.filter(e => e.type === "line").length,5);
});
