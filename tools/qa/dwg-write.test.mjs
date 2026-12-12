// SPDX-License-Identifier: GPL-3.0-or-later
// Run with node --test tools/qa/dwg-write.test.mjs. Builds the project archive offline.
import {before, after, test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync} from "node:fs";

const qa = realpathSync(dirname(fileURLToPath(import.meta.url)));
const cpp = join(qa, "../../entry/src/main/cpp");
const archive = join(qa,"../../third_party/libredwg/libredwg-0.15-build.tar.xz");
const temp = mkdtempSync(join(qa,"dwg-write-build."));
const path = name => join(temp,name);
const cxx = process.env.CXX || "c++";
const studio = new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
globalThis.window = globalThis;
await import(new URL("dxf.js",studio));
const D = window.KantuDxf;
const doc = D.create();
doc.layers.push({name:"设备图层",color:"#ff0000",visible:true,locked:false},{name:"axes",color:"#3399ff",visible:true});
doc.entities=[
  {type:"line",points:[[1,2],[12.5,30]],layer:"设备图层"},
  {type:"point",points:[[6.1,4]],layer:"axes"},
  {type:"circle",points:[[7,8]],r:2.3,layer:"设备图层"},
  {type:"arc",points:[[1,3]],r:2,start:.3,end:5.5,layer:"axes"},
  {type:"ellipse",points:[[7,8],[12,8]],ratio:.5,start:0,end:2*Math.PI,layer:"axes"},
  {type:"polyline",points:[[0,0],[3,4],[5,7]],closed:true,layer:"axes"},
  {type:"text",text:"A-17 Detail 2",points:[[0,0]],height:2.5,rotation:.4,layer:"axes"},
  {type:"text",text:"零件图 A-09 ±0.02",points:[[8,9]],height:3.0,rotation:.1,layer:"设备图层"},
  {type:"text",text:"图号 3\n技术要求",points:[[8,11]],height:2.5,rotation:.3,layer:"设备图层"},
  {type:"polyline",points:[[2,2],[2,5],[7,5]],closed:true,filled:true,layer:"axes"}
 ];
const source = Buffer.from(D.encode(doc,{version:"2000"}));
function run(program,args,expected=0,cwd=temp) {
  const result = spawnSync(program,args,{cwd,encoding:"utf8",maxBuffer:16*1024*1024,env:{...process.env,CFLAGS:"-O2"}});
  if (result.error) throw result.error;
  assert.equal(result.status,expected,`${program} ${args.join(" ")} exited ${result.status} (${result.signal})\n${result.stderr.slice(-2500)}\n${result.stdout.slice(-500)}`);
  return result;
}
function convert(mode,input,output,expected=0,program="check") {
  const result = run(path(program),[mode,input,output],expected);
  assert.deepEqual(readdirSync(temp).filter(name=>name.startsWith(".dxf-to-dwg-") || name.startsWith(".dwg-to-dxf-")),[]);
  return result;
}

before(()=>{
  assert.equal(createHash("sha256").update(readFileSync(archive)).digest("hex"),
    "dd43a53b42f6bd3f62aaaec61705004ab898430026bfaa7be8be8ebe843f442f");
  mkdirSync(path("src")); mkdirSync(path("obj"));
  run("tar",["-xJf",archive,"--strip-components=1","-C",path("src")]);
  run(path("src/configure"),["--disable-shared","--enable-static","--with-pic","--disable-json","--disable-bindings",
    "--disable-python","--disable-docs","--disable-werror"],0,path("obj"));
  run("make",["-j4","-C","src","libredwg.la"],0,path("obj"));
  const flags = ["-std=c++20","-O2","-Wall","-Wextra","-pthread","-Isrc/include","-I"+cpp];
  run(cxx,[...flags,"-c",join(qa,"dwg-write.cpp"),"-o","driver.o"]);
  run(cxx,[...flags,"-c",join(cpp,"drawing_dxf.cpp"),"-o","dxf.o"]);
  for (const name of ["check","wrong"]) {
    const redirect = name === "wrong" ? ["-Ddwg_write_file=TestWrongGeometry"] : [];
    run(cxx,[...flags,...redirect,join(cpp,"drawing_dwg.cpp"),"driver.o","dxf.o","obj/src/.libs/libredwg.a","-lm","-lz","-o",name]);
  }
  writeFileSync(path("source.dxf"),source,{flag:"wx"});
});
after(()=>{
  // Only the exact private directory created by this test may be cleaned up.
  if (dirname(temp) === qa && realpathSync(temp) === temp && temp.startsWith(join(qa,"dwg-write-build."))) rmSync(temp,{recursive:true});
});

