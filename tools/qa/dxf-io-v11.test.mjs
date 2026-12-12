// SPDX-License-Identifier: GPL-3.0-or-later
import test from "node:test";
import assert from "node:assert/strict";
globalThis.window=globalThis;
const studio=new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
await import(new URL("dxf.js",studio));
const D=KantuDxf;
const g=(...p)=>p.join("\n")+"\n";
const sec=(name,data)=>g(0,"SECTION",2,name)+data+g(0,"ENDSEC");
const dxf=(body,extra="")=>sec("HEADER",g(9,"$ACADVER",1,"AC1021",9,"$INSUNITS",70,4))+extra+sec("ENTITIES",body)+g(0,"EOF");
const line=g(0,"LINE",5,"2F",8,"0",10,0,20,0,11,3,21,4);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
test("真实块的定义、复用、除去原位图元和跨图插入不重复，保护原图",()=>{
  const doc=D.create();doc.entities=[{id:"a",type:"line",layer:"轴",points:[[0,0],[3,4]]}];
  const def={name:"连接器",base:[0,0],entities:doc.entities};
  const a=D.insertBlock(doc,def,{point:[10,20],scale:2,rotation:Math.PI/2,removeIds:["a"]});
  assert.equal(doc.entities.length,1);assert.equal(a.entities.length,1);assert.equal(a.inserts.length,1);
  near(a.entities[0].points[1][0],2);near(a.entities[0].points[1][1],26);
  assert.throws(()=>D.insertBlock(a,def),/同名/);
  const b=D.insertBlock(a,def,{reuse:true,point:[1,2]});
  assert.equal(b.inserts.length,2);assert.equal(b.entities.length,2);assert.equal(Object.keys(b.blocks).length,1);
  const target=D.insertBlock(D.create(),D.blockDefinition(b,def.name),{point:[2,0]});
  assert.deepEqual(D.parse(D.write(target)).entities[0].points,[[2,0],[5,4]]);
  assert.match(D.write(target),/AcDbBlockReference/);
});
test("多段线凸度、常宽、变宽及样条控制信息保真",()=>{
  const doc=D.parse(dxf(g(0,"LWPOLYLINE",8,"0",90,3,70,1,43,2,10,0,20,0,42,1,10,10,20,0,10,0,20,3,1001,"OTHER",1000,"keep",
    0,"SPLINE",70,4,71,2,72,6,73,3,40,0,40,0,40,0,40,1,40,1,40,1,41,1,41,Math.SQRT1_2,41,1,10,1,20,0,10,1,20,1,10,0,20,1)));
  const [poly,curve]=doc.entities; assert.equal(poly.constantWidth,2);assert.equal(poly.vertices.length,3); assert.equal(poly.bulges[0],1);
  assert.equal(curve.spline.degree,2);near(curve.spline.weights[1],Math.SQRT1_2);
  poly.constantWidth=4;const edited=D.write(doc);assert.match(edited,/keep/);assert.equal(D.parse(edited).entities[0].constantWidth,4);
  const modern=D.parse(D.write(doc,{version:"2018"}));assert.equal(modern.entities[1].sourceType,"SPLINE");
  const r12=D.parse(D.write(doc,{version:"R12"}));assert.equal(r12.entities[0].bulges[0],1);assert.equal(r12.entities[0].constantWidth,4);
});
test("KANTU_DIM 按组分段，更新和清除不触碰第三方 XDATA",()=>{
  const doc=D.parse(dxf(g(0,"TEXT",5,"3B",8,"0",10,1,20,2,40,2,1,"长度",1001,"FOREIGN",1000,"keep")));
  const text=JSON.stringify({name:"a".repeat(1500)});doc.entities[0].kantuDim=text;
  const s=D.write(doc),again=D.parse(s);assert.match(s,/AcDbRegAppTableRecord/);assert.equal(again.entities[0].kantuDim,text);
  again.entities[0].kantuDim="{}";const next=D.parse(D.write(again));assert.equal(next.entities[0].kantuDim,"{}");
  delete next.entities[0].kantuDim;const out=D.write(next);assert.match(out,/FOREIGN/);assert.match(out,/keep/);assert.equal(D.parse(out).entities[0].kantuDim,undefined);
  next.entities[0].kantuDim="x".repeat(4097);assert.throws(()=>D.write(next),/4096/);
});
test("重连保留外链和插入矩阵，批量绑定清除链接并保留本地图形",()=>{
  const host=D.parse(dxf(g(0,"INSERT",2,"X",10,6,20,5,41,2,42,2),sec("BLOCKS",g(0,"BLOCK",2,"X",1,"old.dxf",70,4,10,0,20,0,0,"ENDBLK"))));
  const re=D.reconnect(host,"X",D.parse(dxf(line)),"零件.dxf");assert.equal(re.xrefs[0].path,"零件.dxf");assert.ok(re.xrefs[0].cached);
  assert.deepEqual(re.entities[0].points,[[6,5],[12,13]]);const bound=D.bindCached(re);assert.equal(bound.xrefs.length,0);
  assert.deepEqual(bound.entities[0].points,re.entities[0].points);assert.equal(host.xrefs[0].path,"old.dxf");
});
test("图片重定向原地改写 IMAGEDEF，保持句柄且不访问链接",()=>{
  const d=D.create();d.entities.push({type:"image",path:"old.png",width:2,height:2,points:[[0,0],[2,0],[0,2]]});
  const before=D.parse(D.write(d)),ref=before.entities[0].imageDef;
  const after=D.imagePath(before,ref,"new.jpg");assert.equal(after.entities[0].imageDef,ref);assert.equal(after.entities[0].path,"new.jpg");
  assert.doesNotMatch(D.write(after),/old.png/);assert.throws(()=>D.imagePath(before,ref,"data:text/html,bad"),/路径/);
});
test("可见代理缓存支持矩阵和中文，拒绝损坏或私有数据并逐项列出损失",()=>{
  function packet(k,numbers=[],tail=Buffer.alloc(0)){const b=Buffer.alloc(8+numbers.length*8+tail.length);b.writeUInt32LE(b.length);b.writeUInt32LE(k,4);
    numbers.forEach((v,i)=>b.writeDoubleLE(v,8+i*8));tail.copy(b,8+numbers.length*8);return b;}
  const data=Buffer.concat([Buffer.alloc(8),packet(29,[1,0,0,8,0,1,0,3,0,0,1,0,0,0,0,1]),
    packet(36,[1,2,0,0,0,1,1,0,0,3,1,0],Buffer.from("门窗\0\0","utf16le")),packet(31),
    packet(3,[1,0,0,0,1,0,-1,0,0]),packet(5,[1,0,0,0,1,0,-1,0,0]),packet(44,[1,2,0,0,0,1,3,2,0,2*Math.PI,0]),packet(1234)]);
  const rec=g(0,"ACAD_PROXY_ENTITY",5,"AB",91,500,92,data.length,310,data.toString("hex"),93,128,310,"0000");
  const text=dxf(rec+line,sec("CLASSES",g(0,"CLASS",1,"TCH_WALL",2,"TchWall",3,"TARCH")));
  const doc=D.parse(text);assert.equal(doc.proxies[0].count,4);assert.equal(doc.proxies[0].tianzheng,true);
  assert.equal(doc.entities[0].text,"门窗");assert.deepEqual(doc.entities[0].points,[[9,5]]);near(doc.entities[1].r,1);near(doc.entities[2].end,Math.PI);
  assert.equal(doc.entities[3].type,"ellipse");assert.equal(doc.proxies[0].skipped[1234],1);assert.equal(D.write(doc),text);
  const plan=D.exportPlan(doc,{format:"dwg",version:"R14"});assert.equal(plan.report.items.filter(i=>i.reason.includes("1234")).length,1);
  assert.equal(D.parse(D.encode(plan.drawing,plan.options)).entities.length,5);
  const privateOnly=D.parse(dxf(g(0,"ACAD_PROXY_ENTITY",92,0,93,16,310,"ABCD")));assert.equal(privateOnly.entities.length,0);
});
test("现代 DXF 重建独立填充，R12 按轮廓列明，原版不丢未知对象",()=>{
  const text=dxf(g(0,"HATCH",100,"AcDbHatch",2,"SOLID",70,1,71,0,91,1,92,3,72,0,73,1,93,3,10,0,20,0,10,10,20,0,10,0,20,10,97,0,75,0,76,1,98,0,0,"VENDOR",5,"F1",8,"special"));
  const doc=D.parse(text),newer=D.exportPlan(doc,{version:"2018"}),old=D.exportPlan(doc,{version:"R12"});
  const round=D.parse(D.encode(newer.drawing,newer.options));assert.equal(round.hatches[0].area,50);
  assert.ok(newer.report.items.some(r=>r.type==="VENDOR" && r.handle==="F1"));assert.equal(old.report.counts["轮廓"],1);
  assert.equal(D.parse(D.encode(old.drawing,old.options)).entities.length,1);assert.equal(D.write(doc),text);
});

