// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/cad-resources.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";

const driver=process.env.KANTU_RESOURCE_DRIVER, temp=process.env.KANTU_RESOURCE_TMP, files=process.env.KANTU_RESOURCE_SAMPLES;
const calls=[];
globalThis.window=globalThis;
window.KantuFiles={async dxf(file) {
  assert.match(file.name,/\.dwg$/); calls.push(file.name);
  if(!driver)throw new Error("缺少原生读取驱动");
  return {bytes:convert("read",file.bytes,".dwg",".dxf")};
}};
const dir=new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
for (const name of ["dxf","embedded","layout","cad-resources"])await import(new URL(name+".js",dir));
const D=KantuDxf,R=KantuResources;
const bytes=s=>new TextEncoder().encode(s);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
const pat="; example\n*GRID,双向网格\n0,0,0,2,5,8,-2\n90,0,0,0,5\n";
const lin="; comment\r\n*AXIS,中心线\r\nA, 8,-2,0,-2\r\n*SHAPE,text\r\nA,2,-1,[text],2\r\n";
function circle(){const d=D.create();d.entities.push({id:"a",type:"circle",points:[[25,15]],r:10,layer:"0",layout:"Model"});return d;}
test("LIN 解析多定义、点线、中文、UTF-16 与已有图层，复杂定义明确跳过",async()=>{
  const source=bytes(lin), lib=await R.load({name:"line.LIN",bytes:source});
  assert.equal(lib.entries.length,1);assert.equal(lib.problems.length,1);assert.equal(lib.entries[0].description,"中心线");
  const utf16=Buffer.from("\uFEFF"+lin,"utf16le");assert.equal(R.parseLibrary(utf16,"lin").entries.length,1);
  const doc=circle(), next=R.addLine(doc,lib.entries[0],"自定义轴","0");
  assert.equal(doc.lineTypes.length,1);const result=D.parse(D.encode(next));
  assert.equal(result.layers[0].lineType,"自定义轴");assert.deepEqual(result.lineTypes.find(t=>t.name==="自定义轴").pattern,[8,-2,0,-2]);
  assert.deepEqual(KantuEmbedded.dash(result,result.entities[0],1),[8,2,1,2]);assert.deepEqual(source,bytes(lin));
  assert.throws(()=>R.addLine(result,{...lib.entries[0],pattern:[3,-1]},"自定义轴"),/同名/);
});
test("PAT 行偏移转为世界坐标，标准 HATCH 应用、旋转、替换及保真回读",()=>{
  const resource=R.parseLibrary(pat,"pat").entries[0],doc=circle();
  const values=R.definition(resource,2,90);near(values[0].offset[0],-10);near(values[0].offset[1],4);
  const next=R.applyPattern(doc,doc.entities[0],resource,2,90),text=D.write(next);
  assert.equal(doc.hatches.length,0);assert.equal(next.entities.length,1);assert.match(text,/AcDbHatch/);
  const round=D.parse(text);assert.equal(round.hatches.length,1);const h=round.hatches[0];
  assert.equal(h.pattern,"GRID");assert.equal(h.patternLines.length,2);near(h.area,100*Math.PI);
  assert.deepEqual(h.patternLines[0].dash,[16,-4]);near(h.patternLines[1].angle,180);assert.equal(D.write(round),text);
  const changed=R.applyPattern(round,h,resource,3,0);assert.equal(changed.hatches.length,1);
  near(changed.hatches[0].area,h.area);assert.equal(changed.hatches[0].patternScale,3);
});
test("多段线凸度、孔洞和填充规则不会变成重复轮廓",()=>{
  const resource=R.parseLibrary(pat,"pat").entries[0],doc=D.create();
  doc.entities.push({id:"curve",type:"polyline",points:[[0,0],[10,0]],bulges:[1,1],closed:true,layer:"0",layout:"Model"});
  const next=R.applyPattern(doc,doc.entities[0],resource);near(next.hatches[0].area,25*Math.PI);
  const box=(x,y,w)=>[92,3,72,0,73,1,93,4,10,x,20,y,10,x+w,20,y,10,x+w,20,y+w,10,x,20,y+w,97,0];
  const groups=[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",0,"ENDSEC",0,"SECTION",2,"ENTITIES",0,"HATCH",100,"AcDbHatch",
    2,"SOLID",70,1,71,0,91,2,...box(0,0,10),...box(3,3,4),75,0,76,1,98,0,0,"ENDSEC",0,"EOF"];
  const holed=D.parse(groups.join("\n")+"\n");const updated=R.applyPattern(holed,holed.hatches[0],resource);
  near(updated.hatches[0].area,84);assert.equal(updated.hatches[0].holes,1);assert.equal(updated.entities.length,0);
});
test("DWS 图层默认只补缺失，冲突线型不覆盖，原图图元保留",()=>{
  const current=circle(),d=D.create();d.layers[0].color="#112233";
  d.layers.push({name:"新建",color:"#00ff00",locked:true,frozen:true,visible:true,lineType:"AXIS"});
  const source=R.addLine(d,R.parseLibrary(lin,"lin").entries[0]);
  const plan=R.standards(current,source);assert.equal(plan.applied,1);assert.equal(plan.skipped.length,1);
  const saved=D.parse(D.encode(plan.doc));assert.equal(saved.layers.find(l=>l.name==="新建").lineType,"AXIS");
  assert.equal(saved.entities.length,1);assert.notEqual(saved.layers[0].color,"#112233");assert.equal(current.layers.length,1);
  assert.equal(R.standards(current,source,true).doc.layers[0].color,"#112233");
});
test("截断、未知格式、伪签名、危险名称及开放路径不产生结果",async()=>{
  for(const payload of ["","A,1,-1","*BAD\nA,0,0","*BAD\nA,Infinity,-2","*BAD\nA,1,[x],2"])assert.throws(()=>R.parseLibrary(payload,"lin"));
  for(const s of ["*X\n0,1,2,3,0","*X\n0,0,0,1","*X\n0,0,0,0,1,NaN"])assert.throws(()=>R.parseLibrary(s,"pat"));
  for(const name of ["bad.dws","bad.dwt","bad.abc"])await assert.rejects(R.load({name,bytes:bytes("AC1015")}));
  assert.equal(calls.length,0);const d=circle(),entry=R.parseLibrary(pat,"pat").entries[0];
  assert.throws(()=>R.applyPattern(d,{type:"polyline",closed:false},entry),/闭合/);
  assert.throws(()=>R.applyPattern(d,d.entities[0],entry,0),/正比例/);
  assert.throws(()=>R.addLine(d,{pattern:[1,-1]},"bad\n0\nEOF"),/名称/);
});

