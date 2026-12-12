// SPDX-License-Identifier: GPL-3.0-or-later
import {test} from "node:test";import assert from "node:assert/strict";
import {readFileSync} from "node:fs";import vm from "node:vm";
const ctx={window:{},KantuUI:{},KantuStudio:{register(){}}};
vm.runInNewContext(readFileSync(new URL("../../entry/src/main/resources/rawfile/viewer/linked/studio/precision.js",import.meta.url),"utf8"),ctx);
const {command}=ctx.window.KantuPrecision;
test("相对极坐标换算、自定义原点及旋转",()=>{
 const e=command("L 0,0 @30,0 @20<90",[10,5,90]);assert.equal(e.length,2);
 assert(Math.abs(e[1].points[1][0]+10)<1e-8);assert(Math.abs(e[1].points[1][1]-35)<1e-8);
 assert.equal(command("POL 0,0 15 9")[0].points.length,9);assert.equal(command("EL 10,10 6 3")[0].ratio,.5);
});
test("退化与非法输入不得生成实体",()=>{for (const s of ["L 0,0 0,0","POL 0,0 3 2","EL 1,1 0 2","C bad 1","P 9,Infinity","P 0x5,0","PL 1,1 2,0 C"]) assert.throws(()=>command(s));});
