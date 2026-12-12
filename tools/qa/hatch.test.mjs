// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/hatch.test.mjs. Optional GDAL stdin fixtures are documented in docs/kantu-hatch.md.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
globalThis.window=globalThis;
const base=new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
await import(new URL("dxf.js",base));
await import(new URL("hatch.js",base));
const D=KantuDxf,H=KantuHatch,pi=Math.PI;
const pairs=(...values)=>values.join("\n")+"\n";
const section=(name,body)=>pairs(0,"SECTION",2,name)+body+pairs(0,"ENDSEC");
const dxf=(body,blocks="",unit=4)=>section("HEADER",pairs(9,"$ACADVER",1,"AC1021",9,"$INSUNITS",70,unit))+blocks+section("ENTITIES",body)+pairs(0,"EOF");
const hatch=(paths,style=0,extra="")=>pairs(0,"HATCH",5,"B5",8,"0",100,"AcDbHatch",10,0,20,0,30,0,2,"SOLID",70,1,71,0)+extra+
  pairs(91,paths.length)+paths.join("")+pairs(75,style,76,1,98,0);
const poly=(pts,closed=1)=>pairs(92,3,72,+pts.some(p=>p[2]),73,closed,93,pts.length)+
  pts.map(([x,y,b])=>pairs(10,x,20,y)+(b?pairs(42,b):"")).join("")+pairs(97,0);
