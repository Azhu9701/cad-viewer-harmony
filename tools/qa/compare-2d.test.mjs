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

function symbol(x,y,{angle=0,scale=1,flip=false,label="A7",layer="机械",shift=0}={}) {
  const a=angle*Math.PI/180, c=Math.cos(a)*scale, s=Math.sin(a)*scale;
  const pt=(u,v)=>{if(flip)v=-v;return [x+c*u-s*v,y+s*u+c*v];};
  const [x1,y1]=pt(0,0), [x2,y2]=pt(12,0), [cx,cy]=pt(2,5), [tx,ty]=pt(8,7);
  return group(0,"LINE",8,layer,10,x1,20,y1,11,x2,21,y2,
    0,"CIRCLE",8,layer,10,cx+shift,20,cy,40,1.5*scale,
    0,"TEXT",8,layer,10,tx,20,ty,40,2*scale,1,label,50,angle);
}
function blockDoc() {
  const block=group(0,"BLOCK",2,"孔组",70,0,10,0,20,0)+line(0,0,10,0)+circle(2,4,1)+group(0,"ENDBLK");
  const raw=group(0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1027",0,"ENDSEC",0,"SECTION",2,"BLOCKS")+
    block+group(0,"BLOCK",2,"外部图纸",70,4,1,"external.dwg",0,"ENDBLK",0,"ENDSEC",0,"SECTION",2,"ENTITIES",
      0,"INSERT",2,"孔组",10,0,20,0,70,3,44,30,0,"INSERT",2,"孔组",10,0,20,0,
      0,"INSERT",2,"孔组",10,150,20,20,50,90,0,"INSERT",2,"孔组",10,200,20,20,42,-1,
      0,"INSERT",2,"外部图纸",10,2,20,2)+line(80,0,90,0)+circle(82,4,1)+group(0,"ENDSEC",0,"EOF");
  return D.parse(new TextEncoder().encode(raw));
}

test("组合必须共享变换，核对文字、镜像、尺度、方向、图层、容差与区域",()=>{
  const items=read(symbol(0,0)+symbol(30,0,{layer:"辅助"})+symbol(60,0,{angle:73})+
    symbol(100,0,{flip:true})+symbol(140,0,{scale:1.75})+symbol(190,0,{flip:true,angle:29,scale:2})+
    symbol(240,0,{label:"A8"})+symbol(290,0,{shift:.02})+symbol(0,0)+line(360,0,372,0)).items;
  const ref=items.slice(0,3), before=JSON.stringify(items);
  const count=options=>C.countGroups(items,ref,options);
  assert.equal(count({}).length,2);assert.equal(count({sameLayer:true}).length,1);
  assert.equal(count({layer:"辅助"}).length,1);assert.equal(count({rotate:true}).length,3);
  assert.equal(count({mirror:true}).length,3);assert.equal(count({resize:true}).length,3);
  const all=count({rotate:true,resize:true,mirror:true});assert.equal(all.length,6);
  assert.equal(all.filter(g=>g.m.mirror).length,2);
  assert.equal(new Set(all.flatMap(g=>g.members.map(v=>v.e.id))).size,18);
  assert.equal(count({tolerance:.025}).length,3);
  assert.equal(count({area:[0,-1,40,10]}).length,2);
  assert.equal(count({area:[0,-1,35,10]}).length,1);
  assert.equal(count({onlySelection:true,selection:new Set(items.slice(3,6).map(v=>v.e.id))}).length,1);
  assert.equal(JSON.stringify(items),before);
});
test("实际 INSERT 阵列按整块统计，去除重叠实例和同形散件，记录外部参照",()=>{
  const doc=blockDoc(), original=D.write(doc), base=C.prepare(doc), refs=base.items.slice(0,2);
  assert.equal(base.external,1);assert.equal(base.links,1);
  const blocks=C.countGroups(base.items,refs,{blockName:"孔组",rotate:true,mirror:true});
  assert.equal(blocks.length,5);assert.equal(new Set(blocks.map(g=>g.blockId)).size,5);
  assert.ok(blocks.every(g=>g.members.length===2 && g.members.every(v=>v.e.blockId===g.blockId)));
  assert.equal(C.countGroups(base.items,refs,{blockName:"孔组"}).length,3);
  assert.equal(C.countGroups(base.items,refs,{}).length,4);
  assert.equal(D.write(doc),original);
});
test("圆心锚点识别旋转双孔，重叠和相邻组合不重复占用同一实体",()=>{
  const items=read(circle(0,0,1)+circle(10,0,1)+circle(20,0,1)+circle(10,0,1)+circle(50,0,1)+circle(50,10,1)).items;
  const groups=C.countGroups(items,items.slice(0,2),{rotate:true});
  assert.equal(groups.length,2);assert.equal(new Set(groups.flatMap(g=>g.members)).size,4);
  assert.equal(C.countGroups(items,items.slice(0,2),{}).length,1);
});
test("镜像两点与自动对齐保留圆弧逆时针方向及文字定位",()=>{
  const arc=group(0,"ARC",10,3,20,4,40,2,50,35,51,215);
  const items=read(arc+symbol(0,0)).items, m=C.twoPoints([0,0],[20,0],[0,0],[10,0],true);
  const reflected=items.map(v=>C.moved(v,m));
  close(reflected[0].e.start,-215*Math.PI/180);close(reflected[0].e.end,-35*Math.PI/180);
  const inverse=C.automatic({items},{items:reflected},.001,true);
  assert.ok(inverse.supported && inverse.m.mirror);
  assert.deepEqual(stats(C.compare(items,reflected.map(v=>C.moved(v,inverse.m)),.001)),[4,0,0,0]);
});
test("千至万图元的组合计数不重用图元",()=>{
  for (const n of [400,4000]) {
    const source=Array.from({length:n},(_,i)=>symbol(60*(i%100),60*Math.floor(i/100),
      {angle:i%4*90,scale:i%3===0?1.25:1,flip:i%5===1})).join("");
    const items=read(source).items, start=performance.now();
    const result=C.countGroups(items,items.slice(0,3),{rotate:true,resize:true,mirror:true});
    const elapsed=performance.now()-start;
    assert.equal(items.length,n*3);assert.equal(result.length,n);
    assert.equal(new Set(result.flatMap(g=>g.members)).size,items.length);
    console.log(`${items.length} entities → ${result.length} symbols in ${elapsed.toFixed(1)} ms`);
  }
});

test("万孔阵列旋转缩放后只占用每个孔一次",()=>{
  const source=Array.from({length:5000},(_,i)=>{
    const x=50*(i%100), y=50*Math.floor(i/100), k=i%2?1.5:1;
    return circle(x,y,2*k)+circle(x+(i%2?0:8*k),y+(i%2?8*k:0),k);
  }).join("");
  const items=read(source).items, start=performance.now();
  const groups=C.countGroups(items,items.slice(0,2),{rotate:true,resize:true});
  assert.equal(groups.length,5000);assert.equal(new Set(groups.flatMap(g=>g.members)).size,10000);
  console.log(`10000 holes → ${groups.length} pairs in ${(performance.now()-start).toFixed(1)} ms`);
});

test("关闭图层、冻结图层都不参与比较和计数，旧版无 frozen 字段仍显示",()=>{
  const layers=[{name:"关闭",visible:false},{name:"冻结",visible:true,frozen:true},{name:"普通",visible:true}];
  const entities=layers.map((l,i)=>({type:"circle",layer:l.name,points:[[i,0]],r:1,id:String(i)}));
  const prepared=C.prepare({layers,entities});
  assert.deepEqual(prepared.items.map(v=>v.e.layer),["普通"]);
  assert.equal(C.countGroups(prepared.items,null).length,1);
});
