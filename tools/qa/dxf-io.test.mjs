// Run with node --test tools/qa/dxf-io.test.mjs. Synthetic DXFs, no dependencies.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.window = globalThis;
await import(new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/dxf.js",import.meta.url));
const D = window.KantuDxf;
const group = (...args) => args.join("\n") + "\n";
const section = (name, body) => group(0,"SECTION",2,name) + body + group(0,"ENDSEC");
const header = (ver="AC1021",code="ANSI_1252") => section("HEADER", group(9,"$ACADVER",1,ver,9,"$DWGCODEPAGE",3,code,9,"$INSUNITS",70,4));
const dxf = (body, before = header(), after = "") => before + section("ENTITIES",body) + after + group(0,"EOF");
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-7, `${a} vs ${b}`);
const point = (a,b) => { near(a[0],b[0]); near(a[1],b[1]); };
const line = (layer="0",x=0,y=0) => group(0,"LINE",8,layer,10,x,20,y,11,x+7,21,y+3);
const move = (entities,x,y) => { for (const e of entities) e.points = e.points.map(([a,b]) => [a+x,b+y]); };

test("新图全部基础图元、中文、颜色、外链图片、单位和图层往返", () => {
  const doc = D.create(); doc.unit = "cm";
  doc.layers.push({name:"零件",color:"#0b73ca",visible:false,locked:true});
  doc.entities.push(
    {type:"line",points:[[1,2],[3,4]],layer:"零件",color:"#d27527"},
    {type:"polyline",points:[[0,0],[0,1],[2,3]],closed:true},
    {type:"point",points:[[9,8]]},
    {type:"circle",points:[[0,0]],r:3},
    {type:"arc",points:[[1,2]],r:2,start:5,end:1},
    {type:"ellipse",points:[[1,2],[7,4]],ratio:.35,start:.3,end:3.4},
    {type:"text",points:[[3,4]],height:4,rotation:.6,text:"孔径 ±0.02°"},
    {type:"text",points:[[6,7]],height:2,rotation:.4,text:"装配汇总\n{测试}" + "全长".repeat(180)},
    {type:"image",points:[[1,2],[11,2],[1,7]],path:"图像.png",width:100,height:50});
  const s = D.write(doc);
  assert.match(s,/AcDbRasterImageDef/);
  const round = D.parse(new TextEncoder().encode(s));
  assert.equal(round.unit,"cm"); assert.equal(round.entities.length,doc.entities.length);
  assert.deepEqual(round.layers.find(l => l.name === "零件"),doc.layers[1]);
  for (let i = 0; i < doc.entities.length; i++) {
    const a = doc.entities[i], b = round.entities[i];
    assert.equal(a.type,b.type); assert.equal(a.points.length,b.points.length);
    a.points.forEach((p,j) => point(p,b.points[j]));
    for (const k of ["text","color","closed","path"]) if (a[k] != null) assert.equal(a[k],b[k]);
    for (const k of ["r","ratio","start","end","height","rotation","width"]) if (a[k] != null) near(a[k],b[k]);
  }
  assert.equal(D.write(round),s);
  round.entities.push({...doc.entities[8],path:"另图.tif"});
  assert.deepEqual(D.parse(D.write(round)).entities.filter(e => e.type === "image").map(e => e.path),["图像.png","另图.tif"]);
});

test("R12 GBK 属性、中文层、凸度、多段线平移、增删和 Unicode 转义", () => {
  const legacy = header("AC1009","ANSI_936") + section("TABLES",group(0,"TABLE",2,"LAYER",70,1,0,"LAYER",2,"@",70,4,62,-5,6,"CONTINUOUS",0,"ENDTAB"));
  const pl = group(0,"POLYLINE",8,"@",66,1,70,1,0,"VERTEX",10,0,20,0,42,1,0,"VERTEX",10,10,20,0,0,"VERTEX",10,10,20,8,0,"SEQEND");
  const text = group(0,"TEXT",8,"@",10,2,20,3,40,2.5,1,"@ %%d %%p %%c \\U+56FE");
  const bytes = Buffer.from(dxf(pl+text+line(),legacy).replaceAll("@","\xd6\xd0\xce\xc4"),"latin1");
  const doc = D.parse(bytes); assert.equal(doc.encoding,"gb18030");
  assert.deepEqual(Buffer.from(D.encode(doc)),bytes);
  assert.equal(doc.layers[1].name,"中文"); assert.ok(doc.layers[1].locked && !doc.layers[1].visible);
  const [poly,label] = doc.entities; assert.equal(label.text,"中文 ° ± Ø 图");
  assert.ok(poly.closed); point(poly.points[18],[5,-5]);
  move([poly],2,4); doc.entities.pop(); doc.layers[1].visible = true;
  doc.entities.push({type:"polyline",points:[[5,6],[7,8]]});
  const s = D.write(doc); assert.match(s,/42\r?\n1\r?\n/); assert.doesNotMatch(s,/LWPOLYLINE|[非文]/);
  const again = D.parse(D.encode(doc));
  assert.deepEqual(again.entities.map(e => e.type),["polyline","text","polyline"]);
  point(again.entities[0].points[18],[7,-1]); assert.equal(again.entities[1].text,label.text);
  assert.equal(again.layers.find(l => l.name === "中文").visible,true);
});