const rect=(x,y,w,h)=>poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
const edges=(...items)=>pairs(92,1,93,items.length)+items.join("")+pairs(97,0);
const line=(x,y,u,v)=>pairs(72,1,10,x,20,y,11,u,21,v);
const arc=(x,y,r,start=0,end=360,ccw=1)=>pairs(72,2,10,x,20,y,40,r,50,start,51,end,73,ccw);
const ellipse=(start=0,end=360,ccw=1)=>pairs(72,3,10,0,20,0,11,3,21,0,40,2/3,50,start,51,end,73,ccw);
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`);
const first=(paths,style=0,extra="")=>{
  const data=dxf(hatch(paths,style,extra));
  const doc=D.parse(data); assert.equal(D.write(doc),data); assert.equal(doc.entities.length,0);
  const h=doc.hatches[0]; assert.ok(h.valid,h.reason);return h;
};

test("三种填充规则按包含关系处理孔、岛与相离区域，不依赖边界顺序",()=>{
  const paths=[rect(6,6,8,8),rect(30,0,5,4),rect(2,2,16,16),rect(0,0,20,20)];
  for (const [style,area,outer,inner,holes,regions] of [[0,228,130,64,1,3],[1,164,98,64,1,2],[2,420,98,0,0,2]]) {
    const h=first(paths,style); near(h.area,area); near(h.outerPerimeter,outer); near(h.innerPerimeter,inner);
    assert.deepEqual(h.loops.map(l=>l.depth),[2,0,1,0]); assert.equal(h.holes,holes); assert.equal(h.regions,regions);
  }
});

test("凹多边形不按外接矩形扣减，反向孔与平移至大坐标的轮廓数值稳定",()=>{
  const outer=poly([[0,0],[10,0],[10,2],[2,2],[2,10],[0,10]]);
  const h=first([outer,rect(4,4,2,3),poly([[.5,3],[.5,4],[1.5,4],[1.5,3]])]);
  near(h.area,36+6-1); assert.equal(h.regions,2); assert.equal(h.holes,1);
  near(first([rect(1e9,-1e9,5,3)]).area,15);
});

test("圆形孔洞按图纸单位换算，长度乘比例，面积乘比例平方",()=>{
  const doc=D.parse(dxf(hatch([rect(0,0,10,10),edges(arc(5,5,2))]),"",5));
  const h=doc.hatches[0], m=H.measure(h,{unit:doc.unit,ratio:2.5});
  near(m.area,(100-4*pi)*6.25); near(m.outerPerimeter,100); near(m.innerPerimeter,10*pi); near(m.perimeter,100+10*pi);
  assert.equal(m.areaUnit,"cm²"); assert.equal(m.unit,"cm"); assert.equal(H.measure(h).unit,"图纸单位");
  assert.throws(()=>H.measure(h,{ratio:0}),/比例/);
});

test("正负凸度、闭合边凸度及混合直线圆弧采用解析面积",()=>{
  for (const b of [1,-1]) {
    const ring=first([poly([[-2,0,b],[2,0,b]])]); near(ring.area,4*pi); near(ring.perimeter,4*pi);
  }
  const mixed=first([edges(line(0,0,10,0),arc(10,5,5,-90,90),line(10,10,0,10),line(0,10,0,0))]);
  near(mixed.area,100+12.5*pi); near(mixed.perimeter,30+5*pi); assert.equal(mixed.approximate,false);
  const full=first([edges(arc(0,0,3,0,360,0))],0,pairs(230,-1)); near(full.area,9*pi);
});

test("椭圆弧和顺时针半椭圆，非均匀缩放下的周长走数值积分",()=>{
  const full=first([edges(ellipse())]); near(full.area,6*pi); near(full.perimeter,15.86543958929059);
  assert.equal(full.numericalLength,true);
  const half=first([edges(ellipse(0,180,0),line(-3,0,3,0))]);
  near(half.area,3*pi); near(half.perimeter,6+full.perimeter/2);
});

test("有理样条四分之一圆，控制点权重及两个 97 组码",()=>{
  const spline=pairs(72,4,94,2,73,1,74,0,95,6,96,3,40,0,40,0,40,0,40,1,40,1,40,1,
    10,1,20,0,42,1,10,1,20,1,42,Math.SQRT1_2,10,0,20,1,42,1,97,0);
  const ring=first([edges(line(0,1,0,0),line(0,0,1,0),spline)]);
  assert.equal(ring.approximate,true); near(ring.area,pi/4,1e-5); near(ring.perimeter,2+pi/2,1e-5);
});

test("阵列块的基点、旋转、反射及非均匀缩放，每个实例仅产生一个只读填充",()=>{
  const definition=section("BLOCKS",pairs(0,"BLOCK",2,"A",10,3,20,2)+hatch([edges(arc(3,2,1))])+pairs(0,"ENDBLK"));
  const text=dxf(pairs(0,"INSERT",2,"A",8,"装配",10,10,20,20,41,-3,42,2,50,90,70,2,44,10),definition);
  const doc=D.parse(text); assert.equal(doc.hatches.length,2); assert.equal(doc.entities.length,0);
  const [a,b]=doc.hatches; assert.notEqual(a.blockId,b.blockId); assert.equal(a.layer,"装配");
  for(const item of [a,b]){ near(item.area,6*pi); near(item.perimeter,15.86543958929059); }
  near(a.box[0],8); near(a.box[1],17); near(b.box[1],27); assert.equal(D.write(doc),text);
});

test("不认识的边、断口、自交、重复环以及周期样条一律保留原记录并跳过整块计量",()=>{
  const frame=rect(0,0,10,10);
  const bad=[hatch([frame,edges(pairs(72,8))]),hatch([poly([[0,0],[1,0],[2,1]],0)]),
    hatch([edges(line(0,0,1,0),line(2,0,1,1),line(1,1,0,0))]),hatch([frame,frame]),
    hatch([frame,rect(5,5,8,8)]),hatch([frame,rect(0,2,4,3)]),hatch([poly([[0,0],[4,4],[4,0],[1,4]])]),
    hatch([frame,edges(arc(3,5,2)),edges(arc(7,5,2))]),hatch([frame],7),hatch([frame],0,pairs(210,.5,230,.8)),
    hatch([edges(pairs(72,4,94,3,73,0,74,1,95,8,96,4))]),hatch([frame]).replace("93\n4\n","93\n5\n"),
    hatch([frame]).replace("10\n10\n","10\nNaN\n"),hatch([frame]).replace("91\n1\n","91\n999999999\n")];
  for (const item of bad) {
    const text=dxf(item),file=D.parse(text), h=file.hatches[0];
    assert.equal(h.valid,false,item); assert.ok(h.reason); assert.equal(h.area,undefined);
    assert.equal(H.measure(h),null); assert.equal(file.unsupported.HATCH,1); assert.equal(D.write(file),text);
  }
});

test("关联的原始轮廓不重复计量，修改无关直线或选择布局仍能重读对应填充",()=>{
  const association=rect(0,0,9,4).replace("97\n0\n","97\n1\n330\nDE\n");
  const source=hatch([association])+pairs(1001,"USERDATA",1000,"保持原文");
  const line=pairs(0,"LINE",5,"DE",8,"0",10,0,20,0,11,9,21,0);
  const text=dxf(source+line+hatch([rect(10,10,7,3)],0,pairs(410,"图纸一")));
  const doc=D.parse(text); assert.equal(doc.entities.length,1); assert.equal(doc.hatches.length,2);
  assert.equal(D.write(doc),text); doc.entities[0].color="#ff0000";
  const changed=D.write(doc); assert.ok(changed.includes(source));
  const round=D.parse(changed); assert.equal(round.hatches.length,2); near(round.hatches[0].area,36);
  const selected=D.parse(D.write(doc,{layout:"图纸一"})); assert.equal(selected.hatches.length,1); near(selected.hatches[0].area,21);
  assert.equal(D.parse(D.write(doc,{version:"2000"})).hatches.length,0); assert.ok(doc.warnings.some(s=>s.includes("HATCH")));
});

test("画布按布局与图层过滤，按奇偶规则扣孔，不注入可编辑的重复轮廓",()=>{
  const src=hatch([rect(0,0,10,10),rect(2,2,5,5)])+hatch([rect(20,0,8,5)],0,pairs(60,1));
  const doc=D.parse(dxf(src)); assert.equal(H.bounds(doc,"Model").length,1);
  assert.equal(H.bounds(doc,"Model",()=>false).length,0); assert.equal(H.bounds(doc,"纸面").length,0);
  let paths=0,fills=0;
  const ctx={save(){},restore(){},beginPath(){},moveTo(){paths++;},lineTo(){},closePath(){},stroke(){},fill(rule){fills++;assert.equal(rule,"evenodd");}};
  H.paint(ctx,doc,"Model",p=>p,()=>true,"#3399ff",[0,0,4,6]); assert.equal(paths,2); assert.equal(fills,1);
  H.paint(ctx,doc,"Model",p=>p,()=>true,"#3399ff",[20,20,30,30]); assert.equal(fills,1);
});

if (process.env.KANTU_HATCH_GDAL) test("GDAL 真实图纸的来源、边界与原字节重读",()=>{
  const bytes=readFileSync(0), multi=process.env.KANTU_HATCH_GDAL==="crossing";
  const sha=createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  assert.equal(sha,multi?"a42e26bc1374261670b5b097c9898b1a4d82cf52":"cac443beb248817a343594a43e81ce868c5f1a68");
  const doc=D.parse(bytes),copy=Buffer.from(D.encode(doc)),round=D.parse(copy);
  assert.deepEqual(copy,bytes); assert.deepEqual(round.hatches,doc.hatches);
  if(multi){ assert.equal(doc.hatches.length,1);assert.equal(doc.hatches[0].valid,false);assert.match(doc.hatches[0].reason,/相交/); }
  else {
    assert.equal(doc.hatches.length,3);
    for(const h of doc.hatches.slice(0,2)){near(h.area,1+pi/2);near(h.perimeter,2*pi);} near(doc.hatches[2].area,.5);
  }
});
