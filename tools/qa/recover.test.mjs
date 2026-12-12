// SPDX-License-Identifier: GPL-3.0-or-later
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const window={KantuStudio:{register(){}}};const ctx=vm.createContext({window,TextEncoder,TextDecoder,Uint8Array,ArrayBuffer});
for(const name of ["dxf","recover"])vm.runInContext(readFileSync(new URL(`../../entry/src/main/resources/rawfile/viewer/linked/studio/${name}.js`,import.meta.url),"utf8"),ctx);
const begin=[0,"SECTION",2,"ENTITIES"];
const point=[0,"POINT",10,10,20,5],circle=[0,"CIRCLE",10,4,20,9,40,7];
const encode=a=>new TextEncoder().encode(a.join("\n")+"\n");
test("忽略损坏记录、保留可读图元并列明行号，不覆盖原件",()=>{
  const data=encode([...begin,...point,0,"LINE",10,3,20,"bad",11,2,21,3,0,"INSERT",2,"丢失块",...circle,0,"CIRCLE",10,2,20,4,40,-1]);
  const old=data.slice();const result=window.KantuRecovery.recover(data);assert.deepEqual(data,old);
  assert.equal(result.doc.entities.length,2);assert.equal(result.doc.entities[1].r,7);
  assert.equal(result.report.issues.length,4);assert.equal(result.report.issues[0].line,11);
  const copy=window.KantuDxf.parse(result.bytes);assert.equal(copy.entities.length,2);
});
test("不把块定义、断裂多段线或错误文件猜成图纸",()=>{
  for(const records of [[0,"SECTION",2,"BLOCKS",...point],[...begin,0,"LWPOLYLINE",90,7,10,1,20,2,10,4,20,8],[...begin,...point,67,1],[...begin,...circle,210,1]])assert.throws(()=>window.KantuRecovery.recover(encode(records)));
  assert.throws(()=>window.KantuRecovery.recover(Uint8Array.of(0,1,2,3,4,5,6,7)));
});
