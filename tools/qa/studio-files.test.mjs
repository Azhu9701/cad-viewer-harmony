// SPDX-License-Identifier: GPL-3.0-or-later
import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const web = new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/",import.meta.url);
const src=fs.readFileSync(new URL("files.js",web),"utf8");
function driver(){
  const t = { actions:[],sent:[],pos:0,payload:Buffer.alloc(0),closeCount:0 };
  const globals={window:{}, Blob, Uint8Array, ArrayBuffer, TextEncoder, DOMException, setTimeout, clearTimeout, atob, btoa};
  globals.window.Harmony={
    studioChunk(id,action,val){
      if(action==="audio"){ t.audio=(t.audio||0)+1;return "ok"; }
      if(action==="close"){ t.closeCount++;t.pos=0;return "ok"; }
      if(action==="begin"){ t.sent=[];t.expect=Number(val);return "ok"; }
      if(action==="write"){ t.sent.push(Buffer.from(val,"base64"));return t.fail?"!io":"ok"; }
      if(action==="read"){const segment=t.payload.subarray(t.pos,t.pos+97*1024);t.pos+=segment.length;return segment.toString("base64");}
      throw Error(action);
    },
    studioRequest(id,action,value){
      t.actions.push({action,value});
      queueMicrotask(()=>{
        t.api.receive(id+1,"stale",0,"");
        if (t.cancel) t.api.receive(id,"",0,"");
        else t.api.receive(id,value||"assembly.dxf",t.payload.length+(t.truncated?1:0),"");
      });
    }
  };
  vm.runInNewContext(src,globals);t.api=globals.window.KantuFiles;return t;
}
test("二进制分块复合、子数组偏移、Unicode 文件名和打开同一来源",async()=>{
  const ctx=driver();ctx.payload=Buffer.alloc(512233);for(let i=0;i<ctx.payload.length;i++)ctx.payload[i]=(i*59+47)&255;
  const file=await ctx.api.pick([".DWG","DXF"]);assert.deepEqual(Buffer.from(file.bytes),ctx.payload);
  ctx.api.selected("assembly.dwg");assert.deepEqual(Buffer.from((await ctx.api.readCurrent()).bytes),ctx.payload);
  const arr=ctx.payload.subarray(3,ctx.payload.length-19);await ctx.api.save("定位/轴.dxf",arr);
  assert.equal(ctx.expect,arr.length);assert.ok(ctx.sent.length>10);assert.deepEqual(Buffer.concat(ctx.sent),arr);
  assert.equal(ctx.actions.at(-1).value,"定位_轴.dxf");assert.equal(ctx.actions[0].value,"dwg,dxf");
});
test("取消、重复操作、损坏数据和写入失败不会锁死下一次保存",async()=>{
  const ctx=driver();ctx.cancel=true;assert.equal(await ctx.api.pick(),null);await assert.rejects(ctx.api.save("a.dxf","a"),{name:"AbortError"});
  ctx.cancel=false;ctx.truncated=true;await assert.rejects(ctx.api.pick(),/不完整/);ctx.truncated=false;
  ctx.fail=true;await assert.rejects(ctx.api.save("坏.dxf","测试"),/未完成/);ctx.fail=false;
  const op=ctx.api.save("新.dxf",new Blob(["你好"]));await assert.rejects(ctx.api.pick(),/等待/);await op;
  assert.equal(Buffer.concat(ctx.sent).toString(),"你好");assert.equal(ctx.closeCount,5);
});
test("用户主动录音前没有麦克风请求，取消拍摄不会复用旧文件",async()=>{
  const t=driver();assert.equal(t.audio,undefined);
  const jpg=Uint8Array.of(255,216,255,238,1,2,3,255,217);t.payload=Buffer.from(jpg);
  const file=await t.api.capture();assert.deepEqual(file.bytes,jpg);assert.equal(t.audio,undefined);
  t.cancel=true;assert.equal(await t.api.capture(),null);assert.equal(t.api.current(), null);
  t.api.requestAudio();assert.equal(t.audio,1);assert.equal(t.closeCount,2);
});
test("DWG 双向转换、附件分享与打印请求路径",async()=>{
  const t=driver();t.payload=Buffer.from("0\nEOF\n");const copy=await t.api.dxf({name:"孔.DWG",bytes:new Uint8Array([65,67])});
  assert.equal(copy.name,"孔.dxf");assert.deepEqual(Buffer.from(copy.bytes),t.payload);
  t.payload=Buffer.from("AC1015");assert.deepEqual(Buffer.from(await t.api.dwg(copy.bytes)),t.payload);
  await assert.rejects(t.api.print("not.pdf","oops"),/PDF/);await t.api.print("定位.pdf","%PDF-1.5");await t.api.share("副本.dxf",copy.bytes);
  assert.deepEqual(t.actions.map(a=>a.action),["dxf","dwg","print","share"]);
});
