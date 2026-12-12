// Work in assembled millimetres. The viewer alone owns ray casting and display transforms.
(() => {
  "use strict";
  const axes = [0, 1, 2];
  const labels = { edge:"边长", face:"平面面积", center:"圆心", diameter:"孔径", centerDistance:"孔中心距", planeDistance:"平面距离", section:"截面" };
  const add = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const mul = (a,k) => [a[0]*k, a[1]*k, a[2]*k];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const length = a => Math.hypot(...a);
  const distance = (a,b) => length(sub(a,b));
  const valid = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  const fmt = x => String(+x.toFixed(4));
  const fail = reason => { throw new Error(reason); };
  function unit(a) {
    const n = length(a);
    if (!(n > 1e-10 && Number.isFinite(n))) fail("几何退化，无法确定方向");
    return mul(a, 1/n);
  }
  function project(p,a,b) {
    const v = sub(b,a), d = dot(v,v);
    return d ? add(a,mul(v,Math.max(0,Math.min(1,dot(sub(p,a),v)/d)))) : a;
  }
  function vertex(mesh, i) {
    const { positions:p, index, matrix:m } = mesh;
    const k = 3*(index ? index[i] : i), x=p[k], y=p[k+1], z=p[k+2];
    return m ? axes.map(j => m[j]*x+m[4+j]*y+m[8+j]*z+m[12+j]) : [x,y,z];
  }
  // Weld only coincident positions. CAD exports duplicate vertices at face seams.
  const key = p => p.map(v => Math.round(v*1e5)).join(",");
  function topology(mesh) {
    const {first, count} = mesh;
    if (count > 300000) fail("单件超过 10 万个三角面，请打开简化零件再吸附");
    if (!count || count%3) fail("未找到有效三角网格");
    const ids=new Map(), points=[], faces=[], edges=new Map(), adjacent=[];
    function weld(p) {
      if (!valid(p)) fail("顶点坐标无效");
      const k=key(p);
      if (!ids.has(k)) { ids.set(k,points.length); points.push(p); adjacent.push([]); }
      return ids.get(k);
    }
    for (let k=first; k<first+count; k+=3) {
      const corners=axes.map(i => weld(vertex(mesh,k+i)));
      const [a,b,c]=corners.map(i => points[i]);
      const n=cross(sub(b,a),sub(c,a)), area=length(n)/2;
      if (area < 1e-10 || new Set(corners).size < 3) { faces.push(null); continue; }
      const face={normal:unit(n), area, edges:[]};
      for (let j=0;j<3;j++) {
        const u=corners[j], v=corners[(j+1)%3], id=Math.min(u,v)*count+Math.max(u,v);
        let edge=edges.get(id);
        if (!edge) { edge={u,v,first:face}; edges.set(id,edge); }
        else if (edge.second) edge.ambiguous=true;
        else edge.second=face;
        face.edges.push(edge);
      }
      faces.push(face);
    }
    const sharp=[];
    for (const edge of edges.values()) {
      const {first:a,second:b,u,v}=edge;
      if (edge.ambiguous || (b && Math.abs(dot(a.normal,b.normal)) > 0.94)) continue;
      sharp.push(edge); adjacent[u].push(v); adjacent[v].push(u);
    }
    return {points,faces,sharp,adjacent};
  }
  function closestEdge(t,hit) {
    let best, bestDist=hit.tolerance;
    for (const edge of t.sharp) {
      const {u,v}=edge, a=t.points[u], b=t.points[v], point=project(hit.point,a,b);
      const d=distance(point,hit.point);
      if (d>bestDist || (hit.visible && !hit.visible(point))) continue;
      best={u,v,a,b,point,seed:edge}; bestDist=d;
    }
    return best || fail("请靠近轮廓边或棱边点选，面内三角线不会吸附");
  }
  function planePatch(t,face,point) {
    const normal=face.normal, connected=new Set([face]), lines=[];
    let area=0, smooth=false;
    for (const f of connected) {
      area+=f.area;
      for (const edge of f.edges) {
        const other=f===edge.first ? edge.second : edge.first;
        if (other && !edge.ambiguous) {
          const cosine=Math.abs(dot(normal,other.normal));
          if (cosine>0.9999999 && other.edges.every(e => Math.abs(dot(sub(t.points[e.u],point),normal)) < 0.0005)) {
            connected.add(other); continue;
          }
          if (cosine>0.94) smooth=true;
        }
        if (lines.length<2048) lines.push([t.points[edge.u],t.points[edge.v]]);
      }
    }
    if (smooth && connected.size<=2) fail("疑似曲面上的细分片，请选明确的平面");
    return {point,normal,area,lines,triangles:connected.size};
  }
  function followRim(t,edge) {
    const {points,adjacent}=t, ids=new Set([edge.u]);
    let prev=edge.u, here=edge.v;
    while (here!==edge.u) {
      if (ids.has(here) || ids.size>4096) fail("轮廓自交或分段过多，不能确定圆");
      ids.add(here);
      const dir=unit(sub(points[here],points[prev]));
      const next=adjacent[here].filter(i => i!==prev && dot(dir,unit(sub(points[i],points[here])))>0.80);
      if (next.length!==1) fail("未找到唯一闭合圆边，请点圆孔边缘");
      prev=here; here=next[0];
    }
    return [...ids].map(i => points[i]);
  }
  // Centre before the least-squares solve to avoid cancellation on offset models.
  function fitCircle(rim) {
    if (rim.length<12 || !rim.every(valid)) fail("有效圆周采样点不足 12 个");
    const mean=mul(rim.reduce(add),1/rim.length), local=rim.map(p => sub(p,mean));
    let n=[0,0,0];
    local.forEach((p,i) => { n=add(n,cross(p,local[(i+1)%local.length])); });
    const normal=unit(n), x=unit(cross(local[0],normal)), y=cross(normal,x);
    let xx=0, yy=0, xy=0, xr=0, yr=0;
    for (const p of local) {
      const u=dot(x,p), v=dot(y,p), s=(u*u+v*v)/2;
      xx+=u*u; yy+=v*v; xy+=u*v; xr+=u*s; yr+=v*s;
    }
    const det=xx*yy-xy*xy;
    if (!(det>1e-6*(xx+yy)**2)) fail("轮廓近似共线，无法拟合圆");
    const point=add(mean,add(mul(x,(xr*yy-yr*xy)/det),mul(y,(yr*xx-xr*xy)/det)));
    const offsets=rim.map(p => sub(p,point));
    const radius=offsets.reduce((s,p) => s+length(p),0)/rim.length;
    let error=0, arc=0, maxStep=0;
    offsets.forEach((a,i) => {
      const b=offsets[(i+1)%offsets.length];
      const step=Math.atan2(dot(cross(a,b),normal),dot(a,b));
      if (step<=0 || step>Math.PI/5) fail("轮廓有缺口或折返，无法确认整圆");
      error=Math.max(error,Math.abs(length(a)-radius),Math.abs(dot(a,normal)));
      maxStep=Math.max(maxStep,step); arc+=step;
    });
    if (!(radius>1e-5) || Math.abs(arc-2*Math.PI)>0.005 || error>Math.max(0.0001,radius*0.002)) fail("轮廓不共面或不满足圆度要求");
    return {point,normal,radius,error,samples:rim.length,sag:radius*(1-Math.cos(maxStep/2))};
  }
  // Use only analytic entities in the very same STEP payload as this mesh.
  // Unsupported units, transformations or ambiguous matches stay mesh estimates.
  function stepEvidence(bytes) {
    if (!bytes || bytes.byteLength>16*1024*1024) return [];
    const text=new TextDecoder().decode(bytes).replace(/\/\*[\s\S]*?\*\//g,"").replace(/'(?:''|[^'])*'/g,"").toUpperCase();
    const units=[...text.matchAll(/SI_UNIT\s*\(\s*([^,]*?)\s*,\s*\.METRE\.\s*\)/g)];
    if (!units.length || units.some(m => m[1]!==".MILLI.") || /CONVERSION_BASED_UNIT|REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION/.test(text)) return [];
    const coords=new Map(), placements=new Map(), analytic=[];
    for (const [,id,type,args] of text.matchAll(/(#\d+)\s*=\s*(CARTESIAN_POINT|DIRECTION|AXIS2_PLACEMENT_3D|CIRCLE|PLANE)\s*\(([^;]*)\)\s*;/g)) {
      const a=args.replace(/[()\s]/g,"").split(",").slice(1);
      if (type==="CARTESIAN_POINT" || type==="DIRECTION") {
        const p=a.map(Number); if (valid(p)) coords.set(id,p);
      } else if (type==="AXIS2_PLACEMENT_3D") placements.set(id,a);
      else if (type==="PLANE" || +a[1]>0) analytic.push({id,placement:a[0],radius:type==="PLANE" ? null : +a[1]});
    }
    return analytic.flatMap(e => {
      const ids=placements.get(e.placement), point=coords.get(ids?.[0]), n=coords.get(ids?.[1]);
      return point && n && length(n)>1e-10 ? [{...e,point,normal:unit(n)}] : [];
    });
  }
  function nativeMatch(pick,source) {
    const candidates=source.filter(s => {
      if (Math.abs(dot(pick.normal,s.normal))<0.9999999) return false;
      if (pick.radius) return s.radius && Math.abs(pick.radius-s.radius)<0.0005 && distance(pick.point,s.point)<0.0005;
      return s.radius===null && Math.abs(dot(sub(pick.point,s.point),s.normal))<0.0005;
    });
    if (!candidates.length) return;
    const ref=candidates[0];
    if (candidates.some(s => Math.abs(dot(s.normal,ref.normal))<1-1e-10 || (pick.radius ?
        distance(s.point,ref.point)>1e-7 || Math.abs(s.radius-ref.radius)>1e-7 :
        Math.abs(dot(sub(s.point,ref.point),ref.normal))>1e-7))) return;
    pick.entities=candidates.slice(0,12).map(s => s.id);
    pick.normal=ref.normal;
    if (pick.radius) { pick.point=ref.point; pick.radius=ref.radius; }
    else pick.point=add(pick.point,mul(ref.normal,dot(sub(ref.point,pick.point),ref.normal)));
  }
  function rimSide(t,edge,circle) {
    const mid=mul(add(edge.a,edge.b),0.5), radial=unit(sub(mid,circle.point));
    const seed=edge.seed;
    for (const f of [seed.first,seed.second]) {
      if (!f || Math.abs(dot(f.normal,circle.normal))<0.99999) continue;
      const opposite=f.edges.flatMap(e => [e.u,e.v]).find(i => i!==edge.u && i!==edge.v);
      return dot(sub(t.points[opposite],mid),radial)>0 ? "内孔边" : "外圆边";
    }
    return "圆边";
  }
  function snap(kind,t,hit,source=[]) {
    const face=t.faces[hit.triangle];
    if (!face || !valid(hit.point)) fail("选中退化三角面，请重新点选");
    let p;
    if (kind==="face" || kind==="planeDistance") {
      p=planePatch(t,face,hit.point);
      if (kind==="planeDistance") nativeMatch(p,source);
    } else {
      const edge=closestEdge(t,hit);
      if (kind==="edge") p={point:edge.point,lines:[[edge.a,edge.b]],length:distance(edge.a,edge.b)};
      else {
        const rim=followRim(t,edge);
        p=fitCircle(rim);
        p.side=rimSide(t,edge,p);
        p.lines=rim.map((a,i) => [a,rim[(i+1)%rim.length]]);
        nativeMatch(p,source);
      }
    }
    p.part=hit.part;
    return p;
  }
  function result(kind,picks,model) {
    const [a,b]=picks;
    const native=picks.every(p => p.entities?.length);
    const entities=[...new Set(picks.flatMap(p => p.entities || []))];
    const parts=[...new Map(picks.map(p => [p.part.index,p.part])).values()];
    const anchors=picks.map(({lines,...rest}) => rest);
    let value, unit="mm", label=labels[kind], method="网格估算", details="依据三角网格，受离散精度影响";
    if (kind==="edge") { value=a.length; details="吸附棱边的单段弦长，曲边受网格分段影响"; }
    if (kind==="face") { value=a.area; unit="mm²"; details=`${a.triangles} 个连通共面三角形的面积和，曲线边界按折线估算`; }
    if (kind==="planeDistance") {
      if (Math.abs(dot(a.normal,b.normal))<0.999999) fail("两平面不平行，请另选平行面");
      const d=dot(sub(b.point,a.point),a.normal);
      value=Math.abs(d);
      if (fmt(value)==="0") fail("两面重合或距离低于显示精度，请选另一个平面");
      anchors[1].point=add(a.point,mul(a.normal,d));
      details="两平面的法向距离，受网格平面拟合误差影响";
    }
    if (a.radius) {
      if (kind==="center") value=a.point;
      if (kind==="diameter") { value=2*a.radius; if (a.side!=="内孔边") label=a.side+"直径"; }
      if (kind==="centerDistance") {
        if (Math.abs(dot(a.normal,b.normal))<0.999999) fail("两孔轴线不平行，不能计算孔中心距");
        const delta=sub(b.point,a.point);
        const spacing=sub(delta,mul(a.normal,dot(delta,a.normal)));
        value=length(spacing);
        if (value<1e-5) fail("两圆同轴，请选择另一个孔");
        anchors[1].point=add(a.point,spacing);
        if (picks.some(p => p.side!=="内孔边")) label="平行圆轴距";
      }
      const max=k => fmt(Math.max(...picks.map(p => p[k])));
      details=`${a.side} · ${picks.map(p => p.samples).join(" / ")} 点拟合，最大残差 ${max("error")} mm，最大弦高约 ${max("sag")} mm`;
    }
    if (native) {
      method="STEP 原生几何";
      details=`${a.radius ? "CIRCLE" : "PLANE"} ${entities.join("、")} · 网格定位，按原生参数计算`;
    } else if (entities.length) details+="，含部分 STEP 匹配";
    if (kind==="centerDistance") details+=" · 垂直轴线投影";
    if (kind==="planeDistance" && native) details+=" · 法向距离";
    const shown=Array.isArray(value) ? `(${value.map(fmt).join(", ")})` : fmt(value);
    return {kind,label,text:`${label} ${shown} ${unit}`,value,unit,method,details,source:native?"native":"mesh",model,parts,entities,anchors};
  }
  // Intersect triangles, never the part bounding box. Deduplicate coincident edges
  // when the cutting plane runs through a shared row of vertices.
  function section(meshes,axis,offset,model) {
    const k="xyz".indexOf(axis), uv=axes.filter(i => i!==k);
    const min=[Infinity,Infinity,Infinity], max=min.map(x => -x);
    const lines=[], parts=new Map(), seen=new Set();
    let total=0;
    for (const mesh of meshes) {
      for (let i=mesh.first; i<mesh.first+mesh.count; i+=3) {
        const p=axes.map(j => vertex(mesh,i+j)), d=p.map(a => a[k]-offset);
        if (d.every(v => v>1e-7) || d.every(v => v< -1e-7) || d.every(v => Math.abs(v)<=1e-7)) continue;
        if (length(cross(sub(p[1],p[0]),sub(p[2],p[0])))<1e-10) continue;
        const ends=[];
        for (let j=0; j<3; j++) {
          const next=(j+1)%3;
          if (Math.abs(d[j])<=1e-7) ends.push(p[j]);
          else if (Math.abs(d[next])>1e-7 && d[j]*d[next]<0) ends.push(add(p[j],mul(sub(p[next],p[j]),d[j]/(d[j]-d[next]))));
        }
        if (ends.length!==2 || !ends.every(valid)) continue;
        const id=ends.map(key).sort().join("|");
        if (seen.has(id) || distance(...ends)<1e-7) continue;
        seen.add(id); total+=distance(...ends); lines.push(ends);
        parts.set(mesh.part.index,mesh.part);
        for (const a of ends) for (const j of uv) { min[j]=Math.min(min[j],a[j]); max[j]=Math.max(max[j],a[j]); }
      }
    }
    if (!lines.length) fail("当前剖面未切到可见实体，请调整位置");
    const size=uv.map(j => max[j]-min[j]);
    const text=uv.map((j,i) => "XYZ"[j]+" "+fmt(size[i])).join(" × ")+" mm";
    const details=`${axis.toUpperCase()} = ${fmt(offset)} mm · 交线总长 ${fmt(total)} mm · 网格剖交，曲边按折线估算`;
    const evidence={kind:"section",label:"截面跨度",text:"截面 "+text,value:size[0],unit:"mm",axis,offset,size,total,
      source:"mesh",method:"网格估算",details,model,parts:[...parts.values()],entities:[],anchors:[]};
    return {lines,evidence};
  }
  function sectionPoint(cut,point,tolerance) {
    let closest;
    for (const [a,b] of cut.lines) {
      const p=project(point,a,b), d=distance(p,point);
      if (d<tolerance) { closest=p; tolerance=d; }
    }
    return closest || fail("请点亮色截面交线，或转正剖面再选");
  }
  function mount(scene) {
    const stage=document.getElementById("stage"), panel=document.createElement("section");
    panel.id="feature-measure"; panel.hidden=true;
    panel.setAttribute("aria-label","工程特征量测");
    panel.innerHTML=`<div class="feature-actions"><select aria-label="量测类型"></select>
      <button type="button" data-reset>重选</button><button type="button" data-close>完成</button></div>
      <div class="feature-section" hidden><select aria-label="截面方向"><option value="x">X</option><option value="y">Y</option><option value="z">Z</option></select>
      <input type="range" min="1" max="999" aria-label="截面位置"><button type="button" data-uncut>取消剖切</button></div>
      <output aria-live="polite"></output><small></small>`;
    const select=panel.querySelector("select"), output=panel.querySelector("output"), detail=panel.querySelector("small");
    const slice=panel.querySelector(".feature-section"), slider=slice.querySelector("input"), axis=slice.querySelector("select");
    const hints={diameter:"点孔口的闭合圆边",center:"点圆边吸附圆心",centerDistance:"依次点两个孔的圆边",
      edge:"点选棱边或轮廓边",face:"点选平面，吸附相邻共面区域",planeDistance:"依次点两个平行面",section:"点交线上的两处量距"};
    for (const [id,name] of Object.entries(labels)) select.add(new Option(name,id));
    document.getElementById("view").after(panel);
    let kind, first, cached, cut, last, bounds, queued;
    const copy=x => x ? JSON.parse(JSON.stringify(x)) : null;
    function say(text,more="") { output.textContent=text; detail.textContent=more; }
    function report(evidence) {
      last=evidence;
      say(evidence.text,`${evidence.method} · ${evidence.details}`);
    }
    function reset() {
      if (queued) cancelAnimationFrame(queued);
      queued=null; cut=null; first=null; last=null;
      scene.draw([]);
      if (kind) say(hints[kind],"可拖动旋转、双指缩放，按装配原位计算");
    }
    function close() {
      if (queued) cancelAnimationFrame(queued);
      queued=null; panel.hidden=true; stage.classList.remove("cad-measuring");
      kind=first=cut=cached=null;
      scene.draw([]);
    }
    function updateCut() {
      queued=null; reset();
      if (!bounds || kind!=="section") return;
      const i="xyz".indexOf(axis.value);
      const offset=bounds.min[i]+(bounds.max[i]-bounds.min[i])*Number(slider.value)/1000;
      scene.clip(axis.value,offset);
      try {
        cut=section(scene.meshes(),axis.value,offset,scene.identity());
        scene.draw(cut.lines); report(cut.evidence); detail.textContent+=" · "+hints.section;
      } catch (error) { say(error.message); }
    }
    function choose() {
      kind=select.value; reset(); slice.hidden=kind!=="section";
      if (!slice.hidden) {
        const wasExploded=scene.collapse();
        bounds=scene.bounds();
        if (!bounds) { say("没有可见的三角网格"); return; }
        const active=scene.section();
        axis.value=active?.axis || "z"; slider.value="500";
        if (active) {
          const k="xyz".indexOf(active.axis);
          if (active.offset>bounds.min[k] && active.offset<bounds.max[k]) slider.value=String(1000*(active.offset-bounds.min[k])/(bounds.max[k]-bounds.min[k]));
        }
        updateCut();
        if (wasExploded) detail.textContent+=" · 已合拢装配";
      }
    }
    function tap(event) {
      try {
        if (kind==="section") {
          if (!cut) return say("请先调整剖面位置");
          const hit=scene.cutHit(event,cut.evidence.axis,cut.evidence.offset);
          if (!hit) fail("请旋转模型，让剖面朝向屏幕");
          const p=sectionPoint(cut,hit.point,hit.tolerance);
          if (!first) { first=p; last=null; scene.draw(cut.lines,[p]); say("已吸附截面起点，再点另一处交线"); return; }
          const value=distance(first,p);
          if (value<1e-6) fail("两点重合，请另选终点");
          scene.draw([...cut.lines,[first,p]],[first,p]);
          report({...cut.evidence,label:"截面距离",value,text:`截面距离 ${fmt(value)} mm`,anchors:[{point:first},{point:p}]});
          first=null; return;
        }
        const hit=scene.pick(event);
        if (!hit) fail("请点选可见的零件表面");
        const {mesh}=hit;
        if (!cached || cached.positions!==mesh.positions || cached.first!==mesh.first || cached.part!==hit.part.index) {
          cached={positions:mesh.positions,first:mesh.first,part:hit.part.index,t:topology(mesh)};
        }
        const pick=snap(kind,cached.t,hit,scene.native());
        const pair=kind==="centerDistance" || kind==="planeDistance";
        const picks=first ? [first,pick] : [pick];
        if (pair && !first) {
          first=pick; last=null;
          say(kind==="centerDistance" ? "已吸附第一圆心，再点另一孔边" : "已吸附第一平面，再点平行面",hit.part.name);
          scene.drawPicks(picks); return;
        }
        const evidence=result(kind,picks,scene.identity());
        scene.drawPicks(picks,evidence.anchors); report(evidence); first=null;
      } catch (error) {
        last=null;
        if (!first && !cut) scene.draw([]);
        say(error.message,first ? "已保留起点，可重选终点" : hints[kind]);
      }
    }
    window.openFeatureMeasure=(mode="diameter") => {
      if (!scene.hasMesh()) { scene.status("请先打开三维实体模型"); return false; }
      scene.prepare(); stage.classList.add("cad-measuring"); panel.hidden=false;
      select.value=Object.hasOwn(labels,mode) ? mode : "diameter"; choose(); return true;
    };
    window.lastCadFeature=() => copy(last);
    select.onchange=choose;
    panel.querySelector("[data-close]").onclick=close;
    panel.querySelector("[data-reset]").onclick=() => kind==="section" ? updateCut() : reset();
    panel.querySelector("[data-uncut]").onclick=() => { reset(); scene.clip(null); say("剖切已取消，滑动可重新开始"); };
    axis.onchange=() => { slider.value="500"; updateCut(); };
    slider.oninput=() => { if (!queued) queued=requestAnimationFrame(updateCut); };
    panel.onkeydown=e => { if (e.key==="Escape") close(); };
    return {active:() => !!kind,tap,close,reset,restore(evidence) { close(); last=copy(evidence); }};
  }
  globalThis.CadFeatureMeasure=Object.freeze({mount,topology,snap,result,stepEvidence,section,sectionPoint,fitCircle});
})();