test("冻结、关闭和锁定独立保存，STYLE 字体名和 TEXT 第 7 组往返",()=>{
  const table=sec("TABLES",g(0,"TABLE",2,"LAYER",70,1,0,"LAYER",2,"标注",70,21,62,3,6,"CONTINUOUS",0,"ENDTAB",
    0,"TABLE",2,"STYLE",70,1,0,"STYLE",2,"尺寸",3,"hz.shx",4,"gbcbig.shx",0,"ENDTAB"));
  const doc=D.parse(dxf(g(0,"TEXT",8,"标注",7,"尺寸",10,1,20,2,40,2,1,"中文",0,"MTEXT",10,1,20,3,40,1,1,"abc"),table));
  assert.deepEqual(doc.textStyles,[{name:"尺寸",font:"hz.shx",bigFont:"gbcbig.shx"}]);
  assert.deepEqual(doc.entities.map(e=>e.textStyle),["尺寸","STANDARD"]);
  const layer=doc.layers.find(l=>l.name==="标注");assert.ok(layer.visible && layer.frozen && layer.locked);
  layer.visible=false;layer.frozen=false;doc.entities[0].textStyle="STANDARD";const s=D.write(doc);
  assert.match(s,/70\r?\n20\r?\n62\r?\n-3/);const restored=D.parse(s);
  assert.equal(restored.entities[0].textStyle,"STANDARD");assert.ok(!restored.layers[1].frozen && !restored.layers[1].visible);
  layer.frozen=true;const other=D.parse(D.encode(doc,{version:"2018"}));assert.ok(other.layers[1].frozen && !other.layers[1].visible);
  assert.equal(other.textStyles.find(s=>s.name==="尺寸").bigFont,"gbcbig.shx");
});

test("跨层嵌套块保留实际父层，按层过滤不会误伤同一块的其他分支",()=>{
  const blocks=sec("BLOCKS",g(0,"BLOCK",2,"INNER",0,"LINE",8,"明细",10,0,20,0,11,2,21,3,0,"ENDBLK",
    0,"BLOCK",2,"ASSEMBLY",0,"INSERT",2,"INNER",8,"部件",10,0,20,0,0,"LINE",8,"外框",10,0,20,0,11,8,21,9,0,"ENDBLK"));
  const doc=D.parse(dxf(g(0,"INSERT",2,"ASSEMBLY",8,"上层",10,1,20,2),blocks));
  assert.deepEqual(doc.entities[0].parentLayers,["上层","部件"]);assert.deepEqual(doc.entities[1].parentLayers,["上层"]);
});