let serial=0;
function convert(mode,source,from,to) {
  const id=String(++serial), input=join(temp,id+from), output=join(temp,id+to);
  writeFileSync(input,source,{flag:"wx"});
  const res=spawnSync(driver,[mode,input,output],{encoding:"utf8"});
  if(res.status!==0)throw new Error("原生解码拒绝 "+res.stderr.slice(0,120));
  return readFileSync(output);
}
if(driver && temp) {
  test("真实 DWG 载荷作为 DWT / DWS 读取，保留原件并拒绝伪造文件头",async()=>{
    const d=circle();d.layers.push({name:"模板轴线",color:"#ff0000",visible:true,locked:false});
    d.entities[0].layer="模板轴线";const source=convert("write",D.encode(d,{version:"2000"}),".dxf",".dwg");
    for(const extension of ["dwt","dws"]) {
      const input=Buffer.from(source);const result=await R.load({name:"工程."+extension,bytes:input});
      assert.equal(result.signature,"AC1015");assert.equal(result.graphics,1);assert.deepEqual(input,source);
      const saved=D.parse(D.encode(result.doc));assert.equal(saved.entities[0].layer,"模板轴线");near(saved.entities[0].r,10);
      const merged=R.standards(D.create(),result.doc);assert.equal(merged.applied,1);assert.equal(merged.doc.entities.length,0);
    }
    const fake=Buffer.alloc(512);fake.write("AC1015");await assert.rejects(R.load({name:"假样件.dwt",bytes:fake}));
  });
  test("上游 LibreDWG gh109 公开配对样本，统计代理对象与标准副本的图元",{skip: !files},()=>{
    const inputs=[];
    for(const [ext,sha] of [["dwg","e104794b02b654b0b3a002c9e0bb5e786deb3650"],["dxf","2edc805ab5a09dad65b1fbaaed4455fa196f3888"]]) {
      const bytes=readFileSync(join(files,"2013","gh109_1."+ext));
      assert.equal(createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex"),sha);
      inputs.push(ext==="dwg"?convert("read",bytes,".dwg",".dxf"):bytes);
    }
    for(const source of inputs) {
      const doc=D.parse(source);assert.deepEqual(Buffer.from(D.encode(doc)),source);
      assert.equal(doc.proxies.length,25);assert.equal(doc.proxies.filter(p=>p.tianzheng).length,25);
      assert.equal(doc.proxies.filter(p=>p.partial).length,2);assert.equal(doc.entities.filter(e=>e.proxy).length,192);
      assert.equal(doc.entities.filter(e=>!e.proxy).length,135);
      const plan=D.exportPlan(doc,{format:"dwg",version:"2000",layout:"Model"});
      const dwg=convert("write",D.encode(plan.drawing,plan.options),".dxf",".dwg");
      const saved=D.parse(convert("read",dwg,".dwg",".dxf"));
      assert.equal(saved.entities.length,327);assert.equal(saved.proxies.length,0);
    }
  });
}
