// SPDX-License-Identifier: GPL-3.0-or-later
// Synthetic data only. node tools/qa/library.test.mjs
import assert from "node:assert/strict";
import {createRequire} from "node:module";
globalThis.window=globalThis;
const base=new URL("../../entry/src/main/resources/rawfile/viewer/linked/",import.meta.url);
const fflate=globalThis.fflate=createRequire(import.meta.url)(new URL("fflate.js",base).pathname);
await import(new URL("studio/library.js",base));
const L=KantuLibrary;
const bytes=s=>new TextEncoder().encode(s);
const data=bytes("0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n");
const zip=(items,level=6)=>fflate.zipSync(items,{level});
const check=content=>L.readArchive({name:"drawing.zip",bytes:content});
const file=zip({"现场/部件.dxf":data,"现场/分卷.zip":zip({"原图/test.dxf":data}),"photo.png":new Uint8Array([1,2,3])});
const original=file.slice(), result=check(file);
assert.equal(result.members.length,3);assert.ok(result.root.dirs.has("现场"));
assert.equal(result.root.dirs.get("现场").dirs.get("分卷.zip").archive,true);
assert.deepEqual(result.members.find(x=>x.path==="现场/分卷.zip/原图/test.dxf").bytes,data);
assert.deepEqual(original,file);
const badNames=["../outside","ok/../../bad","/root/file","C:/path","folder//file","bad"+String.fromCharCode(92)+"file","x"+String.fromCharCode(0)+".png"];
for (const name of badNames) assert.throws(()=>check(zip({[name]:data})),/路径/);
assert.throws(()=>check(zip({"x":data,"X":data})),/重名|同名/);
assert.throws(()=>check(zip({"dir":data,"dir/member":data})),/重名|同名/);
assert.throws(()=>check(file.slice(0,-10)),/ZIP/);
const stored=zip({"a.dxf":data},0);
const modify=(cb,fixture=stored)=>{const copy=fixture.slice(),v=new DataView(copy.buffer,copy.byteOffset),c=v.getUint32(copy.length-6,true);cb(v,c);return copy;};
assert.throws(()=>check(modify((v,c)=>v.setUint16(c+8,1,true))),/加密/);
assert.throws(()=>check(modify(v=>v.setUint8(32,255))),/文件名/);
assert.throws(()=>check(modify(v=>v.setUint8(38,255))),/校验/);
assert.throws(()=>check(modify((v,c)=>v.setUint32(c+38,0xa1ff0000,true))),/链接/);
assert.throws(()=>check(modify((v,c)=>{for (const p of [18,22,c+20,c+24])v.setUint32(p,0x4000001,true);})),/范围|64 MiB/);
assert.throws(()=>check(modify((v,c)=>{v.setUint32(c+24,0x4000001,true);v.setUint32(22,0x4000001,true);},zip({"x":data}))),/64 MiB/);
assert.throws(()=>check(modify((v,c)=>{v.setUint32(c+24,3,true);v.setUint32(22,3,true);},zip({"x":data}))),/校验/);
let nested=stored;for(let i=0;i<4;i++)nested=zip({"inner.zip":nested});
assert.throws(()=>check(nested),/4 层/);
assert.throws(()=>check(zip(Object.fromEntries(Array.from({length:1001},(_,i)=>[String(i),data])),0)),/1000/);
assert.throws(()=>check(zip({"x.zip":zip({"../hidden":data})})),/路径/);
assert.throws(()=>L.readArchive({name:"other.7z",bytes:data}),/to_zip/);
const oversized=modify((v,at)=>{
  for(let n=0;n<3;n++){
    const local=v.getUint32(at+42,true);
    v.setUint32(at+24,64*1024*1024,true);v.setUint32(local+22,64*1024*1024,true);
    at+=46+v.getUint16(at+28,true)+v.getUint16(at+30,true)+v.getUint16(at+32,true);
  }
},zip({"one":data,"two":data,"three":data}));
assert.throws(()=>check(oversized),/累计|合计/);
const rows=[{name:"A2.dxf",alias:"A2.dxf",source:"微信",tags:["量测"],opened:10,created:5,trashed:0,member:"",favorite:true},
 {name:"A10.dxf",alias:"A10.dxf",source:"邮件",tags:[],opened:15,created:6,trashed:0,member:"",favorite:false},
 {name:"trash.dxf",alias:"trash.dxf",source:"邮件",tags:[],opened:1,created:8,trashed:14,member:"",favorite:true}];
assert.deepEqual(L.filter(rows,{section:"favorites"}),[rows[0]]);
assert.deepEqual(L.filter(rows,{section:"recent"}),[rows[1],rows[0]]);
assert.deepEqual(L.filter(rows,{section:"trash"}),[rows[2]]);
assert.deepEqual(L.filter(rows,{sort:"name"}),[rows[0],rows[1]]);
assert.deepEqual(L.filter(rows,{query:"量测",source:"微信"}),[rows[0]]);
assert.deepEqual(L.filter(rows,{after:6,before:7}),[rows[1]]);
console.log("PASS ZIP roundtrip, CRC and forged length, encrypted/unsafe/duplicate/symlink paths, depth/count/member limits, metadata sorting");