const near = (a,b) => assert.ok(Math.abs(a-b) <= 1e-7,`${a} vs ${b}`);
test("真实 AC1015 字节和十个图元的中英文文字、图层、几何逐项往返",()=>{
  convert("write","source.dxf","result.dwg");
  const bytes = readFileSync(path("result.dwg"));
  assert.equal(bytes.subarray(0,6).toString(),"AC1015"); assert.ok(bytes.length>256);
  convert("read","result.dwg","returned.dxf");
  const result = D.parse(readFileSync(path("returned.dxf")));
  assert.equal(result.entities.length,doc.entities.length);
  assert.deepEqual(result.layers.map(l=>l.name).sort(),doc.layers.map(l=>l.name).sort());
  for (const [i,a] of doc.entities.entries()) {
    const b = result.entities[i];
    assert.equal(b.type,a.type); assert.equal(b.layer,a.layer); assert.equal(b.text,a.text);
    assert.equal(a.points.length,b.points.length);
    a.points.forEach((p,j)=>{near(p[0],b.points[j][0]);near(p[1],b.points[j][1]);});
    for (const k of ["r","start","end","height","rotation","ratio"]) if (a[k] != null) near(a[k],b[k]);
    for (const k of ["closed","filled"]) if (a[k] != null) assert.equal(b[k],a[k]);
  }
  assert.deepEqual(readFileSync(path("source.dxf")),source);
});

test("相同路径、已存在文件、硬链接、符号链接和失效链接均不覆盖",()=>{
  writeFileSync(path("keep.dwg"),"keep",{flag:"wx"});
  linkSync(path("source.dxf"),path("alias.dwg"));
  symlinkSync("source.dxf",path("symbol.dwg")); symlinkSync("missing.dwg",path("broken.dwg"));
  for (const output of ["source.dxf","keep.dwg","alias.dwg","symbol.dwg","broken.dwg"]) convert("write","source.dxf",output,1);
  assert.equal(readFileSync(path("keep.dwg"),"utf8"),"keep");
  assert.deepEqual(readFileSync(path("source.dxf")),source); assert.ok(!existsSync(path("missing.dwg")));
});

test("六个线程竞争相同目标，只有一个成功且文件可读",()=>{
  assert.match(convert("race","source.dxf","race.dwg").stdout,/writers=1/);
  convert("read","race.dwg","race.dxf");
  assert.equal(D.parse(readFileSync(path("race.dxf"))).entities.length,10);
});

test("截断、无效坐标、缺失字段、不支持的图元和空图不发布目标",()=>{
  const text = source.toString();
  const inputs = ["bad",source.subarray(0,source.length-10),text.replace("12.5\r\n","NaN\r\n"),
    text.replace("11\r\n12.5\r\n",""),text.replace("LINE\r\n","HATCH\r\n"),D.encode(D.create())];
  for (const [i,data] of inputs.entries()) {
    const name = `bad-${i}.dxf`; writeFileSync(path(name),data,{flag:"wx"});
    convert("write",name,"never.dwg",1); assert.ok(!existsSync(path("never.dwg")));
  }
  convert("write","missing.dxf","never.dwg",1); assert.ok(!existsSync(path("never.dwg")));
});

test("文件写满及编码器成功但端点变更均拒绝发布",()=>{
  convert("short-write","source.dxf","short.dwg",1); assert.ok(!existsSync(path("short.dwg")));
  const result = convert("write","source.dxf","wrong.dwg",1,"wrong");
  assert.match(result.stderr,/回读校验/); assert.ok(!existsSync(path("wrong.dwg")));
});

test("另存入口展示限制，调用真实转换，并拒绝错误返回值",async()=>{
  let open, saved, invalid = false;
  const selects = [], body = {children:[],append(...items){ this.children.push(...items); }};
  const el = (tag,textContent="")=>{
    const node={tag,textContent,value:"",options:[],append(child){this.options.push(child);if(tag === "select" && this.options.length === 1)this.value=child.value;},setAttribute(){}};
    if(tag === "select")selects.push(node); return node;
  };
  window.KantuStudio={documentName:"总装.dwg",register(key,name,hint,action){if(key === "dxf-save-as")open=action;}};
  window.KantuUI={el,sheet:()=>({body}),button:(label,action)=>({label,action})};
  const image={type:"image",points:[[0,0],[1,0],[0,1]],path:"图像.png"};
  const input={...doc,entities:[...doc.entities,image],unsupported:{HATCH:2}};
  window.KantuDrawing={getDocument:()=>input};
  window.KantuFiles={dwg:async bytes=>{
    if (invalid) return new Uint8Array(400);
    assert.equal(D.parse(bytes).version,"AC1015");
    writeFileSync(path("ui.dxf"),bytes,{flag:"wx"}); convert("write","ui.dxf","ui.dwg");
    return readFileSync(path("ui.dwg"));
  },save:async(name,bytes)=>{saved={name,bytes};}};
  await import(new URL("layout.js",studio));
  open(); selects[0].value="dwg"; selects[0].onchange();
  assert.equal(selects[1].value,"Model");
  const notice=body.children.find(n=>n.textContent?.includes("DWG 2000"));
  assert.match(notice.textContent,/图片或不支持的图元 × 1/); assert.match(notice.textContent,/HATCH × 2/);
  const button=body.children.find(n=>n.action); await button.action();
  assert.match(saved.name,/R2000-副本\.dwg$/); assert.notEqual(saved.name,"总装.dwg");
  assert.equal(saved.bytes.subarray(0,6).toString(),"AC1015");
  saved = null; invalid = true; await assert.rejects(button.action(),/未收到有效/);
  assert.equal(saved,null); assert.equal(input.entities.length,11);
});
