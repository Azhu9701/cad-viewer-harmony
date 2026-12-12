// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const UI = window.KantuUI, Studio = window.KantuStudio, Files = window.KantuFiles;
  const names = {line:"直线", polyline:"多段线", circle:"圆", arc:"圆弧", ellipse:"椭圆", text:"文字", point:"点"};
  const labels = {added:"新增", removed:"删除", changed:"改动", same:"不变", found:"匹配"};
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  const bearing = (a,b) => Math.atan2(b[1]-a[1],b[0]-a[0]);
  const span = e => ((e.end ?? TAU) - (e.start || 0)) % TAU;
  const sweep = e => span(e) > 0 ? span(e) : span(e) + TAU;
  const fmt = n => Math.abs(n)<1e-12 ? "0" : Number(n.toPrecision(14)).toString();
  const xy = p => p.map(fmt).join(", ");
  const middle = b => [(b[0]+b[2])/2, (b[1]+b[3])/2];
  const contains = (b,p) => !b || (p[0]>=b[0] && p[1]>=b[1] && p[0]<=b[2] && p[1]<=b[3]);
  const boxOf = (a,b) => [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];
  const union = (a,b) => a && b ? [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])] : a || b;
  const units = {mm:1, cm:10, dm:100, m:1000, km:1e6, in:25.4, ft:304.8, yd:914.4, mil:.0254, "µm":.001, nm:1e-6};
  const identity = () => ({scale:1, angle:0, dx:0, dy:0});
  function apply(p,m) {
    const c = m.scale*Math.cos(m.angle), s = m.scale*Math.sin(m.angle);
    return [c*p[0]-s*p[1]+m.dx, s*p[0]+c*p[1]+m.dy];
  }
  function align(a,b,scale,angle) {
    const m = {scale,angle,dx:0,dy:0}, q = apply(b,m);
    m.dx = a[0]-q[0]; m.dy = a[1]-q[1]; return m;
  }
  function twoPoints(a,b,c,d) {
    if (!(dist(a,b)>0 && dist(c,d)>0)) throw Error("每张图的两个基准点必须不同");
    return align(a,c,dist(a,b)/dist(c,d),bearing(a,b)-bearing(c,d));
  }
  function curve(e,t) {
    const [c,end] = e.points, x = end ? end[0]-c[0] : e.r, y = end ? end[1]-c[1] : 0;
    const u = Math.cos(t), v = Math.sin(t)*(e.ratio || 1);
    return [c[0]+x*u-y*v,c[1]+y*u+x*v];
  }
  function item(e) {
    const p = e.points, a = p[0], b = p[1], kind = e.type;
    let box = [...a,...a], origin = a, size = 0, angle = 0;
    if (kind === "line" || kind === "polyline") {
      for (let i=1;i<p.length;i++) {
        box = union(box, [...p[i],...p[i]]); size += dist(p[i-1],p[i]);
      }
      if (e.closed) size += dist(a,p[p.length-1]);
      origin = [0,0]; for (const q of p) { origin[0] += q[0]/p.length; origin[1] += q[1]/p.length; }
      if (b) angle = bearing(a,b);
    } else if (kind === "text") {
      size = e.height || 2.5; angle = e.rotation || 0;
      const lines = String(e.text || "").split("\n");
      const w = lines.reduce((n,x)=>Math.max(n,x.replace(/[^\x00-\x7f]/g,"xx").length),1)*size*.63;
      for (const x of [0,w]) for (const y of [size,-(lines.length-1)*size*1.25]) {
        const q = apply([x,y], {scale:1,angle,dx:a[0],dy:a[1]}); box = union(box,[...q,...q]);
      }
    } else if (kind === "circle" || kind === "arc" || kind === "ellipse") {
      size = e.r || dist(a,b); angle = b ? bearing(a,b) : e.start || 0;
      const r = size * Math.max(1,e.ratio || 1); box = [a[0]-r,a[1]-r,a[0]+r,a[1]+r];
    }
    return {e,kind,origin,size,angle,box};
  }
  function prepare(doc,layout="Model") {
    const layers = new Map((doc.layers || []).map(l=>[l.name,l]));
    const items = []; let skipped = 0;
    for (const e of doc.entities) {
      const layer = layers.get(e.layer);
      if ((e.layout || "Model") !== layout || e.hidden || layer?.visible === false) continue;
      if (!Object.hasOwn(names,e.type) || !e.points?.length) { skipped++; continue; }
      items.push(item({...e, color:e.color || layer?.color || ""}));
    }
    return {items,layout,unit:doc.unit || "",skipped,warnings:doc.warnings?.length || 0};
  }
  function moved(v,m) {
    const e = {...v.e, points:v.e.points.map(p=>apply(p,m))};
    if (e.r) e.r *= m.scale;
    if (e.type === "arc") { e.start += m.angle; e.end += m.angle; }
    if (e.type === "text") { e.height = v.size*m.scale; e.rotation = v.angle+m.angle; }
    return item(e);
  }
  function samePath(a,b,t) {
    const p = a.points, q = b.points, n = p.length;
    if (n !== q.length || !!a.closed !== !!b.closed) return false;
    const match = (j,step) => {
      for (let i=0;i<n;i++) if (dist(p[i],q[(j+step*i+n)%n])>t) return false;
      return true;
    };
    if (match(0,1) || match(n-1,-1)) return true;
    if (a.closed) for (let j=0;j<n;j++) if (dist(p[0],q[j])<=t && (match(j,1) || match(j,-1))) return true;
    return false;
  }
  function sameGeometry(a,b,t) {
    if (a.kind !== b.kind) return false;
    const e = a.e, f = b.e;
    if (a.kind === "line" || a.kind === "polyline") return samePath(e,f,t);
    if (dist(a.origin,b.origin)>t || Math.abs(a.size-b.size)>t) return false;
    if (a.kind === "text") return e.text === f.text && 2*a.size*Math.abs(Math.sin((a.angle-b.angle)/2))<=t;
    if (a.kind === "arc" || a.kind === "ellipse") {
      if (Math.abs(sweep(e)-sweep(f))*a.size>t) return false;
      if (a.kind === "ellipse" && Math.abs(e.ratio-f.ratio)*a.size>t) return false;
      if (sweep(e) === TAU && sweep(f) === TAU) return a.kind === "arc" || Math.abs(Math.sin(a.angle-b.angle))*a.size<=t;
      for (const u of [0,.5,1]) if (dist(curve(e,e.start+u*sweep(e)),curve(f,f.start+u*sweep(f)))>t) return false;
    }
    return true;
  }
  const sameStyle = (a,b) => a.e.layer === b.e.layer && a.e.color === b.e.color;
  // Small grid buckets make the normal, mostly unchanged case linear in the drawing size.
  function index(items,t) {
    const cells = new Map(), cell = p => p.map(x=>Math.floor(x/t));
    for (const v of items) {
      const k = v.kind + cell(v.origin);
      if (!cells.has(k)) cells.set(k,[]);
      cells.get(k).push(v);
    }
    return (kind,p,visit) => {
      const [x,y] = cell(p);
      for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
        const group = cells.get(kind + [x+i,y+j]);
        if (group) for (const v of group) if (visit(v)) return;
      }
    };
  }
  function sample(items,n) {
    return items.length <= n ? items : Array.from({length:n},(_,i)=>items[Math.floor(i*items.length/n)]);
  }
  function orientations(a,b,all=true) {
    if (a.kind === "circle" || a.kind === "point") return [0];
    const theta = a.angle - b.angle;
    if (a.kind === "line" || a.kind === "ellipse") return [theta,theta+Math.PI];
    if (a.kind === "polyline" && b.e.points.length>1) {
      const p = b.e.points, angles = [theta, a.angle-bearing(p[p.length-1],p[p.length-2])];
      if (all && b.e.closed) for (let i=0;i<p.length;i++) {
        const dir = bearing(p[i],p[(i+1)%p.length]); angles.push(a.angle-dir,a.angle-dir+Math.PI);
      }
      return angles;
    }
    return [theta];
  }
  function automatic(base,other,tolerance) {
    const A = base.items, B = other.items, t = Math.max(tolerance,1e-8);
    const scale = (units[other.unit] / units[base.unit]) || 1;
    const fallback = {...identity(),scale}, probes = sample(B,160), find = index(A,t*2);
    const seen = new Set(); let best = {m:fallback,hits:0,score:-1};
    function test(m) {
      if (!(m.scale>0) || !Object.values(m).every(Number.isFinite)) return;
      const key = [m.scale,Math.cos(m.angle),Math.sin(m.angle),m.dx,m.dy].map(v=>v.toPrecision(12)).join();
      if (seen.has(key)) return;
      seen.add(key); const used = new Set(); let exact = 0;
      for (const b of probes) {
        const p = apply(b.origin,m);
        find(b.kind,p,a=>{
          if (used.has(a) || dist(a.origin,p)>t) return false;
          used.add(a);
          if (Math.abs(a.size-b.size*m.scale)<=t && (b.e.points.length>256 || sameGeometry(a,moved(b,m),t))) exact++;
          return true;
        });
      }
      const score = used.size + exact;
      if (score > best.score) best = {m,hits:used.size,score};
    }
    test(fallback);
    const first = sample(A,14), second = sample(B,14), pairs = [];
    for (const a of first) for (const b of second) if (a.kind === b.kind) {
      pairs.push([a,b]); test(align(a.origin,b.origin,scale,0));
      if (a.size && b.size) for (const angle of orientations(a,b,false)) {
        test(align(a.origin,b.origin,a.size/b.size,angle));
      }
    }
    // Pairs of centres also recover rotation when there are only holes (no directed edges).
    const seeds = sample(pairs,30);
    for (const [a,b] of seeds) for (const [c,d] of seeds) {
      if (dist(a.origin,c.origin)>t && dist(b.origin,d.origin)>t) test(twoPoints(a.origin,c.origin,b.origin,d.origin));
    }
    // A transform constructed from two arbitrary points always fits its own two anchors.
    // Require additional geometric support before replacing the original coordinate system.
    const supported = best.hits >= 2 && best.score >= Math.max(3,Math.ceil(probes.length*.2));
    return {m:supported ? best.m : fallback, hits:best.hits, probes:probes.length, supported};
  }
  function tolerance(value) {
    if (!Number.isFinite(value) || value < 0) throw Error("容差必须是非负数");
    return Math.max(1e-9,value);
  }
  function compare(A,B,value) {
    const t = tolerance(value), nearby = index(A,2*t), free = new Set(A), matched = new Map();
    function pair(a,b,status) { matched.set(b,{a,b,status}); free.delete(a); }
    for (const b of B) {
      nearby(b.kind,b.origin,a=>{
        if (!free.has(a) || !sameStyle(a,b) || !sameGeometry(a,b,t)) return false;
        pair(a,b,"same"); return true;
      });
    }
    // Attribute edits, dimensional changes at a fixed origin and lines with one fixed end.
    const endPoints = [];
    for (const a of free) if (a.kind === "line") {
      for (const origin of a.e.points) endPoints.push({kind:a.kind,origin,a});
    }
    const ends = index(endPoints,t);
    for (const b of B) if (!matched.has(b)) {
      let choice, score = Infinity;
      function consider(a,d) {
        if (!free.has(a) || d>t) return;
        const value = d + Math.abs(a.size-b.size) + (sameStyle(a,b) ? 0 : t);
        if (value<score) { choice = a; score = value; }
      }
      nearby(b.kind,b.origin,a=>consider(a,dist(a.origin,b.origin)));
      if (b.kind === "line") for (const p of b.e.points) {
        ends("line",p,v=>consider(v.a,dist(p,v.origin)));
      }
      if (choice) pair(choice,b,"changed");
    }
    const rows = B.map(b=>matched.get(b) || {b,status:"added"});
    for (const a of free) rows.push({a,status:"removed"});
    return rows;
  }
  function sameShape(a,b,t,rotate,resize) {
    if (a.kind !== b.kind || !!a.e.closed !== !!b.e.closed || a.e.points.length !== b.e.points.length) return false;
    if (a.kind === "text" && a.e.text !== b.e.text) return false;
    const scale = resize && b.size && a.size ? a.size/b.size : 1;
    if (a.kind === "circle") return Math.abs(a.size-b.size*scale)<=t;
    const angles = rotate ? orientations(a,b) : [0];
    for (const angle of angles) {
      const m = align(a.origin,b.origin,scale,angle);
      if (sameGeometry(a,moved(b,m),t)) return true;
    }
    return false;
  }
  function count(items,target,options={}) {
    const t = tolerance(options.tolerance ?? .01);
    return items.filter(e=>contains(options.area,e.origin) && (!target || sameShape(target,e,t,options.rotate,options.resize)));
  }
  function describe(v) {
    if (!v) return "";
    const e = v.e, detail = e.type === "text" ? `「${e.text}」 字高 ${fmt(v.size)} 转角 ${fmt(v.angle/DEG)}°` :
      e.type === "ellipse" ? `长半轴 ${fmt(v.size)} 轴比 ${fmt(e.ratio)}` :
      e.r ? `半径 ${fmt(e.r)}` : v.size ? `长度 ${fmt(v.size)}` : "";
    const range = ["arc","ellipse"].includes(e.type) ? ` ${fmt(e.start/DEG)}° 至 ${fmt(e.end/DEG)}°` : "";
    return `${names[v.kind]} ${detail}${range} · ${e.layer || "0"} · (${xy(v.origin)})`;
  }
  function report(state,rows) {
    const {base,other,m,area,tol,reference,rotate,resize} = state;
    const data = [["二维图纸审阅", other ? "图纸对比" : "图形计数"],["当前图纸",state.name,"布局",base.layout,"单位",base.unit || "未指定"],
      ["容差",tol],area ? ["选区（基准坐标）","左",area[0],"下",area[1],"右",area[2],"上",area[3]] : ["选区（基准坐标）","全部"],
      ["基准参与",base.items.length,"略过图元",base.skipped,"解析提示数",base.warnings]];
    if (other) data.push(["第二张图",state.secondName,"布局",other.layout,"单位",other.unit || "未指定"],
      ["新版参与",other.items.length,"略过图元",other.skipped,"解析提示数",other.warnings],
      ["新版到基准",state.method,"比例",m.scale,"转角（度）",m.angle/DEG,"X 平移",m.dx,"Y 平移",m.dy]);
    else data.push(["样本",reference ? describe(reference) : "全部图元","允许旋转",rotate?"是":"否","允许缩放",resize?"是":"否"]);
    for (const key of other ? ["added","removed","changed","same"] : ["found"]) {
      data.push([labels[key],rows.filter(row=>row.status===key).length]);
    }
    data.push([], ["结果","基准编号","基准图元","新版编号","新版图元（已对齐）","基准坐标点","新版坐标点（已对齐）","基准颜色","新版颜色"]);
    const coords = v => v ? v.e.points.map(p=>`(${xy(p)})`).join(" / ") : "";
    for (const {status,a,b} of rows) data.push([labels[status],a?.e.id ?? "",describe(a),b?.e.id ?? "",describe(b),
      coords(a),coords(b),a?.e.color || "",b?.e.color || ""]);
    function csv(value) {
      if (typeof value === "number") return fmt(value);
      const text = String(value).replaceAll('"','""');
      return `"${/^\s*[=+@-]/.test(text) ? "'" : ""}${text}"`;
    }
    return "\ufeff" + data.map(row=>row.map(csv).join(",")).join("\r\n");
  }
  function distanceTo(v,p) {
    const e = v.e;
    if (v.kind === "point" || v.kind === "text") return contains(v.box,p) ? 0 : dist(v.origin,p);
    if (v.kind === "circle") return Math.min(dist(v.origin,p),Math.abs(dist(v.origin,p)-v.size));
    const points = v.kind === "arc" || v.kind === "ellipse" ?
      Array.from({length:65},(_,i)=>curve(e,e.start+i*sweep(e)/64)) : e.points;
    let best = Infinity;
    for (let i=1;i<points.length+(e.closed?1:0);i++) {
      const a = points[i-1], b = points[i%points.length], x = b[0]-a[0], y = b[1]-a[1];
      const k = Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y || 1)));
      best = Math.min(best,dist(p,[a[0]+x*k,a[1]+y*k]));
    }
    return best;
  }
  const axis = (p,view,w,h) => [w/2+(p[0]-view.c[0])*view.k, h/2-(p[1]-view.c[1])*view.k];
  const world = (p,view,w,h) => [(p[0]-w/2)/view.k+view.c[0], (h/2-p[1])/view.k+view.c[1]];
  function paint(ctx,v,project,k,color,dash=false,width=1.6) {
    const {e,kind} = v, p = e.points, [x,y] = project(p[0]);
    ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash ? [6,4] : []);
    ctx.beginPath();
    if (kind === "text") {
      const h = Math.max(3,v.size*k); ctx.save();ctx.translate(x,y);ctx.rotate(-v.angle);
      ctx.font = `${h}px sans-serif`;
      String(e.text || "").split("\n").forEach((s,i)=>ctx.fillText(s,0,i*h*1.25)); ctx.restore(); return;
    }
    if (kind === "circle" || kind === "arc" || kind === "ellipse") {
      const r = v.size*k, a = e.start || 0;
      ctx.ellipse(x,y,r,r*(e.ratio || 1),kind==="ellipse" ? -v.angle : 0,-a,-a-sweep(e),true);
    } else if (kind === "point") { ctx.arc(x,y,3.5,0,TAU); ctx.fill(); }
    else { ctx.moveTo(x,y); for (let i=1;i<p.length;i++) ctx.lineTo(...project(p[i])); if(e.closed) ctx.closePath(); }
    ctx.stroke();
  }
  let active = null;
  function review(state) {
    const {el,button,sheet} = UI, compareMode = !!state.other;
    const pane = sheet(compareMode ? "图纸对比" : "图形计数"), {dialog,body,head} = pane;
    dialog.classList.add("kc-compare");head.setAttribute("data-engineering-slot","");
    const toolbar = el("nav","","kc-controls"), stage = el("section","","kc-stage"), side = el("section","","kc-side");
    const note = el("div","","kc-note"), summary = el("div","","kc-summary"), list = el("div","","kc-list");
    note.setAttribute("role","status"); summary.setAttribute("aria-label","筛选结果");
    const views = [0,1].map(i=>{
      const box = el("div","","kc-view"), tag = el("span","","kc-tag"), canvas = el("canvas");
      canvas.tabIndex = 0; canvas.setAttribute("aria-label",i ? "新版图纸" : "基准图纸");
      box.append(canvas,tag); stage.append(box); return {box,canvas,tag};
    });
    const detail = el("div","","kc-detail"), info = el("div","","kc-files");
    side.append(summary,detail,list); body.append(info,toolbar,stage,note,side);
    let rows = [], visible = [], aligned = [], filter = compareMode ? "diff" : "found", selected;
    let split = false, dragArea = false, selecting = false, points = null, rect, frame = 0, child = null;
    let view = {c:[0,0],k:1}, rawViews = [], countShown = 0;
    const {base,other} = state;
    const getView = i=>points ? rawViews[i] : view;
    const size = i=>[views[i].canvas.clientWidth,views[i].canvas.clientHeight];
    function fit(items,i=0) {
      let box; for (const v of items) box = union(box,v.box);
      const [w,h] = size(i); if (!box) return {c:[0,0],k:1};
      const d = Math.max(box[2]-box[0],box[3]-box[1]) || 10;
      return {c:middle(box),k:Math.min(w/Math.max(box[2]-box[0],d*.05),h/Math.max(box[3]-box[1],d*.05))*.76 || 1};
    }
    function fitAll() {
      if (points) rawViews = [fit(base.items),fit(other.items,1)];
      else view = fit([...base.items,...aligned]);
      redraw();
    }
    function selectedItems(r) { return [r.a,r.b].filter(Boolean); }
    function render() {
      frame = 0; const style = getComputedStyle(dialog), color = key=>style.getPropertyValue("--kc-"+key).trim();
      const palette = Object.fromEntries(["same","added","removed","changed","found","focus"].map(k=>[k,color(k)]));
      views.forEach(({canvas,box},i)=>{
        if (box.hidden) return;
        const [w,h] = size(i), dpr = Math.min(2,window.devicePixelRatio || 1); if (!w || !h) return;
        const W = Math.round(w*dpr), H = Math.round(h*dpr);
        if (canvas.width!==W) canvas.width = W; if (canvas.height!==H) canvas.height = H;
        const ctx = canvas.getContext("2d"), camera = getView(i);
        ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h);
        const project = p=>axis(p,camera,w,h);
        const draw = (v,key,dash=false,width=1.6)=>{
          if (!v) return;
          const a = project(v.box), b = project(v.box.slice(2));
          if (a[0]>w+8 || b[0]<-8 || a[1]<-8 || b[1]>h+8) return;
          paint(ctx,v,project,camera.k,palette[key],dash,width);
        };
        const source = i ? (points ? other.items : aligned) : base.items;
        // Coincident revisions of text are illegible when overprinted. The detail row and split view show both.
        const replaced = !points && !split && compareMode ? new Set(visible.filter(r=>r.status==="changed" && r.a.kind==="text").map(r=>r.a)) : null;
        for (const v of source) if (!replaced?.has(v)) draw(v,"same");
        function outline(area) {
          const a = project(area), b = project(area.slice(2));
          ctx.strokeStyle = palette.focus; ctx.lineWidth = 2; ctx.setLineDash([5,3]);
          ctx.strokeRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);
        }
        if (points) {
          for (let j=i;j<points.length;j+=2) {
            const [x,y] = project(points[j]); ctx.fillStyle = palette.focus; ctx.beginPath();ctx.arc(x,y,5,0,TAU);ctx.fill();
            ctx.font="bold 15px sans-serif";ctx.fillText(String(1+(j>>1)),x+7,y-7);
          }
          return;
        }
        for (const row of visible) {
          if (row.status === "same") { draw(i ? row.b : row.a,"found",false,2.4);continue; }
          if (!i && row.a && !replaced?.has(row.a)) draw(row.a,row.status,row.status==="removed" || (row.status==="changed" && !split),2.4);
          if ((!split || i) && row.b) draw(row.b,row.status,false,2.4);
        }
        if (selected) {
          const b = union(selected.a?.box,selected.b?.box), pad = 8/camera.k;
          outline([b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad]);
        }
        if (rect || state.area) outline(rect || state.area);
      });
    }
    function redraw() { if (!frame && dialog.open) frame = requestAnimationFrame(render); }
    function zoom(factor,i=0,p) {
      const camera=getView(i), [w,h]=size(i); p ||= [w/2,h/2];
      const before=world(p,camera,w,h); camera.k=Math.min(1e12,Math.max(1e-12,camera.k*factor));
      const after=world(p,camera,w,h); camera.c=camera.c.map((c,j)=>c+before[j]-after[j]); redraw();
    }
    function action(text,fn,key,primary=false) {
      const control=button(text,fn,primary); control.dataset.kc=key; return control;
    }
    const toggle = (b,flag)=>b.setAttribute("aria-pressed",String(flag));
    const splitButton=action("联动双图",()=>{split=!split; updateMode();fitAll();},"split");
    const areaButton=action("框选",()=>{
      if (state.area) { state.area=null; rebuild(); return; }
      selecting=false;dragArea=!dragArea;updateMode();
    },"area");
    const sampleButton=action("取样",()=>{selecting=!selecting;dragArea=false;updateMode();},"sample");
    const settings=action(compareMode ? "对齐与容差" : "识别选项",configure,"settings");
    const cancel=action("取消对齐",()=>{points=null;updateMode();fitAll();},"cancel");
    const initial=action("全部图元",()=>{state.reference=null;selecting=false;rebuild();},"all");
    const save=action("导出报告",async()=>{
      const stem=state.name.replace(/[.](dwg|dxf)$/i,"");
      await Files.save(stem+(compareMode ? "-图纸对比.csv" : "-图形计数.csv"),report(state,rows));
    },"report",true);
    head.insertBefore(save,head.lastElementChild);
    toolbar.append(settings,splitButton,sampleButton,initial,areaButton,cancel,
      action("适配",fitAll,"fit"),action("＋",()=>zoom(1.5),"in"),action("−",()=>zoom(1/1.5),"out"));
    function updateMode() {
      views[1].box.hidden=!(split || points); stage.classList.toggle("kc-split",!!(split||points));
      views[0].tag.textContent = points || split ? "基准" : compareMode ? "叠加 · 灰色为原图" : "当前图纸";
      views[1].tag.textContent = points ? "新版原坐标" : "新版 · 联动";
      toggle(splitButton,split);toggle(areaButton,dragArea || !!state.area);toggle(sampleButton,selecting);
      areaButton.textContent=state.area ? "清除选区" : "框选";
      initial.hidden=compareMode || !state.reference; sampleButton.hidden=compareMode;
      splitButton.hidden=!compareMode || !!points; settings.hidden=areaButton.hidden=!!points;
      cancel.hidden=!points; save.disabled=!!points; side.hidden=!!points; body.classList.toggle("kc-calibrating",!!points);
      const label=points ? `依次点选${points.length%2 ? "新版" : "基准"}第 ${1+(points.length>>1)} 个基准点 · 可吸附端点或圆心` :
        dragArea ? "拖出矩形，按图元参考点筛选" : selecting ? "点选一个图元作为样本" :
        compareMode ? `${state.method} · 比例 ${fmt(state.m.scale)} · ${fmt(state.m.angle/DEG)}° · 平移 (${fmt(state.m.dx)}, ${fmt(state.m.dy)})` :
        `${state.reference ? "样本为"+names[state.reference.kind] : "按图元统计"} · ${state.rotate ? "可旋转" : "同方向"} · ${state.resize ? "等比缩放" : "同尺寸"}`;
      note.textContent=label+(points || dragArea || selecting ? "" : ` · 容差 ${fmt(state.tol)} ${base.unit || "图纸单位"}`);
      redraw();
    }
    function select(row) {
      selected=row; view=fit(selectedItems(row)); detail.replaceChildren();
      const text=el("span",[row.a&&"原 "+describe(row.a),row.b&&"新 "+describe(row.b)].filter(Boolean).join(" → "));
      detail.append(text);
      if (row.a) detail.append(action("回原图定位",()=>{
        if (window.KantuDrawing.focus(row.a.e.id)) UI.closeAll();
      },"focus"));
      redraw();
    }
    function appendRows() {
      list.querySelector("[data-kc=page]")?.remove();
      const stop=Math.min(countShown+60,visible.length);
      while (countShown<stop) {
        const r=visible[countShown++], entry=action("",()=>select(r),"item");
        entry.dataset.kind=r.status; entry.append(el("b",labels[r.status]),el("span",describe(r.b || r.a)));
        list.append(entry);
      }
      if (countShown<visible.length) list.append(action(`更多结果 · 已显示 ${countShown} / ${visible.length}`,appendRows,"page"));
    }
    function refresh() {
      summary.replaceChildren();detail.replaceChildren();list.replaceChildren();list.scrollTop=0;countShown=0;selected=null;
      const fits=(r,k)=>k==="diff" ? r.status!=="same" : r.status===k;
      visible=rows.filter(r=>fits(r,filter));
      if (compareMode) for (const k of ["diff","added","removed","changed","same"]) {
        const n=rows.filter(r=>fits(r,k)).length;
        const control=action(`${k==="diff" ? "差异" : labels[k]} ${n}`,()=>{filter=k;refresh();},k);
        control.dataset.kind=k;toggle(control,filter===k);summary.append(control);
      } else summary.append(el("strong",`共 ${visible.length} 个${state.reference ? names[state.reference.kind] : "图元"}`));
      if (!visible.length) list.append(el("p",compareMode ? "当前范围内没有此类结果" : "当前范围内没有匹配图元"));
      appendRows();updateMode();
    }
    function rebuild() {
      if (compareMode) {
        aligned=other.items.map(v=>moved(v,state.m));
        rows=compare(base.items,aligned,state.tol).filter(r=>selectedItems(r).some(v=>contains(state.area,v.origin)));
      } else rows=count(base.items,state.reference,{...state,tolerance:state.tol}).map(a=>({a,status:"found"}));
      const warnings=base.skipped+base.warnings+(other ? other.skipped+other.warnings : 0);
      info.textContent=`${state.name} · ${base.layout} ${base.unit}` + (other ? ` ↔ ${state.secondName} · ${other.layout} ${other.unit}` : "") +
        (warnings ? ` · ${warnings} 项解析提示或跳过的图元` : "") + (state.area ? " · 已限定选区" : "");
      refresh();
    }
    function auto() {
      const result=automatic(base,other,state.tol);state.m=result.m;
      state.method=result.supported ? `自动对齐 ${result.hits}/${result.probes}` : "基准不足 · 按原点与单位";
    }
    function configure() {
      const panel=child=UI.sheet(compareMode ? "对齐与容差" : "图形识别选项");
      panel.dialog.classList.add("kc-options");
      const form=panel.body; panel.dialog.addEventListener("close",()=>{if(child===panel) child=null;});
      function number(title,value,key) {
        const field=UI.field(form,title,String(value),"number");field.step="any";field.dataset.kc=key;
        return ()=>{ const n=field.valueAsNumber; if (!Number.isFinite(n)) throw Error(`请填写有效的${title}`);return n; };
      }
      const getTol=number(`容差（${base.unit || "基准图纸单位"}）`,state.tol,"tol");
      const commit=fn=>{
        const t=getTol();tolerance(t);fn(t);panel.close();rebuild();fitAll();
      };
      if (!compareMode) {
        const check=(label,checked,key)=>{
          const wrap=el("label"), input=el("input");input.type="checkbox";input.checked=checked;input.dataset.kc=key;
          wrap.append(input,document.createTextNode(label));form.append(wrap);return input;
        };
        const rot=check("允许旋转",state.rotate,"rotate"), scale=check("允许等比缩放",state.resize,"resize");
        form.append(el("p","取单个图元作为样本。多选时采用第一个，忽略图层、颜色和端点顺序。文字需同内容。"),
          action("应用",()=>commit(t=>{state.tol=t;state.rotate=rot.checked;state.resize=scale.checked;}),"apply",true));
        return;
      }
      form.prepend(el("p","将新版坐标等比缩放，绕原点逆时针旋转，再平移到基准坐标。自动对齐为估计值，请复核。"));
      const scale=number("比例（大于 0）",state.m.scale,"scale"), angle=number("转角（度）",state.m.angle/DEG,"angle");
      const dx=number("X 平移",state.m.dx,"dx"), dy=number("Y 平移",state.m.dy,"dy");
      const error=el("div","","kc-error");error.setAttribute("role","alert");
      const applyManual=()=>{
        try { commit(t=>{
          const m={scale:scale(),angle:angle()*DEG,dx:dx(),dy:dy()};
          if (!(m.scale>0)) throw Error("比例必须大于 0");
          state.m=m;state.tol=t;state.method="手动对齐";
        }); } catch(e) { error.textContent=e.message; }
      };
      form.append(error,UI.bar(action("应用",applyManual,"apply",true),
        action("自动估算",()=>commit(t=>{state.tol=t;auto();}),"auto"),
        action("原坐标",()=>commit(t=>{state.tol=t;state.m=identity();state.method="原坐标";}),"reset"),
        action("两点对齐",()=>{
          const t=getTol(); tolerance(t);panel.close();points=[];points.tol=t;dragArea=false;updateMode();fitAll();
        },"points")));
    }
    function tap(i,p) {
      const camera=getView(i), loc=world(p,camera,...size(i));
      if (points) {
        if (i!==points.length%2) { Files.toast(i ? "请先在基准图上选点" : "请在新版图上选对应点");return; }
        let best=16/camera.k, hit=loc;
        for (const v of (i ? other : base).items) for (const q of v.e.points) {
          const d=dist(q,loc); if (d<best) { hit=q; best=d; }
        }
        if (points.length>=2 && dist(points[points.length-2],hit)<1e-10) { Files.toast("请选另一个基准点");return; }
        points.push(hit);
        if (points.length===4) {
          state.m=twoPoints(points[0],points[2],points[1],points[3]);state.method="两点对齐";state.tol=points.tol;
          points=null;rebuild();fitAll();
        } else updateMode();
        return;
      }
      let best=16/camera.k, hit;
      const candidates=selecting ? base.items : visible;
      for (const row of candidates) {
        const targets=selecting ? [row] : split ? [i ? row.b : row.a] : selectedItems(row);
        for (const v of targets) if (v) {
          const d=distanceTo(v,loc);if (d<best) { best=d;hit=row; }
        }
      }
      if (!hit) { Files.toast("附近没有可选图元，可先放大");return; }
      if (selecting) { state.reference=hit;selecting=false;rebuild(); } else select(hit);
    }
    function gestures(canvas,i) {
      const touches=new Map();let start,down,previous,pinch,dragged;
      const pos=ev=>{ const r=canvas.getBoundingClientRect();return [ev.clientX-r.left,ev.clientY-r.top]; };
      const midpoint=([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
      canvas.onpointerdown=ev=>{
        if (ev.button!==0 || touches.size>=2) return;
        canvas.setPointerCapture(ev.pointerId);touches.set(ev.pointerId,pos(ev));
        if (touches.size===1) {
          previous=start=pos(ev);down=world(start,getView(i),...size(i));dragged=false;
        } else {
          const pair=[...touches.values()];pinch=dist(...pair);previous=midpoint(pair);dragged=true;rect=null;
        }
      };
      canvas.onpointermove=ev=>{
        if (!touches.has(ev.pointerId)) return;
        const current=pos(ev);touches.set(ev.pointerId,current);
        if (!dragged && dist(start,current)<4) return;
        dragged=true; const camera=getView(i); let target=current;
        if (touches.size===2) {
          const pair=[...touches.values()], length=dist(...pair);target=midpoint(pair);
          if (pinch>0 && length>0) zoom(length/pinch,i,previous);pinch=length;
        } else if (dragArea) { rect=boxOf(down,world(current,camera,...size(i)));redraw();return; }
        camera.c[0]-=(target[0]-previous[0])/camera.k;camera.c[1]+=(target[1]-previous[1])/camera.k;
        previous=target;redraw();
      };
      canvas.onpointerup=ev=>{
        if (!touches.delete(ev.pointerId)) return;
        if (touches.size) { previous=[...touches.values()][0];down=world(previous,getView(i),...size(i));return; }
        if (rect) { state.area=rect;rect=null;dragArea=false;rebuild(); }
        else if (!dragged && !dragArea) tap(i,pos(ev));
      };
      canvas.onpointercancel=()=>{touches.clear();rect=null;redraw();};
      canvas.addEventListener("wheel",ev=>{ev.preventDefault();zoom(Math.exp(-ev.deltaY*.0015),i,pos(ev));},{passive:false});
      canvas.onkeydown=ev=>{
        const step=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]})[ev.key];
        if (step) { const camera=getView(i);camera.c=camera.c.map((x,j)=>x+step[j]*40/camera.k);redraw(); }
        else if (["+","=","-"].includes(ev.key)) zoom(ev.key==="-" ? .75 : 1.333,i);
        else if (ev.key==="Home") fitAll(); else return;ev.preventDefault();
      };
    }
    views.forEach((v,i)=>gestures(v.canvas,i));
    if (compareMode) auto();
    rebuild();fitAll();
    const observer=new ResizeObserver(redraw);observer.observe(stage);
    const theme=matchMedia("(prefers-color-scheme: dark)");theme.addEventListener("change",redraw);
    active={dialog,back(){
      if (child?.dialog.open) child.close(); else if (points) cancel.click(); else pane.close();
    }};
    dialog.addEventListener("close",()=>{
      observer.disconnect();theme.removeEventListener("change",redraw);cancelAnimationFrame(frame);
      if (active?.dialog===dialog) active=null;
    },{once:true});
  }
  async function open(compareMode=true) {
    const editor=window.KantuDrawing, doc=editor?.getDocument();
    if (!doc) throw Error("请先打开图纸");
    const layout=editor.getView()?.layout || "Model", base=prepare(doc,layout);
    if (!base.items.length) throw Error("当前布局没有可用的二维图元");
    const state={base,name:Studio.documentName || "当前图纸",tol:.01,area:null,rotate:false,resize:false};
    if (compareMode) {
      const file=await Files.pick(["dxf","dwg"]); if (!file) return;
      const copy=await Files.dxf(file); if (!copy) return;
      if (editor.getDocument()!==doc) throw Error("当前图纸已更改，请重新对比");
      const next=window.KantuDxf.parse(copy.bytes);
      state.other=prepare(next,layout);state.secondName=file.name;
      if (!state.other.items.length) throw Error(`第二张图的 ${layout} 布局没有可用的二维图元`);
    } else {
      const selection=editor.getSelection(), first=selection[0];
      state.reference=first && base.items.find(v=>v.e.id===first.id);
      if (selection.length>1) Files.toast("已取第一个选中图元作为计数样本");
    }
    review(state);
  }
  window.KantuCompare=Object.freeze({open,back:()=>active?.back(),prepare,compare,count,automatic,twoPoints,moved,report});
  Studio.register("compare2d","图纸对比","对齐第二张 DWG 或 DXF，核对改动并导出报告",()=>open(true),"more");
  Studio.register("count2d","图形计数","选择样本或框选区域，识别同形图元并定位",()=>open(false),"more");
})();
