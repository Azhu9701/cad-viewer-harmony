// SPDX-License-Identifier: GPL-3.0-or-later
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const js=readFileSync(new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/files.js",import.meta.url),"utf8");
function device(){
  const state={closed:0,saved:0,actions:[],inputSize:140*1024**2};
  const ctx={window:{},Uint8Array,ArrayBuffer,TextEncoder,TextDecoder,atob,btoa,Blob,DOMException,setTimeout,clearTimeout};
  ctx.window.Harmony={studioRequest(id, action, value){
    state.actions.push(action);if(action==="save")state.saved++;
    queueMicrotask(()=>ctx.window.KantuFiles.receive(id,state.cancel?"":value||"大图.dwg",action==="stream"?state.inputSize:state.result?.length||0,""));
  },studioChunk(id,op,arg){
    if(op==="range"){ const [start,n]=arg.split(",").map(Number);
      if(state.truncated)return "";assert(n<=98304);return Buffer.from(Uint8Array.from({length:n},(_,i)=>(start+i)%251)).toString("base64"); }
    if(op==="close"){state.closed++;return "ok";}
    if(op==="stream-begin"||op==="begin"){state.wrote=[];return "ok";}
    if(op==="read")return state.result.toString("base64");
    if(op==="write"){state.wrote.push(Buffer.from(arg,"base64"));return "ok";}
    return "!io";
  }};vm.runInNewContext(js,ctx);return {state,api:ctx.window.KantuFiles,ocr:ctx.window.KantuRasterOCR};
}
test("跨越原有 128 MiB 边界后按绝对位置断点读取",async()=>{
  const {api,state}=device();const inFile=await api.pickStream();assert.equal(inFile.size,state.inputSize);
  await assert.rejects(api.pickStream(),/仍有/);
  for(const [offset,length] of [[134217719,195000],[0,4],[state.inputSize-13,13],[42,0]]){
    const a=await inFile.read(offset,length);assert.equal(a.length,length);assert(a.every((v,i)=>v===(offset+i)%251));
  }
  for(const range of [[-1,1],[1,4*1024**2+1],[state.inputSize,1],[.5,1]])await assert.rejects(inFile.read(...range));
  state.truncated=true;await assert.rejects(inFile.read(0,4),/变化/);
  await inFile.close();await inFile.close();assert.equal(state.closed,1);await assert.rejects(inFile.read(0,1),/关闭/);
});
test("按偏移顺序另存，截断、重复写入或取消不能提交临时数据",async()=>{
  const {api,state}=device();const bytes=Uint8Array.from({length:105043},(_,i)=>i%233);
  const f=await api.saveStream("分片.dwg",bytes.length);await f.write(0,bytes.subarray(0,42));
  await assert.rejects(f.write(0,bytes),/顺序/);await f.write(42,bytes.subarray(42));await f.close();
  assert.deepEqual(Buffer.concat(state.wrote),Buffer.from(bytes));assert.equal(state.saved,1);
  const short=await api.saveStream("失败.dxf",4);await short.write(0,bytes.subarray(0,3));
  await assert.rejects(short.close(),/未写完/);assert.equal(state.saved,1);
  const cancel=await api.saveStream("取消.dxf",0);state.cancel=true;await assert.rejects(cancel.close(),{name:"AbortError"});
  const abort=await api.saveStream("停止.dxf",5);await abort.abort();await assert.rejects(abort.write(0,bytes.subarray(0,4)));
  await assert.rejects(api.saveStream("太大.dxf",512*1024**2+1));assert.equal(state.closed,4);
});
test("旧版写出只选择已验证的三个原生转换器",async()=>{
  const {api,state}=device();state.result=Buffer.from("ok");
  for(const v of ["R13","R14","2000"])await api.dwg("DXF",v);
  await assert.rejects(api.dwg("DXF","R2018"));assert.deepEqual(state.actions,["dwg-r13","dwg-r14","dwg"]);
});
test("识别结果只保留图内有效文字框，图片不发给服务器",async()=>{
  const {ocr,state}=device();state.result=Buffer.from(JSON.stringify([{text:"孔径",box:{x:0,y:0,width:.4,height:.1}},{text:"越界",box:{x:2,y:0,width:.4,height:1}}]));
  const rows=await ocr.recognize({width:400,height:600,toBlob:cb=>cb(new Blob(["pixels"]))});assert.equal(rows.length,1);
  assert.equal(rows[0].text,"孔径");assert.deepEqual(state.actions,["ocr"]);
});