test("现代图纸中的未知记录、注释、扩展数据和 Z 坐标保留，未改文件逐字一致", () => {
  const other = group(0,"HATCH",5,"A4",8,"剖面",2,"SOLID",91,1,999,"保留注释",1001,"XYZ",1000,"设备");
  const known = group(0,"LINE",5,"10",100,"AcDbEntity",8,"0",100,"AcDbLine",10,1,20,2,30,8,11,4,21,6,31,9,1001,"MYAPP",1000,"勿丢");
  const extra = section("OBJECTS",group(0,"XRECORD",5,"EE",1,"供应商扩展"));
  const original = dxf(known+other,header(),extra);
  const doc = D.parse(original);
  assert.equal(D.write(doc),original); assert.equal(doc.unsupported.HATCH,1);
  assert.ok(doc.warnings.some(w => w.includes("HATCH")));
  doc.entities[0].points[1] = [20,30]; doc.entities[0].color="#638ffa";
  const s = D.write({...doc});
  assert.ok(s.includes(other) && s.includes(extra) && s.includes("勿丢"));
  assert.match(s,/30\r?\n8\r?\n/); assert.match(s,/31\r?\n9\r?\n/);
  const [e] = D.parse(s).entities; assert.equal(e.color,"#638ffa"); point(e.points[1],[20,30]);
  doc.entities = []; const empty = D.write(doc); assert.ok(empty.includes(other)); assert.equal(D.parse(empty).entities.length,0);
});

test("嵌套块继承图层、属性 WCS、旋转缩放、平移再导出与被拆分的子图元", () => {
  const blocks = section("BLOCKS",
    group(0,"BLOCK",2,"螺栓",10,2,20,1) + line("0",2,1) + group(0,"ENDBLK") +
    group(0,"BLOCK",2,"组件",10,1,20,2,0,"INSERT",2,"螺栓",10,1,20,2,
      0,"ATTDEF",2,"型号",1,"空",70,0,10,0,20,0,40,1.5,0,"ENDBLK"));
  const insert = group(0,"INSERT",8,"装配",2,"组件",10,10,20,30,41,2,42,2,50,90,66,1,
    0,"ATTRIB",2,"型号",1,"M10",10,14,20,32,40,1.5,0,"SEQEND");
  const s = dxf(insert,header()+blocks), d = D.parse(s);
  assert.equal(D.write(d),s); assert.equal(d.entities.length,2);
  const [a,b] = d.entities; assert.equal(a.blockId,b.blockId); assert.equal(a.layer,"装配");
  point(a.points[0],[10,30]); point(a.points[1],[4,44]); point(b.points[0],[14,32]);
  assert.equal(b.tag,"型号"); assert.equal(a.attributes["型号"],"M10");
  assert.equal(D.stats(d).blocks.length,2); assert.equal(D.stats(d).attributes[0].value,"M10");
  move(d.entities,2,-1); b.text = "M12";
  const next = D.write(d); assert.ok(next.includes(blocks));
  const round = D.parse(next); assert.equal(round.inserts.length,2);
  point(round.entities[0].points[0],[12,29]); point(round.entities[1].points[0],[16,31]);
  assert.equal(D.stats(round).attributes[0].value,"M12");
  round.entities[0].points[1][0] += 2;
  const exploded = D.parse(D.write(round)); point(exploded.entities[0].points[1],[8,43]);
  assert.equal(exploded.inserts.length,0); assert.ok(round.warnings.some(w => w.includes("INSERT")));
});

test("阵列、反射圆弧、非均匀缩放及环形块引用", () => {
  const blocks = section("BLOCKS",group(0,"BLOCK",2,"A",0,"ARC",10,0,20,0,40,2,50,0,51,90,0,"ENDBLK",
    0,"BLOCK",2,"B",0,"INSERT",2,"B",10,0,20,0,0,"ENDBLK"));
  const doc = D.parse(dxf(group(0,"INSERT",2,"A",10,1,20,2,41,-1,70,2,44,10,
    0,"INSERT",2,"A",10,4,20,8,41,2,0,"INSERT",2,"B"),header()+blocks));
  const [a,b,c] = doc.entities; assert.equal(doc.entities.length,3);
  near(a.start,Math.PI/2); near(a.end,Math.PI); point(b.points[0],[11,2]);
  assert.notEqual(a.blockId,b.blockId); assert.equal(c.type,"polyline"); point(c.points[0],[8,8]);
  assert.ok(doc.warnings.some(w => w.includes("循环")));
});

