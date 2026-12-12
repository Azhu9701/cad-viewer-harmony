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
    const y = m.mirror ? -p[1] : p[1];
    return [c*p[0]-s*y+m.dx, s*p[0]+c*y+m.dy];
  }
  function align(a,b,scale,angle,mirror=false) {
    const m = {scale,angle,dx:0,dy:0};
    if (mirror) m.mirror=true;
    const q = apply(b,m);
    m.dx = a[0]-q[0]; m.dy = a[1]-q[1]; return m;
  }
  function twoPoints(a,b,c,d,mirror=false) {
    if (!(dist(a,b)>0 && dist(c,d)>0)) throw Error("每张图的两个基准点必须不同");
    return align(a,c,dist(a,b)/dist(c,d),bearing(a,b)-(mirror?-1:1)*bearing(c,d),mirror);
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
      if ((e.layout || "Model") !== layout || e.hidden || layer?.visible === false || layer?.frozen) continue;
      if (!Object.hasOwn(names,e.type) || !e.points?.length) { skipped++; continue; }
      items.push(item({...e, color:e.color || layer?.color || ""}));
    }
    const external=(doc.xrefs || []).filter(ref=>!ref.cached).length;
    const missing=doc.unsupported?.INSERT || 0;
    const omitted=(doc.hatches || []).filter(e=>(e.layout || "Model")===layout).length;
    return {items,layout,unit:doc.unit || "",skipped,warnings:doc.warnings?.length || 0,
      external,missing,omitted,links:doc.xrefs?.length || 0};
  }
  function moved(v,m) {
    const e = {...v.e, points:v.e.points.map(p=>apply(p,m))};
    if (e.r) e.r *= m.scale;
    if (e.type === "arc" || e.type === "ellipse") {
      const turn=e.type==="arc" ? m.angle : 0;
      e.start=turn+(m.mirror ? -v.e.end : v.e.start);
      e.end=turn+(m.mirror ? -v.e.start : v.e.end);
    }
    if (e.type === "text") { e.height=v.size*m.scale;e.rotation=m.angle+(m.mirror ? -v.angle : v.angle); }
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
  function automatic(base,other,tolerance,mirror=false) {
    const A = base.items, B = other.items, t = Math.max(tolerance,1e-8);
    const scale = (units[other.unit] / units[base.unit]) || 1;
    const fallback = {...identity(),scale,...(mirror?{mirror:true}:{})}, probes = sample(B,160), find = index(A,t*2);
    const seen = new Set(); let best = {m:fallback,hits:0,score:-1};
    function test(m) {
      if (!(m.scale>0) || ![m.scale,m.angle,m.dx,m.dy].every(Number.isFinite)) return;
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
      pairs.push([a,b]); test(align(a.origin,b.origin,scale,0,mirror));
      if (a.size && b.size) for (const angle of orientations(a,mirror ? moved(b,{...identity(),mirror:true}) : b,false)) {
        test(align(a.origin,b.origin,a.size/b.size,angle,mirror));
      }
    }
    // Pairs of centres also recover rotation when there are only holes (no directed edges).
    const seeds = sample(pairs,30);
    for (const [a,b] of seeds) for (const [c,d] of seeds) {
      if (dist(a.origin,c.origin)>t && dist(b.origin,d.origin)>t) test(twoPoints(a.origin,c.origin,b.origin,d.origin,mirror));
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
  function blocksOf(items) {
    const blocks=new Map();
    for (const v of items) if (v.e.blockId) {
      if (!blocks.has(v.e.blockId)) blocks.set(v.e.blockId,[]);
      blocks.get(v.e.blockId).push(v);
    }
    return blocks;
  }
  function scopeAllows(v,options) {
    return (!options.layer || options.layer===v.e.layer) && contains(options.area,v.origin) &&
      (!options.onlySelection || options.selection?.has(v.e.id));
  }
  function compatible(a,b,options) {
    return a.kind===b.kind && (!options.sameLayer || a.e.layer===b.e.layer) &&
      a.e.points.length===b.e.points.length && !!a.e.closed===!!b.e.closed &&
      (a.kind!=="text" || a.e.text===b.e.text);
  }
  // Map coincident drawing objects to one location. User tolerance must not merge neighbouring holes.
  function locations(items) {
    const groups=new Map(), keys=new Map();
    for (const v of items) {
      const key=[v.kind,...v.origin.map(n=>Math.round(n*1e8)),Math.round(v.size*1e8)].join("/");
      if (!groups.has(key)) groups.set(key,[]);
      const bucket=groups.get(key), same=bucket.find(other=>sameGeometry(v,other,1e-8));
      if (!same) bucket.push(v);
      keys.set(v,same || v);
    }
    return keys;
  }
  // Pin the seed and match the remaining members one-to-one. An augmenting path can move
  // an earlier ambiguous match to its second candidate instead of reusing a drawing entity.
  function completeGroup(sample,seed,hit,m,t,nearby,available,options) {
    const edges=[];
    for (const src of sample) {
      if (src===seed) continue;
      const expected=moved(src,m), matches=[];
      nearby(expected.kind,expected.origin,v=>{
        if (v===hit || !available(v) || !compatible(src,v,options)) return;
        if (options.blockName && v.e.blockId!==hit.e.blockId) return;
        if (sameGeometry(expected,v,t)) matches.push(v);
      });
      if (!matches.length) return null;
      matches.sort((a,b)=>dist(a.origin,expected.origin)-dist(b.origin,expected.origin));
      edges.push({src,matches});
    }
    edges.sort((a,b)=>a.matches.length-b.matches.length);
    const owners=new Map(), chosen=new Map([[seed,hit]]);
    function assign(edge,seen) {
      for (const v of edge.matches) {
        if (seen.has(v)) continue;
        seen.add(v);
        if (!owners.has(v) || assign(owners.get(v),seen)) {
          owners.set(v,edge);chosen.set(edge.src,v);return true;
        }
      }
      return false;
    }
    for (const edge of edges) if (!assign(edge,new Set())) return null;
    return sample.map(src=>chosen.get(src));
  }
  function occurrence(members,m) {
    let box;for (const v of members) box=union(box,v.box);
    const first=members[0].e, blockId=first.blockId && members.every(v=>v.e.blockId===first.blockId) ? first.blockId : "";
    return {members,m,box,origin:middle(box),blockId,blockName:blockId ? first.block : ""};
  }
  // Search one axis of the bounding square of a variable-radius circle. This keeps
  // a scaled hole pattern from scanning the complete drawing for every possible centre.
  function rangeSearch(candidates) {
    let bounds;for (const v of candidates) bounds=union(bounds,[...v.origin,...v.origin]);
    const axis=bounds && bounds[3]-bounds[1]>bounds[2]-bounds[0] ? 1 : 0;
    const sorted=candidates.sort((a,b)=>a.origin[axis]-b.origin[axis]);
    return (point,radius,visit)=>{
      let lo=0,hi=sorted.length;
      while (lo<hi) {
        const mid=(lo+hi)>>>1;
        if (sorted[mid].origin[axis]<point[axis]-radius) lo=mid+1;else hi=mid;
      }
      for (let i=lo;i<sorted.length;i++) {
        const v=sorted[i];if (v.origin[axis]>point[axis]+radius) break;
        if (Math.abs(v.origin[1-axis]-point[1-axis])<=radius && visit(v)) return;
      }
    };
  }
  function countGroups(items,reference,options={}) {
    const t=tolerance(options.tolerance ?? .01);
    const sample=Array.from(new Set(Array.isArray(reference) ? reference : reference ? [reference] : []));
    const blocks=options.blockName ? blocksOf(items) : null;
    const pool=items.filter(v=>scopeAllows(v,options) && (!blocks || (v.e.block===options.blockName &&
      blocks.get(v.e.blockId)?.length===sample.length)));
    const location=locations(pool), claimed=new Set(), result=[];
    const available=v=>!claimed.has(location.get(v));
    function accept(members,m) {
      for (const v of members) claimed.add(location.get(v));
      result.push(occurrence(members,m));
    }
    if (!sample.length) {
      for (const v of pool) if (available(v)) accept([v],identity());
      return result;
    }
    if (sample.length>pool.length) return result;
    // Prefer a directional, long feature. Its orientation fixes a common transform, even
    // for a pattern with many repeated holes. Centres provide a second anchor if needed.
    const directional=v=>v.size>0 && v.kind!=="circle";
    const rank=v=>directional(v)?2:v.size>0?1:0;
    const seed=sample.reduce((a,b)=>rank(b)>rank(a) || (rank(b)===rank(a) && b.size>a.size) ? b : a);
    const other=sample.reduce((a,b)=>dist(b.origin,seed.origin)>dist(a.origin,seed.origin) ? b : a);
    const separation=dist(other.origin,seed.origin), nearby=index(pool,2*t);
    const range=sample.length>1 && !directional(seed) && !blocks && (options.rotate || options.resize)
      ? rangeSearch(pool.filter(v=>compatible(other,v,options))) : null;
    const mirrors=options.mirror ? [false,true] : [false];
    function find(hit) {
      if (!available(hit) || !compatible(seed,hit,options)) return;
      const scale=options.resize && seed.size>0 ? hit.size/seed.size : 1;
      if (!(scale>0) || Math.abs(seed.size*scale-hit.size)>t && !["line","polyline"].includes(seed.kind)) return;
      function tryPose(m) {
        if (!sameGeometry(moved(seed,m),hit,t)) return false;
        const members=completeGroup(sample,seed,hit,m,t,nearby,available,options);
        if (!members) return false;
        accept(members,m);return true;
      }
      for (const mirror of mirrors) {
        const reflected=mirror ? moved(seed,{...identity(),mirror}) : seed;
        const angles=options.rotate && directional(seed) ? orientations(hit,reflected) : mirror ? [0,Math.PI] : [0];
        for (const angle of angles) if (tryPose(align(hit.origin,seed.origin,scale,angle,mirror))) return;
        if (directional(seed) || !separation || (!options.rotate && (!options.resize || seed.size))) continue;
        const second=v=>{
          if (hit===v || !available(v) || !compatible(other,v,options)) return false;
          if (blocks && v.e.blockId!==hit.e.blockId) return false;
          const length=dist(hit.origin,v.origin);if (!length) return false;
          const s=options.resize && !seed.size ? length/separation : scale;
          if (Math.abs(length-separation*s)>t) return false;
          const angle=bearing(hit.origin,v.origin)-(mirror?-1:1)*bearing(seed.origin,other.origin);
          if (!options.rotate) return angles.some(a=>tryPose(align(hit.origin,seed.origin,s,a,mirror)));
          return tryPose(align(hit.origin,seed.origin,s,angle,mirror));
        };
        if (blocks) blocks.get(hit.e.blockId).some(v=>location.has(v) && second(v));
        else range(hit.origin,options.resize && !seed.size ? Infinity : separation*scale+t,second);
        if (!available(hit)) return;
      }
    }
    // Preserve the editor’s exact IDs when geometry is duplicated at the same coordinates.
    if (sample.every(v=>location.has(v)) && (!blocks || sample.every(v=>v.e.blockId===seed.e.blockId))) {
      accept(sample,identity());
    } else if (location.has(seed)) find(seed);
    for (const v of pool) if (v!==seed) find(v);
    return result;
  }
  function count(items,target,options={}) {
    const groups=countGroups(items,target,options);
    return Array.isArray(target) ? groups : groups.map(g=>g.members[0]);
  }
  function describe(v) {
    if (!v) return "";
    const e = v.e, detail = e.type === "text" ? `「${e.text}」 字高 ${fmt(v.size)} 转角 ${fmt(v.angle/DEG)}°` :
      e.type === "ellipse" ? `长半轴 ${fmt(v.size)} 轴比 ${fmt(e.ratio)}` :
      e.r ? `半径 ${fmt(e.r)}` : v.size ? `长度 ${fmt(v.size)}` : "";
    const range = ["arc","ellipse"].includes(e.type) ? ` ${fmt(e.start/DEG)}° 至 ${fmt(e.end/DEG)}°` : "";
    return `${names[v.kind]} ${detail}${range} · ${e.layer || "0"} · (${xy(v.origin)})`;
  }
  function limitations(doc) {
    if (!doc) return "";
    const warnings=[];
    if (doc.links) warnings.push(`外部参照 ${doc.links} 个，未展开 ${doc.external} 个，仅核对图内已有几何`);
    if (doc.missing) warnings.push(`缺少定义或无法展开的块 ${doc.missing} 个`);
    if (doc.skipped || doc.omitted) warnings.push(`未参与的图片、填充或其他图元 ${doc.skipped+doc.omitted} 个`);
    if (doc.warnings) warnings.push(`解析提示 ${doc.warnings} 项`);
    return warnings.join(" · ");
  }
  function groupLabel(group) {
    if (group.members.length===1 && !group.blockName) return describe(group.members[0]);
    const title=group.blockName ? `块 ${group.blockName}` : "组合";
    return `${title} · ${group.members.length} 个图元 · (${xy(group.origin)})`;
  }
  const angleDegrees=m=>Math.atan2(Math.sin(m.angle),Math.cos(m.angle))/DEG;
  function poseLabel(m) {
    return `${m.mirror ? "镜像 · " : ""}${fmt(angleDegrees(m))}° · ${fmt(m.scale)} 倍`;
  }
  const rowKey=r=>JSON.stringify([r.status,r.a?.e.id,r.b?.e.id]);
  function report(state,rows) {
    const {base,other,m,area,tol,reference,rotate,resize} = state;
    const data = [["二维图纸审阅", other ? "图纸对比" : "图形计数"],["当前图纸",state.name,"布局",base.layout,"单位",base.unit || "未指定"],
      ["容差",tol],area ? ["选区（基准坐标）","左",area[0],"下",area[1],"右",area[2],"上",area[3]] : ["选区（基准坐标）","全部"],
      ["基准参与",base.items.length,"略过图元",base.skipped,"解析提示数",base.warnings]];
    if (other) data.push(["第二张图",state.secondName,"布局",other.layout,"单位",other.unit || "未指定"],
      ["新版参与",other.items.length,"略过图元",other.skipped,"解析提示数",other.warnings],
      ["新版到基准",state.method,"比例",m.scale,"转角（度）",m.angle/DEG,"X 平移",m.dx,"Y 平移",m.dy]);
    else {
      const refs=state.refs || (reference ? [reference] : []);
      data.push(["样本",refs.length ? refs.map(describe).join(" / ") : "全部图元", "整块",state.blockName || "否"],
        ["允许旋转",rotate?"是":"否","允许缩放",resize?"是":"否","允许镜像",state.mirror?"是":"否"],
        ["同层匹配",state.sameLayer?"是":"否","仅编辑器原选区",state.onlySelection?"是":"否"]);
    }
    data.push(["过滤图层",state.layer || "全部可见图层"],["基准范围提示",limitations(base) || "无"]);
    if (other) data.push(["新版范围提示",limitations(other) || "无"],["新版镜像",m.mirror?"是":"否"],
      ["已复核",rows.filter(r=>r.status!=="same" && state.reviewed?.has(rowKey(r))).length]);
    for (const key of other ? ["added","removed","changed","same"] : ["found"]) {
      data.push([labels[key],rows.filter(row=>row.status===key).length]);
    }
    data.push([], ["结果","基准编号","基准图元","新版编号","新版图元（已对齐）","基准坐标点","新版坐标点（已对齐）",
      "基准颜色","新版颜色","块名称","块实例编号","成员数","角度（度）","比例","镜像","复核状态"]);
    const coords = v => v ? v.e.points.map(p=>`(${xy(p)})`).join(" / ") : "";
    for (const row of rows) {
      const {status,a,b,group}=row, members=group?.members || (a ? [a] : []), pose=group?.m;
      data.push([labels[status],members.map(v=>v.e.id).join(" / "),members.map(describe).join(" / "),b?.e.id ?? "",describe(b),
        members.map(coords).join(" | "),coords(b),members.map(v=>v.e.color || "").join(" / "),b?.e.color || "",
        group?.blockName || "",group?.blockId || "",group ? members.length : "",pose ? angleDegrees(pose) : "",
        pose?.scale ?? "",pose ? (pose.mirror?"是":"否") : "",
        !other || status==="same" ? "" : state.reviewed?.has(rowKey(row)) ? "已复核" : "待复核"]);
    }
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
    let split = false, independent = false, reversed = false, dragArea = false, points = null, rect, frame = 0, child = null;
    let view = {c:[0,0],k:1}, secondary, rawViews = [], countShown = 0, picking = null;
    const {base,other} = state, blocks=blocksOf(base.items);
    const getView = i=>points ? rawViews[i] : split && independent && i ? secondary : view;
    const copyView = v=>({c:[...v.c],k:v.k});
    const undo=[], redo=[];
    const snapshot=()=>({...state,reviewed:new Set(state.reviewed)});
    function remember(previous=snapshot()) {
      undo.push(previous);if(undo.length>32)undo.shift();redo.length=0;
    }
    function restore(from,to) {
      if (!from.length) return;
      to.push(snapshot());Object.assign(state,from.pop());
      picking=points=rect=null;dragArea=false;rebuild();fitAll();
    }
    const size = i=>[views[i].canvas.clientWidth,views[i].canvas.clientHeight];
    function fit(items,i=0) {
      let box; for (const v of items) box = union(box,v.box);
      const [w,h] = size(i); if (!box) return {c:[0,0],k:1};
      const d = Math.max(box[2]-box[0],box[3]-box[1]) || 10;
      return {c:middle(box),k:Math.min(w/Math.max(box[2]-box[0],d*.05),h/Math.max(box[3]-box[1],d*.05))*.76 || 1};
    }
    function fitAll() {
      if (points) rawViews = [fit(base.items),fit(other.items,1)];
      else { view=fit([...base.items,...aligned]);secondary=copyView(view); }
      redraw();
    }
    function selectedItems(r) { return r.group?.members || [r.a,r.b].filter(Boolean); }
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
        // The editor and parser retain all members. Only the result layer is filtered.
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
        if (picking) {
          for (const v of picking) draw(v,"focus",false,3);
          return;
        }
        for (const row of visible) {
          if (row.group) { for (const member of row.group.members) draw(member,"found",false,2.4);continue; }
          if (row.status === "same") { draw(i ? row.b : row.a,"found",false,2.4);continue; }
          if (!i && row.a && !replaced?.has(row.a)) draw(row.a,row.status,row.status==="removed" || (row.status==="changed" && !split),2.4);
          if ((!split || i) && row.b) draw(row.b,row.status,false,2.4);
        }
        if (selected) {
          const b = selected.group?.box || union(selected.a?.box,selected.b?.box), pad = 8/camera.k;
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
    const splitButton=action("联动双图",()=>{split=!split;independent=false;updateMode();fitAll();},"split");
    const linkButton=action("独立浏览",()=>{
      independent=!independent;secondary=copyView(view);updateMode();
    },"independent");
    const swap=action("交换位置",()=>{reversed=!reversed;updateMode();},"swap");
    const areaButton=action("框选",()=>{
      if (state.area) { remember();state.area=null; rebuild(); return; }
      dragArea=!dragArea;updateMode();
    },"area");
    const sampleButton=action("取样",()=>{
      if (!picking) { picking=new Set();dragArea=false;updateMode();return; }
      if (!picking.size) { Files.toast("请点选一个或多个图元");return; }
      remember();state.refs=[...picking];state.blockName="";picking=null;rebuild();
    },"sample");
    const settings=action(compareMode ? "对齐与容差" : "识别选项",configure,"settings");
    const cancel=action("取消对齐",()=>{points=picking=null;updateMode();fitAll();},"cancel");
    const initial=action("全部图元",()=>{remember();state.refs=[];state.blockName="";rebuild();},"all");
    const numberButton=action("自动编号",()=>{
      const groups=rows.map(r=>r.group.members.map(v=>v.e.id));
      window.KantuBlocks.numberSelection(groups);
    },"number");
    const undoButton=action("撤销",()=>restore(undo,redo),"undo");
    const redoButton=action("重做",()=>restore(redo,undo),"redo");
    const save=action("导出报告",async()=>{
      const stem=state.name.replace(/[.](dwg|dxf)$/i,"");
      await Files.save(stem+(compareMode ? "-图纸对比.csv" : "-图形计数.csv"),report(state,rows));
    },"report",true);
    head.insertBefore(save,head.lastElementChild);
    toolbar.append(settings,splitButton,linkButton,swap,sampleButton,initial,areaButton,numberButton,cancel,
      action("适配",fitAll,"fit"),action("＋",()=>zoom(1.5),"in"),action("−",()=>zoom(1/1.5),"out"),undoButton,redoButton);
    function updateMode() {
      const busy=!!(points || picking);
      views[1].box.hidden=!(split || points); stage.classList.toggle("kc-split",!!(split||points));
      views[0].box.style.order=split && reversed && !points ? "1" : "0";
      views[0].tag.textContent = points || split ? "基准" : compareMode ? "叠加 · 灰色为原图" : "当前图纸";
      views[1].tag.textContent = points ? "新版原坐标" : independent ? "新版 · 独立" : "新版 · 联动";
      toggle(splitButton,split);toggle(areaButton,dragArea || !!state.area);toggle(sampleButton,!!picking);
      linkButton.hidden=swap.hidden=!split || !!points;toggle(linkButton,independent);toggle(swap,reversed);
      linkButton.textContent=independent ? "恢复联动" : "独立浏览";
      splitButton.textContent=split ? "叠加查看" : "联动双图";
      areaButton.textContent=state.area ? "清除选区" : "框选";
      initial.hidden=compareMode || busy || !state.refs.length; sampleButton.hidden=compareMode;
      sampleButton.textContent=picking ? `完成取样 ${picking.size}` : "取样";
      numberButton.hidden=compareMode || busy || !rows.length || typeof window.KantuBlocks?.numberSelection!=="function";
      splitButton.hidden=!compareMode || busy; settings.hidden=areaButton.hidden=busy;
      undoButton.hidden=busy || !undo.length;redoButton.hidden=busy || !redo.length;
      cancel.textContent=picking ? "取消取样" : "取消对齐";
      cancel.hidden=!busy; save.disabled=busy; side.hidden=busy; body.classList.toggle("kc-calibrating",busy);
      const sample=state.blockName ? `整块 ${state.blockName}` : state.refs.length>1 ? `${state.refs.length} 个图元一组` :
        state.refs.length ? "样本为"+names[state.refs[0].kind] : "按图元统计";
      const label=points ? `依次点选${points.length%2 ? "新版" : "基准"}第 ${1+(points.length>>1)} 个基准点 · 可吸附端点或圆心` :
        dragArea ? "拖出矩形，组合内所有成员参考点均须落在框内" : picking ? "点选多个图元组成样本，再点一次取消选中" :
        compareMode ? `${state.method} · ${state.m.mirror ? "镜像 · " : ""}比例 ${fmt(state.m.scale)} · ${fmt(angleDegrees(state.m))}° · 平移 (${fmt(state.m.dx)}, ${fmt(state.m.dy)})` :
        `${sample} · ${state.rotate ? "可旋转" : "同方向"} · ${state.resize ? "等比缩放" : "同尺寸"}${state.mirror ? " · 可镜像" : ""}`;
      note.textContent=label+(busy || dragArea ? "" : ` · 容差 ${fmt(state.tol)} ${base.unit || "图纸单位"}`);
      redraw();
    }
    function select(row) {
      selected=row;view=fit(selectedItems(row));secondary=copyView(view);detail.replaceChildren();
      const text=row.group ? `${groupLabel(row.group)} · ${poseLabel(row.group.m)}` :
        [row.a&&"原 "+describe(row.a),row.b&&"新 "+describe(row.b)].filter(Boolean).join(" → ");
      const actions=el("div","","kc-actions"), pos=visible.indexOf(row);
      const seek=step=>{
        const index=(pos+step+visible.length)%visible.length;
        while (index>=countShown) appendRows();
        select(visible[index]);
      };
      if (visible.length>1) actions.append(action("上一项",()=>seek(-1),"prev"),action("下一项",()=>seek(1),"next"));
      if (row.a) actions.append(action("回原图定位",()=>{
        const ids=row.group ? row.group.members.map(v=>v.e.id) : [row.a.e.id];
        if (window.KantuDrawing.focus(ids)) UI.closeAll();
      },"focus"));
      if (compareMode && row.status!=="same") {
        const id=rowKey(row), done=state.reviewed.has(id);
        const check=action(done ? "撤回复核" : "标为已复核",()=>{
          remember();if (done) state.reviewed.delete(id);else state.reviewed.add(id);
          refresh();
          if (visible.length) select(visible[Math.min(pos,visible.length-1)]);
        },"review");toggle(check,done);actions.append(check);
      }
      detail.append(el("span",text),actions);
      const old=list.querySelector("[aria-current]");old?.removeAttribute("aria-current");
      const entry=list.children[pos];
      if (entry?.dataset.kc==="item") {
        entry.setAttribute("aria-current","true");
        const r=entry.getBoundingClientRect(), viewport=list.getBoundingClientRect();
        if (r.top<viewport.top || r.bottom>viewport.bottom) list.scrollTop+=r.top-viewport.top;
      }
      redraw();
    }
    function appendRows() {
      list.querySelector("[data-kc=page]")?.remove();
      const stop=Math.min(countShown+60,visible.length);
      while (countShown<stop) {
        const r=visible[countShown++], entry=action("",()=>select(r),"item");
        const reviewed=compareMode && state.reviewed.has(rowKey(r));
        const label=r.group ? groupLabel(r.group) : describe(r.b || r.a);
        entry.dataset.kind=r.status;
        entry.append(el("b",reviewed ? "已复核" : labels[r.status]),el("span",label));
        list.append(entry);
      }
      if (countShown<visible.length) list.append(action(`更多结果 · 已显示 ${countShown} / ${visible.length}`,appendRows,"page"));
    }
    function refresh() {
      summary.replaceChildren();detail.replaceChildren();list.replaceChildren();list.scrollTop=0;countShown=0;selected=null;
      const fits=(r,k)=>k==="diff" ? r.status!=="same" : k==="pending" ? r.status!=="same" && !state.reviewed.has(rowKey(r)) : r.status===k;
      visible=rows.filter(r=>fits(r,filter));
      if (compareMode) for (const k of ["diff","added","removed","changed","same","pending"]) {
        const n=rows.filter(r=>fits(r,k)).length;
        const label=k==="diff" ? "差异" : k==="pending" ? "待复核" : labels[k];
        const control=action(`${label} ${n}`,()=>{filter=k;refresh();},k);
        control.dataset.kind=k;toggle(control,filter===k);summary.append(control);
      } else {
        const unit=state.blockName ? "个块实例" : state.refs.length>1 ? "组" : "个"+(state.refs.length ? names[state.refs[0].kind] : "图元");
        summary.append(el("strong",`共 ${visible.length} ${unit}`));
      }
      if (!visible.length) list.append(el("p",compareMode ? "当前范围内没有此类结果" : "当前范围内没有匹配图元"));
      appendRows();updateMode();
    }
    function rebuild() {
      if (compareMode) {
        aligned=other.items.map(v=>moved(v,state.m));
        rows=compare(base.items,aligned,state.tol).filter(r=>selectedItems(r).some(v=>scopeAllows(v,state)));
      } else {
        const groups=countGroups(base.items,state.refs,{...state,tolerance:state.tol});
        rows=groups.map(group=>({a:group.members[0],status:"found",group}));
      }
      const warnings=[limitations(base),limitations(other)].filter(Boolean).join(" / ");
      const scope=[state.area && "已框选", state.layer && `图层 ${state.layer}`, state.onlySelection && "仅原选区"].filter(Boolean);
      const title=`${state.name} · ${base.layout} ${base.unit}`+(other ? ` ↔ ${state.secondName} · ${other.layout} ${other.unit}` : "");
      info.replaceChildren(el("span",[title,...scope].join(" · ")));
      info.title=[title,...scope,warnings].filter(Boolean).join(" · ");
      if (warnings) info.append(el("small",warnings));
      refresh();
    }
    function auto() {
      const result=automatic(base,other,state.tol,state.mirror);state.m=result.m;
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
      function check(label,checked,key) {
        const wrap=el("label"), input=el("input");input.type="checkbox";input.checked=!!checked;input.dataset.kc=key;
        wrap.append(input,document.createTextNode(label));form.append(wrap);return input;
      }
      function choice(label,key,items,current,unspecified) {
        const wrap=el("label",label,"kc-wide"), select=el("select");select.dataset.kc=key;
        select.add(new Option(unspecified,""));
        for (const item of items) select.add(new Option(item,item));
        select.value=current;wrap.append(select);form.append(wrap);return select;
      }
      const layers=new Set([...base.items,...(other?.items || [])].map(v=>v.e.layer || "0"));
      const layer=choice("图层范围","layer",layers,state.layer,"全部可见图层");
      const mirror=check(compareMode ? "先沿 X 轴镜像新版" : "允许镜像",state.mirror,"mirror");
      const error=el("div","","kc-error");error.setAttribute("role","alert");
      function commit(fn) {
        const before=snapshot();
        try {
          const t=getTol();tolerance(t);state.mirror=mirror.checked;state.layer=layer.value;state.tol=t;
          fn();
          if (compareMode && (before.tol!==state.tol || JSON.stringify(before.m)!==JSON.stringify(state.m))) state.reviewed=new Set();
          remember(before);rebuild();panel.close();fitAll();
        } catch (e) { Object.assign(state,before);error.textContent=e.message; }
      }
      if (!compareMode) {
        const rot=check("允许旋转",state.rotate,"rotate"), scale=check("允许等比缩放",state.resize,"resize");
        const same=check("对应成员须同层",state.sameLayer,"same-layer");
        const selectedOnly=check("仅在编辑器原选区查找",state.onlySelection,"selection");
        selectedOnly.disabled=!state.selection.size;
        const names=new Set([...blocks.values()].map(g=>g[0].e.block).filter(Boolean));
        const block=choice("按块实例识别","block",names,state.blockName,"按样本几何匹配");
        form.append(el("p","多选图元作为一组，需同时匹配。整块模式只匹配同名实例，忽略完全重合的副本。切换图层不会改变样本。"),error,
          action("应用",()=>commit(()=>{
            state.rotate=rot.checked;state.resize=scale.checked;state.sameLayer=same.checked;state.onlySelection=selectedOnly.checked;
            if (block.value && state.blockName!==block.value) state.refs=[...blocks.values()].find(g=>g[0].e.block===block.value);
            state.blockName=block.value;
          }),"apply",true));
        return;
      }
      form.prepend(el("p","将新版等比缩放、逆时针旋转，再平移到基准图。更改对齐或容差会清空复核标记，可撤销。"));
      const scale=number("比例（大于 0）",state.m.scale,"scale"), angle=number("转角（度）",angleDegrees(state.m),"angle");
      const dx=number("X 平移",state.m.dx,"dx"), dy=number("Y 平移",state.m.dy,"dy");
      const applyManual=()=>commit(()=>{
        const m={scale:scale(),angle:angle()*DEG,dx:dx(),dy:dy()};
        if (!(m.scale>0)) throw Error("比例必须大于 0");
        if (state.mirror) m.mirror=true;
        state.m=m;state.method="手动对齐";
      });
      form.append(error,UI.bar(action("应用",applyManual,"apply",true),
        action("自动估算",()=>commit(auto),"auto"),
        action("原坐标",()=>commit(()=>{state.mirror=false;state.m=identity();state.method="原坐标";}),"reset"),
        action("两点对齐",()=>{
          try {
            const t=getTol();tolerance(t);points=[];points.tol=t;points.mirror=mirror.checked;points.layer=layer.value;
            dragArea=false;panel.close();updateMode();fitAll();
          } catch(e) { error.textContent=e.message; }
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
          const m=twoPoints(points[0],points[2],points[1],points[3],points.mirror);
          remember();state.m=m;state.method="两点对齐";state.tol=points.tol;state.layer=points.layer;
          state.mirror=points.mirror;state.reviewed=new Set();
          points=null;rebuild();fitAll();
        } else updateMode();
        return;
      }
      let best=16/camera.k, hit;
      const candidates=picking ? base.items : visible;
      for (const row of candidates) {
        const targets=picking ? [row] : split ? [i ? row.b : row.a] : selectedItems(row);
        for (const v of targets) if (v) {
          const d=distanceTo(v,loc);if (d<best) { best=d;hit=row; }
        }
      }
      if (!hit) { Files.toast("附近没有可选图元，可先放大");return; }
      if (picking) {
        if (picking.has(hit)) picking.delete(hit);else picking.add(hit);
        updateMode();
      } else select(hit);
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
        if (rect) { remember();state.area=rect;rect=null;dragArea=false;rebuild(); }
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
      if (child?.dialog.open) child.close(); else if (points || picking) cancel.click(); else pane.close();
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
    if (!base.items.length) throw Error("当前布局没有可用的二维图元。"+limitations(base));
    const state={base,name:Studio.documentName || "当前图纸",tol:.01,area:null,rotate:false,resize:false,mirror:false,
      refs:[],blockName:"",selection:new Set(),onlySelection:false,layer:"",sameLayer:false,reviewed:new Set()};
    if (compareMode) {
      const file=await Files.pick(["dxf","dwg"]); if (!file) return;
      const copy=await Files.dxf(file); if (!copy) return;
      if (editor.getDocument()!==doc) throw Error("当前图纸已更改，请重新对比");
      const next=window.KantuDxf.parse(copy.bytes);
      state.other=prepare(next,layout);state.secondName=file.name;
      if (!state.other.items.length) throw Error(`第二张图的 ${layout} 布局没有可用的二维图元。`+limitations(state.other));
    } else {
      const ids=state.selection=new Set(editor.getSelection().map(e=>e.id));
      state.refs=base.items.filter(v=>ids.has(v.e.id));
      const first=state.refs[0]?.e;
      if (first?.blockId && first.block && state.refs.every(v=>v.e.blockId===first.blockId)) {
        const members=base.items.filter(v=>v.e.blockId===first.blockId);
        if (state.refs.length===1 || members.length===state.refs.length) { state.refs=members;state.blockName=first.block; }
      }
      if (ids.size && !state.refs.length) throw Error("选中的对象未展开为可计数图元。"+limitations(base));
    }
    review(state);
  }
  window.KantuCompare=Object.freeze({open,back:()=>active?.back(),prepare,compare,count,countGroups,automatic,twoPoints,moved,report});
  Studio.register("compare2d","图纸对比","对齐第二张 DWG 或 DXF，核对改动并导出报告",()=>open(true),"more");
  Studio.register("count2d","图形计数","识别组合和重复块，筛选图层并导出清单",()=>open(false),"more");
})();
