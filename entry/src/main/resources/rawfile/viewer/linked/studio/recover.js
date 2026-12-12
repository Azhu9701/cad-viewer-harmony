// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const allowed=new Set(["LINE","CIRCLE","ARC","POINT","LWPOLYLINE","TEXT","MTEXT","ELLIPSE","SOLID","TRACE"]);
  function decode(bytes){
    if(bytes.length>32*1024*1024)throw Error("请在电脑上修复超过 32 MiB 的损坏文件");
    if(bytes.length<8||bytes.subarray(0,100).includes(0))throw Error("只可修复文本 DXF，请保留二进制文件原件");
    try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
    catch{return new TextDecoder("gb18030",{fatal:true}).decode(bytes);}
  }
  function recover(bytes){
    const raw=decode(bytes).replace(/^\uFEFF/,""), lines=raw.split(/\r\n|\n|\r/);
    if(lines.length>1800000)throw Error("记录过多，拒绝对损坏文件进行推测");
    const issues=[],records=[], byType=Object.create(null);let index=-1,ended=false;
    const key=i=>lines[i]?.trim().toUpperCase();
    for(let i=0;i+3<lines.length;i++)if(key(i)==="0"&&key(i+1)==="SECTION"&&key(i+2)==="2"&&key(i+3)==="ENTITIES"){index=i+4;break;}
    if(index<0)throw Error("没有找到 ENTITIES 图元段，不能可靠恢复");
    const boundary=i=>key(i)==="0"&&/^[A-Z][A-Z0-9_]{1,64}$/.test(key(i+1)||"");
    while(index<lines.length-1){
      const start=index, type=key(index+1);
      if(!boundary(index)){
        while(index<lines.length-1&&!boundary(index))index++;
        issues.push({line:start+1,kind:"片段",reason:"跳过未对齐组码"});continue;
      }
      if(type==="ENDSEC"||type==="EOF"){ended=type==="ENDSEC";break;}
      index+=2; const codes=new Map(),body=["0",type];let broken=false;
      while(index<lines.length-1&&!boundary(index)){
        if(!/^\d{1,4}$/.test(key(index))){broken=true;break;}
        const code=Number(key(index)),val=lines[index+1];if(code===0||code>1071){broken=true;break;}
        if(!codes.has(code))codes.set(code,[]);codes.get(code).push(val);
        if(code<1000&&![5,105,102,330,360,100,410,67].includes(code))body.push(String(code),val);
        index+=2;
      }
      let reason="";
      if(!allowed.has(type))reason="该对象依赖块、引用或专用数据，不做推测";
      else if(broken)reason="组码不完整";
      else{
        const required=[10,20];
        if(["LINE","ELLIPSE","SOLID","TRACE"].includes(type))required.push(11,21);
        if(["SOLID","TRACE"].includes(type))required.push(12,22,13,23);
        if(["CIRCLE","ARC","TEXT","MTEXT","ELLIPSE"].includes(type))required.push(40);
        if(type==="ARC")required.push(50,51);
        if(type==="ELLIPSE")required.push(41,42);
        if(type==="LWPOLYLINE")required.push(90);
        const finite=x=>x.trim()&&Number.isFinite(Number(x))&&Math.abs(Number(x))<1e14;
        if(required.some(k=>!codes.has(k)||!codes.get(k).every(finite)))reason="几何坐标或必要字段缺失";
        else if(required.includes(40)&&Number(codes.get(40)[0])<=0)reason="半径、比例或字高无效";
        else if(type==="LWPOLYLINE"&&(+codes.get(90)[0]!==codes.get(10).length||codes.get(10).length!==codes.get(20).length||codes.get(10).length<2))reason="多段线顶点数不一致";
        else if((type==="TEXT"||type==="MTEXT")&&!codes.has(1))reason="缺少文字内容";
        else if(codes.get(67)?.[0].trim()==="1"||codes.get(410)?.some(x=>x.trim().toUpperCase()!=="MODEL"))reason="无法推断纸面布局的模型坐标";
        else if(codes.get(210)?.some(x=>+x!==0)||codes.get(220)?.some(x=>+x!==0)||codes.get(230)?.some(x=>+x!==1))reason="非平面坐标基准";
      }
      if(reason){issues.push({line:start+1,kind:type,reason});continue;}
      records.push(body.join("\n"));byType[type]=(byType[type]||0)+1;
    }
    if(!ended)issues.push({line:index+1,kind:"段尾",reason:"已补全图元段结束标记"});
    if(!records.length)throw Error("未找到可核实的基础图元");
    const units=/\$INSUNITS\s+70\s+([0-9]{1,2})/.exec(raw.slice(0,65536))?.[1]||"0";
    const fragment=[0,"SECTION",2,"HEADER",9,"$ACADVER",1,"AC1021",9,"$INSUNITS",70,units,0,"ENDSEC",0,"SECTION",2,"ENTITIES",records.join("\n"),0,"ENDSEC",0,"EOF",""].join("\n");
    const source=window.KantuDxf.parse(fragment);
    if(!source.entities.length)throw Error("恢复结果为空");
    const doc={...window.KantuDxf.create(),unit:source.unit,layers:source.layers,entities:source.entities};
    const out=window.KantuDxf.encode(doc),check=window.KantuDxf.parse(out);
    if(!check.entities.length||check.entities.length!==source.entities.length)throw Error("恢复副本没有通过图元数量复核");
    return {bytes:out,doc:check,report:{records:records.length,types:byType,entities:check.entities.length,issues,warnings:source.warnings}};
  }
  async function open(){
    const F=window.KantuFiles,U=window.KantuUI;const source=await F.pick(["dxf"]);if(!source)return;
    const {doc,bytes,report}=recover(source.bytes);const name=source.name.replace(/[.]dxf$/i,"")+"-恢复";
    const {body}=U.sheet("核对修复副本");
    body.append(U.el("p",`${source.name} · 从 ${report.records} 条可读记录恢复 ${report.entities} 个基础图元，${report.issues.length} 条异常。`),
      U.el("p","仅恢复模型空间的基础几何与文字，图层属性、样式、块关系、专用图元及扩展数据可能丢失。请另存副本后逐项核对。"),
      U.bar(U.button("查看副本",()=>KantuStudio.openDocument(doc,name+".dxf"),true),U.button("另存 DXF",()=>F.save(name+".dxf",bytes)),
        U.button("保存损失报告",()=>F.save(name+".json",JSON.stringify(report,null,2)))));
    for(const t of report.issues.slice(0,40))body.append(U.el("p",`第 ${t.line} 行 · ${t.kind} · ${t.reason}`));
  }
  window.KantuRecovery={recover,open};
  window.KantuStudio.register("repair-copy","修复图纸副本","抢救受损文本 DXF 中可核实的基础图元，列出损失",open,"start");
})();
