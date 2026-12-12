// SPDX-License-Identifier: GPL-3.0-or-later
// Mechanical checks in assembled millimetres. Never alter the imported buffers.
(() => {
  'use strict';
  const fail=message=>{throw new Error(message);};
  const axes=[0,1,2], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,x)=>[a[0]*x,a[1]*x,a[2]*x];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const len=p=>Math.hypot(...p);
  const unit=p=>mul(p,1/(len(p)||1));
  const scalarModes={x:'X 坐标 mm',y:'Y 坐标 mm',z:'Z 坐标 mm',area:'单面面积 mm²',quality:'三角形质量 0–1',
    slope:'法向与 Z 轴夹角 °',density:'密度 g/cm³',csv:'导入的逐面标量'};
  function geometry(part,mesh,index) {
    if(!part.meshes.includes(mesh)||!Number.isInteger(index)||index<0||index>=mesh.count/3) fail('三角面编号无效');
    const first=(mesh.first||0)+3*index;
    const vertices=axes.map(i=>window.KantuModelLab.vertex(mesh,first+i));
    const edges=vertices.map((v,i)=>minus(vertices[(i+1)%3],v));
    const raw=cross(edges[0],edges[1]), area=len(raw)/2, lengths=edges.map(len);
    const sum=dot(lengths,lengths);
    return {vertices,normal:unit(raw),area,lengths,quality:sum?4*Math.sqrt(3)*area/sum:0,
      index:index+part.meshes.slice(0,part.meshes.indexOf(mesh)).reduce((n,m)=>n+m.count/3,0)};
  }
  function meshInfo(part) {
    const stats=window.KantuModelLab.analyze([part]).rows[0], indexed=part.meshes.filter(m=>m.index).length;
    let count=0;
    for (const mesh of part.meshes) {
      if(!mesh.index) {count+=mesh.count;continue;}
      const seen=new Set(); for(let j=mesh.first;j<mesh.first+mesh.count;j++)seen.add(mesh.index[j]); count+=seen.size;
    }
    return {...stats,triangles:part.triangles,vertices:count,indexed,meshes:part.meshes.length};
  }
  // Möller–Trumbore intersections in both orientations. Nearest non-tangent exit
  // along the inward face normal is the local wall. Reject crease and edge ambiguity.
  function thickness(part,mesh,index,p) {
    const stat=window.KantuModelLab.analyze([part]).rows[0], hit=geometry(part,mesh,index);
    if (!stat.closed) fail('开口或异常网格无法可靠测量壁厚');
    if (!hit.area || !Array.isArray(p) || p.length!==3 || !p.every(Number.isFinite)) fail('请点选有效面的内部');
    const e=Math.max(1e-9,len(part.size)*1e-8), direction=mul(hit.normal,-stat.winding);
    let best=Infinity, exit=-1, ambiguous=false, count=0, validStart=false;
    for (const m of part.meshes) window.KantuModelLab.faces(m,(a,b,c)=>{
      const n=count++, ab=minus(b,a), ac=minus(c,a), normal=cross(ab,ac), size=len(normal);
      if (size<=e*e) return;
      const h=cross(direction,ac), det=dot(ab,h), offset=minus(p,a);
      if (Math.abs(det)<size*1e-10) {
        // A ray along a side wall is ambiguous if its starting point lies in the face.
        if (Math.abs(dot(offset,normal))<=size*e) {
          const inside=[[a,b],[b,c],[c,a]].every(([x,y])=>{const edge=minus(y,x);return dot(cross(edge,minus(p,x)),normal)>=-size*e*len(edge);});
          if (inside) fail('选点位于棱边，请移到面内部');
        }
        return;
      }
      const u=dot(offset,h)/det, q=cross(offset,ab),v=dot(direction,q)/det;
      if (u< -1e-7 || v< -1e-7 || u+v>1+1e-7) return;
      const t=dot(ac,q)/det;
      if (Math.abs(t)<=e) {
        if(n===hit.index) validStart=true;
        if(Math.abs(det)/size<1-1e-7) fail('选点位于折线，请移到面内部');
      } else if (t>e && t<best+e) {
        if(t<best-e) {best=t;exit=n;ambiguous=false;}
        if(-det*stat.winding<=0) ambiguous=true;
      }
    });
    if (!validStart || !Number.isFinite(best)||ambiguous) fail('未找到唯一的实体出口，请改选面内一点');
    return {value:best,from:p.slice(),to:plus(p,mul(direction,best)),direction,entry:hit.index,exit};
  }
  const fieldKey=f=>'field:'+JSON.stringify([f.name,f.unit||'']);
  function fieldOptions(parts) {
    const opts={...scalarModes};
    for (const p of parts) for (const m of p.meshes) for (const f of m.scalarFields||[]) {
      if(f && typeof f.name==='string' && f.name) opts[fieldKey(f)]=[f.name,f.unit].filter(Boolean).join(' · ');
    }
    return opts;
  }
  function csvHeader(parts) {
    if (parts.some(p=>p.points) && parts.some(p=>p.triangles)) fail('点集和三角网格请分开导出标量');
    return parts.some(p=>p.points)?'part,point,value':'part,triangle,value';
  }
  function field(parts,mode,custom,range) {
    if (!parts.length || !Object.hasOwn(fieldOptions(parts),mode)) fail('请选择零件和标量');
    const values=new Map(); let min=Infinity,max=-Infinity;
    const k='xyz'.indexOf(mode);
    for (const part of parts) {
      let n=0;
      for (const m of part.meshes) {
        const data=new Float64Array(m.count); values.set(m,data); let i=0;
        if (mode.startsWith('field:') || m.points) {
          const source=(m.scalarFields||[]).find(f=>fieldKey(f)===mode);
          if (mode.startsWith('field:') && (!source || source.values?.length!==m.positions.length/3)) fail('所选范围的字段、单位或点数不匹配');
          for (let j=0;j<m.count;j++) {
            const id=(m.first||0)+j,v=m.index?m.index[id]:id;
            const x=source?source.values[v]:k>=0?window.KantuModelLab.vertex(m,id)[k]:mode==='csv'?custom?.get(part.index)?.[n+j]:null;
            if (!Number.isFinite(x)) fail('标量不是有限数值或点集不支持所选模式');
            data[j]=x;min=Math.min(min,x);max=Math.max(max,x);
          }
          n+=m.points?m.count:m.count/3; continue;
        }
        window.KantuModelLab.faces(m,(a,b,c)=>{
          let q;
          if (mode==='density') q=part.density??7.85;
          else if(mode==='csv') q=custom?.get(part.index)?.[n];
          else if(k<0){
            const x=minus(b,a),y=minus(c,a),z=minus(c,b),normal=cross(x,y),twice=len(normal);
            if(mode==='area') q=twice/2;
            if(mode==='quality') q=twice?2*Math.sqrt(3)*twice/(dot(x,x)+dot(y,y)+dot(z,z)):0;
            if(mode==='slope') q=twice?Math.acos(Math.min(1,Math.max(-1,normal[2]/twice)))*180/Math.PI:null;
          }
          for (const p of [a,b,c]) {
            const x=k>=0?p[k]:q;
            if(!Number.isFinite(x)) fail('数值缺失或三角面退化，无法着色');
            data[i++]=x;min=Math.min(min,x);max=Math.max(max,x);
          }
          n++;
        });
      }
    }
    if (range && (!range.every(Number.isFinite)||range[0]>=range[1])) fail('色阶最小值必须小于最大值');
    return {mode,values,min,max,low:range?.[0]??min,high:range?.[1]??max};
  }
  // Interpolate in linear RGB because MeshStandardMaterial.vertexColors uses linear light.
  const palette=[0x2445c4,0x199dc8,0x43bd86,0xf1ca38,0xd84236];
  const linear=h=>[16,8,0].map(shift=>{const v=((h>>shift)&255)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  const ramp=palette.map(linear);
  function colorAt(value,low,high) {
    const t=high===low ? .5:Math.max(0,Math.min(1,(value-low)/(high-low)));
    const step=t*4, i=Math.min(3,Math.floor(step)),f=step-i;
    return axes.map(k=>ramp[i][k]*(1-f)+ramp[i+1][k]*f);
  }
  function scalarCSV(parts,signature,scalar) {
    const out=[`KANTU-SCALAR,1,${signature}`,csvHeader(parts)];
    for(const p of parts){
      let n=0;for(const m of p.meshes){
        const values=scalar?.values.get(m);
        for(let j=0;j<m.count;j+=m.points?1:3){
          const value=values?(m.points?values[j]:(values[j]+values[j+1]+values[j+2])/3):0;
          out.push(`${p.index+1},${++n},${value}`);
        }
      }
    }
    return out.join('\r\n');
  }
  function readScalars(parts,signature,bytes,subsets=false) {
    const source=typeof bytes==='string'?bytes:new TextDecoder().decode(bytes);
    const [id,header,...lines]=source.trim().split(/\r?\n/);
    if (id!==`KANTU-SCALAR,1,${signature}`||header!==csvHeader(parts)) fail('标量文件与模型不匹配，请使用当前模型的模板');
    const data=new Map(parts.map(p=>[p.index,new Float64Array(p.triangles||p.points).fill(NaN)]));
    for (const line of lines) {
      const cells=line.split(','); const [a,b,v]=cells.map(Number);const row=data.get(a-1);
      if (cells.length!==3 || cells.some(c=>!c.trim()) || !row || !Number.isInteger(b) || b<1 || b>row.length || !Number.isFinite(v) || !Number.isNaN(row[b-1])) fail('标量数据有重复、缺失或非法编号');
      row[b-1]=v;
    }
    for (const [id,row] of data) {
      if(subsets && row.every(Number.isNaN)) data.delete(id);
      else if(row.some(Number.isNaN)) fail('标量文件缺少三角面或点编号');
    }
    if(!data.size) fail('文件没有可用标量');
    return data;
  }
  const validFinish=f=>f==null || (Number.isInteger(f.color) && f.color>=0 && f.color<=0xffffff &&
    [f.opacity,f.metalness,f.roughness].every(x=>Number.isFinite(x)&&x>=0&&x<=1));

  // Sweep-and-prune rejects disjoint pairs. Keep only non-clear results for large assemblies.
  async function scan(parts,options={}) {
    if (parts.length<2) fail('至少需要两个独立零件');
    const sorted=parts.slice().sort((a,b)=>a.min[0]-b.min[0]);
    const total=parts.length*(parts.length-1)/2,report={total,clear:total,overlap:0,contact:0,surface:0,unknown:0,rows:[]};
    const eps=sorted.reduce((e,p)=>Math.max(e,len(p.size)*1e-9),1e-10);
    const cache=new Map(); let compared=0,last=Date.now();
    for (let i=0;i<sorted.length;i++) {
      const a=sorted[i];
      for (let j=i+1;j<sorted.length;j++) {
        if (options.cancelled?.()) fail('已取消检查，不保留未完成的结果');
        const b=sorted[j]; if (b.min[0]>a.max[0]+eps) break;
        if (axes.some(k=>a.min[k]>b.max[k]+eps || b.min[k]>a.max[k]+eps)) continue;
        let r;
        try {r=window.KantuModelLab.interference(a,b,cache);}
        catch (error) {r={kind:'unknown',reason:error.message};}
        if (r.kind!=='clear') {report.clear--;report[r.kind]++;report.rows.push({...r,a:a.index,b:b.index});}
        compared++;
        if (cache.size>16) cache.clear();
        if (Date.now()-last>20) {
          options.progress?.(compared);await new Promise(done=>setTimeout(done,0));last=Date.now();
        }
      }
    }
    return report;
  }
  // An exact flat pattern is available only for a closed, straight extrusion with
  // two planar skins, perpendicular side walls, and consistent area / volume.
  function flatPattern(part) {
    const stats=window.KantuModelLab.analyze([part]).rows[0];
    if (!stats.closed || stats.degenerate) fail('请使用闭合、无退化面的等厚平板');
    const directions=new Map(), e=Math.max(1e-7,len(part.size)*1e-7);
    const each=visit=>{for(const m of part.meshes) window.KantuModelLab.faces(m,visit);};
    each((a,b,c)=>{
      const raw=cross(minus(b,a),minus(c,a)), n=unit(raw);
      const dominant=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
      const canonical=n[dominant]<0?mul(n,-1):n;
      const key=canonical.map(x=>Math.round(x*1e5)).join(',');
      if(!directions.has(key)) directions.set(key,{n:canonical,area:0});
      directions.get(key).area+=len(raw)/2;
    });
    for (const {n} of [...directions.values()].sort((a,b)=>b.area-a.area).slice(0,6)) {
      const ref=Math.abs(n[0])<.9?[1,0,0]:[0,1,0], u=unit(minus(ref,mul(n,dot(ref,n)))),v=cross(n,u);
      let min=Infinity,max=-Infinity;const z=p=>dot(n,minus(p,part.center));
      each((...tri)=>{for(const p of tri){const a=z(p);min=Math.min(min,a);max=Math.max(max,a);}});
      const thickness=max-min;if (thickness<e*4)continue;
      const project=p=>[dot(u,minus(p,part.center)),dot(v,minus(p,part.center)),0];
      const key=p=>`${Math.round(p[0]/e)},${Math.round(p[1]/e)}`;
      let valid=true,top=0,bottom=0;const edges=new Map();
      each((a,b,c)=>{
        if (!valid) return;
        const raw=cross(minus(b,a),minus(c,a)),levels=[a,b,c].map(z);
        if(levels.some(h=>h>min+e&&h<max-e)){valid=false;return;}
        if(levels.every(h=>h>=max-e)){
          top+=len(raw)/2;
          const q=[a,b,c].map(project);
          for(const i of axes) {
            const j=(i+1)%3,id=[key(q[i]),key(q[j])].sort().join('|');
            if(edges.has(id)) edges.delete(id);else edges.set(id,[q[i],q[j]]);
          }
        } else if(levels.every(h=>h<=min+e)) bottom+=len(raw)/2;
        else if(Math.abs(dot(unit(raw),n))>1e-6)valid=false;
      });
      if(!valid || top<=0 || Math.abs(top-bottom)>top*1e-5 || Math.abs(stats.volume-top*thickness)>stats.volume*1e-5) continue;
      const cut=window.KantuModelLab.profile([...edges.values()],2);
      if(!cut.area || Math.abs(cut.area-top)>top*1e-5) continue;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for (const ring of cut.rings) for(const [x,y] of ring) {x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
      if (thickness*4>Math.min(x1-x0,y1-y0)+e) continue;
      return {thickness,area:cut.area,width:x1-x0,height:y1-y0,normal:n,
        rings:cut.rings.map(r=>r.map(([x,y])=>[x-x0,y-y0]))};
    }
    fail('无法确认是等厚平板，含折弯、斜壁、厚度变化或板厚过大时不生成下料图');
  }
  function patternDXF(pattern) {
    if (!window.KantuDxf?.write) fail('未加载 DXF 模块');
    const layer='BLANK';
    return window.KantuDxf.write({unit:'mm',layers:[{name:layer,color:'#2054ed',visible:true}],entities:pattern.rings.map((points,i)=>
      ({id:String(i+1),type:'polyline',layer,layout:'Model',points,closed:true})),warnings:[]});
  }
  window.KantuModelAnalysis=Object.freeze({geometry,meshInfo,thickness,scalarModes,fieldOptions,field,palette,colorAt,linear,
    scalarCSV,readScalars,validFinish,scan,flatPattern,patternDXF});
  window.KantuStudio?.register('model-analysis','三维材质与网格','材质、标量着色、壁厚和装配干涉',()=>{
    window.KantuStudio.model();window.KantuModelLab.tab('finish');
  },'home');
})();
