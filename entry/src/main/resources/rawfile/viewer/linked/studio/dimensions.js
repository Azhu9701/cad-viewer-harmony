// SPDX-License-Identifier: GPL-3.0-or-later
// Editable dimensions with explicit source provenance, plus static DXF fallback.
(() => {
  "use strict";
  const U=window.KantuUI, S=window.KantuStudio, F=window.KantuFiles, drawing=()=>window.KantuDrawing;
  const names={coordinate:"坐标",horizontal:"水平线性",vertical:"垂直线性",aligned:"对齐",radius:"半径",diameter:"直径",angle:"角度",arc:"弧长"};
  const pi=Math.PI, tau=2*pi, eps=1e-9;
  const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1]], sub=(a,b)=>add(a,b,-1);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
  const norm=a=>Math.hypot(...a), left=a=>[-a[1],a[0]], dir=t=>[Math.cos(t),Math.sin(t)];
  const mid=(a,b)=>add(a,sub(b,a),.5), theta=a=>Math.atan2(a[1],a[0]);
  const wrap=t=>(t%tau+tau)%tau, sweep=e=>e.type==="circle"?tau:wrap(e.end-e.start)||tau;
  const round=e=>e?.type==="circle" || e?.type==="arc";
  const layout=e=>e.layout||"Model";
  const valid=p=>Array.isArray(p) && p.length>=2 && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const pointAt=(e,t)=>add(e.points[0],dir(t),e.r);
  const key=()=>window.crypto?.randomUUID?.().replaceAll("-","").slice(0,16) || Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  function check(ok,msg) { if (!ok) throw new Error(msg); }
  function positive(x,label) {check(Number.isFinite(x) && x>eps,label+"须大于零");return x;}
  function unit(p) {const n=positive(norm(p),"两点间距");return [p[0]/n,p[1]/n];}
  function validCurve(e) {
    return round(e) && e.r>eps && Number.isFinite(e.r) && valid(e.points?.[0]) &&
      (e.type==="circle" || Number.isFinite(e.start) && Number.isFinite(e.end));
  }
  function within(e,p) {
    if (e.type==="circle") return true;
    const t=wrap(theta(sub(p,e.points[0]))-e.start);
    return t<=sweep(e)+eps || t>=tau-eps;
  }
  // Work in local coordinates to retain precision for survey drawings far from the origin.
  function intersections(arc,other) {
    if (!validCurve(arc) || !other?.points?.length) return [];
    const o=arc.points[0], r=arc.r, out=[];
    if (validCurve(other)) {
      const v=sub(other.points[0],o), d=norm(v), R=other.r;
      if (d<=eps || d>=r+R || d<=Math.abs(r-R)) return []; // tangent, concentric or disjoint
      const u=unit(v), x=((r-R)*(r+R)/d+d)/2, h2=(r-x)*(r+x);
      if (h2<=eps*eps*r*r) return [];
      for (const sign of [-1,1]) {
        const p=add(add(o,u,x),left(u),sign*Math.sqrt(h2));
        if (within(other,p) && within(arc,p)) out.push(p);
      }
    } else if (other.type==="line" || other.type==="polyline") {
      const pts=other.points,n=pts.length;
      for (let i=1;i<n+(other.closed?1:0);i++) {
        const a=pts[i-1],b=pts[i%n]; if (!valid(a)||!valid(b)) continue;
        const v=sub(b,a), length=norm(v); if (length<eps) continue;
        const u=unit(v), rel=sub(o,a), t=dot(rel,u), off=cross(rel,u), h2=(r-off)*(r+off);
        if (h2<=eps*eps*r*r) continue;
        for (const sign of [-1,1]) {
          const d=t+sign*Math.sqrt(h2); if (d < -eps || d>length+eps) continue;
          const p=add(a,u,d); if (within(arc,p)) out.push(p);
        }
      }
    }
    return out;
  }
  function splitArc(arc,cutters) {
    check(arc?.type==="arc" && validCurve(arc),"请选择有效圆弧");
    const span=sweep(arc), stops=[];
    for (const e of cutters) {
      if (arc===e || (e.id!=null && e.id===arc.id) || layout(e)!==layout(arc) || e.hidden || e.visible===false) continue;
      for (const p of intersections(arc,e)) {
        const t=wrap(theta(sub(p,arc.points[0]))-arc.start);
        if (t>eps && t<span-eps) stops.push(t);
      }
    }
    if (!stops.length) return [arc];
    stops.sort((a,b)=>a-b);
    const result=[];let prev=0;
    for (const stop of [...stops,span]) {
      if (stop-prev<=eps) continue;
      result.push({...arc,id:result.length?"kcut-"+key():arc.id,start:wrap(arc.start+prev),end:wrap(arc.start+stop)});
      prev=stop;
    }
    return result;
  }
  function segment(e,index=0) {
    check(e && ["line","polyline"].includes(e.type),"请先选择直线或多段线");
    const p=e.vertices||e.points, a=p[index],b=p[index+1] || (e.closed?p[0]:null);
    check(valid(a) && valid(b) && norm(sub(a,b))>eps,"所选边不存在或两点重合");return [a,b];
  }
  function coordinates(e) {
    if (validCurve(e)) {
      const a=e.type==="circle"?0:e.start;
      return e.type==="arc"?[["圆心",e.points[0]],["起点",pointAt(e,a)],["弧中点",pointAt(e,a+sweep(e)/2)],["终点",pointAt(e,e.end)]]:
        [["圆心",e.points[0]],...[0,90,180,270].map(n=>[n+"°",pointAt(e,n*pi/180)])];
    }
    const pts=(e.vertices||e.points).map((p,i)=>[e.type==="line"?(i?"终点":"起点"):e.type==="text"?"文字插入点":`第 ${i+1} 点`,p]);
    if (e.type==="line") pts.push(["中点",mid(...e.points)]);
    return pts;
  }
  function angleGeometry(entities,supplementary=false) {
    const [a,b]=entities;
    if (a?.type==="arc" && validCurve(a)) return {center:a.points[0],start:a.start,span:sweep(a),radius:a.r};
    const [A,B]=segment(a),[C,D]=segment(b),u=unit(sub(B,A)),v=unit(sub(D,C)), det=cross(u,v);
    check(Math.abs(det)>eps,"平行线无法确定角标注的顶点");
    const center=add(A,u,cross(sub(C,A),v)/det);
    const far=(a,b)=>norm(sub(a,center))>norm(sub(b,center))?a:b;
    let start=theta(sub(far(A,B),center)), end=theta(sub(far(C,D),center))+(supplementary?pi:0);
    if (wrap(end-start)>pi) [start,end]=[end,start];
    return {center,start,span:wrap(end-start),radius:0};
  }

  function build(kind,entities,opts={}) {
    const e=entities[0];
    check(Object.hasOwn(names,kind) && e && valid(e.points?.[0]),"请在图上选择标注对象");
    const {precision=2,ratio=1,height:h=2.5,offset=4*h,color="#2054ed",style="arrow",unit:unitName="",index=0}=opts;
    positive(h,"字高");positive(ratio,"倍率");
    check(Number.isFinite(offset) && Number.isInteger(precision) && precision>=0 && precision<=8,"请检查偏移与小数位");
    check(/^#[0-9a-f]{6}$/i.test(color) && ["arrow","tick","dot"].includes(style),"请检查标注样式");
    const id=key(), layer=`KT-DIM-${kind}-${id}`, parts=[];
    const item=(type,points,fields={})=>{
      check(points.every(valid),"标注超出坐标范围");
      parts.push({type,points,measurementId:id,dimensionKind:kind,layer,color,layout:layout(e),...fields});
    };
    const line=(a,b)=>{ if (norm(sub(b,a))>eps) item("line",[a,b]); };
    const format=(n,units=unitName)=>{
      check(Number.isFinite(n),"数值超出标注范围");
      const t=n.toFixed(precision);return (Number(t)===0?Math.abs(Number(t)).toFixed(precision):t)+(units?" "+units:"");
    };
    let value,label;
    function text(p,t,rotation=0,center=false) {
      let a=wrap(rotation);if (a>pi/2 && a<=1.5*pi) a=wrap(a+pi);
      const w=Array.from(t).reduce((n,c)=>n+(c.codePointAt(0)>255?1:.61),0)*h;
      item("text",[center?add(p,dir(a),-w/2):p],{height:h,text:t,rotation:a});
    }
    function cap(p,d,size=h*.72) {
      const l=Math.min(h*.72,size),n=left(d);
      if (style==="dot") item("circle",[p],{r:l*.25});
      else if (style==="tick") { const v=add(d,n);line(add(p,v,l*.48),add(p,v,-l*.48)); }
      else item("polyline",[add(add(p,d,l),n,l*.3),p,add(add(p,d,l),n,-l*.3)]);
    }
    function extension(a,b) {
      const delta=sub(b,a); if (norm(delta)>eps) line(a,add(b,unit(delta),.25*h));
    }
    if (kind==="coordinate") {
      const p=opts.point || coordinates(e)[index]?.[1]; check(valid(p),"请指定有效的标注点");
      value=[p[0]*ratio,p[1]*ratio];
      const sign=offset<0?-1:1, dx=Math.max(1.8*h,Math.abs(offset)), q=add(p,[dx,sign*dx]);
      const end=add(q,[h,0]);line(p,q);line(q,end);cap(p,unit(sub(q,p)));
      const x="X="+format(value[0]), y="Y="+format(value[1]);label=x+"  "+y;
      text(add(end,[h*.15,h*.25]),x);text(add(end,[h*.15,-h*1.12]),y);
    } else if (["aligned","horizontal","vertical"].includes(kind)) {
      let [a,b]=entities.length===2 && entities.every(t=>t.type==="point") ? entities.map(t=>t.points[0]):segment(e,index);
      const direction=kind==="horizontal"?[1,0]:kind==="vertical"?[0,1]:unit(sub(b,a));
      if (dot(sub(b,a),direction)<0) [a,b]=[b,a];
      const length=positive(dot(sub(b,a),direction),"投影长度"), n=left(direction);
      const extra=dot(sub(b,a),n), dist=(offset<0?Math.min(0,extra):Math.max(0,extra))+offset;
      const A=add(a,n,dist), B=add(A,direction,length);
      extension(a,A);extension(b,B);line(A,B);cap(A,direction,length/4);cap(B,[-direction[0],-direction[1]],length/4);
      value=length*ratio;label=format(value);
      const angle=theta(direction), flip=Math.cos(angle)<-eps || Math.abs(Math.cos(angle))<eps && Math.sin(angle)<0;
      text(add(mid(A,B),n,(flip?-1:1)*h*.4),label,angle,true);
    } else if (kind==="radius" || kind==="diameter") {
      check(validCurve(e),"请先选择圆或圆弧");
      const full=kind==="diameter",center=e.points[0];
      const t=opts.angle==null?(e.type==="arc"?e.start+sweep(e)/2:pi/4):opts.angle*pi/180;
      const v=dir(t), a=pointAt(e,t), b=full?pointAt(e,t+pi):center;
      check(valid(a) && within(e,a),"标注方向不在圆弧范围内");
      line(b,a);cap(a,[-v[0],-v[1]],e.r/2);if(full)cap(b,v,e.r/2);
      const q=add(a,v,Math.max(Math.abs(offset),h*1.2)); line(a,q);
      value=(full?2:1)*e.r*ratio;label=(full?"Ø":"R")+format(value);
      const right=v[0]>=0, length=(label.length*.64+1)*h;
      line(q,add(q,[right?length:-length,0]));text(add(q,[right?h*.35:-length+h*.35,h*.32]),label);
    } else {
      const arc=kind==="arc";
      if (arc) check(e.type==="arc" && validCurve(e),"弧长标注需要选择圆弧");
      const {center,start,span,radius}=angleGeometry(entities,opts.supplementary);
      const r=positive(radius+(radius?offset:Math.abs(offset)),"标注弧半径");
      const end=start+span, A=add(center,dir(start),r), B=add(center,dir(end),r);
      item("arc",[center],{r,start:wrap(start),end:wrap(end)});
      extension(add(center,dir(start),radius),A);extension(add(center,dir(end),radius),B);
      cap(A,left(dir(start)),r*span/5);cap(B,dir(end-pi/2),r*span/5);
      value=arc?radius*span*ratio:span*180/pi;label=arc?"弧长 "+format(value):format(value,"")+"°";
      const angle=start+span/2;
      text(add(center,dir(angle),r+h*1.05),label,angle-pi/2,true);
    }
    const linked=attach(parts,kind,entities,{precision,ratio,height:h,offset,color,style,unit:unitName,index,
      angle:opts.angle??null,supplementary:!!opts.supplementary});
    return {kind,value,label,parts,linked};
  }
  // One predictable layer per dimension retains the group when a DXF reader strips JS fields.
  function groupKey(e) {
    const match=/^KT-DIM-([a-z]+)-([a-z0-9]{10,24})$/.exec(e.layer||"");
    if (match && Object.hasOwn(names,match[1])) return {id:e.measurementId||match[2],kind:match[1]};
    if (e.measurementId) return {id:e.measurementId,kind:e.dimensionKind||"existing"};
    return null;
  }
  function groups(doc,space) {
    const grouped=new Map();
    for (const e of doc.entities) {
      if (layout(e)!==space) continue;
      const k=groupKey(e); if (!k) continue;
      if (!grouped.has(k.id)) grouped.set(k.id,{...k,items:[]});
      grouped.get(k.id).items.push(e);
    }
    return [...grouped.values()];
  }
  function updateGroups(doc,space,ids,changes) {
    const locked=new Set(doc.layers.filter(l=>l.locked).map(l=>l.name));
    let changed=0; const entities=doc.entities.map(e=>{
      if (layout(e)!==space || !ids.has(groupKey(e)?.id)) return e;
      check(!locked.has(e.layer),"选中的标注包含锁定图层，请先解锁");
      const next={...e};
      if (changes.color) next.color=changes.color;
      if (changes.height && e.type==="text") next.height=positive(changes.height,"字高");
      if (changes.hidden!=null) {next.hidden=changes.hidden;next.visible=!changes.hidden;}
      changed++;return next;
    });
    check(changed,"请先选择要管理的标注");return {...doc,entities};
  }

  const metrics=()=>window.KantuMeasurements;
  // Persist only the construction recipe on one TEXT. Geometry and source ids remain in the DXF.
  function attach(parts,kind,entities,opts) {
    if(!metrics() || entities.some(e=>!e.id || groupKey(e) || e.proxy || e.blockId) || opts.point) return false;
    const refs=entities.map(e=>({id:String(e.id),key:metrics().geometryKey(e)}));
    const data=JSON.stringify({v:1,kind,refs,opts}).replace(/[^\x20-\x7e]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
    if(data.length>4096) return false;
    parts.find(e=>e.type==="text").kantuDim=data;return true;
  }
  function recipe(group) {
    const source=group.items.find(e=>e.kantuDim)?.kantuDim;
    if(typeof source!=="string" || source.length>4096) return null;
    try {
      const link=JSON.parse(source);
      if (link.v!==1 || group.kind!==link.kind || !Object.hasOwn(names,link.kind) || !Array.isArray(link.refs) ||
          link.refs.length<1 || link.refs.length>2 || !link.refs.every(r=>typeof r.id==="string" && /^[a-f0-9]{64}$/.test(r.key))) return null;
      const o=link.opts;
      if (!o || !Number.isInteger(o.index) || o.index<0 || o.angle!=null && !Number.isFinite(o.angle) ||
          typeof o.unit!=="string" || o.unit.length>100 || !Number.isFinite(o.ratio) || !Number.isFinite(o.height)) return null;
      return link;
    } catch {return null;}
  }
  function resolver(doc) {
    const byId=new Map(doc.entities.map(e=>[e.id,e]));
    let byKey;
    return ref=>{
      if(!metrics()) return null;
      const candidate=byId.get(ref.id);
      if(candidate && !groupKey(candidate) && metrics().geometryKey(candidate)===ref.key) return candidate;
      if(!byKey) {
        byKey=new Map();
        for(const e of doc.entities) if(!groupKey(e) && e.points?.length) {
          const k=metrics().geometryKey(e);
          byKey.set(k,byKey.has(k)?null:e);
        }
      }
      return byKey.get(ref.key);
    };
  }
  function statusOf(g,resolve) {
    const spec=recipe(g);
    if(!spec) return g.items.some(e=>e.kantuDim)?"关联数据无效，需复核":"静态标注";
    return spec.refs.every(r=>resolve(r))?"已关联":"源不唯一或已变化，需复核";
  }
  function reconcile(before,after) {
    if(!metrics() || !before.entities.some(e=>e.kantuDim)) return {entities:after.entities};
    const byId=new Map(after.entities.map(e=>[e.id,e])), layers=new Map(after.layers.map(l=>[l.name,l]));
    const resolve=resolver(before), replacements=new Map(), warnings=new Set();let updated=0;
    const spaces=new Set(before.entities.filter(e=>e.kantuDim).map(layout));
    for(const space of spaces) for(const old of groups(before,space)) {
      const spec=recipe(old); if(!spec)continue;
      const next=old.items.map(e=>byId.get(e.id)).filter(Boolean);
      if(!next.length) continue;
      const origins=spec.refs.map(r=>resolve(r));
      const sources=origins.map(e=>e&&byId.get(e.id));
      if(sources.some(e=>!e || layout(e)!==space || groupKey(e))) {
        warnings.add("标注源缺失或不唯一，请复核");continue;
      }
      const changed=sources.some((e,i)=>metrics().geometryKey(e)!==spec.refs[i].key);
      const moved=next.length!==old.items.length || next.some((e,i)=>{
        const prev=old.items[i];return e!==prev && (e.text!==prev.text || e.r!==prev.r || e.rotation!==prev.rotation ||
          e.layer!==prev.layer || JSON.stringify(e.points)!==JSON.stringify(prev.points));
      });
      if(!changed && !moved) continue;
      if(next.some(e=>e.hidden || e.visible===false || layers.get(e.layer)?.locked || layers.get(e.layer)?.frozen || layers.get(e.layer)?.visible===false)) {
        warnings.add("关联标注已锁定或隐藏，保留原值，请复核");continue;
      }
      if(!changed || next.length!==old.items.length) {
        for(const e of next) if(e.kantuDim) {const stale={...e};delete stale.kantuDim;replacements.set(e.id,[stale]);}
        warnings.add("手动编辑的尺寸已转为静态标注");continue;
      }
      try {
        const text=next.find(e=>e.type==="text"), opts={...spec.opts,height:text.height,color:text.color||spec.opts.color};
        const rebuilt=build(spec.kind,sources,opts);
        check(rebuilt.linked,"无法重建标注关系");
        const parts=rebuilt.parts.map((e,i)=>({...e,layer:next[0].layer,measurementId:old.id,
          id:next[i]?.type===e.type?next[i].id:"dim-"+key()}));
        for(const e of next) replacements.set(e.id,[]);
        replacements.set(next[0].id,parts);updated++;
      } catch { warnings.add("几何已变化，无法自动更新的标注请重新标注"); }
    }
    return {entities:replacements.size?after.entities.flatMap(e=>replacements.get(e.id)||[e]):after.entities,
      message:warnings.size?[...warnings].join("。"):(updated?`已联动更新 ${updated} 组尺寸`:"")};
  }
  function endpointDimension(items,a,b,position,height,ratio,precision) {
    const matches=[];
    for(const e of items) {
      if(groupKey(e) || !["line","polyline"].includes(e.type) || e.spline) continue;
      const vertices=e.vertices||e.points;
      for(let i=0;i<vertices.length-(e.closed?0:1);i++) {
        const u=vertices[i],v=vertices[(i+1)%vertices.length];
        if(norm(sub(u,a))<eps && norm(sub(v,b))<eps || norm(sub(u,b))<eps && norm(sub(v,a))<eps) matches.push([e,i,u,v]);
      }
    }
    if(matches.length!==1) return null;
    const [e,index,u,v]=matches[0], offset=dot(sub(position,u),left(unit(sub(v,u))));
    const result=build("aligned",[e],{height,offset,index,ratio,precision,style:"tick"});
    return result.linked?result.parts:null;
  }

  let flags=null;
  function clearFlags() {
    if (!flags) return false;
    const f=flags;flags=null;cancelAnimationFrame(f.frame);clearTimeout(f.timer);f.root.remove();return true;
  }
  function textHits(doc,query,space) {
    const needle=String(query).trim().toLowerCase(); if (!needle) return [];
    const hidden=new Set(doc.layers.filter(l=>l.visible===false || l.frozen).map(l=>l.name));
    return doc.entities.filter(e=>e.type==="text" && valid(e.points[0]) && !e.hidden && e.visible!==false && !hidden.has(e.layer) &&
      (!space || layout(e)===space) && String(e.text||"").toLowerCase().includes(needle));
  }
  function highlight(ids,{focus=true,duration=20000}={}) {
    clearFlags();
    const D=drawing(),doc=D.getDocument(); if (!doc) return 0;
    const wanted=new Set((Array.isArray(ids)?ids:[ids]).map(x=>String(x?.id??x)));
    const hidden=new Set(doc.layers.filter(l=>l.visible===false || l.frozen).map(l=>l.name));
    const hits=doc.entities.filter(e=>wanted.has(String(e.id)) && e.type==="text" && valid(e.points?.[0]) && !e.hidden && e.visible!==false && !hidden.has(e.layer));
    if (!hits.length || (focus && !D.focus(hits))) return 0;
    const board=document.querySelector('[data-kantu-surface="drawing"] .kd-board'); if (!board) return 0;
    const root=U.el("div","","kdim-flags"), canvas=U.el("canvas"), close=U.button("",clearFlags);
    canvas.setAttribute("aria-hidden","true");close.className="kdim-clear";close.setAttribute("aria-label","清除红旗");
    root.append(canvas,close);board.append(root);
    const f=flags={root,frame:0,timer:0}, ctx=canvas.getContext("2d"), snapshot=doc.entities;
    let last="";
    function follow() {
      if (flags!==f) return;
      if (!board.isConnected || D.getDocument()?.entities!==snapshot) {clearFlags();return;}
      const v=D.getView(),w=board.clientWidth,h=board.clientHeight, dpr=Math.min(devicePixelRatio||1,2.5);
      const view=[v.center[0],v.center[1],v.scale,v.layout,w,h,dpr].join("|");
      if (last!==view) {
        last=view;canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
        ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineJoin="round";ctx.lineCap="round";
        let visible=0;
        for (const e of hits) {
          if (layout(e)!==v.layout) continue;
          const x=(e.points[0][0]-v.center[0])*v.scale+w/2, y=(v.center[1]-e.points[0][1])*v.scale+h/2;
          if (x<0||x>w||y<0||y>h) continue;
          // Keep the pennant outside the glyphs. The foot stays on the text insertion point.
          const rtl=Math.cos(e.rotation||0)<0;
          const side=x<24?1:x>w-24?-1:rtl?1:-1;
          visible++;ctx.save();ctx.translate(x,y);ctx.scale(side,y<26?-1:1);
          ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(4,0);ctx.lineTo(4,-24);
          ctx.strokeStyle="#ffffff";ctx.lineWidth=4;ctx.stroke();
          ctx.lineWidth=1.6;ctx.strokeStyle="#bc102b";ctx.stroke();
          ctx.beginPath();ctx.moveTo(4,-24);ctx.lineTo(20,-20);ctx.lineTo(4,-13);ctx.closePath();
          ctx.strokeStyle="#ffffff";ctx.lineWidth=3;ctx.stroke();ctx.fillStyle="#d61e35";ctx.fill();ctx.restore();
        }
        close.textContent=`红旗 ${visible}/${hits.length} · 清除`;
      }
      f.frame=requestAnimationFrame(follow);
    }
    follow();f.timer=setTimeout(clearFlags,Math.max(200,duration));return hits.length;
  }
  function locate() {
    const {body}=U.sheet("文字红旗定位"), input=U.field(body,"查找文字"), list=U.el("div");
    const hits=()=>textHits(drawing().getDocument(),input.value,drawing().getView().layout);
    function show(values) {check(values.length,"当前布局未找到可见文字");U.closeAll();highlight(values);}
    function refresh() {
      const found=hits();list.replaceChildren(U.el("p",input.value?`匹配 ${found.length} 个文字图元，最多列出前 100 项。`:"输入文字，在当前布局中定位。红旗会在 20 秒后消失。"));
      for (const e of found.slice(0,100)) list.append(U.row(e.text,`${e.layer} · ${e.points[0].map(n=>n.toFixed(2)).join(", ")}`,()=>show([e])));
    }
    body.append(U.bar(U.button("定位全部命中",()=>show(hits()),true),U.button("清除红旗",clearFlags)),list);
    input.oninput=refresh;input.onkeydown=ev=>{if (ev.key==="Enter" && !ev.isComposing) body.querySelector("button").click();};
    refresh();input.focus();
  }
  function current() {
    const d=drawing(),doc=d.getDocument();check(doc,"请先打开二维图纸");
    const view=d.getView(),space=view.layout||"Model";
    return {d,doc,view,space,selected:d.getSelection().filter(e=>layout(e)===space && !groupKey(e) && !e.ktReviewId)};
  }
  function choose(box,title,items,value) {
    const label=U.el("label",title),select=U.el("select");select.setAttribute("aria-label",title);
    for (const [k,t] of items) {const option=U.el("option",t);option.value=String(k);select.append(option);}
    if (value!=null) select.value=String(value);
    label.append(select);box.append(label);return select;
  }
  const grid=()=>U.el("div","","kdim-grid");
  function numeric(box,title,value) { const input=U.field(box,title,value,"number"); input.step="any";return input; }
  const num=el=>{const n=el.valueAsNumber;check(Number.isFinite(n),"请填写有效数值");return n;};
  let preferences={precision:2,style:"arrow",color:"#2054ed"};
  function annotate(kind) {
    const {d,doc,selected,view}=current();
    const dual=kind==="angle" && selected.length===2 && selected.every(e=>e.type==="line");
    const pair=["aligned","horizontal","vertical"].includes(kind) && selected.length===2 && selected.every(e=>e.type==="point");
    check(selected.length===1 || dual || pair,"请选择一个图元，角度可选两条直线，长度可选两个点");
    const e=selected[0], h=+(15/view.scale).toPrecision(5),isAngle=kind==="angle",isRound=["radius","diameter"].includes(kind);
    if (isAngle) check(dual||e.type==="arc","请选择两条直线或一段圆弧");
    if (isRound) check(validCurve(e),"请选择圆或圆弧");
    if (kind==="arc") check(validCurve(e)&&e.type==="arc","请选择一段圆弧");
    if (!pair && ["horizontal","vertical","aligned"].includes(kind)) segment(e);
    const {body}=U.sheet(names[kind]+"标注"), controls=grid(),result=U.el("output","","kdim-value");
    result.setAttribute("role","status");body.append(result,controls);
    let index,angle,side;
    if (kind==="coordinate") {
      const pts=coordinates(e);
      if (pts.length<=100) index=choose(controls,"标注位置",pts.map(([label],i)=>[i,label]),0);
      else {index=numeric(controls,"顶点序号（从 1 开始）",1);index.min=1;index.max=pts.length;}
    } else if (e.type==="polyline") {
      index=numeric(controls,"边序号（从 1 开始）",1);index.min=1;index.max=(e.vertices||e.points).length-(e.closed?0:1);
    }
    if (isRound) angle=numeric(controls,"引线方向（°）",e.type==="arc"?wrap(e.start+sweep(e)/2)*180/pi:45);
    if (dual) side=choose(controls,"夹角方向",[[0,"选中线段方向"],[1,"补角"]],0);
    const style=choose(controls,"端点样式",[["arrow","箭头"],["tick","建筑斜线"],["dot","圆点"]],preferences.style);
    const color=U.field(controls,"颜色",preferences.color,"color");
    const height=numeric(controls,"字高",h),offset=numeric(controls,dual?"标注弧半径":"偏移距离",h*3);
    const precision=choose(controls,"小数位",Array.from({length:9},(_,n)=>[n,n+" 位"]),preferences.precision);
    const ratio=!isAngle && numeric(controls,"显示倍率",1);
    const units=!isAngle && choose(controls,"显示单位",doc.unit?[["","不附单位"],[doc.unit,doc.unit]]:[["","图纸单位"]],"");
    function options() {
      return {color:color.value,style:style.value,height:num(height),offset:num(offset),precision:+precision.value,ratio:ratio?num(ratio):1,
        unit:units?units.value:"",index:index?(index.tagName==="SELECT"?+index.value:num(index)-1):0,angle:angle?num(angle):null,supplementary:side?.value==="1"};
    }
    function preview() {
      try { const r=build(kind,selected,options());result.textContent=r.label;result.removeAttribute("data-error"); }
      catch(e) {result.textContent=e.message;result.dataset.error="true";}
    }
    controls.oninput=controls.onchange=preview;preview();
    body.append(U.el("p",`按图纸坐标计算（${doc.unit||"无单位"}）。可追溯的独立图元随几何编辑更新，块、代理和无来源对象生成静态标注。`),
      U.bar(U.button("添加标注",()=>{
        const opts=options(), built=build(kind,selected,opts);
        check(d.getDocument()===doc,"当前图纸已更换");d.addEntities(built.parts);
        preferences={color:opts.color,style:opts.style,precision:opts.precision};U.closeAll();F.toast(names[kind]+" · "+built.label+(built.linked?" · 已关联":" · 未能关联，静态尺寸"));
      },true)));
  }

  function manager() {
    const {d,doc,space}=current(), all=groups(doc,space);
    const {body}=U.sheet("标注管理"), resolve=resolver(doc);
    if (!all.length) {body.append(U.el("p","此布局没有可管理的尺寸，先选图元并添加标注。"));return;}
    const chosen=new Set(d.getSelection().map(e=>groupKey(e)?.id).filter(Boolean));
    const controls=grid(), list=U.el("div","","kdim-list"), count=U.el("p");
    const kind=choose(controls,"标注类型",[["","全部类型"],...[...new Set(all.map(g=>g.kind))].map(k=>[k,names[k]||"图纸原有标注"])]);
    const status=choose(controls,"标注状态",[["","全部状态"],["shown","显示中"],["hidden","已隐藏"]]);
    const hidden=g=>g.items.every(e=>e.hidden || e.visible===false);
    const matches=()=>all.filter(g=>(!kind.value||g.kind===kind.value)&&(!status.value||hidden(g)===(status.value==="hidden")));
    function sync() { count.textContent=`共 ${all.length} 组，符合条件 ${matches().length} 组，已选 ${chosen.size} 组`; }
    function draw() {
      list.replaceChildren();sync();
      const visible=matches();
      for (const g of visible.slice(0,300)) {
        const line=U.el("label"), checkbox=U.el("input");checkbox.type="checkbox";checkbox.checked=chosen.has(g.id);
        const label=g.items.filter(e=>e.type==="text").map(e=>e.text).join(" · ");
        checkbox.onchange=()=>{ if (checkbox.checked) chosen.add(g.id); else chosen.delete(g.id);sync(); };
        line.append(checkbox,U.el("span",(hidden(g)?"已隐藏 · ":"")+(names[g.kind]||"原有标注")+" · "+statusOf(g,resolve)+"　"+(label||g.items[0].layer)));list.append(line);
      }
      if (visible.length>300) list.append(U.el("p","列出前 300 组，按条件全选包含其余匹配项。"));
    }
    function edit(change) {
      check(d.getDocument()===doc,"当前图纸已更换");
      const next=updateGroups(doc,space,chosen,change);
      d.replaceDocument(next); U.closeAll(); F.toast(`已更新 ${chosen.size} 组标注，可撤销`);
    }
    controls.onchange=()=>{chosen.clear();draw();};
    body.append(controls,count,U.bar(U.button("全选匹配",()=>{for(const g of matches()) chosen.add(g.id);draw();}),
      U.button("清空选择",()=>{chosen.clear();draw();})),list,
      U.bar(U.button("隐藏所选",()=>edit({hidden:true})),U.button("显示所选",()=>edit({hidden:false})),
        U.button("定位所选",()=>{
          const items=all.filter(g=>chosen.has(g.id)&&!hidden(g)).flatMap(g=>g.items);
          check(items.length && d.focus(items),"请先选中可见的标注");U.closeAll();
        })));
    const props=grid(),color=U.field(props,"标注颜色",preferences.color,"color"),height=numeric(props,"字高（留空不改）","");
    body.append(props,U.bar(U.button("应用样式",()=>edit({color:color.value,height:height.value?positive(num(height),"字高"):null}),true)));draw();
  }
  function planCuts(doc,selected,space,onlySelected=false) {
    const layers=new Map(doc.layers.map(l=>[l.name,l]));
    const usable=e=>layout(e)===space && !e.hidden && e.visible!==false && layers.get(e.layer)?.visible!==false && !layers.get(e.layer)?.frozen && !groupKey(e) && !e.ktReviewId;
    const targets=selected.filter(e=>e.type==="arc" && usable(e));
    check(targets.length,"请先在当前布局选择一段或多段圆弧");
    check(!targets.some(e=>e.blockId || e.block || e.proxy || layers.get(e.layer)?.locked),"请选择未锁定的独立圆弧，块内圆弧需先分解");
    const edges=(onlySelected?selected:doc.entities).filter(e=>usable(e) && ["arc","circle","line","polyline"].includes(e.type));
    const changed=new Map();let cuts=0;
    for (const e of targets) {
      const pieces=splitArc(e,edges); if(pieces.length===1) continue;
      changed.set(e.id,pieces);cuts+=pieces.length-1;
    }
    return {cuts,targets:targets.length,changed:changed.size,apply:()=>{
      check(cuts,"没有位于圆弧内部的有效交点");
      return {...doc,entities:doc.entities.flatMap(e=>changed.get(e.id)||[e])};
    }};
  }
  function cut() {
    const {doc,d,selected,space}=current();
    const plan=planCuts(doc,selected,space), {body}=U.sheet("相交弧线自动打断");
    const range=choose(body,"交点来源",[["all","当前布局的可见图层"],["selection","仅选中的图元"]]);
    const result=U.el("output","","kdim-value"); let currentPlan=plan;
    const preview=()=>{result.textContent=`选择 ${currentPlan.targets} 条圆弧，${currentPlan.changed} 条可打断，新增 ${currentPlan.cuts} 段`;};
    range.onchange=()=>{currentPlan=range.value==="all"?plan:planCuts(doc,selected,space,true);preview();};
    preview();body.append(result,U.el("p","按与直线、多段线、圆及其他圆弧的交点切开选中圆弧，保留所有分段。忽略相切、重复交点及已有端点。"),
      U.bar(U.button("按交点打断",()=>{
        check(d.getDocument()===doc,"当前图纸已更换");
        d.replaceDocument(currentPlan.apply());U.closeAll();F.toast(`圆弧新增 ${currentPlan.cuts} 段，可一次撤销`);
      },true)));
  }
  function menu() {
    const {selected,space}=current(), panel=U.sheet("尺寸标注与定位"), {body}=panel;
    const commands=grid();commands.classList.add("kdim-actions");
    body.append(U.el("p",`${space==="Model"?"模型空间":space} · 已选 ${selected.length} 个源图元。先选线、圆弧、圆或点，标注角度可选两条直线。`),commands);
    for (const [k,label] of Object.entries(names)) commands.append(U.button(label+"标注",()=>annotate(k)));
    body.append(U.row("标注管理","按类型筛选，批量显隐、改色、调整字高",manager),
      U.row("相交弧线自动打断","预览并保留全部分段",cut),U.row("文字红旗定位","在可见文字命中处显示临时红旗",locate),
      U.row("另存标注图纸","保留当前修改，输出 DXF 副本",async()=>{
        const name=(S.documentName||"图纸").replace(/[.][^.]+$/,"");
        const {doc}=current();await F.save(name+"-标注.dxf",window.KantuDxf.encode({...doc,warnings:[...(doc.warnings||[])]}));
      }));
    if (!selected.length) body.append(U.bar(U.button("返回图纸选择图元",U.closeAll)));
  }
  window.KantuDimensions={menu,build,groups,updateGroups,intersections,splitArc,planCuts,textHits,highlight,clearFlags,groupKey,reconcile,endpointDimension};
  S?.register("dimensions","尺寸标注与定位","坐标与尺寸、标注样式、打断圆弧、文字红旗",menu);
})();
