// SPDX-License-Identifier: GPL-3.0-or-later
// Reusable DXF geometry, local text templates and selection-based drafting tools.
(() => {
  "use strict";
  const U=window.KantuUI, S=window.KantuStudio, F=window.KantuFiles;
  const DX=()=>window.KantuDxf, D=()=>window.KantuDrawing, M=()=>window.KantuMeasurements;
  const storageKey="kantu.block-library.v1";
  const types={line:"直线",polyline:"多段线",circle:"圆",arc:"圆弧",ellipse:"椭圆",point:"点",text:"文字"};
  const measurable=new Set(["line","polyline","circle","arc","ellipse"]);
  const offsets={mm:1,cm:10,m:1000,dm:100,km:1e6,in:25.4,ft:304.8,yd:914.4,mi:1609344,mil:.0254};
  const number=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
  const positive=v=>Number.isFinite(v) && v>0;
  const valid=p=>Array.isArray(p) && p.length>=2 && p.slice(0,2).every(n=>Number.isFinite(n) && Math.abs(n)<1e15);
  const cp=p=>[p[0],p[1]];
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const nameKey=v=>v.trim().toUpperCase();
  const eqName=(a,b)=>nameKey(a)===nameKey(b);
  const space=e=>e.layout||"Model";
  const layer=e=>e.layer||"0";
  const names=doc=>Object.keys(doc.blocks||{}).filter(n=>!n.startsWith("*") && !n.startsWith("$"));
  const known=(doc,name)=>names(doc).find(k=>eqName(k,name));
  function ensure(ok,message) { if (!ok) throw Error(message); }
  function clean(text,max=255) {
    const s=String(text??"").trim();
    ensure(s.length>0 && s.length<=max && !Array.from(s).some(c=>c.charCodeAt(0)<32),`请输入 1 到 ${max} 个字符，不含换行和控制字符`);return s;
  }
  function blockName(value) {
    const s=clean(value,120);
    ensure(!Array.from(s).some(c=>`<>/\\":;?*|=,`.includes(c)) && !s.startsWith("$"),"块名包含不支持的字符，请改用文字、数字或短横线");return s;
  }
  function plain(e) {
    ensure(e && Object.hasOwn(types,e.type) && e.points?.length && e.points.every(valid),"只支持基础线、弧、圆、椭圆、多段线、文字和点");
    ensure(!e.proxy && !e.approximate && !e.spline && !e.measurementId && !e.ktReviewId && !e.blockId && !e.sourceHatch,
      "请选择独立基础实体。块请从当前图纸入库，尺寸、代理、样条和审阅批注不能直接成块");
    const output={type:e.type,layer:clean(layer(e)),points:e.points.map(cp)};
    if (e.color) output.color=clean(e.color,64);
    if (e.type==="text") { output.text=clean(e.text,4096);output.height=e.height;output.rotation=number(e.rotation);ensure(positive(output.height),"文字高度无效"); }
    if (e.type==="circle" || e.type==="arc") { ensure(positive(e.r),"半径无效");output.r=e.r; }
    if (e.type==="arc"||e.type==="ellipse") {output.start=number(e.start);output.end=number(e.end,2*Math.PI);}
    if (e.type==="ellipse") {ensure(positive(e.ratio)&&e.points.length===2,"椭圆参数无效");output.ratio=e.ratio;}
    if (e.type==="polyline") {
      output.closed=!!e.closed;output.filled=!!e.filled;
      if(e.vertices && e.bulges && e.vertices.every(valid) && e.bulges.every(Number.isFinite)) {
        output.vertices=e.vertices.map(cp);output.bulges=e.bulges.slice();
      }
      if(positive(e.width)) output.width=e.width;
    }
    return output;
  }
  function definition(name,base,entities,unit="",layers=[]) {
    ensure(valid(base),"请选择有效基点");ensure(entities.length>0,"请先选择需要成块的图元");
    const items=entities.map(plain), used=new Set(items.map(layer));
    const styles=layers.filter(l=>used.has(l.name)).map(l=>({name:l.name,color:l.color||"#000000",visible:true,locked:false}));
    return {name:blockName(name),base:cp(base),entities:items,unit:String(unit||""),layers:styles};
  }
  function fromDoc(doc,name) {
    const source=DX().blockDefinition(doc,name);
    ensure(source && !Object.values(source.unsupported||{}).some(Boolean),"块中含有不支持的对象，请先简化块内容");return definition(source.name,source.base,source.entities,doc.unit,doc.layers);
  }
  function convertScale(from,to) { return positive(offsets[from]) && positive(offsets[to])?offsets[from]/offsets[to]:1; }
  function makeLibrary() { return {version:1,blocks:[],words:[]}; }
  function load() {
    let data;
    try {const raw=window.localStorage.getItem(storageKey);if (!raw) return makeLibrary();data=JSON.parse(raw);}catch {throw Error("本机图库无法读取，请检查存储权限和数据完整性");}
    ensure(data?.version===1 && Array.isArray(data.blocks) && Array.isArray(data.words),"本机图库版本不受支持");
    return {version:1,blocks:data.blocks.map(b=>definition(b.name,b.base,b.entities,b.unit,b.layers)),words:data.words.map(s=>clean(s,512))};
  }
  function store(data) {
    try {window.localStorage.setItem(storageKey,JSON.stringify(data));}catch {throw Error("本机图库空间不足或没有存储权限，请将图块另存为 DXF");}
  }
  function remember(def) {
    const data=load();ensure(!data.blocks.some(b=>eqName(b.name,def.name)),"本机已有同名图块，请修改名称或在图库中使用已有图块");
    data.blocks.unshift(definition(def.name,def.base,def.entities,def.unit,def.layers));store(data);
  }
  function removeBlock(def) {
    const data=load(), i=data.blocks.findIndex(b=>eqName(b.name,def.name));
    ensure(i>=0,"图库已更新，请重新打开");data.blocks.splice(i,1);store(data);
  }
  function word(action,i,value) {
    const data=load(), list=data.words;
    if (action!=="new") ensure(Number.isInteger(i) && i>=0 && i<list.length,"常用词已更新，请重新打开");
    if (action==="new" || action==="edit") {
      const text=clean(value,512);ensure(!list.some((s,j)=>s===text && (action==="new"||j!==i)),"常用词已存在");
      if (action==="new") list.unshift(text); else list[i]=text;
    } else if (action==="delete") list.splice(i,1);
    else {const j=i+(action==="up"?-1:1);if (j>=0 && j<list.length) [list[i],list[j]]=[list[j],list[i]];}
    store(data);
  }
  function insert(doc,def,placement) {
    const {removeIds=[],reuse=false,point,scale=1,rotation=0,layer:target="0",layout="Model"}=placement;
    ensure(valid(point) && positive(scale) && Number.isFinite(rotation),"插入点、比例或角度无效");
    const map=new Map(doc.layers.map(l=>[l.name,l])), removed=new Set(removeIds);
    ensure(!map.get(target)?.frozen && map.get(target)?.visible!==false && !map.get(target)?.locked,"请选择可见且未锁定的图层");
    for(const e of doc.entities) if (removed.has(e.id)) {
      ensure(!map.get(layer(e))?.frozen && map.get(layer(e))?.visible!==false && !map.get(layer(e))?.locked && !e.blockId && !e.ktReviewId && !e.measurementId,"无法替换冻结、隐藏、锁定图层、原块或批注，请重新选择");
    }
    const conflict=known(doc,def.name);
    ensure(!conflict || reuse,"图纸已存在同名块，请改名插入或明确复用当前定义");
    ensure(!reuse||conflict,"当前图纸没有同名定义");
    // DXF insertion reparses records. Keep the review history separate from print primitives.
    const copy={...doc,warnings:[...(doc.warnings||[])],entities:doc.entities.filter(e=>!e.ktReviewId)};
    if (doc.kantuReview) ensure(window.KantuMarkup?.compile,"请先加载审阅模块以保护批注与附件");
    const source=reuse?{name:conflict,base:def.base,entities:[]}:definition(def.name,def.base,def.entities,def.unit,def.layers);
    const next=DX().insertBlock(copy,source,{point,scale,rotation,layer:target,layout,reuse,removeIds});
    ensure((next.inserts||[]).some(e=>eqName(e.name,def.name)),"未能写入 DXF 块引用");
    return doc.kantuReview?window.KantuMarkup.compile(next,doc.kantuReview):next;
  }
  function asFile(def) {
    const doc=DX().create();doc.unit=def.unit;
    return DX().encode(insert(doc,def,{point:def.base}));
  }
  function tokens(s) {
    return [...s.matchAll(/[0-9]+|[A-Z]+|[a-z]+/g)].map(m=>({value:m[0],start:m.index}));
  }
  function increment(s,index,delta) {
    const t=tokens(s)[index];ensure(t && Number.isSafeInteger(delta),"请选择有限的数字或字母增量");
    const {start,value}=t;let out;
    if (/^[0-9]/.test(value)) {
      const n=BigInt(value)+BigInt(delta);ensure(n>=0n,"递减后的数字不能为负数");out=String(n).padStart(value.length,"0");
    } else {
      const letter=value.charCodeAt(0)>=97?97:65;let n=0n;
      for (const c of value) n=n*26n+BigInt(c.charCodeAt(0)-letter+1);
      n+=BigInt(delta);ensure(n>0n,"递减后的字母序号须大于零");out="";
      while (n>0n) {n--;out=String.fromCharCode(Number(n%26n)+letter)+out;n/=26n;}
    }
    return s.slice(0,start)+out+s.slice(start+value.length);
  }
  function textEntity(value,point,height,placement) {
    ensure(valid(point)&&positive(height),"位置或字高无效");
    return {type:"text",text:clean(value,4096),points:[cp(point)],height,layer:placement.layer||"0",layout:placement.layout||"Model",rotation:number(placement.rotation)};
  }
  function series(value,index,step,count,point,dx,dy,height,placement={}) {
    ensure(Number.isInteger(count) && count>=1 && count<=5000,"一次可插入 1 到 5000 条文字");
    ensure(Number.isSafeInteger(step) && step!==0,"步长须为非零整数");
    ensure(count===1 || dx || dy,"多条文字不可放在同一位置");
    return Array.from({length:count},(_,i)=>textEntity(increment(value,index,(i+1)*step),[point[0]+i*dx,point[1]+i*dy],height,placement));
  }

  function bounds(items) {
    const b=[Infinity,Infinity,-Infinity,-Infinity];
    for (const e of items) {
      let pts=DX().sample(e);
      if (e.type==="arc" || e.type==="circle") {
        const tau=2*Math.PI, start=e.start??0,span=(((e.end??tau)-start)%tau+tau)%tau || tau;
        for(const t of [0,Math.PI/2,Math.PI,1.5*Math.PI]) if ((t-start+tau*2)%tau<=span+1e-9) {
          pts.push([e.points[0][0]+e.r*Math.cos(t),e.points[0][1]+e.r*Math.sin(t)]);
        }
      }
      for (const p of pts) if(valid(p)) {b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1]);}
    }
    ensure(b.every(Number.isFinite),"图元没有可用的坐标");return b;
  }
  function allowed(doc) {
    const viewer=D();
    if (viewer?.getDocument?.()!==doc || !viewer.getVisibleLayers) return null;
    const layers=viewer.getVisibleLayers();
    return layers ? new Set(Array.from(layers,x=>typeof x==="string"?x:x.name)) : null;
  }
  function visible(doc,layout) {
    const scope=allowed(doc);
    const off=new Set(doc.layers.filter(l=>l.frozen || l.visible===false || scope && !scope.has(l.name)).map(l=>l.name));
    return doc.entities.filter(e=>space(e)===layout && !e.hidden && e.visible!==false && !off.has(layer(e)) && (!scope || scope.has(layer(e))) && !e.measurementId && !e.ktReviewId && e.points?.length);
  }
  function targets(items,order="selection") {
    const groups=new Map();
    for (const e of Array.isArray(items[0])?[]:items) {
      const ref=e.blockId?"block:"+e.blockId:e;
      if (!groups.has(ref)) groups.set(ref,[]);groups.get(ref).push(e);
    }
    const packed=Array.isArray(items[0])?items:[...groups.values()];
    const output=packed.map(group=>{
      const b=bounds(group);return {group,center:mid(b,b.slice(2))};
    });
    if (order==="top") output.sort((a,b)=>b.center[1]-a.center[1]||a.center[0]-b.center[0]);
    if (order==="left") output.sort((a,b)=>a.center[0]-b.center[0]||b.center[1]-a.center[1]);
    return output;
  }
  function autoNumber(items,settings) {
    const {prefix="",start=1,step=1,digits=1,dx=0,dy=0,height,order}=settings;
    ensure(Number.isSafeInteger(start) && Number.isSafeInteger(step) && step!==0 && Number.isInteger(digits) && digits>=1 && digits<=16,"起始值和步长须为整数，位数 1 到 16");
    ensure(items.length,"请选择要编号的对象");
    return targets(items,order).map(({center},i)=>{
      const n=start+i*step;ensure(Number.isSafeInteger(n) && n>=0,"编号超出非负整数范围");
      return textEntity(prefix+String(n).padStart(digits,"0"),[center[0]+dx,center[1]+dy],height,settings);
    });
  }
  function measurement(doc,sample,settings={}) {
    const {sameLayer=true,sameColor=false,sameType=false,window:box,layout=space(sample),ratio=1}=settings;
    ensure(measurable.has(sample.type),"请选一条直线、多段线、圆弧、圆或椭圆作为样线");
    ensure(positive(ratio),"比例须大于零");
    const colors=new Map(doc.layers.map(l=>[l.name,String(l.color||"").toLowerCase()]));
    const color=e=>e.color?String(e.color).toLowerCase():colors.get(layer(e))||"";
    const match=visible(doc,layout).filter(e=>measurable.has(e.type) && !e.filled &&
      (!sameLayer || layer(e)===layer(sample)) && (!sameColor || color(e)===color(sample)) && (!sameType || e.type===sample.type));
    let total=0,approximate=false;const rows=[];
    if (box) ensure(box.length===4 && box.every(Number.isFinite) && box[0]<box[2] && box[1]<box[3],"请指定有宽度和高度的统计窗口");
    for (const e of match) {
      if (box) {
        const b=bounds([e]);
        if(b[0]<box[0] || b[1]<box[1] || b[2]>box[2] || b[3]>box[3]) continue;
      }
      const m=M().measures(e), length=m.length*ratio;
      ensure(Number.isFinite(length),"遇到未能测量的图元，请缩小范围");
      total+=length;approximate ||= !!m.approximate;rows.push({e,layer:layer(e),color:color(e),type:types[e.type],length,approximate:!!m.approximate});
    }
    return {rows,total,approximate};
  }
  const grid=()=>U.el("div","","kbl-grid");
  const link=(title,note,fn)=>U.row(title,note,fn);
  const hint=text=>U.el("p",text,"kbl-hint");
  function current() {
    const d=D(), doc=d.getDocument();ensure(doc,"请先打开二维图纸");
    const view=d.getView(),layout=view.layout||"Model";
    const entities=doc.entities;
    const check=()=>ensure(d.getDocument()===doc && entities===doc.entities && d.getView().layout===layout,"底图已更换，请重新打开工具");
    const scope=allowed(doc);
    const layers=doc.layers.filter(l=>!l.locked && !l.frozen && l.visible!==false && (!scope || scope.has(l.name))).map(l=>l.name);
    return {doc,d,layout,view,check,layers,selected:d.getSelection()};
  }
  function select(box,title,items,initial) {
    const label=U.el("label",title), input=U.el("select");input.setAttribute("aria-label",title);
    for (const [name,text] of items) {const o=U.el("option",text);o.value=name;input.append(o);}
    if (initial!=null && items.some(([k])=>String(k)===String(initial))) input.value=initial;
    label.append(input);box.append(label);return input;
  }
  function numeric(box,title,value) {
    const input=U.field(box,title,value,"number");input.step="any";return input;
  }
  function read(input) { const v=input.valueAsNumber;ensure(Number.isFinite(v),"请填写有效的数字");return v; }
  function flag(box,text,checked=false) {
    const label=U.el("label","","kbl-check"), input=U.el("input");input.type="checkbox";input.checked=checked;
    label.append(input,U.el("span",text));box.append(label);return input;
  }
  function layerInput(box,ctx) {
    ensure(ctx.layers.length,"请先显示并解锁一个图层");return select(box,"目标图层",ctx.layers.map(n=>[n,n]),"0");
  }
  function world(view,r,x,y) { return [view.center[0]+(x-r.left-r.width/2)/view.scale,view.center[1]-(y-r.top-r.height/2)/view.scale]; }
  function picker(ctx,isWindow,onPick) {
    ctx.check();
    const board=document.querySelector('[data-kantu-surface="drawing"] .kd-board');ensure(board,"画布尚未打开");
    const box=board.getBoundingClientRect(), view=ctx.d.getView();
    const sheet=U.sheet(isWindow?"框选统计窗口":"指定插入点");sheet.dialog.classList.add("kbl-pick");
    const area=U.el("div","","kbl-area"), mark=U.el("div","","kbl-target");
    const info=U.el("span",isWindow?"拖出完整包含统计对象的窗口":"点图放置，也可拖动微调");
    for (const [k,n] of Object.entries({left:box.left,top:box.top,width:box.width,height:box.height})) area.style[k]=n+"px";
    let start, end, pointer;
    const confirm=U.button("采用位置",()=>{
      ensure(end,"请先点选图纸位置");ctx.check();
      const p=world(view,box,...start),q=world(view,box,...end);
      if(isWindow) ensure(p[0]!==q[0] && p[1]!==q[1],"请拖出非空窗口");
      onPick(isWindow?[Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1])]:q);
      sheet.close();
    },true);
    const locate=e=>{
      if(pointer!==e.pointerId)return;
      end=[Math.min(box.right,Math.max(box.left,e.clientX)),Math.min(box.bottom,Math.max(box.top,e.clientY))];
      const [x,y]=world(view,box,...end); info.textContent=`X ${x.toFixed(3)}　Y ${y.toFixed(3)}`;
      const a=isWindow?start:end;mark.style.left=Math.min(a[0],end[0])-box.left+"px";mark.style.top=Math.min(a[1],end[1])-box.top+"px";
      if(isWindow){mark.style.width=Math.abs(end[0]-a[0])+"px";mark.style.height=Math.abs(end[1]-a[1])+"px";}
      mark.hidden=false;
    };
    area.onpointerdown=e=>{if (pointer!=null)return;pointer=e.pointerId;start=[e.clientX,e.clientY];area.setPointerCapture(pointer);locate(e);};
    area.onpointermove=locate; area.onpointerup=e=>{locate(e);if(pointer===e.pointerId) pointer=null;};
    area.onpointercancel=()=>{pointer=null;end=null;mark.hidden=true;};
    mark.hidden=true;mark.classList.add(isWindow?"kbl-zone":"kbl-point");area.append(mark);
    sheet.body.append(area,U.bar(info,confirm));
    const stack=[...document.querySelectorAll("dialog[open]")].filter(d=>d!==sheet.dialog);
    for (const d of stack) d.classList.add("kbl-behind");
    sheet.dialog.addEventListener("close",()=>stack.forEach(d=>d.classList.remove("kbl-behind")),{once:true});
    const closeOnResize=()=>sheet.close();window.addEventListener("resize",closeOnResize);
    sheet.dialog.addEventListener("close",()=>window.removeEventListener("resize",closeOnResize),{once:true});
  }
  function pointInput(body,ctx,p,caption="插入点") {
    const fields=grid(),x=numeric(fields,caption+" X",p[0]),y=numeric(fields,caption+" Y",p[1]);
    fields.append(U.button("图上取点",()=>picker(ctx,false,q=>{x.value=q[0];y.value=q[1];})));body.append(fields);
    return ()=>[read(x),read(y)];
  }
  function addText(ctx,items) {
    ctx.check();ctx.d.addEntities(items);U.closeAll();F.toast(`已添加 ${items.length} 条文字，可撤销`);
  }

  function preview(def) {
    const b=bounds(def.entities), canvas=U.el("canvas","","kbl-preview");canvas.width=720;canvas.height=240;
    const c=canvas.getContext("2d"), k=Math.min(662/(b[2]-b[0]||1),182/(b[3]-b[1]||1));
    function screen(p) {return [360+(p[0]-(b[0]+b[2])/2)*k,120-(p[1]-(b[1]+b[3])/2)*k];}
    c.lineWidth=2.4;c.lineCap="round";c.lineJoin="round";
    for (const e of def.entities) {
      const color=e.color||"#a9d6ff";c.fillStyle=c.strokeStyle=/^#0{3,6}$/i.test(color)?"#f0f6ff":color;
      const [x,y]=screen(e.points[0]);
      if (e.type==="text") { c.font=`${Math.max(9,Math.min(e.height*k,28))}px sans-serif`;c.fillText(e.text,x,y); }
      else if (e.type==="point") c.fillRect(x-2,y-2,4,4);
      else {c.beginPath();for(const p of DX().sample(e)) c.lineTo(...screen(p)); if(e.filled)c.fill();else c.stroke();}
    }
    const [x,y]=screen(def.base);c.strokeStyle="#ffb64a";c.beginPath();c.moveTo(x-8,y);c.lineTo(x+8,y);c.moveTo(x,y-8);c.lineTo(x,y+8);c.stroke();
    canvas.setAttribute("aria-label",`${def.name} · ${def.entities.length} 个图元`);return canvas;
  }
  function applyBlock(ctx,def,placement) {
    ctx.check();const doc=insert(ctx.doc,def,{...placement,layout:ctx.layout});
    ctx.d.replaceDocument(doc);U.closeAll();
    F.toast(`${def.name} 已插入，可撤销或另存 DXF`);
  }
  function create() {
    const ctx=current(); ensure(ctx.selected.length,"请先选择用于创建图块的基础图元");
    ctx.selected.forEach(plain);
    const {body}=U.sheet("创建图块"), name=U.field(body,"新块名称",""), base=pointInput(body,ctx,ctx.selected[0].points[0],"基点");
    body.append(hint(`已选 ${ctx.selected.length} 个图元。原位成块会替换所选实体，单独入库保留图纸不变。`));
    const target=layerInput(body,ctx);
    const def=()=>definition(name.value,base(),ctx.selected,ctx.doc.unit,ctx.doc.layers);
    body.append(U.bar(U.button("仅加入本机图库",()=>{ctx.check();remember(def());U.closeAll();F.toast("图块已存入本机图库");}),
      U.button("原位成块",()=>{const d=def();applyBlock(ctx,d,{point:d.base,layer:target.value,removeIds:ctx.selected.map(e=>e.id)});},true)));
  }
  function place(def,isLocal) {
    const ctx=current(), {body}=U.sheet("插入图块"), conflict=known(ctx.doc,def.name), factor=convertScale(def.unit,ctx.doc.unit);
    body.append(preview(def),hint(`${def.entities.length} 个基础图元 · 来源 ${def.unit||"无单位"} · 目标 ${ctx.doc.unit||"无单位"}。比例包含单位换算，未知单位按 1 处理。`));
    const name=U.field(body,"插入块名",def.name);
    const reuse=conflict && flag(body,"复用当前图纸的同名定义",!isLocal);
    if(conflict) body.append(hint("同名时需明确复用或改名，原块定义不会被覆盖。"));
    const point=pointInput(body,ctx,ctx.view.center),fields=grid();
    const scale=numeric(fields,"插入比例",factor), rotation=numeric(fields,"旋转角度（°）",0), target=layerInput(fields,ctx);
    body.append(fields,U.bar(U.button("确认插入",()=>{
      const n=blockName(name.value), use=Boolean(reuse?.checked && eqName(n,def.name));
      applyBlock(ctx,{...def,name:n},{point:point(),scale:read(scale),rotation:read(rotation)*Math.PI/180,layer:target.value,reuse:use});
    },true)));
  }
  function removeConfirm(name,perform) {
    const s=U.sheet("确认移除");
    s.body.append(hint(`从本机移除「${name}」？已经放到图纸上的内容会保留。`),
      U.bar(U.button("取消",s.close),U.button("确认移除",()=>{perform();s.close();},true)));
  }
  function library(source="local",file=null) {
    const ctx=current();const doc=file||ctx.doc, local=source==="local";
    const panel=U.sheet(local?"本机图库":file?"文件中的图块":"当前图纸的图块");
    const query=U.field(panel.body,"搜索块名","","search"),list=U.el("div","","kbl-list");
    panel.body.append(hint(local?"仅保存在这台设备的应用存储中。可另存 DXF 作为单块备份。":"入库提取基础几何。嵌套块按当前可读几何展开，动态参数与属性定义不随图库副本转移。"),list);
    function render() {
      const blocks=local?load().blocks:names(doc).map(name=>({name}));
      list.replaceChildren();
      const filtered=blocks.filter(d=>nameKey(d.name).includes(nameKey(query.value)));
      if (!filtered.length) list.append(hint(blocks.length?"没有匹配的图块。":local?"图库为空，可从图纸入库或读取另一份 DXF。":"当前文件没有可读取的命名图块。"));
      for (const item of filtered) {
        const get=()=>local?item:fromDoc(doc,item.name);
        const info=local?`${item.entities.length} 个基础图元`:file?"从外部 DXF 读取的定义":`${ctx.doc.inserts?.filter(v=>!v.nested && v.name===item.name).length||0} 个插入实例`;
        const card=U.el("section","","kbl-entry");
        card.append(U.el("strong",item.name),hint(info));
        const actions=U.bar(U.button("预览并插入",()=>{ctx.check();place(get(),local||!!file);},true),
          U.button("导出块 DXF",()=>F.save(item.name+".dxf",asFile(get()))));
        if(local) actions.append(U.button("移除",()=>removeConfirm(item.name,()=>{removeBlock(item);render();})));
        else actions.append(U.button("存入图库",()=>{
          const pane=U.sheet("保存图块"),name=U.field(pane.body,"图库名称",item.name);
          pane.body.append(U.bar(U.button("确认入库",()=>{remember({...get(),name:name.value});pane.close();F.toast("已加入本机图库");},true)));
        }));
        card.append(actions);list.append(card);
      }
    }
    query.oninput=render;render();
  }
  async function importBlocks() {
    const file=await F.pick(["dxf","dwg"]);if (!file) return;
    const data=await F.dxf(file);if (!data) return;library("external",DX().parse(data.bytes));
  }
  function words() {
    const ctx=current(), {body}=U.sheet("常用词"),input=U.field(body,"新增词句",""),list=U.el("div","","kbl-list");
    input.maxLength=512;
    body.append(U.bar(U.button("保存词句",()=>{word("new",0,input.value);input.value="";render();},true)),list);
    function render() {
      const values=load().words; list.replaceChildren();
      if (!values.length) list.append(hint("可保存施工说明、材料名称或常用技术要求，在不同图纸中复用。"));
      values.forEach((value,i)=>{
        const card=U.el("section","","kbl-entry"),buttons=U.bar(U.button("插入文字",()=>{
          const dialog=U.sheet("放置常用词"),txt=U.field(dialog.body,"文字内容",value);
          const p=pointInput(dialog.body,ctx,ctx.view.center),h=numeric(dialog.body,"字高",height(ctx)),l=layerInput(dialog.body,ctx);
          dialog.body.append(U.bar(U.button("确定放置",()=>addText(ctx,[textEntity(txt.value,p(),read(h),{layer:l.value,layout:ctx.layout})]),true)));
        },true),U.button("编辑",()=>{
          const dialog=U.sheet("编辑常用词"),field=U.field(dialog.body,"编辑词句",value);
          dialog.body.append(U.bar(U.button("应用修改",()=>{word("edit",i,field.value);render();dialog.close();},true)));
        }));
        if(i) buttons.append(U.button("上移",()=>{word("up",i);render();}));
        if(i+1<values.length) buttons.append(U.button("下移",()=>{word("down",i);render();}));
        buttons.append(U.button("移除",()=>removeConfirm(value,()=>{word("delete",i);render();})));
        card.append(U.el("strong",value),buttons);list.append(card);
      });
    }
    render();
  }
  function height(ctx) {return +(15/ctx.view.scale).toPrecision(5);}

  function seriesPanel() {
    const ctx=current(),labels=ctx.selected.filter(e=>e.type==="text");
    ensure(labels.length===1,"请先选中一条包含数字或英文字母的文字");
    const source=labels[0],parts=tokens(source.text);ensure(parts.length,"文字中没有可递增的数字或英文字母");
    const {body}=U.sheet("文字递增"), h=source.height||height(ctx),settings=grid();
    const part=select(body,"递增片段",parts.map((p,i)=>[i,`${p.value} · 第 ${p.start+1} 位起`]),Math.max(0,parts.findIndex(p=>/^[0-9]/.test(p.value))));
    const count=numeric(settings,"生成数量",1),step=numeric(settings,"递增步长",1);
    const dx=numeric(settings,"水平间距",0),dy=numeric(settings,"垂直间距",-h*1.8), size=numeric(settings,"字高",h);
    body.append(hint("原文 · "+source.text),settings);
    const point=pointInput(body,ctx,[source.points[0][0],source.points[0][1]-h*1.8],"首条位置");
    const target=layerInput(body,ctx);if(ctx.layers.includes(layer(source)))target.value=layer(source);
    const status=U.el("output","","kbl-summary");
    function make() {return series(source.text,+part.value,read(step),read(count),point(),read(dx),read(dy),read(size),{layout:ctx.layout,layer:target.value,rotation:source.rotation});}
    const update=()=>{
      try { const all=make();status.textContent=all.slice(0,4).map(e=>e.text).join(" · ")+(all.length>4?" … "+all.at(-1).text:""); }
      catch(e) {status.textContent=e.message;}
    };
    body.oninput=body.onchange=update;update();
    body.append(status,U.bar(U.button("添加递增文字",()=>addText(ctx,make()),true)));
  }
  function resolveTargets(doc,layout,items) {
    ensure(Array.isArray(items) && items.length,"请选择需要编号的对象");
    const valid=visible(doc,layout), map=new Map(valid.map(e=>[String(e.id),e]));
    const resolve=v=>{const e=map.get(String(v?.id??v));ensure(e,"选中对象不在当前可见布局，请重新选择");return e;};
    if (Array.isArray(items[0]) || items[0]?.members) return items.map(group=>{
      const list=Array.isArray(group)?group:group.members;ensure(list?.length,"编号分组为空");return list.map(resolve);
    });
    const sources=items.map(resolve),byBlock=new Map();
    for(const e of valid) if (e.blockId) {if(!byBlock.has(e.blockId))byBlock.set(e.blockId,[]);byBlock.get(e.blockId).push(e);}
    const seen=new Set();return sources.flatMap(e=>{
      const id=e.blockId?"b-"+e.blockId:"e-"+e.id;if(seen.has(id))return [];seen.add(id);return e.blockId?byBlock.get(e.blockId):[e];
    });
  }
  function numberSelection(items) {
    const ctx=current(), data=resolveTargets(ctx.doc,ctx.layout,items||ctx.selected), count=targets(data).length;
    const {body}=U.sheet("自动编号"),settings=grid();
    body.append(hint(`共 ${count} 组，每组在几何中心加一个编号。相同块的单个实例只编号一次。`));
    const prefix=U.field(settings,"编号前缀",""),start=numeric(settings,"起始编号",1),step=numeric(settings,"步长",1),digits=numeric(settings,"最少位数",2);
    const h=numeric(settings,"字高",height(ctx)),order=select(settings,"顺序",[["selection","选择顺序"],["left","左到右"],["top","上到下"]]);
    const dx=numeric(settings,"水平偏移",0),dy=numeric(settings,"垂直偏移",height(ctx)),target=layerInput(settings,ctx);
    const status=U.el("output","","kbl-summary");
    function settingsValue(){ return {prefix:prefix.value,start:read(start),step:read(step),digits:read(digits),dx:read(dx),dy:read(dy),height:read(h),order:order.value,layer:target.value,layout:ctx.layout}; }
    function preview() {
      try { const {start,step,prefix,digits}=settingsValue();ensure(digits>=1 && digits<=16,"请输入有效位数");
        status.textContent=Array.from({length:Math.min(count,4)},(_,i)=>prefix+String(start+i*step).padStart(digits,"0")).join(" · ")+(count>4?" …":""); }
      catch(e) {status.textContent=e.message;}
    }
    settings.oninput=settings.onchange=preview;preview();
    body.append(settings,status,U.bar(U.button("生成编号",()=>addText(ctx,autoNumber(data,settingsValue())),true)));
  }
  function batchPanel() {
    const ctx=current(),lines=ctx.selected.filter(e=>measurable.has(e.type) && !e.filled && !e.measurementId && !e.ktReviewId);
    ensure(lines.length,"请先点选一条线段、多段线或曲线作为样线");
    const {body}=U.sheet("按条件批量测线"), checks=grid(), {ratio,precision}=ctx.d.measurementOptions();
    const ref=select(body,"参照样线",lines.map((e,i)=>[i,`${types[e.type]} · ${layer(e)} · ${e.id}`]));
    const byLayer=flag(checks,"图层相同",true),byColor=flag(checks,"颜色相同"),byType=flag(checks,"类型相同");
    const summary=U.el("output","","kbl-summary"),scope=hint(""),list=U.el("div","","kbl-list");
    let rect=null,cache=null;const fmt=x=>x.toFixed(precision),suffix=ctx.doc.unit||"图纸单位";
    function draw() {
      ctx.check();cache=measurement(ctx.doc,lines[+ref.value],{sameLayer:byLayer.checked,sameType:byType.checked,sameColor:byColor.checked,layout:ctx.layout,window:rect,ratio});
      const {rows,total,approximate}=cache;
      summary.textContent=`${rows.length} 个对象 · 总长 ${approximate?"≈ ":""}${fmt(total)} ${suffix}`;
      scope.textContent=(rect?`窗口 (${fmt(rect[0])}, ${fmt(rect[1])}) 至 (${fmt(rect[2])}, ${fmt(rect[3])})，只统计完整落入对象`:`当前布局全部可见图层`)+` · 倍率 ${ratio}`;
      list.replaceChildren();
      for(const r of rows.slice(0,80)) list.append(link(`${r.type} · ${fmt(r.length)} ${suffix}`,`${r.layer} · ${r.e.id}`,()=>focus([r.e])));
      if(rows.length>80)list.append(hint("显示前 80 项，统计与导出含所有命中结果。"));
    }
    function focus(items) {ctx.check();ensure(items.length,"没有匹配结果");ensure(ctx.d.focus(items),"没有可定位的图元");U.closeAll();}
    async function saveTable() {
      const {rows,total}=cache;ensure(rows.length,"没有可导出的匹配结果");
      const data=rows.map((r,i)=>[i+1,String(r.e.id),r.type,r.layer,r.color,r.length,r.approximate?"是":"否"]);
      data.push(["合计",rows.length,"","","",total,""]);
      const headings=["序号","图元 ID","类型","图层","颜色",`长度（${suffix}）`,"近似"];
      const filename=(S.documentName||"图纸").replace(/[.][^.]+$/,"")+"-条件测线.xlsx";
      await F.save(filename,window.KantuData.workbook([headings,...data]));
    }
    checks.onchange=ref.onchange=draw;
    body.append(checks,scope,U.bar(U.button("图上框选",()=>picker(ctx,true,zone=>{rect=zone;draw();})),U.button("恢复全图",()=>{rect=null;draw();})),
      summary,U.bar(U.button("定位命中",()=>focus(cache.rows.map(r=>r.e)),true),U.button("导出 Excel",saveTable),
        U.button("标注总长",()=>{
          ensure(cache.rows.length,"没有可标注的结果");const p=U.sheet("标注总长"),point=pointInput(p.body,ctx,ctx.view.center);
          const h=numeric(p.body,"字高",height(ctx)),target=layerInput(p.body,ctx);
          p.body.append(U.bar(U.button("写入图纸",()=>addText(ctx,[textEntity(summary.textContent,point(),read(h),{layer:target.value,layout:ctx.layout})]),true)));
        })),list);draw();
  }
  function menu() {
    const ctx=current(), {body}=U.sheet("图块库与批量工具");
    body.append(hint(`当前布局 ${ctx.layout==="Model"?"模型":ctx.layout} · 已选 ${ctx.selected.length} 个图元`),
      link("创建图块","选定实体原位成块，或只存入本机图库",create),
      link("当前图纸的图块",`${names(ctx.doc).length} 个命名图块 · 预览、插入、入库`,()=>library("current")),
      link("本机图库","跨图复用图块，按插入点、比例和角度放置",()=>library()),
      link("从文件导入图块","从另一份 DXF 或 DWG 中读取命名块",importBlocks),
      link("自动编号","按选择顺序或位置批量生成文字编号",()=>numberSelection()),
      link("文字递增","选中原文字，递增指定的数字或字母",seriesPanel),
      link("常用词","保存、整理和插入常用技术说明",words),
      link("按条件批量测线","按图层、颜色和类型筛选，定位并导出总长",batchPanel));
  }
  window.KantuBlocks=Object.freeze({menu,numberSelection,definition,fromDoc,insert,asFile,convertScale,
    resolveTargets,autoNumber,measurement,tokens,increment,series});
  S?.register("block-library","图块库与批量工具","创建与插入图块、自动编号、常用词、按条件测线",menu);
})();
