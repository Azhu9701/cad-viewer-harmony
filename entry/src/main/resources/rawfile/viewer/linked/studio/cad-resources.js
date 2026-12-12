// SPDX-License-Identifier: GPL-3.0-or-later
// Parse local text resources without interpreting shapes, external fonts, scripts or links.
(function (global) {
  "use strict";
  const D=global.KantuDxf, studio=global.KantuStudio, F=global.KantuFiles, ui=global.KantuUI;
  const TAU=Math.PI*2, RAD=Math.PI/180, upper=s=>String(s).trim().toUpperCase();
  const extensions=["lin","pat","dwt","dws"];
  const fail=message=>{throw new Error(message);};
  const same=(a,b)=>upper(a)===upper(b);
  function checkName(value) {
    const name=String(value||"").trim();
    if(!name || name.length>255 || /[\x00-\x1f\\/:;*?"<>|`,=]/.test(name))fail("名称为空、过长或含特殊字符。");
    return name;
  }
  function number(raw) {
    const s=String(raw).trim();
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s) || !Number.isFinite(+s) || Math.abs(+s)>1e10)fail("数值无效或超出范围。");
    return +s;
  }
  function decode(input) {
    if(typeof input==="string")return input;
    if(!(input instanceof Uint8Array) || !input.byteLength || input.byteLength>4*1024*1024)fail("请选择不超过 4 MiB 的文本定义文件。");
    const bom=input[0]===255 && input[1]===254 ? "utf-16le" : input[0]===254 && input[1]===255 ? "utf-16be" : null;
    for(const enc of bom?[bom]:["utf-8","gb18030"]) {
      try{return new TextDecoder(enc,{fatal:true}).decode(input);}catch(_){}
    }
    fail("无法识别文本编码。");
  }
  function parseLibrary(input,extension) {
    const kind=upper(extension).replace(/^[.]/,"");
    if(!["LIN","PAT"].includes(kind))fail("仅支持 LIN 和 PAT 定义。");
    const text=decode(input).replace(/^\uFEFF/,"");
    if(text.length>4194304 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))fail("文件为空、过大或含二进制数据。");
    const entries=[],problems=[],seen=new Set();
    let current=null;
    function finish() {
      if(!current)return;
      const {name,description,rows,line}=current;
      try {
        checkName(name);
        if(seen.has(upper(name)))fail("同名定义重复，保留第一项。");
        if(!rows.length || rows.length>128)fail("缺少有效定义行或超过 128 行。");
        if(kind==="LIN") {
          if(rows.length!==1)fail("简单 LIN 线型需要一行段长数据。");
          if(/[\[\]"']/.test(rows[0]))fail("含文字或形文件的复杂线型未导入。");
          const fields=rows[0].split(",");
          if(upper(fields.shift())!=="A")fail("只支持 A 对齐的简单线型。");
          const pattern=fields.map(number);
          if(!pattern.length || pattern.length>256 || pattern[0]<0 || !pattern.some(v=>v!==0))fail("无效的线型段长或起始段。");
          if(["BYLAYER","BYBLOCK","CONTINUOUS"].includes(upper(name)))fail("保留线型不能重定义。");
          entries.push({kind,name,description,pattern});
        } else {
          const lines=rows.map(row=>{
            const values=row.split(",").map(number);
            if(values.length<5 || values.length>69)fail("每行应给出角度、原点、行偏移和可选的线段序列。");
            const [angle,x,y,dx,dy,...dash]=values;
            if(Math.abs(dy)<1e-9 || dash.length && !dash.some(n=>n!==0))fail("行距为零或线段周期无效。");
            return {angle,origin:[x,y],delta:[dx,dy],dash};
          });
          if(upper(name)==="SOLID")fail("SOLID 为实心填充保留名。");
          entries.push({kind,name,description,lines});
        }
        seen.add(upper(name));
      }catch(error){problems.push({line,name:name.slice(0,100),reason:error.message});}
    }
    const lines=text.split(/\r\n?|\n/);
    for(let j=0;j<lines.length;j++){
      const row=lines[j].split(";")[0].trim();
      if(!row)continue;
      if(row.length>16384 || entries.length+problems.length>4096)fail("单行或定义总数过大。");
      if(row.startsWith("*")) {
        finish();const [name,...description]=row.slice(1).split(",");
        current={name:name.trim(),description:description.join(",").trim().slice(0,255),rows:[],line:j+1};
      }else if(current)current.rows.push(row);
      else fail(`第 ${j+1} 行不是以 * 开头的资源名称。`);
    }
    finish();
    if(!entries.length)fail(`未找到可用的 ${kind} 资源。${problems[0]?.reason || ""}`);
    return {kind,entries,problems};
  }

  function patternLines(groups) {
    const start=groups.indexOf(78);
    if(start<0)return [];
    let i=start;
    const read=key=>{if(groups[i]!==key)fail("图案数据不连续");const value=number(groups[i+1]);i+=2;return value;};
    const out=[];
    try {
      const count=read(78);if(!Number.isInteger(count) || count<1 || count>128)return [];
      for(let j=0;j<count;j++){
        const angle=read(53),origin=[read(43),read(44)],offset=[read(45),read(46)],n=read(79),dash=[];
        if(!Number.isInteger(n)||n<0||n>64)return [];
        for(let k=0;k<n;k++)dash.push(read(49));
        out.push({angle,origin,offset,dash});
      }
    }catch(_){return [];}
    return out;
  }
  function definition(entry,scale=1,turn=0) {
    if(!entry?.lines?.length || !Number.isFinite(scale) || scale<=0 || !Number.isFinite(turn))fail("请输入正比例和有限的旋转角度。");
    const rotate=([x,y],deg)=>[scale*(x*Math.cos(deg*RAD)-y*Math.sin(deg*RAD)),scale*(x*Math.sin(deg*RAD)+y*Math.cos(deg*RAD))];
    return entry.lines.map(({angle,origin,delta,dash})=>({angle:angle+turn,origin:rotate(origin,turn),
      offset:rotate(delta,angle+turn),dash:dash.map(d=>d*scale)}));
  }

  async function load(file) {
    const kind=upper(file?.name?.split(".").pop() || "");
    if(kind==="LIN" || kind==="PAT")return {...parseLibrary(file.bytes,kind),filename:file.name};
    if(kind!=="DWT" && kind!=="DWS")fail("请选择 DWT、DWS、LIN 或 PAT 文件。");
    const signature=global.KantuLayout?.dwgSignature(file.bytes);
    if(!signature)fail("文件未通过完整 DWG 签名检查。未打开模板或标准。");
    const result=await F.dxf({name:file.name.replace(/\.[^.]+$/,".dwg"),bytes:file.bytes});
    if(!result?.bytes?.length)fail("本机转换器没有返回有效图纸。");
    const doc=D.parse(result.bytes);
    const graphics=doc.entities.length+doc.hatches.filter(h=>h.valid).length;
    const realLayers=doc.layers.filter(layer=>layer.name!=="0");
    if(!graphics && !realLayers.length && !(doc.lineTypes || []).some(t=>t.pattern.length))fail("未读出可用图形或图层标准。");
    return {kind,filename:file.name,signature,doc,graphics,problems:doc.warnings.map(reason=>({reason}))};
  }
  function addLine(doc,entry,name=entry.name,layer) {
    name=checkName(name);
    const definitions=doc.lineTypes || [],current=definitions.find(t=>same(t.name,name));
    if(current && (current.complex || current.invalid || JSON.stringify(current.pattern)!==JSON.stringify(entry.pattern)))fail("同名线型已有不同定义，请更换名称。");
    if(!current && ["CONTINUOUS","BYLAYER","BYBLOCK"].includes(upper(name)))fail("不能覆盖保留线型。");
    if(layer && !doc.layers.some(l=>l.name===layer))fail("目标图层不存在。");
    const lineTypes=current?definitions:[...definitions,{name,description:entry.description,pattern:entry.pattern.slice()}];
    const layers=doc.layers.map(l=>l.name===layer?{...l,lineType:current?.name || name,lineTypeEnabled:true}:l);
    return {...doc,layers,lineTypes};
  }
  function standards(doc,source,includeExisting=false) {
    const types=new Map((doc.lineTypes||[]).map(t=>[upper(t.name),t])),layers=new Map(doc.layers.map(l=>[upper(l.name),l]));
    let applied=0;const skipped=[];
    for(const item of source.layers) {
      const key=upper(item.name),before=layers.get(key);
      if(before && !includeExisting){skipped.push(item.name);continue;}
      const name=item.lineType, type=name && source.lineTypes?.find(t=>same(t.name,name));
      if(name && !same(name,"CONTINUOUS")) {
        if(!type || type.complex || type.invalid){skipped.push(item.name);continue;}
        const existing=types.get(upper(name));
        if(existing && (existing.complex || existing.invalid || JSON.stringify(existing.pattern)!==JSON.stringify(type.pattern))) {skipped.push(item.name);continue;}
        if(!existing)types.set(upper(name),{...type,pattern:type.pattern.slice()});
      }
      layers.set(key,{...item,name:before?.name || item.name,frozen:!!item.frozen,lineType:name || "CONTINUOUS"});applied++;
    }
    return {doc:{...doc,layers:Array.from(layers.values()),lineTypes:Array.from(types.values())},applied,skipped};
  }

  function applyPattern(doc,target,entry,scale=1,angle=0) {
    if(!target || target.blockId || target.projected)fail("请选择图纸平面上的独立闭合边界。");
    if(doc.layers.some(l=>l.name===target.layer && (l.locked || l.frozen || l.visible===false)))fail("请先显示并解锁目标图层。");
    const lines=definition(entry,scale,angle);
    return D.applyPattern(doc,target,{name:checkName(entry.name),lines,scale,angle});
  }

  // Clip in screen space. Offsets in the PAT source use line-local axes. DXF stores the rotated vector.
  function strokeFamily(ctx,line,map,rect,budget) {
    const [x0,y0,x1,y1]=rect, a=map(line.origin), p=map([line.origin[0]+Math.cos(line.angle*RAD),line.origin[1]+Math.sin(line.angle*RAD)]);
    const r=map([line.origin[0]+line.offset[0],line.origin[1]+line.offset[1]]);
    const len=Math.hypot(p[0]-a[0],p[1]-a[1]); if(!(len>1e-12))return;
    const x=(p[0]-a[0])/len,y=(p[1]-a[1])/len;
    const stepX=(r[0]-a[0])*x+(r[1]-a[1])*y, stepY=(r[1]-a[1])*x-(r[0]-a[0])*y;
    if(!Number.isFinite(stepY) || Math.abs(stepY)<.25)return;
    const corners=[[x0,y0],[x1,y0],[x0,y1],[x1,y1]],u=[],v=[];
    for(const [px,py] of corners) {
      const dx=px-a[0],dy=py-a[1];u.push(dx*x+dy*y);v.push((dy*x-dx*y)/stepY);
    }
    const left=Math.min(...u)-1,right=Math.max(...u)+1;
    const first=Math.floor(Math.min(...v)),last=Math.ceil(Math.max(...v));
    if(!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || last-first>4096)return;
    const pattern=[0];
    for(const n of line.dash) {
      const size=n===0?1:Math.abs(n*len);
      if((n<0)===(pattern.length%2===1))pattern.push(size);else pattern[pattern.length-1]+=size;
    }
    if(pattern.length%2)pattern.push(0);
    const cycle=pattern.reduce((s,n)=>s+n,0);
    if(cycle && cycle<.25)return;
    ctx.setLineDash(cycle?pattern:[]);
    for(let j=first;j<=last && budget.left>0;j++,budget.left--) {
      const px=a[0]-j*stepY*y,py=a[1]+j*stepY*x;
      ctx.lineDashOffset=cycle?(left-j*stepX)%cycle:0;
      ctx.beginPath();ctx.moveTo(px+left*x,py+left*y);ctx.lineTo(px+right*x,py+right*y);ctx.stroke();
    }
  }
  function paintPatterns(ctx,doc,layout,screen,shown,ink="#2054ed",view) {
    const budget={left:8000};
    for(const h of doc.hatches || []) {
      if(!h.valid || !h.patternLines?.length || h.hidden || h.layout!==layout || !shown(h.layer) || !budget.left)continue;
      const [x0,y0,x1,y1]=h.box;
      if(view && (x1<view[0] || y1<view[1] || x0>view[2] || y0>view[3]))continue;
      const a=screen([x0,y0]),b=screen([x1,y1]);
      const bounds=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];
      if(view){
        const lo=screen([view[0],view[1]]),hi=screen([view[2],view[3]]);
        bounds[0]=Math.max(bounds[0],Math.min(lo[0],hi[0]));bounds[1]=Math.max(bounds[1],Math.min(lo[1],hi[1]));
        bounds[2]=Math.min(bounds[2],Math.max(lo[0],hi[0]));bounds[3]=Math.min(bounds[3],Math.max(lo[1],hi[1]));
      }
      ctx.save();
      try {
        ctx.beginPath();
        for(const ring of h.loops)if(ring.active) {
          ring.points.forEach((p,i)=>{const q=screen(p);if(!i)ctx.moveTo(...q);else ctx.lineTo(...q);});ctx.closePath();
        }
        ctx.clip("evenodd");ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.globalAlpha=.85;
        for(const line of h.patternLines)strokeFamily(ctx,line,screen,bounds,budget);
      }finally{ctx.restore();}
    }
  }

  const drawing=()=>global.KantuDrawing?.getDocument();
  function sheets(title) {
    const pane=ui.sheet(title);pane.body.classList.add("kcr-body");return pane.body;
  }
  function choose(body,label,options) {
    const wrap=ui.el("label",label), select=ui.el("select");
    options.forEach(([value,text])=>{const opt=ui.el("option",text);opt.value=value;select.append(opt);});
    wrap.append(select);body.append(wrap);return select;
  }
  function message(body,text){const p=ui.el("p",text,"kcr-note");body.append(p);return p;}
  function sample(body) {
    const canvas=ui.el("canvas","","kcr-sample");canvas.width=640;canvas.height=238;
    canvas.setAttribute("role","img");canvas.setAttribute("aria-label","资源预览");body.append(canvas);return canvas;
  }
  function preview(canvas,entry,scale=1,angle=0) {
    const ctx=canvas.getContext("2d"),color=getComputedStyle(canvas).getPropertyValue("--accent").trim()||"#2054ed";
    ctx.clearRect(0,0,640,238);ctx.save();
    try {
      ctx.strokeStyle=color;ctx.lineWidth=2;
      if(entry.kind==="LIN") {
        const cycle=entry.pattern.reduce((s,x)=>s+Math.abs(x),0),unit=135/cycle;
        const dashes=global.KantuEmbedded?.dash({lineTypes:[entry]},{lineType:entry.name},unit)||[];
        ctx.lineWidth=4;ctx.setLineDash(dashes);ctx.beginPath();ctx.moveTo(20,119);ctx.lineTo(620,119);ctx.stroke();
      } else {
        const dy=Math.max(...entry.lines.map(l=>Math.abs(l.delta[1])));
        const ratio=24/dy,center=p=>[320+p[0]*ratio,119-p[1]*ratio];
        const budget={left:2048};
        for(const line of definition(entry,scale,angle))strokeFamily(ctx,line,center,[0,0,640,238],budget);
      }
    } finally {ctx.restore();}
  }
  function previewTemplate(canvas,doc) {
    const ctx=canvas.getContext("2d"),hidden=new Set(doc.layers.filter(l=>l.frozen || !l.visible).map(l=>l.name));
    const paths=[];let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,n=0;
    for(const e of doc.entities) {
      if(e.hidden || hidden.has(e.layer) || e.layout!=="Model")continue;
      const path=D.sample(e);if((n+=path.length)>80000)break;
      for(const [x,y] of path){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}paths.push(path);
    }
    if(!paths.length)return false;
    const k=Math.min(606/Math.max(1e-6,x1-x0),204/Math.max(1e-6,y1-y0));
    ctx.strokeStyle=getComputedStyle(canvas).getPropertyValue("--accent").trim()||"#2054ed";ctx.lineWidth=1.8;
    for(const path of paths){
      ctx.beginPath();path.forEach(([x,y],i)=>{const u=320+(x-(x0+x1)/2)*k,v=119-(y-(y0+y1)/2)*k;
        if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v);});ctx.stroke();
    }
    return true;
  }
  function commit(original,doc,label) {
    if(drawing()!==original)fail("编辑图纸已变化，请重新选择目标。");
    if(original) {global.KantuDrawing.replaceDocument(doc);ui.closeAll();}
    else studio.openDocument(doc,label+"-副本.dxf");
    F.toast("已更新编辑副本，可通过另存 DXF 保留修改。");
  }
  function entryPanel(entry) {
    const body=sheets(entry.name),canvas=sample(body),original=drawing(),doc=original||D.create();
    preview(canvas,entry);
    message(body,entry.description || (entry.kind==="LIN"?"简单线型":"自定义填充图案"));
    if(entry.kind==="LIN") {
      const name=ui.field(body,"导入名称",entry.name);
      const layer=choose(body,"应用到图层",doc.layers.map(l=>[l.name,l.name]));
      message(body,"按层继承线型的图元将使用此定义。显式指定线型的图元保持原样。");
      const apply=onLayer=>commit(original,addLine(doc,entry,name.value.trim(),onLayer?layer.value:null),"线型");
      body.append(ui.bar(ui.button("仅导入定义",()=>apply(false)),ui.button("导入并应用",()=>apply(true),true)));
      return;
    }
    const selected=new Set((global.KantuDrawing?.getSelection?.() || []).map(e=>e.id));
    const active=global.KantuDrawing?.getView?.()?.layout || "Model";
    const targets=doc.entities.filter(e=>!e.blockId && !e.hidden && !e.projected && (e.type==="circle" || e.type==="polyline" && e.closed))
      .concat(doc.hatches.filter(h=>h.valid && !h.associative && !h.blockId)).filter(e=>e.layout===active || !e.layout);
    targets.sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id)));
    const target=choose(body,"目标边界",targets.slice(0,500).map((e,i)=>[String(i),
      `${selected.has(e.id)?"已选 · ":""}${e.loops?"替换填充 "+e.pattern:e.type==="circle"?"圆":"闭合多段线"} ${e.sourceHandle || e.id || i+1} · ${e.layer}`]));
    const fields=ui.el("div","","kcr-fields");body.append(fields);
    const scale=ui.field(fields,"图案比例","1","number"),angle=ui.field(fields,"旋转角度（度）","0","number");
    const redraw=()=>{if(+scale.value>0 && Number.isFinite(+angle.value))preview(canvas,entry,+scale.value,+angle.value);};
    scale.oninput=angle.oninput=redraw;
    const graphic=()=>{
      const example=D.create();example.entities.push({id:"sample",type:"polyline",points:[[0,0],[100,0],[100,60],[0,60]],closed:true,layer:"0",layout:"Model"});
      return applyPattern(example,example.entities[0],entry,number(scale.value),number(angle.value));
    };
    body.append(ui.button("另存图案示例 DXF",()=>F.save(F.safeName(entry.name+"-图案示例.dxf"),D.encode(graphic()))));
    if(!targets.length){message(body,"当前空间没有可用的闭合轮廓。请在图纸上选择圆或闭合多段线后再导入，或先另存示例。");return;}
    message(body,"添加独立填充并保留原轮廓。替换已有填充会更新图案。间距使用当前图纸单位。"+(targets.length>500?"只列出前 500 项，预选图元优先。":""));
    body.append(ui.button("应用填充图案",()=>commit(original,applyPattern(doc,targets[+target.value],entry,number(scale.value),number(angle.value)),"填充"),true));
  }
  function templatePanel(resource,body) {
    const original=drawing(), doc=resource.doc,baseName=resource.filename.replace(/\.[^.]+$/,"");
    message(body,`${resource.kind} · ${resource.signature} · ${doc.layers.length} 个图层 · ${resource.graphics} 个可读图形`);
    if(resource.kind==="DWT") {
      const sampleCanvas=sample(body);
      if(!previewTemplate(sampleCanvas,doc))sampleCanvas.remove();
      message(body,"缩略图仅预览模型空间部分线条。按可识别 DWG 图形新建副本，不恢复模板专有设置。");
      const create=()=>commit(original,doc,baseName);
      if(original)body.append(ui.button("另存模板图形 DXF",()=>F.save(F.safeName(baseName+"-模板副本.dxf"),D.encode(doc)),true));
      else body.append(ui.button("以模板新建图纸",create,true));
    } else message(body,"仅应用可验证的图层颜色、开关、冻结、锁定与简单线型。不会导入原图图元或执行标准检查插件。");
    const current=original || D.create();
    const previewPlan=standards(current,doc,false);
    message(body,`可新增 ${previewPlan.applied} 层。已有同名层和不兼容线型默认跳过。`);
    const apply=allow=>{
      const result=standards(current,doc,allow);
      if(!result.applied)fail("没有可应用的图层。请检查同名或线型冲突。");
      const verified=D.parse(D.encode(result.doc));
      if(result.doc.layers.some(l=>!verified.layers.some(v=>same(v.name,l.name))))fail("保存预检失败，未修改图纸。");
      commit(original,result.doc,baseName);
    };
    if(previewPlan.applied)body.append(ui.button("仅添加缺失图层",()=>apply(false),true));
    body.append(ui.button("应用标准并更新同名层",()=>{
      const plan=standards(current,doc,true),panel=sheets("核对图层标准");
      message(panel,`将应用 ${plan.applied} 个图层，跳过 ${plan.skipped.length} 个不兼容定义。原图元保留，同名层的显示、锁定及颜色可能改变。`);
      if(plan.skipped.length)message(panel,"跳过 "+plan.skipped.slice(0,12).join("、"));
      panel.append(ui.button("确认应用到副本",()=>apply(true),true));
    }));
    for(const layer of doc.layers.slice(0,80)) {
      const row=ui.el("div","","kcr-layer"),swatch=ui.el("i");swatch.style.background=layer.color;
      row.append(swatch,ui.el("span",layer.name),ui.el("small",(layer.lineType || "实线")+(layer.frozen?" · 冻结":"")+(layer.visible===false?" · 关闭":"")+(layer.locked?" · 锁定":"")));body.append(row);
    }
    if(doc.layers.length>80)message(body,"这里只列出前 80 层，导入时仍处理全部图层。");
  }
  async function open(file) {
    if(!file)return;
    const resource=await load(file);
    const body=sheets(resource.filename);
    if(resource.doc)templatePanel(resource,body);
    else {
      message(body,`${resource.kind} · 可用 ${resource.entries.length} 项，跳过 ${resource.problems.length} 项`);
      const filter=ui.field(body,"筛选名称或说明","","search"), container=ui.el("div");body.append(container);
      function refresh() {
        const matches=resource.entries.filter(e=>upper(e.name+" "+e.description).includes(upper(filter.value)));
        container.replaceChildren();
        for(const e of matches.slice(0,80))container.append(ui.row(e.name,e.description || (e.kind==="LIN"?"简单线型":`${e.lines.length} 组图案线`),()=>entryPanel(e)));
        if(matches.length>80)message(container,"仅显示前 80 项，请用名称筛选。");
        if(!matches.length)message(container,"没有匹配的定义。");
      }
      filter.oninput=refresh;refresh();
    }
    for(const p of resource.problems.slice(0,12))message(body,(p.line?`第 ${p.line} 行 · `:"")+p.reason);
    return resource;
  }
  function library() {
    const body=sheets("CAD 资源库");
    for(const [key,label,note] of [["lin","导入 LIN 线型","预览并应用简单线型"],["pat","导入 PAT 填充","预览图案并应用到闭合区域"],
      ["dwt","打开 DWT 模板","从 DWG 图形新建副本或提取图层"],["dws","读取 DWS 标准","合并标准图层与简单线型"]]) {
      body.append(ui.row(label,note,async()=>open(await F.pick([key]))));
    }
    message(body,"只读取所选文件。DWT 和 DWS 需要本机 DWG 解码器，未知专有语义不恢复。");
  }
  global.KantuResources=Object.freeze({parseLibrary,load,open,standards,addLine,definition,patternLines,applyPattern,paintPatterns});
  if(studio && ui) {
    studio.register("cad-resources","CAD 资源库","导入线型、填充图案、模板和图层标准",library,"more");
    studio.register("cad-resources-open","CAD 资源库","DWT、DWS、LIN 与 PAT",library,"start");
    studio.fileHandlers.push({matches:name=>extensions.includes(name?.split(".").pop()?.toLowerCase()),open});
  }
})(window);