test("图纸空间、块记录所有者、按布局导出和未知记录筛选", () => {
  const tables = section("TABLES",group(0,"TABLE",2,"BLOCK_RECORD",70,2,0,"BLOCK_RECORD",5,"B",2,"*Paper_Space",
    0,"BLOCK_RECORD",5,"C",2,"*Paper_Space0",0,"ENDTAB"));
  const blocks = section("BLOCKS",group(0,"BLOCK",2,"*Paper_Space0",330,"C",0,"TEXT",10,8,20,12,40,3,1,"明细表",0,"ENDBLK"));
  const layouts = section("OBJECTS",group(0,"LAYOUT",330,"AA",100,"AcDbPlotSettings",1,"",100,"AcDbLayout",1,"出图",330,"B",
    0,"LAYOUT",100,"AcDbLayout",1,"纸二",330,"C"));
  const original = dxf(line() + group(0,"TEXT",67,1,330,"B",10,0,20,1,40,2,1,"签字",0,"VIEWPORT",67,1,410,"出图"),header()+tables+blocks,layouts);
  const doc = D.parse(original); assert.equal(D.write(doc),original);
  assert.deepEqual(doc.layouts.map(r => [r.name,r.count]),[["Model",1],["出图",1],["纸二",1]]);
  assert.equal(D.textRows(doc,{layout:"纸二"})[0].text,"明细表");
  const one = D.write(doc,{layout:"Model"}); assert.doesNotMatch(one,/VIEWPORT|明细表|签字/);
  assert.equal(D.parse(one).entities.length,1);
  const both = D.parse(D.write(doc,{layouts:["出图","纸二"]}));
  assert.deepEqual(both.entities.map(e => e.text),["签字","明细表"]); assert.equal(both.viewports.length,1);
});

test("样条、椭圆弧、负凸度、尺寸、实心四边形和代理样式文字", () => {
  const body = group(0,"SPLINE",70,4,71,2,72,6,73,3,40,0,40,0,40,0,40,1,40,1,40,1,
    41,1,41,Math.SQRT1_2,41,1,10,1,20,0,10,1,20,1,10,0,20,1,
    0,"ELLIPSE",10,1,20,2,11,4,21,0,40,.5,41,0,42,Math.PI/2,
    0,"LWPOLYLINE",90,2,10,0,20,0,42,-1,10,10,20,0,
    0,"DIMENSION",70,1,10,6,20,2,13,0,23,0,14,6,24,0,1,"<> mm",
    0,"SOLID",10,0,20,0,11,2,21,0,12,0,22,2,13,2,23,2,
    0,"MTEXT",10,0,20,0,40,2,3,"{\\fArial;T1}",1,"\\P\\S1#2;");
  const doc = D.parse(dxf(body));
  point(doc.entities[0].points[10],[Math.SQRT1_2,Math.SQRT1_2]);
  point(D.sample(doc.entities[1]).at(-1),[1,4]);
  point(doc.entities[2].points[18],[5,5]);
  assert.deepEqual(D.textRows(doc).map(t => t.text),["6 mm","T1\n1/2"]);
  assert.ok(doc.entities.find(e=>e.filled));
  assert.equal(D.write(doc),dxf(body));
});

test("所有目标版本可重读，R12 使用经典多段线，保留中文和填充", () => {
  const doc = D.create();
  doc.entities.push({type:"polyline",points:[[0,0],[2,0],[2,2]],closed:true,filled:true},
    {type:"ellipse",points:[[0,0],[4,0]],ratio:.5},
    {type:"text",text:"图纸名",height:3,points:[[1,2]]});
  for (const [version,code] of Object.entries(D.versions)) {
    const s = D.write(doc,{version}); assert.ok(s.includes(code));
    const round = D.parse(new TextEncoder().encode(s));
    assert.equal(round.version,code); assert.equal(round.entities[2].text,"图纸名");
    assert.equal(round.entities[0].filled,true);
    assert.equal(round.entities[1].type,version === "R12" ? "polyline" : "ellipse");
    if (version === "R12") assert.doesNotMatch(s,/AcDb|ELLIPSE|LWPOLYLINE/);
  }
  assert.throws(()=>D.write(doc,{version:"2026"}),/版本/);
});

