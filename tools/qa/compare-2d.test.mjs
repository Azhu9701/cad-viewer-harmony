// SPDX-License-Identifier: GPL-3.0-or-later
import test from "node:test";
import assert from "node:assert/strict";
globalThis.window = globalThis;
const entries = [];
window.KantuStudio = {register(...args) { entries.push(args); }};
for (const file of ["dxf.js", "compare.js"]) {
  await import(new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/" + file, import.meta.url));
}
const C = window.KantuCompare, D = window.KantuDxf;
const group = (...values) => values.join("\n")+"\n";
function read(body, unit=4) {
  const raw = group(0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1027",9,"$INSUNITS",70,unit,0,"ENDSEC",
                    0,"SECTION",2,"ENTITIES")+body+group(0,"ENDSEC",0,"EOF");
  return C.prepare(D.parse(new TextEncoder().encode(raw)));
}
const line = (x,y,a,b) => group(0,"LINE",8,"0",10,x,20,y,11,a,21,b);
const circle = (x,y,r) => group(0,"CIRCLE",8,"0",10,x,20,y,40,r);
const text = (x,y,h,t,angle=0) => group(0,"TEXT",8,"0",10,x,20,y,40,h,1,t,50,angle);
const stats = rows => ["same","added","removed","changed"].map(k=>rows.filter(r=>r.status===k).length);
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7,`${a} ≠ ${b}`);
const a = read(line(0,0,80,0)+circle(10,15,3)+circle(50,15,3)+text(8,25,4,"孔 A")+line(80,0,80,60)+circle(30,50,5));
// New drawing is the inverse of (x,y) -> (-2y + 12, 2x - 7).
const b = read(line(3.5,-34,3.5,6)+circle(11,1,1.5)+circle(11,-19,2)+text(16,2,2,"孔 B",-90)+line(3.5,-34,33.5,-34)+circle(24,-15,2));
test("真实 DXF 两点及自动对齐，反向线、半径、中文文字和增删", () => {
  assert.deepEqual(entries.map(x=>x[1]),["图纸对比","图形计数"]);
  assert.equal(a.items.length,6); assert.equal(b.items.length,6);
  const original=JSON.stringify([a,b]);
  const auto=C.automatic(a,b,.001); assert.ok(auto.supported);
  for (const m of [auto.m,C.twoPoints([0,0],[80,0],[3.5,6],[3.5,-34])]) {
    close(m.scale,2); close(Math.sin(m.angle),1); close(m.dx,12); close(m.dy,-7);
    const rows=C.compare(a.items,b.items.map(v=>C.moved(v,m)),.001);
    assert.deepEqual(stats(rows),[3,1,1,2]);
    assert.deepEqual(rows.filter(r=>r.status==="changed").map(r=>r.a.kind),["circle","text"]);
  }
  assert.equal(JSON.stringify([a,b]),original);
  assert.throws(()=>C.twoPoints([0,0],[0,0],[2,3],[8,3]));
});
test("重复图元只配对一次，区分容差、共端点和单位回退", () => {
  const first=read(circle(1,2,3)+circle(1,2,3)+line(0,0,20,0));
  const next=read(circle(1.008,2,3)+line(0,0,21,0));
  assert.deepEqual(stats(C.compare(first.items,next.items,.01)),[1,0,1,1]);
  assert.deepEqual(stats(C.compare(first.items,next.items,.001)),[0,1,2,1]);
  assert.throws(()=>C.compare(first.items,next.items,-1));
  const cm=read(circle(1,2,3),5);
  const out=C.automatic(first,cm,.01); assert.equal(out.supported,false); close(out.m.scale,10);
});
test("仅有两个偶然相合的圆心不能重设整张图的坐标",()=>{
  const left=read(circle(1,1,2)+circle(41,1,4));
  const right=read(circle(10,20,12)+circle(10,100,50));
  const result=C.automatic(left,right,.01);
  assert.equal(result.supported,false);
  assert.deepEqual(result.m,{scale:1,angle:0,dx:0,dy:0});
});
test("同形计数可切换方向、尺度和选区",()=>{
  const {items}=read(line(0,0,10,0)+line(20,10,10,10)+line(5,10,5,20)+line(4,0,4,20)+circle(0,0,3));
  assert.equal(C.count(items,items[0]).length,2);
  assert.equal(C.count(items,items[0],{rotate:true}).length,3);
  assert.equal(C.count(items,items[0],{rotate:true,resize:true}).length,4);
  assert.equal(C.count(items,items[0],{rotate:true,resize:true,area:[0,0,5,12]}).length,2);
  assert.equal(C.count(items,null,{area:[-1,-1,1,1]}).length,1);
});
test("闭合多段线交换起点及反向仍匹配，圆弧跨零度",()=>{
  const poly = p=>group(0,"LWPOLYLINE",90,p.length,70,1,...p.flatMap(([x,y])=>[10,x,20,y]));
  const arc = (x,y,r,start,end)=>group(0,"ARC",10,x,20,y,40,r,50,start,51,end);
  const p1=poly([[0,0],[9,0],[7,8]]), p2=poly([[9,0],[0,0],[7,8]]);
  const one=read(p1+arc(3,8,4,350,10));
  const two=read(p2+arc(3,8,4,-10,10));
  assert.deepEqual(stats(C.compare(one.items,two.items,.00001)),[2,0,0,0]);
  const three=read(p2+arc(3,8,4,-10,15));
  assert.deepEqual(stats(C.compare(one.items,three.items,.00001)),[1,0,0,1]);
});
test("布局、隐藏层、略过栅格和 CSV 公式转义",()=>{
  const all=C.prepare({entities:[{type:"image",points:[[1,2]]},{type:"point",points:[[1,2]],hidden:true},
    {type:"line",points:[[0,1],[1,1]],layout:"Sheet1"},{type:"circle",points:[[0,0]],r:1,layer:"off"}],
    layers:[{name:"off",visible:false}]});
  assert.equal(all.items.length,0);assert.equal(all.skipped,1);
  const content=C.report({base:a,name:"=1+2",tol:.1,rotate:false,resize:false},[{a:a.items[3],status:"found"}]);
  assert.ok(content.startsWith("\ufeff"));assert.ok(content.includes("'=1+2"));assert.ok(content.includes("孔 A"));
});
