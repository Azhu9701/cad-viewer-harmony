// SPDX-License-Identifier: GPL-3.0-or-later
// Directions are unsigned. Distances use supporting infinite lines and planes.
(() => {
  'use strict';
  const steps={
    pointLine:['点到直线',['point','line']],pointPlane:['点到平面',['point','plane']],
    lineLine:['两直线 · 夹角与距离',['line','line']],linePlane:['直线与平面 · 夹角与距离',['line','plane']],
    planePlane:['两平面 · 夹角与距离',['plane','plane']],pointAxis:['点到孔轴',['point','axis']],
    axisLine:['孔轴与直线',['axis','line']],axisPlane:['孔轴与平面',['axis','plane']],axisAxis:['两孔轴 · 夹角与距离',['axis','axis']],
    curve:['轮廓曲线长度',['curve']],sphere:['球面半径',['sphere']]
  };
  const labels={point:'模型表面点',line:'直棱边',plane:'明确平面',axis:'内孔的完整圆边',curve:'连续轮廓边',sphere:'球面'};
  const shapes={arrow3d:'三维箭头',line3d:'三维直线',circle3d:'三维圆形',square3d:'三维方形'};
  const xyz=[0,1,2];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const len=p=>Math.hypot(...p);
  const distance=(a,b)=>len(sub(a,b));
  const fail=text=>{throw new Error(text);};
  const valid=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
  const unit=p=>valid(p)&&len(p)>1e-11?mul(p,1/len(p)):fail('方向退化，请重选不同的点、直线或平面');
  const degrees=(y,x)=>Math.atan2(Math.abs(y),Math.abs(x))*180/Math.PI;
  const fmt=v=>String(+(Math.abs(v)>0&&Math.abs(v)<.00001?v.toPrecision(4):v.toFixed(5)));
  const along=(p,start,u)=>add(start,mul(u,dot(sub(p,start),u)));
  const flatten=(p,start,n)=>sub(p,mul(n,dot(sub(p,start),n)));
  function line(a,b) {
    if(!valid(a)||!valid(b))fail('直线端点无效');
    return {kind:'line',point:a,direction:unit(sub(b,a))};
  }
  function plane(a,b,c) {
    if (![a,b,c].every(valid))fail('平面点无效');
    return {kind:'plane',point:a,normal:unit(cross(unit(sub(b,a)),unit(sub(c,a))))};
  }
  function pair(a,b) {
    if(!valid(a?.point)||!valid(b?.point)) fail('需要有效的三维坐标');
    const p=a.point,q=b.point, delta=sub(q,p);
    const result=(x,y,angle,relation)=>{
      const d=distance(x,y);
      if(!Number.isFinite(d))fail('所选几何无法稳定计算');
      return {distance:d,angle,points:[x,y],relation};
    };
    const firstPlane=a.kind==='plane', secondPlane=b.kind==='plane';
    const v=unit(secondPlane?b.normal:b.direction);
    if(a.kind==='point')return result(p,secondPlane?flatten(p,q,v):along(p,q,v),null,'垂足');
    const u=unit(firstPlane?a.normal:a.direction);
    const n=cross(u,v),sin=len(n),cos=dot(u,v);
    const same=sin<1e-10,angle=degrees(sin,cos);
    if(firstPlane && secondPlane) {
      if(same)return result(p,flatten(p,q,v),0,'平行或重合');
      const side=unit(cross(n,u));
      const x=add(p,mul(side,dot(delta,v)/dot(side,v)));
      return result(x,x,angle,'平面相交');
    }
    if(firstPlane)fail('请先选线，再选平面');
    if(secondPlane){
      if(Math.abs(cos)<1e-10)return result(p,flatten(p,q,v),0,'与平面平行或共面');
      const x=add(p,mul(u,dot(delta,v)/cos));
      return result(x,x,degrees(cos,sin),'线面相交');
    }
    if(same)return result(p,along(p,q,v),0,'平行或重合');
    const s=dot(cross(delta,v),n)/(sin*sin), x=add(p,mul(u,s));
    const y=along(x,q,v);
    return result(x,y,angle,distance(x,y)<1e-8?'两线相交':'异面直线');
  }
  // A discrete chain stops at corners or ambiguous branches. Never guess the path
  // around a bevel that ends or forks at the selected edge.
  function chain(topology,start,end) {
    const {points,adjacent}=topology, seen=new Set([start,end]), path=[start,end];
    function extend(){
      for (let k=0;k<65536;k++) {
        const a=path[path.length-2],b=path.at(-1), u=unit(sub(points[b],points[a]));
        const next=adjacent[b].filter(i=>i!==a&&dot(u,unit(sub(points[i],points[b])))>Math.cos(Math.PI/8));
        if(next.length!==1)return false;
        const id=next[0];
        if(id===path[0]){path.push(id);return true;}
        if(seen.has(id))fail('轮廓存在回环分支，请选择其他边');
        path.push(id);seen.add(id);
      }
      fail('连续曲线过长，请分段检查');
    }
    const closed=extend();if(!closed){path.reverse();extend();}
    const lines=path.slice(1).map((v,i)=>[points[path[i]],points[v]]);
    return {closed,lines,length:lines.reduce((sum,[a,b])=>sum+distance(a,b),0)};
  }
  // Solve the translated, normalized least-squares sphere system with pivot checks.
  function sphere(points) {
    if(points.length<12 || !points.every(valid))fail('球面至少需要 12 个有效且非共面的顶点');
    const mean=mul(points.reduce(add),1/points.length), offset=points.map(p=>sub(p,mean));
    const scale=offset.reduce((a,v)=>Math.max(a,len(v)),0);
    if(!(scale>1e-9))fail('球面点退化');
    const matrix=xyz.map(()=>[0,0,0,0]);
    for (const d of offset) {
      const v=mul(d,1/scale);
      for(const i of xyz){for(const j of xyz)matrix[i][j]+=v[i]*v[j];matrix[i][3]+=v[i]*dot(v,v)/2;}
    }
    for (const i of xyz){
      let pivot=i;
      for(let j=i+1;j<3;j++)if(Math.abs(matrix[j][i])>Math.abs(matrix[pivot][i]))pivot=j;
      [matrix[pivot],matrix[i]]=[matrix[i],matrix[pivot]];
      const h=matrix[i][i];
      if(Math.abs(h)<points.length*1e-6)fail('顶点近似共面，无法确定球心');
      for(let j=i;j<4;j++)matrix[i][j]/=h;
      for(const k of xyz)if(k!==i){const r=matrix[k][i];for(let j=i;j<4;j++)matrix[k][j]-=r*matrix[i][j];}
    }
    const center=add(mean,mul(matrix.map(row=>row[3]),scale));
    const radii=points.map(p=>distance(center,p)),radius=radii.reduce((x,y)=>x+y,0)/points.length;
    const residual=radii.reduce((n,r)=>Math.max(n,Math.abs(r-radius)),0);
    if(!valid(center)|| !Number.isFinite(radius) || radius>scale*12 || residual>Math.max(1e-5,radius*1e-4))fail('球面拟合误差过大，不能报告半径');
    return {point:center,radius,residual};
  }
  function spherePatch(t,face) {
    const connected=new Set([face]), ids=new Set();
    for (const f of connected) {
      for (const edge of f.edges){
        ids.add(edge.u);ids.add(edge.v);const other=edge.first===f?edge.second:edge.first;
        if(other && !edge.ambiguous && dot(other.normal,f.normal)>.9)connected.add(other);
      }
      if(connected.size>250000)fail('连通曲面过大，请简化后重试');
    }
    const points=[...ids].map(i=>t.points[i]);const fit=sphere(points);
    // Ring vertices on a thin cylinder can be exactly co-spherical. Its face normals
    // still lie in a plane, unlike those on a genuine doubly curved patch.
    const n0=face.normal;let transverse=null,spread=0;
    for(const f of connected){
      const d=cross(n0,f.normal), score=len(d);if(score>spread){transverse=d;spread=score;}
    }
    if(spread<1e-4)fail('曲面法向变化不足，不能确认球面');
    const axis=unit(transverse);let depth=0;
    for(const f of connected) {
      depth=Math.max(depth,Math.abs(dot(axis,f.normal)));
      const a=t.points[f.edges[0].u];
      if(Math.abs(dot(unit(sub(a,fit.point)),f.normal))<.94)fail('曲面法向不符合球面特征');
    }
    if(depth<1e-3)fail('单向弯曲曲面不能确认球面半径');
    return fit;
  }
  function pick(kind,t,h,native=[]) {
    const api=window.CadFeatureMeasure, part=h.part;
    if(kind==='point')return {kind,point:h.point,part};
    if(!t || !t.faces[h.triangle]) fail('请选择有效的三角网格表面');
    if(kind==='plane'){
      const p=api.snap('planeDistance',t,h,native);unit(p.normal);return {...p,kind};
    }
    if(kind==='sphere'){
      const fit=spherePatch(t,t.faces[h.triangle]);
      return {...fit,kind,part,lines:[[fit.point,t.points[t.faces[h.triangle].edges[0].u]]]};
    }
    if(kind==='axis') {
      const p=api.snap('diameter',t,h,native);
      if(p.side!=='内孔边' || !valid(p.point) || !(p.radius>0)) fail('请选择与平面相连的完整内孔圆边，外圆或倒角不能单独确定孔轴');
      const direction=unit(p.normal), span=mul(direction,p.radius*1.5);
      return {...p,kind,direction,lines:[...p.lines,[sub(p.point,span),add(p.point,span)]]};
    }
    const p=api.snap('edge',t,h),[a,b]=p.lines[0];
    const i=t.points.indexOf(a),j=t.points.indexOf(b);
    if(i<0||j<0)fail('未找到相连的网格边');
    const curve=chain(t,i,j);
    if(kind==='curve')return {point:p.point,part,kind,...curve};
    const u=unit(sub(b,a));
    if(curve.closed || curve.lines.some(([x,y])=>len(cross(u,unit(sub(y,x))))>1e-5))
      fail('该边为曲线或折线，不能按直线计算，请选择明确直棱');
    return {part,kind,point:p.point,direction:u,lines:curve.lines};
  }
  function description(key,index=0) {
    const def=steps[key]; if(!def)return '';
    const seq=def[1];
    return `第 ${Math.min(seq.length,index+1)} / ${seq.length} 步 · 点选${labels[seq[index]||seq[0]]}`;
  }
  function result(key,selections) {
    const [label,seq]=steps[key]||[];
    if(!seq||selections.length!==seq.length||seq.some((kind,i)=>selections[i].kind!==kind)) fail('选取几何类型或数量不匹配');
    const [a,b]=selections;
    const anchor=(p,point=p.point)=>({id:p.part.index,point});
    if(key==='curve')return {kind:'dimension',text:`曲线长 ${fmt(a.length)} mm`,details:`${a.lines.length} 段网格折线累加，遇拐角或分支停止`,
      points:a.lines.length<1499?[anchor(a,a.lines[0][0]),...a.lines.map(l=>anchor(a,l[1]))]:[anchor(a)]};
    if(key==='sphere')return {kind:'dimension',text:`球面半径 ${fmt(a.radius)} mm`,
      details:`连通曲面拟合，最大径向残差 ${fmt(a.residual)} mm`,points:a.lines[0].map(p=>anchor(a,p))};
    const r=pair(a,b);
    const msg=`距离 ${fmt(r.distance)} mm`+(r.angle===null?'':` · 夹角 ${fmt(r.angle)}°`);
    const axis=seq.includes('axis')?'孔轴由闭合内圆边的圆心和法向确定。':'';
    const proxies=r.points.some((p,k)=>distance(p,selections[k].point)>1e6 || !valid(p));
    if (proxies) fail('交点超出可靠范围，请改选其他几何要素');
    return {kind:'dimension',text:msg,details:`${label}，${r.relation}。按延长直线和无限平面计算，夹角取 0–90°。${axis}`,
      points:[anchor(a,r.points[0]),anchor(b,r.points[1])]};
  }
  // Shapes store two explicit model anchors and a fixed orientation. Camera motion
  // subsequently changes projection only. Disallow one shape across two moving parts.
  function construct(kind,start,end,viewNormal) {
    if(!Object.hasOwn(shapes,kind) || start.id!==end.id || !valid(start.point) || !valid(end.point))fail('请在同一零件上选择两个位置');
    const delta=sub(end.point,start.point), u=unit(delta), normal=unit(viewNormal), axis=unit(cross(normal,u));
    return {kind,text:shapes[kind],points:[start,end],orientation:axis};
  }
  function paths(n,points) {
    const [a,b]=points, d=sub(b,a),v=n.orientation;
    if(n.kind==='line3d')return [[a,b]];
    if(n.kind==='arrow3d') {
      const base=add(b,mul(d,-.2)), w=mul(v,len(d)*.09);
      return [[a,b],[add(base,w),b,sub(base,w)]];
    }
    if(n.kind==='square3d'){
      const c=mul(add(a,b),.5), r=mul(v,len(d)/2);return [[a,add(c,r),b,sub(c,r),a]];
    }
    if(n.kind==='circle3d')return [Array.from({length:73},(_,i)=>{
      const rad=i*Math.PI/36; return add(a,add(mul(d,Math.cos(rad)),mul(v,Math.sin(rad)*len(d))));
    })];
    return [];
  }
  function validShape(n) {
    if(!Object.hasOwn(shapes,n.kind))return false;
    if(!Array.isArray(n.points)||n.points.length!==2||!valid(n.orientation)||Math.abs(len(n.orientation)-1)>1e-6)return false;
    const [a,b]=n.points; if(!valid(a?.point)||!valid(b?.point)||a.id!==b.id)return false;
    const d=sub(b.point,a.point);return len(d)>1e-11 && Math.abs(dot(unit(d),n.orientation))<1e-6;
  }
  window.KantuSpatialMeasure=Object.freeze({steps,shapes,line,plane,pair,chain,sphere,spherePatch,pick,result,description,construct,paths,validShape});
})();
