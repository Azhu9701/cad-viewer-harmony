// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const U = window.KantuUI, F = window.KantuFiles, S = window.KantuStudio;
  const D = () => window.KantuDrawing, DX = () => window.KantuDxf;
  const format = "org.kantu.review", suffix = ".kantureview";
  const MiB = 1024 * 1024, fileLimit = 96 * MiB, mediaLimit = 32 * MiB;
  const labels = { select: "选择", hand: "平移", text: "文字", number: "编号", arrow: "箭头", leader: "引线",
    cloud: "云线", rect: "矩形", ellipse: "椭圆", pen: "画笔", photo: "照片", audio: "音频", video: "视频", paste: "粘贴" };
  const media = { photo: ["jpg", "jpeg", "png", "webp"], audio: ["wav", "mp3", "m4a", "ogg", "webm"], video: ["mp4", "webm", "mov"] };
  const kinds = new Set(Object.keys(labels).filter(k => !["select", "hand", "paste"].includes(k)));
  const strokes = new Set(["arrow", "leader", "cloud", "rect", "ellipse", "pen"]);
  const id = () => window.crypto?.randomUUID?.() || "km-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
  const shift = (p,x,y) => [p[0]+x,p[1]+y];
  const moved = (m,x,y) => ({...m, points:m.points.map(p => shift(p,x,y))});
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  const validPoint = p => Array.isArray(p) && p.length === 2 && p.every(x => Number.isFinite(x) && Math.abs(x) < 1e15);
  function check(value, reason = "审阅文件损坏，无法读取") { if (!value) throw new Error(reason); }
  function str(s, max = 256) { check(typeof s === "string" && s.length <= max); return s; }
  function key(s) { check(/^[a-z0-9-]{1,80}$/i.test(str(s,80))); return s; }
  function cleanName(s) { return Array.from(s,ch=>ch.charCodeAt(0)<32 || `/\\:*?"<>|`.includes(ch)?"_":ch).join("").trim().slice(-150) || "图纸.dxf"; }
  function toBase64(bytes) {
    const chunks = [];
    for (let pos=0; pos<bytes.length; pos+=24576) chunks.push(btoa(String.fromCharCode(...bytes.subarray(pos,pos+24576))));
    return chunks.join("");
  }
  function fromBase64(s) {
    const value = atob(s), bytes = new Uint8Array(value.length);
    for (let i=0; i<value.length; i++) bytes[i] = value.charCodeAt(i);
    return bytes;
  }
  function mime(kind,b) {
    const magic = (...prefix) => prefix.every((n,i) => n===b[i]);
    const text = String.fromCharCode(...b.subarray(0,12));
    if (kind === "photo") {
      if (magic(137,80,78,71,13,10,26,10)) return "image/png";
      if (magic(255,216,255)) return "image/jpeg";
      if (text.startsWith("RIFF") && text.endsWith("WEBP")) return "image/webp";
    }
    if (kind === "audio") {
      if (text.startsWith("RIFF") && text.endsWith("WAVE")) return "audio/wav";
      if (text.startsWith("OggS")) return "audio/ogg";
      if (text.startsWith("ID3") || b[0]===255 && (b[1]&224)===224) return "audio/mpeg";
    }
    if (kind === "audio" || kind === "video") {
      if (magic(26,69,223,163)) return kind+"/webm";
      if (text.slice(4,8)==="ftyp") return text.slice(8)==="qt  " && kind==="video" ? "video/quicktime" : kind+"/mp4";
    }
    throw new Error("文件内容与所选附件类型不符，请选择 " + media[kind].join("、"));
  }
  function attachment(kind, name, bytes) {
    check(Object.hasOwn(media,kind) && bytes instanceof Uint8Array && bytes.length > 12 && bytes.length<=mediaLimit,"附件为空或超过 32 MiB");
    return {id:id(),kind,name:cleanName(name),mime:mime(kind,bytes),data:toBase64(bytes)};
  }
  function blank() { return {events:[], cursor:0, assets:[]}; }
  // Each revision stores just changed marks. Media bytes live once in the asset table.
  function materialize(state) {
    const map = new Map();
    for (let i=0; i<state.cursor; i++) {
      const change = state.events[i];
      change.drop.forEach(k => map.delete(k));
      change.put.forEach(m => map.set(m.id,m));
    }
    return [...map.values()];
  }
  function edit(state, title, put=[], drop=[], assets=[]) {
    const log = state.events.slice(0,state.cursor);
    log.push({title,at:new Date().toISOString(),put,drop});
    const keep = new Set();
    for (const event of log) for (const m of event.put) if (m.asset) keep.add(m.asset);
    const all = new Map([...state.assets,...assets].map(a => [a.id,a]));
    const next = {events:log,cursor:log.length,assets:[...all.values()].filter(a => keep.has(a.id))};
    check(next.assets.reduce((sum,a) => sum+a.data.length,0) <= fileLimit, "附件合计超出审阅包容量，请压缩后再添加");
    return next;
  }

  function validMark(m,assets) {
    check(m && kinds.has(m.kind) && Array.isArray(m.points) && m.points.every(validPoint));
    const n = m.points.length;
    check(m.kind === "pen" ? n >= 2 && n <= 65536 : n === (strokes.has(m.kind)?2:1));
    check(Number.isFinite(m.size) && m.size>0 && m.size<1e12 && Number.isFinite(m.width) && m.width>0 && m.width<=32);
    check(/^#[0-9a-f]{6}$/i.test(m.color) && typeof m.hidden === "boolean");
    const asset = Object.hasOwn(media,m.kind) ? key(m.asset) : "";
    if (asset) check(assets.get(asset)?.kind===m.kind, "审阅文件缺少对应附件");
    return {id:key(m.id),kind:m.kind,layout:str(m.layout,1024),points:m.points,note:str(m.note,4096),category:str(m.category,80),
      color:str(m.color,7),size:m.size,width:m.width,hidden:m.hidden,asset};
  }
  function readState(value) {
    check(value && Array.isArray(value.events) && Array.isArray(value.assets) && Number.isInteger(value.cursor));
    check(value.cursor>=0 && value.cursor<=value.events.length);
    const assets = new Map();
    for (const a of value.assets) {
      check(a && Object.hasOwn(media,a.kind) && !assets.has(key(a.id)) && typeof a.data==="string" && a.data.length <= Math.ceil(mediaLimit/3)*4);
      const b=fromBase64(a.data);
      check(b.length>12 && b.length<=mediaLimit && mime(a.kind,b)===a.mime,"附件格式不受支持");
      assets.set(a.id,{id:a.id,kind:a.kind,name:cleanName(str(a.name)),mime:a.mime,data:a.data});
    }
    const events = value.events.map(event => {
      check(event && Array.isArray(event.drop) && Array.isArray(event.put));
      return {title:str(event.title),at:str(event.at,64),drop:event.drop.map(key),put:event.put.map(m => validMark(m,assets))};
    });
    return {events,cursor:value.cursor,assets:[...assets.values()]};
  }
  function baseDocument(doc) {
    const {kantuReview, ...copy} = doc;
    copy.warnings = [...(doc.warnings || [])];
    copy.entities = doc.entities.filter(e => !e.ktReviewId);
    copy.layers = doc.layers.filter(l => !l.ktReview || copy.entities.some(e => e.layer===l.name));
    return copy;
  }
  function encode(doc,name,state,layout="Model") {
    const dxf = DX().write(baseDocument(doc));
    const blob = new Blob([JSON.stringify({format,version:1,name:cleanName(name),layout,dxf,review:state})],{type:"application/json"});
    check(blob.size<=fileLimit,"审阅文件超过 96 MiB，请减小附件或图纸");
    return blob;
  }
  function decode(input) {
    check(input?.byteLength>0 && input.byteLength<=fileLimit,"文件为空或超过 96 MiB");
    let data;
    try { data = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(input)); }
    catch { throw new Error("请选择看图审阅文件（.kantureview）"); }
    check(data?.format===format && data.version===1,"无法识别此审阅文件或版本");
    const state=readState(data.review), name=cleanName(str(data.name)), layout=str(data.layout,1024);
    check(typeof data.dxf === "string" && /\bSECTION\b/i.test(data.dxf),"缺少内嵌 DXF 图纸");
    return {doc:DX().parse(data.dxf),name,layout,state};
  }
  const tau = Math.PI*2;
  function rectangle(a,b) { return [a,[b[0],a[1]],b,[a[0],b[1]]]; }
  function cloud(a,b,size) {
    const c=rectangle([Math.min(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.max(a[1],b[1])]);
    const points=[];
    c.forEach((p,i) => {
      const q=c[(i+1)%4], count=clamp(Math.round(distance(p,q)/size),1,80);
      const dx=(q[0]-p[0])/count, dy=(q[1]-p[1])/count;
      for (let j=0;j<count;j++) for (let k=0;k<8;k++) {
        const t=k/8, bulge=1.4*t*(1-t);
        points.push(shift(p,(j+t)*dx+bulge*dy,(j+t)*dy-bulge*dx));
      }
    });
    return points;
  }
  // The canvas and printable output use the same primitives, in drawing units.
  function primitives(m,layer="KT-审阅") {
    const parts=[], [a,b]=m.points, h=m.size, note=m.note, kind=m.kind;
    function add(type,points,extra={}) {
      parts.push({id:`km-${m.id}-${parts.length}`,ktReviewId:m.id,layer,layout:m.layout,color:m.color,type,points,...extra});
    }
    function text(p,value) {
      value.split(/\r?\n/).forEach((line,i) => { if (line) add("text",[shift(p,0,-i*h*1.35)],{text:line,height:h}); });
    }
    if (kind==="text") text(a,note);
    else if (kind==="number") {
      const r=h*Math.max(.88,.38*note.length+.25);
      add("circle",[a],{r}); text(shift(a,-.31*h*note.length,-.34*h),note);
    } else if (kind==="arrow" || kind==="leader") {
      const theta=Math.atan2(b[1]-a[1],b[0]-a[0]), l=Math.min(h,distance(a,b)*.45);
      const wing=t => shift(a,Math.cos(theta+t)*l,Math.sin(theta+t)*l);
      add("line",[a,b]); add("polyline",[wing(.42),a,wing(-.42)]);
      if (kind==="leader") { add("line",[b,shift(b,h*.8,0)]); text(shift(b,h,.1*h),note); }
    } else if (kind==="rect") add("polyline",rectangle(a,b),{closed:true});
    else if (kind==="cloud") add("polyline",cloud(a,b,h),{closed:true});
    else if (kind==="ellipse") {
      const rx=(b[0]-a[0])/2, ry=(b[1]-a[1])/2;
      add("polyline",Array.from({length:64},(_,i)=>shift(a,rx*(1+Math.cos(i*tau/64)),ry*(1+Math.sin(i*tau/64)))),{closed:true});
    } else if (kind==="pen") add("polyline",m.points);
    else if (m.asset) {
      add("circle",[a],{r:.43*h});
      text(shift(a,.65*h,-h*.35),`[${labels[kind]}] ${note}`);
    }
    return parts;
  }
  function compile(doc,state) {
    const next=baseDocument(doc);
    let layer="KT-审阅", n=0;
    const used=new Set(next.layers.map(l=>l.name));
    while (used.has(layer)) layer="KT-审阅-"+(++n);
    const added=materialize(state).filter(m=>!m.hidden).flatMap(m=>primitives(m,layer));
    if (added.length) next.layers.push({name:layer,visible:true,locked:true,color:"#ea5535",ktReview:true});
    next.entities = next.entities.concat(added); next.kantuReview=state;
    return next;
  }

  let active=null, clipboard=null;
  function sample(e) {
    const p=e.points, [a,b,c]=p;
    if (e.type==="image" && c) return [a,b,shift(c,b[0]-a[0],b[1]-a[1]),c,a,shift(c,b[0]-a[0],b[1]-a[1])];
    if (!/^(circle|ellipse|arc)$/.test(e.type)) return p;
    if (DX().sample) return DX().sample(e);
    const start=e.start||0, span=((e.end??tau)-start+tau)%tau||tau;
    const ux=e.r??(b?.[0]-a[0]), uy=e.r?0:b?.[1]-a[1];
    return Array.from({length:73},(_,i)=>{
      const t=start+span*i/72,x=Math.cos(t),y=Math.sin(t)*(e.ratio??1);
      return shift(a,ux*x-uy*y,uy*x+ux*y);
    });
  }
  function bounds() { return [Infinity,Infinity,-Infinity,-Infinity]; }
  function include(box,x,y) {
    box[0]=Math.min(x,box[0]); box[1]=Math.min(y,box[1]); box[2]=Math.max(x,box[2]); box[3]=Math.max(y,box[3]);
  }
  function screen(v,p) { return [(p[0]-v.center[0])*v.scale+v.w/2,(v.center[1]-p[1])*v.scale+v.h/2]; }
  function world(v,p) { return [(p[0]-v.w/2)/v.scale+v.center[0],(v.h/2-p[1])/v.scale+v.center[1]]; }
  function fit(s) {
    const b=bounds();
    for (const e of s.base) for (const p of sample(e)) include(b,...p);
    for (const m of s.marks) if (!m.hidden && m.layout===s.v.layout) {
      for (const p of m.points) include(b,...p);
      include(b,...shift(m.points[0],Math.min(55,m.note.length)*m.size,m.size));
    }
    if (!b.every(Number.isFinite)) { s.v.center=[0,0]; s.v.scale=1; }
    else {
      s.v.center=[(b[0]+b[2])/2,(b[1]+b[3])/2];
      s.v.scale=clamp(.8*Math.min(s.v.w/(b[2]-b[0]||1),s.v.h/(b[3]-b[1]||1)),1e-8,1e8);
    }
    invalidate(s,true);
  }
  function zoom(s,p,factor,q=p) {
    const a=world(s.v,p);
    s.v.scale=clamp(s.v.scale*factor,1e-8,1e8);
    const b=world(s.v,q); s.v.center=shift(s.v.center,a[0]-b[0],a[1]-b[1]);
    invalidate(s,true);
  }
  function trace(c,v,e,color,width,box) {
    const [x,y]=screen(v,e.points[0]);
    c.lineWidth=width; c.strokeStyle=color; c.fillStyle=color;
    if (e.type==="text") {
      const h=clamp((e.height||1)*v.scale,.5,3000);
      c.save(); c.translate(x,y); c.rotate(-(e.rotation||0));
      c.font=`${h}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      c.fillText(e.text||"",0,0);
      if (box) { include(box,x,y+h*.2); include(box,x+c.measureText(e.text||"").width,y-h); }
      c.restore(); return;
    }
    if (e.type==="point") { c.fillRect(x-1,y-1,3,3); return; }
    c.beginPath();
    for (const p of sample(e)) {
      const [sx,sy]=screen(v,p); c.lineTo(sx,sy); if (box) include(box,sx,sy);
    }
    if (e.closed) c.closePath();
    if (e.filled) c.fill(); else c.stroke();
  }
  function basePaint(s) {
    const {v}=s, c=s.paper.getContext("2d"), style=getComputedStyle(s.root);
    c.setTransform(v.ratio,0,0,v.ratio,0,0); c.clearRect(0,0,v.w,v.h);
    const fg=style.color; c.globalAlpha=.78;
    for (const e of s.base) {
      let color=e.color||s.layers.get(e.layer)?.color;
      if (!color || /^#(?:0{3,6}|f{3,6})$/i.test(color)) color=fg;
      trace(c,v,e,color,1.1);
    }
    s.rebase=false;
  }
  function assetUrl(s,a) {
    if (!s.urls.has(a.id)) s.urls.set(a.id,URL.createObjectURL(new Blob([fromBase64(a.data)],{type:a.mime})));
    return s.urls.get(a.id);
  }
  function drawMark(s,m) {
    const {ctx:c,v}=s, box=bounds();
    for (const e of primitives(m)) trace(c,v,e,m.color,m.width,box);
    if (m.kind==="photo") {
      const a=s.assets.get(m.asset);
      if (a && !s.photos.has(a.id)) {
        const img=new Image(); img.onload=()=>invalidate(s); img.src=assetUrl(s,a); s.photos.set(a.id,img);
      }
      const img=s.photos.get(m.asset);
      if (img?.naturalWidth) {
        const [x,y]=screen(v,m.points[0]), w=m.size*v.scale*4.5, h=w*img.naturalHeight/img.naturalWidth;
        c.drawImage(img,x,y-h-m.size*v.scale,w,h); include(box,x,y-h-m.size*v.scale); include(box,x+w,y);
      }
    }
    if (s.selected.has(m.id)) {
      c.save(); c.setLineDash([5,4]); c.lineWidth=1.5; c.strokeStyle=getComputedStyle(s.root).getPropertyValue("--accent")||"#2054ed";
      c.strokeRect(box[0]-6,box[1]-6,box[2]-box[0]+12,box[3]-box[1]+12); c.restore();
    }
    return box;
  }
  function paint(s) {
    const {ctx,cvs,v}=s;
    if (s.rebase) basePaint(s);
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cvs.width,cvs.height); ctx.drawImage(s.paper,0,0);
    ctx.setTransform(v.ratio,0,0,v.ratio,0,0); ctx.lineCap="round"; ctx.lineJoin="round";
    s.hits=[];
    for (let m of s.marks) if (!m.hidden && m.layout===v.layout) {
      if (s.drag?.move && s.selected.has(m.id)) m=moved(m,...s.drag.delta);
      s.hits.push([m.id,drawMark(s,m)]);
    }
    if (s.drag?.preview) drawMark(s,s.drag.preview);
  }
  function invalidate(s,base=false) {
    if (s!==active) return;
    if (base) s.rebase=true;
    if (!s.frame) s.frame=requestAnimationFrame(()=>{s.frame=0;if (active===s) paint(s);});
  }
  function resize(s) {
    const {v,cvs}=s, r=cvs.getBoundingClientRect();
    v.ratio=Math.min(window.devicePixelRatio||1,2.5); v.w=r.width; v.h=r.height;
    s.paper.width=cvs.width=Math.max(1,Math.round(r.width*v.ratio));
    s.paper.height=cvs.height=Math.max(1,Math.round(r.height*v.ratio)); invalidate(s,true);
  }
  function layout(s,name) {
    s.v.layout=name; s.selected.clear();
    s.base=s.doc.entities.filter(e=>(e.layout||"Model")===name && s.layers.get(e.layer)?.visible!==false && e.points?.length && e.points.every(validPoint));
    invalidate(s,true);
  }

  const selected=s=>s.marks.filter(m=>s.selected.has(m.id));
  const here=s=>s.marks.filter(m=>m.layout===s.v.layout);
  function refresh(s) {
    s.marks=materialize(s.state); s.assets=new Map(s.state.assets.map(a=>[a.id,a]));
    for (const [k,url] of s.urls) if (!s.assets.has(k)) { URL.revokeObjectURL(url);s.urls.delete(k);s.photos.delete(k); }
    const valid=new Set(here(s).map(m=>m.id));
    s.selected=new Set([...s.selected].filter(k=>valid.has(k)));
    update(s); invalidate(s);
  }
  function change(s,title,put,drop,assets) {
    const next=edit(s.state,title,put,drop,assets);
    const table=new Map(next.assets.map(a=>[a.id,a]));
    for (const m of put) validMark(m,table);
    s.state=next; refresh(s);
  }
  function seek(s,cursor) {
    if (cursor<0 || cursor>s.state.events.length) return;
    s.state={...s.state,cursor}; s.selected.clear(); refresh(s);
  }
  function setTool(s,tool,pending=null) {
    if (s.recording) return F.toast("请先停止录音");
    s.tool=tool; s.pending=pending; s.pendingNote=""; s.notesOnly=false; s.drag=null;
    if (tool!=="select") s.selected.clear();
    update(s); invalidate(s);
  }
  function update(s) {
    const current=here(s), n=s.selected.size;
    for (const b of s.root.querySelectorAll("[data-km-tool]")) b.setAttribute("aria-pressed",String(b.dataset.kmTool===s.tool));
    const t=s.tool;
    s.hint.textContent=s.recording ? (s.recording.stopping ? "正在处理录音" : "录音中，请完成后停止") : s.pending ? "点图放置「"+s.pending.name+"」" :
      t==="select" ? n ? `已选 ${n} 项，拖动可移动` : "点选批注，拖动空白处平移" :
      t==="hand" ? "拖动平移，双指或滚轮缩放" : t==="paste" ? "点选粘贴位置" :
      t==="leader" || t==="arrow" ? "从箭头尖端拖向说明位置" : strokes.has(t) ? "按下并拖动绘制"+labels[t] : "点图放置"+labels[t];
    s.count.textContent=`${current.filter(m=>!m.hidden).length}/${current.length} 可见`;
    s.undo.disabled=!s.state.cursor; s.redo.disabled=s.state.cursor===s.state.events.length;
    s.copy.disabled=s.remove.disabled=s.hide.disabled=!n; s.paste.disabled=!clipboard;
    s.hide.textContent=selected(s).some(m=>m.hidden)?"显示":"隐藏";
    s.props.textContent=n===1?"详情与属性":n?"批量属性":"默认属性";
    s.record.textContent=s.recording?"停止录音":"现场录音";
    s.save.textContent=s.state===s.saved?"导出审阅":"导出审阅 *";
  }
  function btn(text,action,cls="") {
    const b=U.el("button",text,cls); b.type="button";
    b.onclick=async()=>{
      if (b.dataset.busy) return; b.dataset.busy="true";
      try { await action(); } catch(e) { U.report(e); } finally { delete b.dataset.busy; }
    }; return b;
  }
  function chosen(s,title,fn) {
    const ms=selected(s); if (!ms.length) return;
    change(s,title,ms.map(fn));
  }
  function properties(s) {
    const ms=selected(s), m=ms[0], panel=U.sheet(ms.length>1?`批量属性 · ${ms.length} 项`:m?labels[m.kind]+"批注":"新批注默认属性");
    const {body}=panel; body.classList.add("km-properties");
    if (ms.length===1 && m.asset) {
      const a=s.assets.get(m.asset), player=U.el(a.kind==="photo"?"img":a.kind,"","km-attachment");
      player.controls=true; player.alt=a.name; player.src=assetUrl(s,a);
      player.onerror=()=>{ if(panel.dialog.open) F.toast("设备无法预览该格式，可以另存原附件"); };
      body.append(player,U.row("另存原附件",a.name,()=>F.save(a.name,fromBase64(a.data))));
      if(a.kind==="photo") body.append(U.bar(U.button("添加水印",async()=>{panel.close();await watermark(s,a);}),
        U.button("照片对比",()=>comparePhotos(s,a.id))));
      panel.dialog.addEventListener("close",()=>{player.pause?.();player.removeAttribute("src");});
    }
    const note=ms.length===1 ? U.field(body,"内容或备注",m.note,"textarea") : null;
    if (note) note.maxLength=4096;
    const original=m||s.defaults, dirty=new Set();
    function input(key,title,value,type="text") {
      const el=U.field(body,title,value,type); el.oninput=el.onchange=()=>dirty.add(key); return el;
    }
    if (ms.length>1) body.append(U.el("p","仅变更你编辑过的字段，保留其他属性。"));
    const category=input("category","分类",original.category); category.maxLength=80;
    const choices=U.el("datalist"); choices.id="km-"+id(); category.setAttribute("list",choices.id);
    for (const g of new Set(s.marks.map(x=>x.category))) { const op=U.el("option"); op.value=g; choices.append(op); }
    body.append(choices);
    const color=input("color","颜色",original.color,"color"), width=input("width","线宽（屏幕像素）",original.width,"number");
    width.min="0.5";width.max="32";width.step="0.5";
    const size=input("size",`字高与标记大小（${s.doc.unit||"图纸单位"}）`,original.size || +(16/s.v.scale).toPrecision(5),"number");
    size.step="any";
    const x=m && U.field(body,"水平移动（向右为正）",0,"number"), y=m && U.field(body,"垂直移动（向上为正）",0,"number");
    body.append(U.bar(U.button("应用属性",()=>{
      const props={category:category.value.trim()||"一般",color:color.value,width:Number(width.value),size:Number(size.value)};
      check(props.width>=.5 && props.width<=32 && props.size>0 && props.size<1e12,"请检查线宽和字高");
      if (note) {
        props.note=note.value.trim();
        check(props.note || !["text","number","leader"].includes(m.kind),"内容不能为空");
      }
      if (ms.length>1) for (const k of Object.keys(props)) if (!dirty.has(k)) delete props[k];
      if (m) chosen(s,"修改属性",item=>({...moved(item,Number(x.value),Number(y.value)),...props}));
      else s.defaults=props;
      panel.close();
    },true)));
  }
  // Render into a fresh canvas so the photo and its EXIF metadata are never modified.
  async function photoImage(asset) {
    const img=new Image(), url=URL.createObjectURL(new Blob([fromBase64(asset.data)],{type:asset.mime}));
    try {
      await new Promise((resolve,reject)=>{
        img.onload=resolve;img.onerror=()=>reject(Error("照片解码失败，请选择有效的 JPEG、PNG 或 WebP。"));img.src=url;
      });
      check(img.naturalWidth && img.naturalHeight && img.naturalWidth*img.naturalHeight<=50000000,"照片过大，请先缩小至 5000 万像素以内");
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
  function localTime() {
    const d=new Date(), two=n=>String(n).padStart(2,"0");
    return `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
  }
  async function photoBytes(canvas) {
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.94));
    check(blob?.type==="image/jpeg","无法生成 JPEG，请检查图片大小或设备内存");
    return new Uint8Array(await blob.arrayBuffer());
  }
  const watermarkFields=[["project","工程"],["location","位置"],["number","编号"],["time","时间"],["caption","说明"]];
  function drawStamp(canvas,img,values,anchor) {
    const factor=Math.min(1,3200/Math.max(img.naturalWidth,img.naturalHeight));
    const w=canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));
    const h=canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
    const c=canvas.getContext("2d");c.fillStyle="white";c.fillRect(0,0,w,h);c.drawImage(img,0,0,w,h);
    const labels=watermarkFields.filter(([key])=>values[key]).map(([key,label])=>label+"  "+values[key]);
    if(!labels.length) return false;
    const gap=Math.max(2,Math.round(Math.min(w,h)*.025));
    let font=Math.max(10,Math.round(Math.min(w,h)*.042)), rows=[], width=0;
    while (font>=6) {
      c.font=`600 ${font}px sans-serif`;rows=[];width=0;
      for (const label of labels) {
        let row="";
        for(const ch of label) {
          if (row && c.measureText(row+ch).width>w-4*gap) {rows.push(row);row="";}
          row+=ch;
        }
        rows.push(row);
      }
      width=Math.max(...rows.map(row=>c.measureText(row).width));
      if (rows.length*font*1.4<h*.56 && width+4*gap<=w) break;
      font-=Math.max(1,Math.floor(font*.12));
    }
    if (font<6) return false;
    const boxWidth=Math.ceil(width+2*gap), boxHeight=Math.ceil(rows.length*font*1.4+2*gap);
    const x=anchor.endsWith("right")?w-gap-boxWidth:gap, y=anchor.startsWith("top")?gap:h-gap-boxHeight;
    c.fillStyle="rgba(6,20,43,0.79)";c.fillRect(x,y,boxWidth,boxHeight);
    c.fillStyle="#64bbff";c.fillRect(x,y,Math.max(2,font*.13),boxHeight);
    c.fillStyle="#fff";c.textBaseline="middle";
    rows.forEach((line,i)=>c.fillText(line,x+gap,y+gap+(i+.5)*font*1.4));
    return true;
  }
  function mediaChoice(host,label,values) {
    const row=U.el("label",label), select=U.el("select");
    for(const [key,name] of values){const o=U.el("option",name);o.value=key;select.append(o);}
    row.append(select);host.append(row);return select;
  }
  async function watermark(s,source) {
    const image=await photoImage(source);if(s && s!==active) return;
    const pane=U.sheet("编辑照片水印"), canvas=U.el("canvas","","km-photo-preview"), grid=U.el("div","","km-photo-grid");
    pane.dialog.classList.add("km-photo-sheet");canvas.setAttribute("aria-label","水印照片预览");
    const hint=U.el("p","","km-photo-hint");hint.setAttribute("role","status");
    const fields={};
    for(const [key,label] of watermarkFields) {
      const input=fields[key]=U.field(grid,label,key==="time"?localTime():"",key==="caption"?"textarea":"text");
      input.maxLength=key==="caption"?240:80;input.autocomplete="off";
      input.placeholder=key==="location"?"自填，不读取定位":"选填";
    }
    const anchor=mediaChoice(grid,"水印位置",[["bottom-left","左下"],["bottom-right","右下"],["top-left","左上"],["top-right","右上"]]);
    function values() {return Object.fromEntries(watermarkFields.map(([key])=>[key,fields[key].value.trim().replace(/[\r\n]+/g," ")]));}
    function preview() {
      const valid=drawStamp(canvas,image,values(),anchor.value);
      hint.textContent=valid?"仅生成带水印的 JPEG 副本。位置由你填写，不读取坐标。":"请填写至少一项。若照片太小或文字过长，请更换照片或缩短内容。";
      return valid;
    }
    const name=cleanName(source.name.replace(/[.][^.]+$/,"")+"-水印.jpg");
    async function makeCopy() {check(preview(),hint.textContent);return photoBytes(canvas);}
    const bar=U.bar(U.button("取消",pane.close),U.button("保存水印照片",async()=>{
      const bytes=await makeCopy();if (pane.dialog.open) await F.save(name,bytes);
    },!s));
    if (s) bar.append(U.button("点图放置",async()=>{
      const meta=values(), bytes=await makeCopy();if (active!==s || !pane.dialog.open) return;
      const a=attachment("photo",name,bytes);
      setTool(s,"photo",a);
      if(s.pending===a) s.pendingNote=watermarkFields.map(([key])=>meta[key]).filter(Boolean).join(" · ");
      pane.close();
    },true));
    grid.oninput=preview;grid.onchange=preview;
    pane.body.append(canvas,hint,grid,bar);preview();
    pane.dialog.addEventListener("close",()=>{canvas.width=canvas.height=0;},{once:true});
  }
  function stampMenu(s) {
    if (s?.recording) return F.toast("请先停止录音");
    const pane=U.sheet("水印相机");
    const start=async file=>{
      if(!file || !pane.dialog.open) return;
      const a=attachment("photo",file.name,file.bytes);pane.close();await watermark(s,a);
    };
    if(F.capture) pane.body.append(U.row("拍摄照片","使用系统相机，不需要位置权限",async()=>start(await F.capture())));
    pane.body.append(U.row("选择本机照片","添加工程、位置、编号、时间和说明",async()=>start(await F.pick(media.photo))));
    if(s) {
      const current=selected(s).find(m=>m.kind==="photo");
      if(current) pane.body.append(U.row("使用选中照片",current.note,()=>{pane.close();return watermark(s,s.assets.get(current.asset));}));
    }
    pane.body.append(U.bar(U.button("取消",pane.close)));
  }
  function comparePhotos(s,first) {
    const pane=U.sheet("照片对比"), body=pane.body, box=U.el("div","","km-photo-grid");
    pane.dialog.classList.add("km-photo-sheet");
    const candidates=[...selected(s),...s.marks].filter(m=>m.kind==="photo");
    const list=[...new Set([first,...candidates.map(m=>m.asset)].filter(Boolean))].map(id=>s.assets.get(id));
    const slots=[null,null], choices=[], renders=[0,0];
    const c=U.el("canvas","","km-photo-preview");c.setAttribute("aria-label","两张照片对比预览");
    const hint=U.el("p","请选择两张照片。照片只在本机使用。","km-photo-hint");
    const mode=mediaChoice(body,"显示方式",[["pair","并排查看"],["wipe","滑动对比"]]);
    const slider=U.field(body,"对比分界",50,"range");slider.min=0;slider.max=100;slider.step=1;
    const save=U.button("保存对比图",async()=>{
      check(slots.every(Boolean),"请先选好两张照片");await F.save("照片对比.jpg",await photoBytes(c));
    },true);
    function draw() {
      const wipe=mode.value==="wipe";slider.parentElement.hidden=!wipe;
      c.hidden=save.disabled=!slots.every(Boolean);if(c.hidden) return;
      const w=c.width=1920, h=c.height=wipe?1280:960;
      const ctx=c.getContext("2d");ctx.fillStyle="#10192c";ctx.fillRect(0,0,w,h);
      const split=wipe?Math.round(w*Number(slider.value)/100):w/2;
      slots.forEach((slot,i)=>{
        const {img}=slot, width=wipe?w:w/2, left=wipe?0:i*w/2;
        const factor=Math.min((h-68)/img.naturalHeight,width/img.naturalWidth);
        const dx=img.naturalWidth*factor,dy=img.naturalHeight*factor;
        ctx.save();ctx.beginPath();ctx.rect(i?split:0,0,i?w-split:split,h-68);ctx.clip();
        ctx.drawImage(img,left+(width-dx)/2,(h-68-dy)/2,dx,dy);ctx.restore();
        ctx.fillStyle="white";ctx.font="32px sans-serif";ctx.fillText((i?"右 · ":"左 · ")+slot.a.name,24+i*w/2,h-22,w/2-48);
      });
      ctx.fillStyle="#70aaff";ctx.fillRect(split-2,0,4,h-68);
      hint.textContent=wipe?"拖动滑块检查两张照片的差异。按图像中心对齐，未做现场坐标配准。":"两张照片按原比例并排显示。";
    }
    async function assign(i,a) {
      const ticket=++renders[i];
      if (!a) {slots[i]=null;draw();return;}
      const img=await photoImage(a);if (!pane.dialog.open || renders[i]!==ticket) return;
      slots[i]={a,img};choices[i].value=a.id;draw();
    }
    for (const i of [0,1]) {
      const side=i?"右":"左", cell=U.el("div");
      const select=mediaChoice(cell,side+"图",[["","选择已有照片"],...list.map((a,j)=>[a.id,`${j+1}. ${a.name}`])]);
      choices.push(select);
      select.onchange=()=>assign(i,list.find(a=>a.id===select.value)).catch(U.report);
      cell.append(U.button("本机选择"+side+"图",async()=>{
        const f=await F.pick(media.photo);if (!f || !pane.dialog.open) return;
        const a=attachment("photo",f.name,f.bytes);list.push(a);
        for(const choice of choices) {const option=U.el("option",`${list.length}. ${a.name}`);option.value=a.id;choice.append(option);}
        await assign(i,a);
      }));
      box.append(cell);
    }
    mode.onchange=draw;slider.oninput=draw;body.prepend(box,c,hint);
    body.append(U.bar(U.button("交换左右",()=>{
      check(slots.every(Boolean),"请先选好两张照片");slots.reverse();slots.forEach((v,i)=>choices[i].value=v.a.id);draw();
    }),save));
    pane.dialog.addEventListener("close",()=>{c.width=c.height=0;},{once:true});
    draw();for(const i of [0,1]) if(list[i]) assign(i,list[i]).catch(U.report);
  }

  function locate(s,m) {
    if (s.v.layout!==m.layout) {
      layout(s,m.layout);s.root.querySelector(".km-view select").value=m.layout;fit(s);
    }
    setTool(s,"select");s.selected=new Set([m.id]);s.v.center=[...m.points[0]];
    update(s);invalidate(s,true);
    if(m.hidden) F.toast("已定位到隐藏批注。点显示可重新显示。");
  }
  function attachmentPanel(s) {
    const pane=U.sheet("附件管理"), {body}=pane;
    const sizes=a=>`${(a.data.length*3/4/1024).toFixed(1)} KiB`;
    const marks=new Map();
    for(const m of s.marks) if (m.asset) {
      if(!marks.has(m.asset)) marks.set(m.asset,[]);marks.get(m.asset).push(m);
    }
    body.append(U.el("p",`当前使用 ${marks.size} 份，历史保留 ${s.state.assets.length-marks.size} 份。导出审阅默认保留历史附件。`));
    if (clipboard) {
      body.append(U.el("strong",`剪贴板 · ${clipboard.marks.length} 项批注，${clipboard.assets.length} 份附件`));
      body.append(U.bar(U.button("连同附件粘贴",()=>{setTool(s,"paste");pane.close();}),
        U.button("仅粘贴说明",()=>{setTool(s,"paste");s.notesOnly=true;pane.close();}),
        U.button("清空剪贴板",()=>{clipboard=null;setTool(s,"select");pane.close();})));
    }
    if (s.state.assets.length) body.append(U.row("另存当前审阅副本","仅含当前批注和引用附件，不包含已删除批注、旧附件和重做历史。保留当前隐藏批注。",async()=>{
      const current=edit(blank(),"当前批注快照",s.marks,[],s.state.assets);
      await F.save(s.name.replace(/[.][^.]+$/,"")+"-当前"+suffix,encode(s.doc,s.name,current,s.v.layout));
    }));
    for (const a of s.state.assets) {
      const used=marks.get(a.id)||[];
      const section=U.el("section","","km-asset-row");
      section.append(U.el("strong",a.name),U.el("p",`${labels[a.kind]} · ${sizes(a)} · ${used.length?`当前 ${used.length} 项引用`:"仅在历史中"}`));
      const actions=U.bar(U.button("另存附件",()=>F.save(a.name,fromBase64(a.data))));
      if (a.kind==="photo") actions.append(U.button("照片对比",()=>comparePhotos(s,a.id)));
      section.append(actions);
      for (const m of used) section.append(U.row("定位批注",`${m.layout} · ${m.category} · ${m.note}`,()=>{locate(s,m);pane.close();}));
      body.append(section);
    }
  }

  function browser(s) {
    const panel=U.sheet("批注与分类"), old=new Set(s.selected);
    const query=U.field(panel.body,"检索批注","","search");
    query.placeholder="输入备注、分类、附件名或布局";
    const scope=mediaChoice(panel.body,"检索范围",[["current","当前布局"],["all","全部布局"]]);
    const result=U.el("div","","km-results");panel.body.append(result);
    const normalize=text=>String(text||"").normalize("NFKC").toLocaleLowerCase();
    function render() {
      const terms=normalize(query.value).trim().split(/\s+/).filter(Boolean);
      const source=scope.value==="all"?s.marks:here(s);
      const list=source.filter(m=>{
        const content=normalize([labels[m.kind],m.note,m.category,m.layout,s.assets.get(m.asset)?.name].join(" "));
        return terms.every(t=>content.includes(t));
      });
      const local=list.filter(m=>m.layout===s.v.layout);
      result.replaceChildren(U.el("p",`匹配 ${list.length} / ${source.length} 项`),
        U.bar(U.button("全选",()=>{s.selected=new Set(local.map(m=>m.id));render();}),U.button("清空选择",()=>{s.selected.clear();render();}),
          U.button(`返回画布 · 已选 ${s.selected.size}`,()=>panel.close(),true)));
      if (scope.value==="all") result.append(U.el("p","批量操作仅作用于当前布局的匹配项。定位可跳转到其他布局。"));
      if (!list.length) result.append(U.el("p",source.length?"没有匹配的批注。":"暂无批注，可切换检索范围或回到画布添加。"));
      const groups=new Map();
      for (const m of list) {if (!groups.has(m.category)) groups.set(m.category,[]);groups.get(m.category).push(m);}
      for (const [category,ms] of groups) {
        const editable=ms.filter(m=>m.layout===s.v.layout),show=editable.some(m=>m.hidden);
        result.append(U.el("strong",`${category} · ${ms.length}`));
        if(editable.length) result.append(U.bar(U.button("选择本类",()=>{s.selected=new Set(editable.map(m=>m.id));render();}),
          U.button(show?"显示本类":"隐藏本类",()=>{change(s,show?"显示分类":"隐藏分类",editable.map(m=>({...m,hidden:!show})));panel.close();})));
        for (const m of ms) {
          const line=U.el("div","","km-mark-row"), label=U.el("label"), ch=U.el("input"); ch.type="checkbox";ch.checked=s.selected.has(m.id);
          ch.disabled=m.layout!==s.v.layout;
          ch.onchange=()=>{ if(ch.checked) s.selected.add(m.id); else s.selected.delete(m.id); render(); };
          const file=s.assets.get(m.asset)?.name;
          const detail=[m.hidden?"已隐藏":"",labels[m.kind],m.note,file===m.note?"":file,scope.value==="all"?m.layout:""].filter(Boolean).join(" · ");
          label.append(ch,U.el("span",detail));
          line.append(label,U.button("定位",()=>{locate(s,m);panel.close();}),U.button("查看",()=>{locate(s,m);panel.close();properties(s);}));
          result.append(line);
        }
      }
      update(s);invalidate(s);
    }
    query.oninput=scope.onchange=render;setTool(s,"select");s.selected=old;render();
  }
  function history(s) {
    const panel=U.sheet("修改历史");
    panel.body.append(U.el("p","选择一个版本回看，继续编辑将从该处产生新记录。"));
    for (let i=s.state.events.length;i>=0;i--) {
      const ev=s.state.events[i-1];
      panel.body.append(U.row(`${i===s.state.cursor?"当前 · ":""}${i} ${ev?.title||"原图"}`,ev?new Date(ev.at).toLocaleString():"无批注",()=>{seek(s,i); panel.close();}));
    }
  }

  function copy(s) {
    const marks=selected(s); if (!marks.length) return;
    const assets=[...new Set(marks.map(m=>m.asset).filter(Boolean))].map(k=>s.assets.get(k));
    clipboard={marks,assets}; update(s); F.toast(`已复制 ${marks.length} 项，可在另一张图纸粘贴`);
  }
  function paste(s,point) {
    if (!clipboard) return;
    const [x,y]=clipboard.marks[0].points[0], known=new Map(s.state.assets.map(a=>[a.id,a]));
    const mapped=new Map(), added=[];
    if(!s.notesOnly) for(const a of clipboard.assets) {
      // Imported packages have independent IDs. Never overwrite an older attachment on collision.
      const same=[...known.values()].find(b=>b.kind===a.kind && b.name===a.name && b.data===a.data);
      if(same) {mapped.set(a.id,same.id);continue;}
      let key=a.id;while(known.has(key)) key=id();
      const next={...a,id:key};known.set(key,next);added.push(next);mapped.set(a.id,key);
    }
    const items=clipboard.marks.map(m=>{
      const item={...moved(m,point[0]-x,point[1]-y),id:id(),layout:s.v.layout,hidden:false};
      if(m.asset) {
        if (s.notesOnly) Object.assign(item,{kind:"text",asset:"",note:`[${labels[m.kind]}] ${m.note || labels[m.kind]}`.slice(0,4096)});
        else item.asset=mapped.get(m.asset);
      }
      return item;
    });
    change(s,"粘贴批注",items,[],added); s.selected=new Set(items.map(m=>m.id)); setTool(s,"select");
  }
  function make(s,kind,points,note="") {
    return {...s.defaults,id:id(),kind,points,note,hidden:false,layout:s.v.layout,size:s.defaults.size||16/s.v.scale,asset:s.pending?.id||""};
  }
  function place(s,kind,points) {
    if (kind==="paste") return paste(s,points[0]);
    const a=s.pending;
    function finish(text) {
      if (s!==active) return;
      const m=make(s,kind,points,text);
      change(s,"添加"+labels[kind],[m],[],a?[a]:[]);
      s.selected=new Set([m.id]); setTool(s,kind==="number"?"number":"select");
    }
    if (kind==="text" || kind==="leader") {
      const p=U.sheet("添加"+labels[kind]), input=U.field(p.body,"批注内容","","textarea"); input.maxLength=4096;
      p.body.append(U.bar(U.button("放置批注",()=>{check(input.value.trim(),"请输入批注内容");finish(input.value.trim());p.close();},true)));
      // A touch can synthesize its click on the new dialog after the canvas pointerup.
      const skipTap = ev => { if (ev.detail) { ev.preventDefault(); ev.stopImmediatePropagation(); } };
      p.dialog.addEventListener("click",skipTap,true);
      p.dialog.addEventListener("pointerdown",()=>p.dialog.removeEventListener("click",skipTap,true),{capture:true,once:true});
      input.focus();
    } else if (kind==="number") {
      const n=s.marks.reduce((max,m)=>m.kind==="number" && /^[0-9]{1,8}$/.test(m.note)?Math.max(max,+m.note):max,0);
      finish(String(n+1));
    } else finish(s.pendingNote || a?.name || "");
  }
  async function selectTool(s,tool) {
    if (s.recording) return F.toast("请先停止录音");
    if (!Object.hasOwn(media,tool)) return setTool(s,tool);
    const file=await F.pick(media[tool]);
    if (file && active===s) setTool(s,tool,attachment(tool,file.name,file.bytes));
  }
  function halt(s,discard=false) {
    const job=s.recording; if (!job) return;
    job.discard=discard; job.stopping=true; update(s);
    if (job.rec?.state==="recording") job.rec.stop();
    job.stream?.getTracks().forEach(t=>t.stop());
    if (discard || !job.rec) { s.recording=null; update(s); }
  }
  async function record(s) {
    if (s.recording) return halt(s);
    check(navigator.mediaDevices?.getUserMedia && window.MediaRecorder,"浏览器没有提供麦克风，请用音频按钮选择录音文件");
    setTool(s,"select");
    const job={discard:false}, chunks=[];s.recording=job;update(s);
    try {
      F.requestAudio?.();
      job.stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if (s!==active || job.discard) {job.stream.getTracks().forEach(t=>t.stop());return;}
      const rec=job.rec=new MediaRecorder(job.stream);let total=0;
      rec.ondataavailable=({data})=>{
        if (job.discard) return; total+=data.size;
        if (total>mediaLimit) { halt(s,true); F.toast("录音超过 32 MiB，请分段录制"); }
        else chunks.push(data);
      };
      rec.onerror=()=>{ if (active===s) {halt(s,true);F.toast("录音失败，请选择音频文件");} };
      rec.onstop=async()=>{
        job.stream.getTracks().forEach(t=>t.stop());
        if (active!==s || job.discard || s.recording!==job) return;
        try {
          const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());
          if (active!==s || job.discard) return;
          const ext=rec.mimeType.includes("mp4")?"m4a":rec.mimeType.includes("ogg")?"ogg":"webm";
          s.recording=null;setTool(s,"audio",attachment("audio","现场录音."+ext,bytes));
        } catch(e) { s.recording=null;update(s);U.report(e); }
      };
      rec.start(1000);
    } catch {
      if (s.recording===job) {halt(s,true); F.toast("无法使用麦克风，请检查授权或选择音频文件");}
    }
  }
  function gestures(s) {
    const {cvs:c,v}=s, fingers=new Map();
    const local=e=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
    const pair=()=>{const [a,b]=fingers.values();return [[(a[0]+b[0])/2,(a[1]+b[1])/2],distance(a,b)];};
    c.onwheel=e=>{e.preventDefault(); zoom(s,local(e),Math.exp(-clamp(e.deltaY,-300,300)*.002));};
    c.onpointerdown=e=>{
      if (s.recording || e.button!==0) return;
      const p=local(e), a=world(v,p); c.setPointerCapture(e.pointerId); fingers.set(e.pointerId,p);
      if (fingers.size>1) {s.drag=null;invalidate(s);return;}
      const t=s.tool, drag=s.drag={start:p,a,points:[a],delta:[0,0],origin:v.center.slice(),t};
      if (t==="select") {
        const hit=s.hits.slice().reverse().find(([,b])=>p[0]>=b[0]-9 && p[0]<=b[2]+9 && p[1]>=b[1]-9 && p[1]<=b[3]+9);
        if (hit) {
          const k=hit[0];
          if (e.shiftKey) { if (s.selected.has(k)) s.selected.delete(k); else s.selected.add(k); }
          else if (!s.selected.has(k)) s.selected=new Set([k]);
          drag.move=s.selected.has(k);
        } else { s.selected.clear();drag.pan=true; }
        update(s);invalidate(s);
      } else if (t==="hand") drag.pan=true;
    };
    c.onpointermove=e=>{
      if (!fingers.has(e.pointerId)) return;
      const p=local(e), d=s.drag;
      if (fingers.size===2) {
        const [old,dist]=pair();fingers.set(e.pointerId,p);const [now,len]=pair();
        if (dist>1 && len>1) zoom(s,old,len/dist,now); return;
      }
      fingers.set(e.pointerId,p);if (!d) return;
      const b=world(v,p);
      if (d.pan) { v.center=shift(d.origin,(d.start[0]-p[0])/v.scale,(p[1]-d.start[1])/v.scale);invalidate(s,true);return; }
      if (d.move) d.delta=[b[0]-d.a[0],b[1]-d.a[1]];
      else if (strokes.has(d.t)) {
        if (d.t==="pen" && d.points.length<65535 && distance(d.points.at(-1),b)*v.scale>1.6) d.points.push(b);
        d.preview=make(s,d.t,d.t==="pen"?d.points:[d.a,b]);
      }
      invalidate(s);
    };
    c.onpointerup=e=>{
      if (!fingers.delete(e.pointerId)) return;
      const d=s.drag; s.drag=null;invalidate(s);if (!d || d.pan) return;
      const p=local(e), b=world(v,p), length=distance(d.start,p);
      try {
        if (d.move) { if (length>3) chosen(s,"移动批注",m=>moved(m,b[0]-d.a[0],b[1]-d.a[1])); return; }
        if (d.t==="select") return;
        if (strokes.has(d.t)) {
          if (length<3 && d.points.length===1) return F.toast("按住并拖动以绘制");
          if (["cloud","rect","ellipse"].includes(d.t) && Math.min(Math.abs(p[0]-d.start[0]),Math.abs(p[1]-d.start[1]))<2) return F.toast("请拖出有宽度和高度的区域");
          place(s,d.t,d.t==="pen"?[...d.points,b]:[d.a,b]);
        } else place(s,d.t,[d.a]);
      } catch(error) { U.report(error); }
    };
    c.onpointercancel=c.onlostpointercapture=e=>{ if (fingers.delete(e.pointerId)) {s.drag=null;invalidate(s);} };
    c.ondblclick=()=>{ if (s.tool==="select" && s.selected.size===1) properties(s); };
  }

  async function save(s) {
    check(!s.recording && !s.pending,"请先完成或取消附件放置");
    const state=s.state, blob=encode(s.doc,s.name,state,s.v.layout);
    const result=await F.save(s.name.replace(/[.][^.]+$/,"")+suffix,blob);
    if (active===s && result!==false) {s.saved=state;update(s);F.toast("已导出审阅文件，含图纸、批注、历史和附件");}
  }
  function close(s) {
    if (active!==s) return;
    halt(s,true); active=null; s.observer.disconnect();s.theme.disconnect();
    window.removeEventListener("keydown",s.keyboard,true);
    cancelAnimationFrame(s.frame); for (const url of s.urls.values()) URL.revokeObjectURL(url);
    s.root.remove(); s.previous?.focus?.({preventScroll:true}); U.sync();
  }
  function apply(s) {
    check(!s.recording && !s.pending,"请先完成或取消附件放置");
    check(D().getDocument()===s.original,"当前底图已更换，请先导出审阅文件");
    const state=s.state, doc=compile(s.doc,state);
    D().replaceDocument(doc); D().setView({center:s.v.center.slice(),scale:s.v.scale,layout:s.v.layout});
    close(s); F.toast("可见批注已应用到图纸。保留历史和附件请导出审阅文件");
  }
  function back() {
    const s=active;if (!s) return false;
    if (s.recording || s.pending) {
      const p=U.sheet("放弃未放置的附件？");
      p.body.append(U.bar(U.button("继续",p.close),U.button("放弃附件",()=>{halt(s,true);setTool(s,"select");p.close();}))); return true;
    }
    if (s.tool!=="select" || s.drag) {setTool(s,"select");return true;}
    if (s.state===s.initial) {close(s);return true;}
    const p=U.sheet("返回图纸");
    p.body.append(U.el("p",s.saved===s.state?"已导出审阅文件，当前图纸尚未应用批注。":"尚有修改。只保存 DXF 会丢失附件、修改历史与批注编辑信息。"),
      U.row("应用到图纸","生成可打印实体，可在绘图编辑器撤销",()=>{apply(s);p.close();}),
      U.row("导出审阅并返回","保存完整审阅文件，原图保持不变",async()=>{await save(s);if (s.state===s.saved) {close(s);p.close();}}),
      U.row(s.saved===s.state?"直接返回":"放弃修改","不应用到当前图纸",()=>{close(s);p.close();}));
    return true;
  }
  function open() {
    if (active) return;
    const original=D().getDocument(); check(original,"请先打开二维图纸");
    U.closeAll();
    const doc=baseDocument(original), v=D().getView()||{center:[0,0],scale:1,layout:"Model"};
    const state=original.kantuReview||blank(), root=U.el("section","","km-ui"), cvs=U.el("canvas");
    root.dataset.kantuSurface="markup"; root.setAttribute("aria-label","图纸批注");
    cvs.tabIndex=0; cvs.setAttribute("aria-label","批注画布");
    const s=active={original,doc,name:S.documentName||"未命名.dxf",state,initial:state,saved:state,v:{...v,center:v.center.slice()},
      root,cvs,ctx:cvs.getContext("2d"),paper:U.el("canvas"),previous:document.activeElement,urls:new Map(),photos:new Map(),
      layers:new Map(doc.layers.map(l=>[l.name,l])),selected:new Set(),hits:[],tool:"select",frame:0,rebase:true,
      defaults:{color:"#e44e32",category:"一般",width:2,size:0}};
    const header=U.el("header"), file=U.el("div","","km-file");
    file.append(U.el("strong","图纸批注"),U.el("small",s.name)); file.title=s.name;
    s.save=btn("导出审阅",()=>save(s));
    header.append(btn("返回",back),file,s.save,btn("应用到图纸",()=>apply(s),"km-primary"));
    const toolbar=U.el("div","","km-tools");toolbar.setAttribute("role","toolbar");toolbar.setAttribute("aria-label","批注工具");
    for (const [tool,label] of Object.entries(labels)) {
      if (tool==="paste") continue;
      const b=btn(label,()=>selectTool(s,tool));b.dataset.kmTool=tool;toolbar.append(b);
    }
    toolbar.append(btn("水印",()=>stampMenu(s)),btn("对比",()=>comparePhotos(s)),btn("附件",()=>attachmentPanel(s)));
    if(F.capture) toolbar.append(btn("拍照",async()=>{
      if(s.recording)return F.toast("请先停止录音");
      const file=await F.capture();
      if(file && active===s) setTool(s,"photo",attachment("photo",file.name,file.bytes));
    }));
    s.record=btn("现场录音",()=>record(s));toolbar.append(s.record);
    const stage=U.el("div","","km-stage"), view=U.el("div","","km-view");
    const layouts=new Set(["Model",...doc.entities.map(e=>e.layout||"Model"),...materialize(state).map(m=>m.layout)]);
    const picker=U.el("select"); picker.setAttribute("aria-label","图纸布局");
    for (const l of layouts) {const op=U.el("option",l==="Model"?"模型":l);op.value=l;picker.append(op);}
    picker.value=v.layout;picker.onchange=()=>{layout(s,picker.value);fit(s);update(s);};
    view.append(picker,btn("适合",()=>fit(s)),btn("＋",()=>zoom(s,[s.v.w/2,s.v.h/2],1.3)),btn("−",()=>zoom(s,[s.v.w/2,s.v.h/2],1/1.3)));
    stage.append(cvs,view);
    s.hint=U.el("span");s.hint.setAttribute("role","status");s.count=U.el("span");
    const status=U.el("div","","km-status");status.append(s.hint,s.count);
    const actions=U.el("footer"), shiftHistory=delta=>seek(s,s.state.cursor+delta);
    s.undo=btn("撤销",()=>shiftHistory(-1)); s.redo=btn("重做",()=>shiftHistory(1));
    s.props=btn("属性",()=>properties(s));s.copy=btn("复制",()=>copy(s));s.paste=btn("粘贴",()=>setTool(s,"paste"));
    s.hide=btn("隐藏",()=>{ const hidden=!selected(s).some(m=>m.hidden);chosen(s,hidden?"隐藏批注":"显示批注",m=>({...m,hidden})); });
    s.remove=btn("删除",()=>change(s,"删除批注",[],[...s.selected]));
    actions.append(btn("批注列表",()=>browser(s)),s.props,s.copy,s.paste,s.hide,s.remove,s.undo,s.redo,btn("历史",()=>history(s)));
    root.append(header,toolbar,stage,status,actions); document.body.append(root);
    s.keyboard=e=>{
      if (active!==s || document.querySelector("dialog[open]")) return;
      const ctrl=e.ctrlKey||e.metaKey, k=e.key.toLowerCase();
      if (k==="escape") back();
      else if (ctrl && k==="z") shiftHistory(e.shiftKey?1:-1);
      else if (ctrl && k==="y") shiftHistory(1);
      else if (ctrl && k==="s") s.save.click();
      else if (ctrl && k==="a") {s.selected=new Set(here(s).map(m=>m.id));update(s);invalidate(s);}
      else if (ctrl && k==="c") s.copy.click();
      else if (ctrl && k==="v") s.paste.click();
      else if (k==="delete") s.remove.click();
      else { if (k.length===1 && !ctrl && !e.altKey) e.stopImmediatePropagation(); return; }
      e.preventDefault();e.stopImmediatePropagation();
    };
    window.addEventListener("keydown",s.keyboard,true);
    layout(s,v.layout);refresh(s);resize(s);gestures(s);
    s.observer=new ResizeObserver(()=>resize(s));s.observer.observe(cvs);
    s.theme=new MutationObserver(()=>invalidate(s,true));
    for (const n of [document.documentElement,document.body]) s.theme.observe(n,{attributes:true});
    cvs.focus({preventScroll:true});U.sync();
  }
  async function load(file) {
    if (!file) return;
    check(!active,"请先返回当前图纸");
    const {doc,name,state,layout:space}=decode(file.bytes);
    const next=compile(doc,state);
    if (D().getDocument()) {
      const ok=await new Promise(resolve=>{
        const p=U.sheet("切换到审阅文件？");p.body.append(U.el("p","原图将在「多图切换」中保留，若有未保存修改，退出应用前请另存。"),
          U.bar(U.button("取消",p.close),U.button("切换图纸",()=>{resolve(true);p.close();},true)));
        p.dialog.addEventListener("close",()=>resolve(false),{once:true});
      });
      if (!ok) throw new DOMException("已取消","AbortError");
    }
    S.openDocument(next,name); D().setView({layout:space}); open();fit(active);
  }
  const api=window.KantuMarkup={open,back,load,encode,decode,compile,materialize,blank,edit,attachment,primitives};
  if (S) {
    S.pages.markup=api;
    S.register("stamp","水印相机","在本机生成带工程信息的照片副本",()=>stampMenu(null),"home");
    S.register("markup","图纸批注","文字、云线、照片与录音，导出可继续编辑的审阅文件",open);
    S.register("markup-open","打开审阅文件","读取 .kantureview 图纸、修改历史和媒体附件",async()=>{
      const file=await F.pick([suffix.slice(1)]); if (file) await S.openFile(file);
    },"start");
    S.fileHandlers.push({matches:name=>String(name).toLowerCase().endsWith(suffix),open:load});
  }
})();