test("外部参照路径重定向、重新绑定图层及块插入矩阵", () => {
  const blocks = section("BLOCKS",group(0,"BLOCK",2,"XREF-A",70,4,1,"plans/a.dwg",10,0,20,0,0,"ENDBLK"));
  const host = D.parse(dxf(group(0,"INSERT",2,"XREF-A",10,5,20,8,41,2,42,2,50,90),header()+blocks));
  assert.equal(host.xrefs[0].path,"plans/a.dwg"); assert.equal(host.entities.length,0);
  const moved = D.reference(host,"XREF-A","新目录/零件.dxf");
  assert.equal(moved.xrefs[0].path,"新目录/零件.dxf"); assert.equal(host.xrefs[0].path,"plans/a.dwg");
  const bound = D.reference(moved,"XREF-A",D.parse(dxf(line("零件"))));
  assert.equal(bound.xrefs.length,0); assert.equal(bound.entities.length,1);
  point(bound.entities[0].points[0],[5,8]); point(bound.entities[0].points[1],[-1,22]);
  assert.equal(bound.entities[0].layer,"零件"); assert.equal(bound.entities[0].block,"XREF-A");
  assert.throws(()=>D.reference(host,"XREF-A",D.create()),/没有可绑定/);
});

test("代理可见点列、圆弧和圆，遇到坏包及私有组值时不伪造图元", () => {
  function packet(command,values,n) {
    const b = Buffer.alloc(8 + (n ? 4 : 0) + values.length * 8);
    b.writeUInt32LE(b.length); b.writeUInt32LE(command,4); if (n) b.writeUInt32LE(n,8);
    values.forEach((v,i)=>b.writeDoubleLE(v,(n ? 12 : 8)+i*8)); return b;
  }
  const graphics = Buffer.concat([Buffer.alloc(8),packet(6,[1,3,0,9,8,0],2),packet(2,[4,5,0,3,0,0,1]),
    packet(4,[0,0,0,7,0,0,1,1,0,0,Math.PI/2]),packet(10,[])]);
  const hex = graphics.toString("hex");
  const original = dxf(group(0,"ACAD_PROXY_ENTITY",92,graphics.length,310,hex.slice(0,246),310,hex.slice(246),93,512,310,"BAD0",
    0,"ACAD_PROXY_ENTITY",92,4,310,"XYZ"));
  const doc = D.parse(original);
  assert.equal(doc.proxies.length,2); assert.equal(doc.proxies[0].count,3);
  assert.equal(doc.proxies[0].partial,true); assert.equal(doc.proxies[1].count,0);
  point(doc.entities[0].points[1],[9,8]); near(doc.entities[1].r,3); near(doc.entities[2].end,Math.PI/2);
  assert.equal(D.write(doc),original); assert.equal(D.parse(D.write(doc,{version:"2007"})).entities.length,3);
});

test("纸面视口投影和裁切，保留纸面文字并跳过滤镜或不可见图层",async () => {
  const registrations = [];
  window.KantuStudio = {register:(...args)=>registrations.push(args)}; window.KantuUI = {};
  await import(new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/layout.js",import.meta.url));
  assert.equal(registrations.length,4);
  const doc = D.parse(dxf(group(0,"LINE",10,-20,20,0,11,20,21,0,
    0,"TEXT",410,"A4",10,2,20,3,40,2,1,"纸面文字",
    0,"VIEWPORT",410,"A4",69,2,10,50,20,50,40,20,41,10,45,5,
    0,"VIEWPORT",410,"A4",69,3,10,50,20,50,40,20,41,10,45,5,90,1)));
  const paper = window.KantuLayout.toModel(doc,"A4"); assert.equal(paper.entities.length,2);
  assert.equal(paper.entities[0].layout,"Model"); point(paper.entities[1].points[0],[40,50]); point(paper.entities[1].points[1],[60,50]);
  assert.ok(paper.warnings.some(w=>w.includes("透视")));
  assert.equal(D.parse(D.write(paper)).entities.length,2); assert.equal(doc.entities[1].layout,"A4");
});

test("异常数据和组值注入不产生损坏的 DXF",()=>{
  assert.throws(()=>D.parse("AutoCAD Binary DXF\r\n\0"),/二进制/);
  assert.throws(()=>D.parse("0\nSECTION\n2\nENTITIES\n0\nLINE\n"),/完整/);
  assert.throws(()=>D.parse("0\nSECTION\n2\nENTITIES\n10"),/组码/);
  const doc = D.create(); doc.entities.push({type:"line",points:[[0,1],[NaN,2]]});
  assert.throws(()=>D.write(doc),/坐标/); doc.entities[0].points[1][0] = 4;
  doc.entities[0].layer = "a\n0\nEOF"; assert.throws(()=>D.write(doc),/组值/);
});

test("10 万线段大图读取、局部修改、增量导出与重读",()=>{
  const n = 100000, text = dxf(line("0").repeat(n));
  const doc = D.parse(text); assert.equal(doc.entities.length,n);
  doc.entities[n-1].points[1][0] = 123.25;
  const again = D.parse(D.encode(doc));
  assert.equal(again.entities.length,n); point(again.entities[n-1].points[1],[123.25,3]);
});
