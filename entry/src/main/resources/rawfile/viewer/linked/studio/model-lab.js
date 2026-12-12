// SPDX-License-Identifier: GPL-3.0-or-later
// Mesh analysis always uses the assembled pose, in millimetres. Display offsets stay on scene nodes.
(() => {
  'use strict';
  const xyz = [0, 1, 2];
  const axes = 'XYZ';
  const add = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const scale = (p, k) => [p[0]*k, p[1]*k, p[2]*k];
  const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const norm = p => Math.hypot(p[0], p[1], p[2]);
  const unit = p => scale(p, 1/(norm(p) || 1));
  const midpoint = (a, b) => scale(add(a, b), .5);
  const fail = text => { throw new Error(text); };
  const bounds = () => ({min:[Infinity,Infinity,Infinity], max:[-Infinity,-Infinity,-Infinity]});
  function extend(box, p) {
    for (let j = 0; j < 3; j++) {
      if (p[j] < box.min[j]) box.min[j] = p[j];
      if (p[j] > box.max[j]) box.max[j] = p[j];
    }
  }
  function merged(items) {
    if (!items.length) fail('请选择至少一个零件');
    const box = bounds();
    for (const b of items) { extend(box, b.min); extend(box, b.max); }
    return {...box, size:sub(box.max, box.min), center:midpoint(box.min, box.max)};
  }
  function vertex(mesh, i) {
    const {positions:p, index, matrix:m} = mesh;
    const k = (index ? index[i] : i)*3, x=p[k], y=p[k+1], z=p[k+2];
    const v = m ? xyz.map(j => m[j]*x + m[j+4]*y + m[j+8]*z + m[j+12]) : [x,y,z];
    if (!Number.isInteger(k) || k<0 || !v.every(Number.isFinite)) fail('网格坐标或三角面索引无效');
    return v;
  }
  function faces(mesh, visit) {
    if(mesh.points) return;
    const first = mesh.first ?? 0, end = first+mesh.count;
    const limit = mesh.index?.length ?? mesh.positions.length/3;
    if (!Number.isInteger(first) || first<0 || !Number.isInteger(end) || end>limit || !(mesh.count>0) || mesh.count%3)
      fail('零件没有有效的三角网格');
    for (let i=first; i<end; i+=3) visit(vertex(mesh,i), vertex(mesh,i+1), vertex(mesh,i+2));
  }
  function groupMeshes(meshes) {
    const groups = new Map();
    for (const mesh of meshes) {
      const {index, name} = mesh.part;
      if (!groups.has(index)) groups.set(index, {index, name:name || `零件 ${index+1}`, meshes:[], ...bounds(), triangles:0});
      const part = groups.get(index);
      faces(mesh, (a,b,c) => {extend(part,a); extend(part,b); extend(part,c);});
      if (mesh.points) {
        for(let i=mesh.first;i<mesh.first+mesh.count;i++) extend(part,vertex(mesh,i));
        part.points=(part.points||0)+mesh.count;
      } else part.triangles += mesh.count/3;
      part.meshes.push(mesh);
    }
    if (!groups.size) fail('请先打开带三角网格的三维模型');
    return Array.from(groups.values(), p => Object.assign(p, merged([p])));
  }
  // Weld duplicated face seams. An undirected edge must occur twice, in opposite directions.
  // Shift tetrahedra to a local origin to avoid subtracting large world coordinates.
  function properties(part) {
    if (part.stats) return part.stats;
    const edges = new Map(), ids = new Map(), origin = part.center;
    const eps = Math.max(1e-10, norm(part.size)*1e-9);
    let area=0, signed=0, degenerate=0, open=0, invalid=0;
    const moment = [0,0,0];
    const weld = p => {
      const key = p.map(x => Math.round(x/eps)).join(',');
      if (!ids.has(key)) ids.set(key, ids.size);
      return ids.get(key);
    };
    function edge(a,b) {
      const key = Math.min(a,b)*0x4000000 + Math.max(a,b);
      const old = edges.get(key);
      if (old === undefined) edges.set(key, a<b?1:-1);
      else if (old === (a<b?-1:1)) edges.set(key,0);
      else edges.set(key,2);
    }
    for (const mesh of part.meshes) faces(mesh, (a,b,c) => {
      a=sub(a,origin); b=sub(b,origin); c=sub(c,origin);
      const normal = cross(sub(b,a), sub(c,a));
      const twice = norm(normal);
      if (twice <= eps*eps) { degenerate++; return; }
      area += twice*.5;
      const i=weld(a), j=weld(b), k=weld(c);
      if (i===j || j===k || k===i) { invalid++; return; }
      edge(i,j); edge(j,k); edge(k,i);
      const v = dot(a, normal)/6;
      signed += v;
      for (let d=0; d<3; d++) moment[d] += (a[d]+b[d]+c[d])*v/4;
    });
    for (const n of edges.values()) { if (n===2) invalid++; else if (n!==0) open++; }
    const closed = !open && !invalid && Math.abs(signed)>eps**3;
    const center = closed ? add(origin,scale(moment,1/signed)) : null;
    part.stats = {area, open, invalid, degenerate, closed, winding:Math.sign(signed), volume:closed ? Math.abs(signed) : null, center};
    return part.stats;
  }
  // Density in g/cm³. A non-solid part makes the assembly mass and centroid indeterminate.
  function analyze(parts, density=7.85) {
    const box=merged(parts), warnings=[];
    let area=0, volume=0, mass=0, triangles=0, solid=true, moment=[0,0,0];
    const rows=parts.map(p => {
      const s=properties(p), rho=typeof density==='function'?density(p):density;
      if (!(rho>0 && Number.isFinite(rho))) fail('请输入大于零的密度');
      const grams=s.closed ? s.volume*rho/1000 : null;
      area += s.area; triangles += p.triangles;
      if (s.closed) {
        volume += s.volume; mass += grams;
        moment=add(moment,scale(sub(s.center,box.center),grams));
      } else {
        solid=false;
        const why = [s.open && `开口边 ${s.open} 条`, s.invalid && `非流形或朝向异常边 ${s.invalid} 条`].filter(Boolean);
        warnings.push(`${p.name} · ${why.join('，') || '有效体积为零'}`);
      }
      if (s.degenerate) warnings.push(`${p.name} · 已略过 ${s.degenerate} 个退化三角面`);
      return {index:p.index, name:p.name, ...s, density:rho, mass:grams, size:p.size};
    });
    return {...box, area, volume:solid?volume:null, mass:solid?mass:null, triangles, warnings, rows,
      centroid:solid && mass>0 ? add(box.center,scale(moment,1/mass)) : null};
  }

  // AABB hierarchy prunes triangle pairs. Only triangle intersection or a point inside
  // both solids can establish penetration. Coincident faces alone are not sufficient.
  function overlaps(a,b,e) {
    return xyz.every(i => a.min[i]<=b.max[i]+e && b.min[i]<=a.max[i]+e);
  }
  function hierarchy(part) {
    const triangles=[];
    for (const mesh of part.meshes) faces(mesh,(a,b,c) => {
      const normal=cross(sub(b,a),sub(c,a));
      if (!norm(normal)) return;
      const box=bounds(); extend(box,a); extend(box,b); extend(box,c);
      triangles.push({...box, v:[a,b,c], n:unit(normal)});
    });
    if (!triangles.length) fail('所选零件没有可检测的有效三角面');
    function split(items) {
      const node=merged(items);
      if (items.length<=8) return {...node, items};
      const k=node.size.indexOf(Math.max(...node.size)), mid=items.length>>1;
      items.sort((a,b) => (a.min[k]+a.max[k])-(b.min[k]+b.max[k]));
      return {...node, children:[split(items.slice(0,mid)),split(items.slice(mid))]};
    }
    return {root:split(triangles.slice()), triangles};
  }
  function planeCut(points, d, eps) {
    const out=[];
    for (let i=0; i<3; i++) {
      const j=(i+1)%3;
      if (Math.abs(d[i])<=eps) out.push(points[i]);
      else if (Math.abs(d[j])>eps && d[i]*d[j]<0)
        out.push(add(points[i],scale(sub(points[j],points[i]),d[i]/(d[i]-d[j]))));
    }
    return out;
  }
  function coplanar(a,b,e) {
    let poly=a.v;
    for (let i=0; i<3 && poly.length; i++) {
      const q=b.v[i], n=unit(cross(b.n,sub(b.v[(i+1)%3],q)));
      const clipped=[];
      for (let j=0;j<poly.length;j++) {
        const p=poly[j], r=poly[(j+1)%poly.length];
        const d=dot(sub(p,q),n), f=dot(sub(r,q),n);
        if (d>=-e) clipped.push(p);
        if ((d>e && f< -e) || (d< -e && f>e)) clipped.push(add(p,scale(sub(r,p),d/(d-f))));
      }
      poly=clipped;
    }
    if (!poly.length) return null;
    const point=scale(poly.reduce(add),1/poly.length);
    return {point, normal:b.n, patch:poly.some((v,i) => norm(cross(sub(v,point),sub(poly[(i+1)%poly.length],point)))>e*e)};
  }
  function intersect(a,b,e) {
    const da=a.v.map(v=>dot(sub(v,b.v[0]),b.n)), db=b.v.map(v=>dot(sub(v,a.v[0]),a.n));
    if ([da,db].some(d => Math.min(...d)>e || Math.max(...d)<-e)) return null;
    const n=cross(a.n,b.n);
    if (norm(n)<1e-12) return coplanar(a,b,e);
    const axis=unit(n), points=planeCut(a.v,da,e), other=planeCut(b.v,db,e);
    if (!points.length || !other.length) return null;
    const start=points[0], t=p=>dot(sub(p,start),axis), x=points.map(t), y=other.map(t);
    const lo=Math.max(Math.min(...x),Math.min(...y)), hi=Math.min(Math.max(...x),Math.max(...y));
    if (lo>hi+e) return null;
    const proper=hi-lo>e && [da,db].every(d=>Math.min(...d)<-e && Math.max(...d)>e);
    return {point:add(start,scale(axis,(lo+hi)/2)), proper, normal:b.n};
  }
  // Generalized winding number. Exclude boundary points, including a vertex or an edge.
  function inside(point, tree, eps) {
    if (xyz.some(i=>point[i]<=tree.root.min[i]+eps || point[i]>=tree.root.max[i]-eps)) return false;
    let angle=0;
    for (const t of tree.triangles) {
      const [a,b,c]=t.v.map(p=>sub(p,point)), x=norm(a), y=norm(b), z=norm(c);
      if (Math.min(x,y,z)<=eps) return false;
      if (Math.abs(dot(a,t.n))<=eps && t.v.every((p,i)=>{
        const edge=sub(t.v[(i+1)%3],p);
        return dot(cross(edge,sub(point,p)),t.n)>=-eps*norm(edge);
      })) return false;
      angle += 2*Math.atan2(dot(a,cross(b,c)),x*y*z+dot(a,b)*z+dot(b,c)*x+dot(c,a)*y);
    }
    return Math.abs(angle)>2*Math.PI;
  }
  function interference(a,b,cache) {
    if (!a || !b || a.index===b.index) fail('请选择两个不同零件');
    const eps=Math.max(1e-10,Math.max(norm(a.size),norm(b.size))*1e-9);
    if (!overlaps(a,b,eps)) return {kind:'clear'};
    const closed=properties(a).closed && properties(b).closed;
    const getTree=p=>{
      if (cache?.has(p)) return cache.get(p);
      const tree=hierarchy(p); cache?.set(p,tree); return tree;
    };
    const ta=getTree(a), tb=getTree(b);
    let tested=0, touch=null, crossPoint=null;
    const patches=[];
    function walk(x,y) {
      if (!overlaps(x,y,eps) || crossPoint) return;
      if (x.children) return x.children.forEach(z=>walk(z,y));
      if (y.children) return y.children.forEach(z=>walk(x,z));
      for (const f of x.items) for (const g of y.items) {
        if (!overlaps(f,g,eps)) continue;
        if (++tested>1200000) fail('相邻三角面过多，未完成检查。请分件或降低网格精度');
        const hit=intersect(f,g,eps);
        if (!hit) continue;
        if (hit.proper) { crossPoint=hit.point; return; }
        if (hit.patch && patches.length<24) patches.push(hit);
        touch ||= hit.point;
      }
    }
    walk(ta.root,tb.root);
    if (!closed) return {kind:crossPoint || touch ? 'surface' : 'unknown', point:crossPoint || touch};
    if (crossPoint) return {kind:'overlap',point:crossPoint};
    if (xyz.some(i=>Math.min(a.max[i],b.max[i])-Math.max(a.min[i],b.min[i])<=eps))
      return touch ? {kind:'contact',point:touch} : {kind:'clear'};
    for (const hit of patches) for (const dir of [-1,1]) {
      const p=add(hit.point,scale(hit.normal,dir*eps*8));
      if (inside(p,ta,eps) && inside(p,tb,eps)) return {kind:'overlap',point:hit.point};
    }
    // Test both ways for fully contained solids and exact contacts along triangulation seams.
    for (const [s,t] of [[ta,tb],[tb,ta]]) {
      const seen=new Set();
      for (const f of s.triangles) {
        if (!overlaps(f,t.root,eps)) continue;
        const center=scale(f.v.reduce(add),1/3);
        for (const p of [center,...f.v]) {
          const k=p.join(',');
          if (seen.has(k)) continue;
          seen.add(k);
          if (!xyz.every(i=>p[i]>t.root.min[i]+eps && p[i]<t.root.max[i]-eps)) continue;
          if ((tested+=t.triangles.length)>3000000) fail('包含关系计算量过大，未完成检查。请简化网格');
          if (inside(p,t,eps)) return {kind:'overlap',point:p};
        }
      }
    }
    return touch ? {kind:'contact',point:touch} : {kind:'clear'};
  }

  // Recover closed contours from the viewer's actual triangle cuts. The nesting depth
  // determines whether each loop is an outer wall, a hole, or an island inside a hole.
  function profile(lines, axis) {
    const [u,v]=xyz.filter(i=>i!==axis), nodes=new Map();
    function node(p) {
      const k=`${Math.round(p[u]*1e5)},${Math.round(p[v]*1e5)}`;
      if (!nodes.has(k)) nodes.set(k,{p:[p[u],p[v]], links:[]});
      return nodes.get(k);
    }
    for (const [a,b] of lines) {
      const x=node(a), y=node(b);
      if (x===y) continue;
      x.links.push(y); y.links.push(x);
    }
    const rings=[];
    for (const start of nodes.values()) {
      if (start.done) continue;
      let curr=start, prev;
      const ring=[];
      do {
        if (curr.links.length!==2 || curr.done) return {area:null, rings:[]};
        ring.push(curr.p); curr.done=true;
        [curr,prev]=[curr.links.find(n=>n!==prev),curr];
        if (!curr) return {area:null, rings:[]};
      } while (curr!==start);
      if (ring.length<3) return {area:null,rings:[]};
      rings.push(ring);
    }
    function contains(ring,[x,y]) {
      let yes=false;
      for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
        const [a,b]=ring[i], [c,d]=ring[j];
        if ((b>y)!==(d>y) && x<a+(c-a)*(y-b)/(d-b)) yes=!yes;
      }
      return yes;
    }
    let area=0;
    for (const r of rings) {
      const [x,y]=r[0];
      let twice=0;
      for (let i=1;i<r.length-1;i++) twice+=(r[i][0]-x)*(r[i+1][1]-y)-(r[i][1]-y)*(r[i+1][0]-x);
      const depth=rings.filter(t=>t!==r && contains(t,r[0])).length;
      area += (depth%2?-1:1)*Math.abs(twice)/2;
    }
    return {area:rings.length?area:null, rings};
  }
  function section(parts, axis, offset) {
    if (!window.CadFeatureMeasure?.section) fail('缺少查看器截面计算模块');
    const lines=[], contours=[];
    let area=0, perimeter=0, valid=true;
    for (const p of parts) {
      if (offset<p.min[axis] || offset>p.max[axis]) continue;
      let cut;
      try { cut=window.CadFeatureMeasure.section(p.meshes,axes[axis].toLowerCase(),offset); }
      catch (e) { if (e.message.includes('未切到')) continue; throw e; }
      const result=profile(cut.lines,axis);
      for (const line of cut.lines) lines.push(line);
      contours.push({part:p,lines:cut.lines});
      perimeter += cut.evidence.total;
      if (result.area===null) valid=false; else area+=result.area;
    }
    if (!lines.length) fail('当前剖面未切到零件，请调整位置');
    return {lines, contours, area:valid?area:null, perimeter, axis, offset};
  }

  function exportMesh(parts, format) {
    if(parts.some(p=>p.points)) fail('此网格格式不包含点集，请选取三角网格');
    const count=parts.reduce((n,p)=>n+p.triangles,0);
    if (!count) fail('没有可导出的网格');
    if (count>2000000 || (format==='obj' && count>400000)) fail('模型过大，请分件导出或使用二进制 STL');
    if (format==='stl') {
      const bytes=new Uint8Array(84+count*50), data=new DataView(bytes.buffer);
      bytes.set(new TextEncoder().encode('Kantu | assembled mesh | mm'));
      data.setUint32(80,count,true);
      let i=84;
      for (const p of parts) for (const m of p.meshes) faces(m,(a,b,c)=>{
        const n=unit(cross(sub(b,a),sub(c,a)));
        for (const vec of [n,a,b,c]) for (const x of vec) { data.setFloat32(i,x,true); i+=4; }
        i+=2;
      });
      return bytes;
    }
    if (format==='obj') {
      const out=['# Kantu | assembled mesh | mm'];
      let index=1;
      for (const p of parts) {
        out.push(`o ${p.index+1}_${p.name.replace(/[\r\n\s#\\]/g,'_')}`);
        for (const m of p.meshes) faces(m,(a,b,c)=>{
          for (const v of [a,b,c]) out.push('v '+v.join(' '));
          out.push(`f ${index} ${index+1} ${index+2}`); index+=3;
        });
      }
      return out.join('\n')+'\n';
    }
    if (format!=='glb') fail('未知导出格式');
    const binSize=count*72;
    const gltf={asset:{version:'2.0',generator:'Kantu'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],
      bufferViews:[],accessors:[],buffers:[{byteLength:binSize}]};
    let start=0;
    for (const p of parts) {
      const index=gltf.meshes.length;
      gltf.scenes[0].nodes.push(index);
      gltf.nodes.push({name:p.name,mesh:index});
      const primitive={attributes:{POSITION:index*2,NORMAL:index*2+1}};
      if (p.finish) {
        const f=p.finish;gltf.materials ||= [];primitive.material=gltf.materials.length;
        gltf.materials.push({name:p.name,alphaMode:f.opacity<1?'BLEND':'OPAQUE',doubleSided:true,
          pbrMetallicRoughness:{baseColorFactor:[...window.KantuModelAnalysis.linear(f.color),f.opacity],metallicFactor:f.metalness,roughnessFactor:f.roughness}});
      }
      gltf.meshes.push({name:p.name,primitives:[primitive]});
      gltf.bufferViews.push({buffer:0,byteOffset:start,byteLength:p.triangles*72,byteStride:24,target:34962});
      const common={bufferView:index,componentType:5126,count:p.triangles*3,type:'VEC3'};
      gltf.accessors.push({...common,min:scale(p.min,.001).map(Math.fround),max:scale(p.max,.001).map(Math.fround)},
        {...common,byteOffset:12});
      start+=p.triangles*72;
    }
    const json=new TextEncoder().encode(JSON.stringify(gltf)), padded=(json.length+3)&~3;
    const bytes=new Uint8Array(28+padded+binSize), data=new DataView(bytes.buffer);
    for (const [i,v] of [0x46546c67,2,bytes.length,padded,0x4e4f534a].entries()) data.setUint32(4*i,v,true);
    bytes.fill(32,20,20+padded); bytes.set(json,20);
    data.setUint32(20+padded,binSize,true); data.setUint32(24+padded,0x004e4942,true);
    let i=28+padded;
    for (const p of parts) for (const m of p.meshes) faces(m,(a,b,c)=>{
      const n=unit(cross(sub(b,a),sub(c,a)));
      for (const v of [a,b,c]) for (const x of [...scale(v,.001),...n]) {data.setFloat32(i,x,true); i+=4;}
    });
    return bytes;
  }
  function exportProfile(cut) {
    if (!window.KantuDxf?.write) fail('当前版本没有加载 DXF 写入模块');
    const uv=xyz.filter(i=>i!==cut.axis);
    const doc={unit:'mm',layers:[],entities:[],warnings:[]};
    for (const c of cut.contours) {
      const layer=`Part_${c.part.index+1}`;
      doc.layers.push({name:layer,visible:true,locked:false,color:'#2054ed'});
      for (const line of c.lines) doc.entities.push({id:String(doc.entities.length+1),type:'line',layer,
        points:line.map(p=>uv.map(i=>p[i])),layout:'Model'});
    }
    return window.KantuDxf.write(doc);
  }
  function exportReport(report) {
    const esc=x=>{
      let s=String(x??'');
      if (typeof x==='string' && /^[\s]*[=+@-]/.test(s)) s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    };
    const lines=[['零件','密度 g/cm³','面积 mm²','体积 mm³','质量 g','重心 X mm','重心 Y mm','重心 Z mm',
      '尺寸 X mm','尺寸 Y mm','尺寸 Z mm','开口边','异常边','退化面']];
    for (const r of report.rows) lines.push([r.name,r.density,r.area,r.volume,r.mass,...(r.center||['','','']),...r.size,
      r.open,r.invalid,r.degenerate]);
    lines.push(['合计','',report.area,report.volume,report.mass,...(report.centroid||['','','']),...report.size,'','','']);
    return '\ufeff'+lines.map(row=>row.map(esc).join(',')).join('\r\n');
  }

  // Viewer integration. Use the source buffers for all calculations. The temporary group
  // owns its display materials, draw ranges and translations and never edits the source.
  const materials = [['钢',7.85],['铝合金',2.7],['不锈钢',7.93],['铜',8.96],['钛合金',4.43],['ABS',1.05],['尼龙',1.15]];
  const units = {mm:1,cm:10,m:1000,in:25.4};
  const palette = [0x72a7ff,0xf0b765,0x64c5b6,0xb490e5,0xdb8688,0x91bf64,0x98afc6];
  const tabs = {mass:'物性',finish:'材质',appearance:'显示',mesh:'网格',assembly:'装配',config:'配置',cut:'剖切',clash:'干涉',measure:'测量',pmi:'制造',notes:'批注',views:'视图',save:'导出'};
  const filters = {distance:'两点距离',thickness:'选点壁厚',angle:'三点角度',edge:'直线棱边',face:'平面面积',diameter:'圆边直径',
    center:'圆心坐标',centerDistance:'圆心距',planeDistance:'平行面距离'};
  const clashText = {clear:'未检出干涉',overlap:'检出实体重叠',contact:'边界接触，未检出穿透',
    surface:'网格表面相交，无法确认实体重叠',unknown:'网格未闭合，无法判断实体包含'};
  const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const fmt = x => !Number.isFinite(x)?'—':String(+(Math.abs(x)>0 && Math.abs(x)<.001 ? x.toPrecision(4) : x.toFixed(4)));
  const vec = v => v.map(fmt).join('，');
  const option = (k,label,value)=>`<option value="${esc(k)}" ${String(k)===String(value)?'selected':''}>${esc(label)}</option>`;
  const choices = (map,value)=>Object.entries(map).map(([k,label])=>option(k,label,value)).join('');
  const button = (id,label,active=false,disabled=false) => `<button type="button" data-do="${id}" class="${active?'kml-hot':''}" ${disabled?'disabled':''}>${esc(label)}</button>`;
  const field = (name,label,html) => `<label class="kml-row"><span>${label}</span><select data-key="${name}">${html}</select></label>`;
  const text = s=>`<p>${esc(s)}</p>`;
  const hint = s=>window.KantuFiles?.toast ? window.KantuFiles.toast(s) : window.showStatus?.(s);
  const validPoint = p=>Array.isArray(p) && p.length===3 && p.every(x=>Number.isFinite(x) && Math.abs(x)<1e15);
  const isPMI = obj => obj.userData?.isPMI || obj.userData?.pmi;
  function sourceMeshes(s) {return window.KantuModelAppearance.sources(s);}
  function sceneData(s,parts) {
    const T=s.THREE, layer=new T.Group(), buffers=new Map();
    const mask=s.visibility?.() ?? s.model.children.map(p=>p.visible);
    for (const p of parts) {
      const group=new T.Group(); p.group=group; p.shown=mask[p.index]!==false;
      p.density=7.85; p.delta=[0,0,0];p.move=[0,0,0];
      p.properties=Object.fromEntries(p.meshes.flatMap(m=>Object.entries(m.properties||{})).filter(([k,v])=>k.length<=128 && ['string','boolean','number'].includes(typeof v)).map(([k,v])=>[k,String(v).slice(0,1000)]));
      p.baseProperties={...p.properties};
      for (const m of p.meshes) {
        const g=new T.BufferGeometry();
        if (!buffers.has(m.positions)) buffers.set(m.positions,new T.Float32BufferAttribute(m.positions,3));
        g.setAttribute('position',buffers.get(m.positions));
        if (m.index) g.setIndex(Array.from(m.index.slice(m.first,m.first+m.count)));
        else g.setDrawRange(m.first,m.count);
        const color=m.color??m.part.color??0xa6b8ca;
        const material=window.KantuModelAppearance.material(T,m,g,color);
        const obj=m.points?new m.source.constructor(g,material):new T.Mesh(g,material);
        if (m.matrix) { obj.matrixAutoUpdate=false; obj.matrix.fromArray(m.matrix); }
        obj.userData={part:p,mesh:m,color,initial:{opacity:material.opacity,transparent:material.transparent,
          depthWrite:material.depthWrite,flat:!!material.flatShading,emissive:material.emissive?.getHex?.()||0,
          roughness:material.roughness??.65,metalness:material.metalness??.08}};
        group.add(obj);
      }
      layer.add(group);
    }
    return layer;
  }
  function dispose(obj) {
    obj.removeFromParent();
    obj.traverse(o=>{o.geometry?.dispose(); o.material?.dispose();});
  }
  function identityFor(s,parts) {
    const stored=s.identity?.() || window.captureCadView?.()?.model;
    if (stored?.signature) return {name:stored.name||'模型',signature:stored.signature};
    let hash=2166136261;
    for (const p of parts) for (const m of p.meshes) {
      for (let i=m.first;i<m.first+m.count;i++) for (const n of vertex(m,i)) hash=Math.imul(hash^Math.round(n*1e5),16777619);
    }
    return {name:window.KantuFiles?.current?.()?.name||'模型',signature:(hash>>>0).toString(16)};
  }
  // WebXR camera images are opaque and valid only during the current XR frame. Copy
  // each eye to an owned GPU texture. Never export these pixels or attach the read-only
  // camera texture to a framebuffer. If any copy fails, keep the live passthrough.
  function freezeCamera(renderer,session,views) {
    if (!views?.length || session.environmentBlendMode==='additive' ||
        session.enabledFeatures?.includes?.('camera-access')===false) return null;
    const gl=renderer.getContext?.();
    if (!gl?.createVertexArray || gl.isContextLost()) return null;
    const resources=[];
    function own(resource,remove) {
      if (!resource) throw new Error('相机纹理分配失败');
      resources.push(()=>remove.call(gl,resource)); return resource;
    }
    function release() {for (const fn of resources.splice(0).reverse()) fn();}
    try {
      const binding=renderer.xr.getBinding?.() || (window.XRWebGLBinding && new window.XRWebGLBinding(session,gl));
      if (!binding?.getCameraImage) return null;
      const sources=Array.from(views,v=>{
        const c=v.camera; if (!c || !(c.width>0 && c.height>0)) return null;
        return {image:binding.getCameraImage(c),width:c.width,height:c.height};
      });
      if (sources.some(s=>!s?.image)) return null;
      function shader(kind,source) {
        const sh=own(gl.createShader(kind),gl.deleteShader); gl.shaderSource(sh,source); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw new Error('设备不支持相机纹理');
        return sh;
      }
      const program=own(gl.createProgram(),gl.deleteProgram);
      gl.attachShader(program,shader(gl.VERTEX_SHADER,'#version 300 es\n'+
        'out vec2 uv; void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.0-1.0,0.0,1.0);}'));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'#version 300 es\n'+
        'precision mediump float; uniform sampler2D source; in vec2 uv; out vec4 pixel;'+
        'void main(){pixel=vec4(texture(source,uv).rgb,1.0);}'));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('设备不支持相机定格');
      const quad=own(gl.createVertexArray(),gl.deleteVertexArray), fbo=own(gl.createFramebuffer(),gl.deleteFramebuffer);
      const sampler=own(gl.createSampler(),gl.deleteSampler);
      for (const key of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER]) gl.samplerParameteri(sampler,key,gl.LINEAR);
      for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.samplerParameteri(sampler,key,gl.CLAMP_TO_EDGE);
      const switches=[gl.BLEND,gl.CULL_FACE,gl.DEPTH_TEST,gl.STENCIL_TEST,gl.SCISSOR_TEST,gl.RASTERIZER_DISCARD];
      function drawPass(draw) {
        const read=key=>gl.getParameter(key);
        const current=read(gl.CURRENT_PROGRAM), va=read(gl.VERTEX_ARRAY_BINDING), frame=read(gl.DRAW_FRAMEBUFFER_BINDING);
        const viewport=read(gl.VIEWPORT), mask=read(gl.COLOR_WRITEMASK), active=read(gl.ACTIVE_TEXTURE);
        const enabled=switches.filter(k=>gl.isEnabled(k)); gl.activeTexture(gl.TEXTURE0);
        const tex=read(gl.TEXTURE_BINDING_2D), oldSampler=read(gl.SAMPLER_BINDING);
        try {
          for (const key of enabled) gl.disable(key);
          gl.colorMask(true,true,true,true); gl.useProgram(program);gl.bindVertexArray(quad);gl.bindSampler(0,sampler);
          draw();
          if (gl.isContextLost() || gl.getError()!==gl.NO_ERROR) throw new Error('相机纹理读取失败');
        } finally {
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,frame); gl.viewport(...viewport); gl.colorMask(...mask);
          gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindSampler(0,oldSampler);gl.activeTexture(active);
          gl.useProgram(current);gl.bindVertexArray(va);for (const key of enabled) gl.enable(key);
        }
      }
      function blit(texture,x,y,w,h) {
        if (!(w>0 && h>0)) throw new Error('缺少相机视口');
        gl.viewport(x,y,w,h); gl.bindTexture(gl.TEXTURE_2D,texture);gl.drawArrays(gl.TRIANGLES,0,3);
      }
      const textures=[];
      drawPass(()=>{
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo);
        for (const src of sources) {
          const ratio=Math.min(1,2048/Math.max(src.width,src.height));
          const w=Math.max(1,Math.round(src.width*ratio)), h=Math.max(1,Math.round(src.height*ratio));
          const tex=own(gl.createTexture(),gl.deleteTexture); textures.push(tex);
          gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
          gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
          if (gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('无法复制相机帧');
          blit(src.image,0,0,w,h);
        }
      });
      sources.length=0;
      return {release,draw(cameras) {
        drawPass(()=>textures.forEach((tex,i)=>{
          const v=cameras[i]?.viewport; if(!v) throw new Error('视口不可用');
          blit(tex,v.x,v.y,v.z,v.w);
        }));
      }};
    } catch {release();return null;}
  }

  function mount(s) {
    const T=s.THREE, parts=groupMeshes(sourceMeshes(s)), box=merged(parts), identity=identityFor(s,parts);
    const byId=new Map(parts.map(p=>[p.index,p])), modelSize=norm(box.size)||1;
    const layer=sceneData(s,parts), canvas=s.renderer.domElement, view=canvas.parentElement;
    const home=document.createComment('kantu-model-view'), abort=new AbortController();
    const root=document.createElement('section');
    root.id='kml'; root.dataset.kantuSurface='model'; root.setAttribute('aria-label','三维分析与审阅');
    root.innerHTML=`<header class="kml-head"><b>三维分析</b><span title="${esc(identity.name)}">${esc(identity.name)}</span>
      ${button('fit','适配')}${button('close','关闭')}</header>
      <div class="kml-main"><div class="kml-ports"><div class="kml-stage"><canvas class="kml-ink"></canvas>
      <output class="kml-status" role="status"></output></div>${['front','right','top'].map((k,i)=>`<button class="kml-port" data-do="view-${k}"><canvas></canvas><span>${['前视','右视','顶视'][i]}</span></button>`).join('')}</div>
      <div class="kml-panel"><nav aria-label="分析工具">${Object.entries(tabs).map(([k,v])=>button('tab-'+k,v)).join('')}</nav>
      <div class="kml-scroll"><div class="kml-scope"></div><div class="kml-body"></div></div></div></div>
      <div class="kml-confirm" hidden><div role="alertdialog" aria-label="未保存的审阅"><b>有未保存的审阅记录</b>
      <p>关闭后将丢失本次修改。可以先另存审阅文件。</p><div class="kml-actions">${button('cancel','继续编辑')}
      ${button('discard','放弃修改')}${button('finish','另存并关闭',true)}</div></div></div>`;
    const $=q=>root.querySelector(q), body=$('.kml-body'), stage=$('.kml-stage'), overlay=$('.kml-ink');
    const ctx=overlay.getContext('2d'), controls=s.controls(), ray=new T.Raycaster();
    const input=window.KantuPMI?.current();
    const stepInfo=input && input.name===identity.name && !s.visibility?.().includes(false)?input:null;
    const pmi=(stepInfo?.items||[]).map(m=>({...m,hidden:false}));
    s.scene.updateMatrixWorld(true);
    s.scene.traverseVisible(o=>{
      if (!isPMI(o)) return;
      const text=o.userData?.text || o.userData?.pmi?.text || o.name;
      if (!text) return;
      const id=o.userData?.pmi?.id||o.uuid;
      pmi.push({text,id,entity:'场景制造标注',sources:[id],anchors:[],point:o.getWorldPosition(new T.Vector3()).toArray()});
    });
    const savedView=window.captureCadView?.(), original=pose(), wasVisible=s.model.visible;
    const locked=controls.enabled, localClipping=s.renderer.localClippingEnabled;
    const previous=[];
    const available=p=>!!p && p.shown && !p.removed;
    const visible=()=>parts.filter(available);
    const chosen=new Set(), propHistory=[];
    function propsOK(data) {
      return data==null || (typeof data==='object' && !Array.isArray(data) && Object.entries(data).every(([k,v])=>
        k.length<=128 && typeof v==='string' && v.length<=1000));
    }
    function propertyPanel() {
      const p=scoped()[0]; if(!p) return '';
      return `<div class="kml-config"><b>分件属性 · ${esc(partName(p))}</b>${rows(Object.entries(p.properties))}
        <label class="kml-row">属性名<input data-key="propKey" maxlength="128" placeholder="例如图号"></label>
        <label class="kml-row">属性值<input data-key="propValue" maxlength="1000" placeholder="输入属性值"></label>`+
        actions(button('setProp','写入所选'),button('removeProp','删除该项'),button('undoProp','撤销属性',false,!propHistory.length))+
        button('propCSV','导出属性表 CSV')+'</div>';
    }
    function editProperties(remove) {
      const name=$('[data-key=propKey]').value.trim(), value=$('[data-key=propValue]').value.trim(), target=scoped();
      if(!name || (!remove && !value)) fail('请输入属性名和属性值');
      if(remove && !target.some(p=>Object.hasOwn(p.properties,name))) fail('范围内没有这个属性');
      propHistory.push(target.map(p=>[p,{...p.properties}]));if(propHistory.length>20)propHistory.shift();
      for(const p of target) {if(remove) delete p.properties[name];else p.properties={...p.properties,[name]:value};}
      status(`已更新 ${target.length} 件，可保存到配置`);
    }
    function propertyCSV() {
      const quote=x=>'"'+String(x).replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"';
      return '\ufeff零件号,名称,属性名,属性值\r\n'+scoped().flatMap(p=>Object.entries(p.properties).map(([k,v])=>
        [p.index+1,p.name,k,v].map(quote).join(','))).join('\r\n');
    }
    function queryParts() {
      const q=$('[data-key=query]').value.trim().toLowerCase();
      if (!q) fail('请输入零件名、属性名或值');
      const hits=visible().filter(p=>[partName(p),String(p.density),...Object.entries(p.properties).flat()].some(v=>v.toLowerCase().includes(q)));
      if (!hits.length) fail('未找到匹配零件');
      chosen.clear();for (const p of hits)chosen.add(p.index);state.scope='multi';
      status(`已选中 ${hits.length} 件`);
    }
    function multiPanel() {
      return `<details class="kml-multi-pick" open><summary>自由点选 · 已选 ${chosen.size} 件</summary><div>`+
        visible().map(p=>`<label><input type="checkbox" data-pick="${p.index}" ${chosen.has(p.index)?'checked':''}>${esc(partName(p))}</label>`).join('')+
        '</div>'+actions(button('markAll','全选'),button('invert','反选'),button('clearChoice','清空'))+'</details>';
    }
    function toggleChoice(id) {if (chosen.has(id)) chosen.delete(id);else chosen.add(id);}
    const scoped=()=>state.scope==='all'|| state.scope==='visible'?visible():state.scope==='multi'?visible().filter(p=>chosen.has(p.index)):[byId.get(+state.scope)].filter(available);
    const firstPart=()=>available(byId.get(+state.scope))?byId.get(+state.scope):null;
    const partName=p=>`${p.index+1} · ${p.name}`;
    const partOptions=value=>visible().map(p=>option(p.index,partName(p),value)).join('');
    const state={tab:'mass',scalarMode:'z',noteScope:'model',scope:parts.every(p=>p.shown)?'all':'visible',unit:'mm',bbox:true,center:true,colors:false,
      wire:false,opacity:1,explode:0,direction:'radial',axis:0,offset:box.center[0],flip:false,clipped:false,
      a:parts[0].index,b:parts[1]?.index,clash:null,filter:'distance',kind:'text',author:'',draft:'',pmi:true,showNotes:true,multi:false};
    let sectionObj=null, cut=null, report=null, measurement=null, selections=[], lastTopology=null, dirty=false;
    let notes=[], views=[], history=[], photo=null, pen=null, firstTap=null, closed=false, pending=0, animation=0;
    const photos=new Map();
    function pose() {
      const c=s.camera();
      return {eye:c.position.toArray(),up:c.up.toArray(),target:controls.target.toArray(),zoom:c.zoom,
        near:c.near,far:c.far,ortho:!!c.isOrthographicCamera,top:c.isOrthographicCamera?c.top:null};
    }
    function applyPose(v) {
      if (!!s.camera().isOrthographicCamera!==v.ortho) window.toggleProjection?.();
      const c=s.camera(); c.position.fromArray(v.eye); c.up.fromArray(v.up); controls.target.fromArray(v.target);
      c.zoom=v.zoom; c.near=v.near; c.far=v.far;
      if (c.isOrthographicCamera && v.top) {
        c.right=v.top*view.clientWidth/Math.max(1,view.clientHeight); c.left=-c.right; c.top=v.top; c.bottom=-v.top;
      }
      c.updateProjectionMatrix(); controls.update(); c.updateMatrixWorld();
    }
    function fit(items=visible()) {
      if (!items.length) return;
      const b=merged(items.map(p=>({min:add(p.min,p.delta),max:add(p.max,p.delta)})));
      const c=s.camera(), radius=Math.max(norm(b.size)/2,1e-5), aspect=view.clientWidth/Math.max(view.clientHeight,1);
      const dir=c.position.clone().sub(controls.target).normalize();
      const extent=radius*1.12/Math.max(.01,Math.min(1,aspect));
      const dist=c.isOrthographicCamera?extent*3:extent/Math.sin(c.fov*Math.PI/360);
      controls.target.fromArray(b.center); c.position.copy(controls.target).addScaledVector(dir,dist);
      c.near=Math.max(1e-6,dist/10000); c.far=dist+modelSize*10; c.zoom=c.isOrthographicCamera?c.top/extent:1;
      c.updateProjectionMatrix(); controls.update(); c.updateMatrixWorld(); requestPaint();
    }
    function status(msg) { $('.kml-status').textContent=msg; }
    function changed(text) {
      dirty=true; history.unshift({text,author:state.author,time:new Date().toISOString()}); history.length=Math.min(200,history.length);
    }
    function rawPoint(p) {return add(p.point,byId.get(p.id)?.delta||[0,0,0]);}
    let extraPlanes=null, facePlane=null, clipLimits=null, drag=null;
    const resetMoves=()=>{for (const p of parts)p.move=[0,0,0];};
    function clipByFace(h) {
      if (h.mesh.points) fail('请选择网格表面');
      const n=engineering.geometry(byId.get(h.part.index),h.mesh,h.triangle).normal;
      if (!norm(n)) fail('退化面不能建立剖切平面');
      clearCut(); facePlane={point:h.point,normal:n,offset:0,reverse:false};
      applyFace(); render();
    }
    function applyFace() {
      const f=facePlane, n=scale(f.normal,f.reverse?1:-1);
      extraPlanes=[new T.Plane(new T.Vector3(...n),-dot(n,add(f.point,scale(f.normal,f.offset))))];
      status(`选面剖切 · 法向偏移 ${fmt(f.offset)} mm`);redrawModel();
    }
    function applyBox() {
      const next=xyz.map(i=>['min','max'].map(k=>$(`[data-key=${k}${i}]`).valueAsNumber));
      if(next.some(([a,b])=>!Number.isFinite(a)||!Number.isFinite(b)||a>=b))fail('请确保剖切盒每个最小值小于最大值');
      clearCut();clipLimits=next;
      extraPlanes=next.flatMap(([a,b],k)=>{const n=[0,0,0];n[k]=1;return [new T.Plane(new T.Vector3(...n),-a),new T.Plane(new T.Vector3(...scale(n,-1)),b)];});
      status('剖切盒已应用，仅保留六个平面内的几何');
    }
    function cutTools() {
      return actions(button('faceCut',state.waitFace?'点选表面':'选面剖切',!!state.waitFace||!!facePlane),button('resetCut','清除裁切'))+
        (facePlane?rows([['所选法向',vec(facePlane.normal)]])+range('faceOffset','法向偏移',facePlane.offset,-modelSize,modelSize,modelSize/500,' mm')+button('faceFlip','反向选面',facePlane.reverse):'')+
        `<details ${clipLimits?'open':''}><summary>剖切盒 · 毫米</summary><div class="kml-xyz"><span></span><span>最小</span><span>最大</span>`+
        xyz.map(i=>`<b>${axes[i]}</b>`+['min','max'].map((k,j)=>`<input type="number" step="any" aria-label="${axes[i]} ${j?'最大':'最小'}" data-key="${k}${i}" value="${clipLimits?.[i][j]??box[k][i]}">`).join('')).join('')+
        `</div>${button('clipBox','应用剖切盒',true)}</details>`;
    }
    function dragStart(e) {
      if(state.tab!=='assembly' || !state.drag)return penStart(e);
      if(!e.isPrimary) return;
      const h=hit(e),p=byId.get(h.part.index),start=new T.Vector3(...add(h.point,p.delta));
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(s.camera().getWorldDirection(new T.Vector3()),start);
      drag={p,start,plane,original:p.move.slice()};state.scope=String(p.index);overlay.setPointerCapture(e.pointerId);
    }
    function dragMove(e) {
      if(!drag)return penMove(e); if(!e.isPrimary)return;
      const q=cast(e).intersectPlane(drag.plane,new T.Vector3());if(!q)return;
      drag.p.move=add(drag.original,q.sub(drag.start).toArray());redrawModel();status('显示位移 mm · '+vec(drag.p.move));
    }
    function dragEnd(e,cancel=false) {
      if (!drag) {if(cancel){pen=null;requestPaint();}else penEnd(e);return;}
      if(cancel) drag.p.move=drag.original;drag=null;render();
    }
    const clipped=p=>extraPlanes?extraPlanes.some(q=>q.distanceToPoint(new T.Vector3(...p))< -1e-6):state.clipped && (p[state.axis]-state.offset)*(state.flip?-1:1)>1e-6;
    const engineering=window.KantuModelAnalysis, finishHistory=[];
    let scalar=null, custom=null, meshPick=null, pattern=null, checks=null, scanToken=null;
    function materialOf(p) {
      return p.finish||{color:p.group.children[0].userData.color,...p.group.children[0].userData.initial};
    }
    function editFinish(reset) {
      const target=scoped(); if(!target.length) fail('请选择零件');
      const next=reset?null:{color:parseInt($('[data-key=paint]').value.slice(1),16),
        opacity:Number($('[data-key=alpha]').value)/100,metalness:Number($('[data-key=metal]').value)/100,
        roughness:Number($('[data-key=rough]').value)/100};
      if (!engineering.validFinish(next)) fail('请检查材质参数');
      finishHistory.push(target.map(p=>[p,p.finish]));if (finishHistory.length>20)finishHistory.shift();
      for (const p of target) p.finish=next;
      state.colors=false; clearScalar(); status(reset?'已还原原始材质':'已应用材质，可保存为装配配置');
    }
    function finishPanel() {
      const f=materialOf(scoped()[0]||parts[0]);
      return `<label class="kml-row">表面颜色<input type="color" data-key="paint" value="#${f.color.toString(16).padStart(6,'0')}"></label>`+
        range('alpha','材质不透明度',Math.round(f.opacity*100),0,100,1,'%')+
        range('metal','金属度',Math.round(f.metalness*100),0,100,1,'%')+range('rough','粗糙度',Math.round(f.roughness*100),0,100,1,'%')+
        actions(button('applyFinish','应用材质',true),button('undoFinish','撤销',false,!finishHistory.length),button('resetFinish','还原'))+
        text(`按范围内第一件显示。应用至 ${scoped().length} 件，全局不透明度 ${fmt(state.opacity*100)}%。保存配置可在下次打开时恢复材质。`)+
        actions(button('manageConfig','保存到配置'),button('out-glb','导出材质 GLB'),button('goMesh','标量与网格'),button('showAppearance','贴图与边线'))+propertyPanel();
    }
    function clearScalar() {
      if (!scalar) return;
      for (const p of parts) for(const o of p.group.children) {
        if (!o.userData.original) continue;
        o.geometry.dispose(); o.geometry=o.userData.original; delete o.userData.original;
        o.material.vertexColors=!!o.userData.originalColors; o.material.needsUpdate=true;
      }
      scalar=null;
    }
    function setScalar(manual=false) {
      const target=scoped();
      const limits=manual?['low','high'].map(k=>$(`[data-key=${k}]`).valueAsNumber):null;
      const next=engineering.field(target,state.scalarMode,custom,limits);look.before();
      clearScalar();scalar=next;
      try {
        for (const p of target) for (const o of p.group.children) {
          const m=o.userData.mesh, data=next.values.get(m), colors=new Float32Array(data.length*3);
          const positions=new Float32Array(data.length*3);
          for (let j=0;j<data.length;j++) {
            const id=(m.index?m.index[m.first+j]:m.first+j)*3;
            for(let k=0;k<3;k++) positions[3*j+k]=m.positions[id+k];
            colors.set(engineering.colorAt(data[j],next.low,next.high),j*3);
          }
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('color',new T.BufferAttribute(colors,3));
          o.userData.originalColors=o.material.vertexColors;o.userData.original=o.geometry;o.geometry=g;o.material.vertexColors=true;o.material.needsUpdate=true;
        }
      } catch (error) {clearScalar();throw error;}
      status('已按 '+engineering.fieldOptions(target)[next.mode]+' 着色');
    }
    async function readColors() {
      const file=await window.KantuFiles.pick(['csv']);if (!file || closed) return;
      if (file.bytes.length>32*1024*1024) fail('标量文件超过 32 MiB');
      const imported=engineering.readScalars(visible(),identity.signature,file.bytes,true);
      if (!scoped().every(p=>imported.has(p.index))) fail('文件仅含部分零件，请先选择同一范围');
      custom=imported;state.scalarMode='csv';setScalar();render();
    }
    function meshPanel() {
      const target=firstPart()||scoped()[0];if(!target)return text('范围内没有零件');
      const info=engineering.meshInfo(target), data=meshPick?.part.index===target.index?meshPick:null;
      const selected=data && !data.mesh.points?engineering.geometry(target,data.mesh,data.triangle):null;
      const src=data && scalar?.values.get(data.mesh);
      const picked=src && selected?Array.from(src.subarray(data.triangle*3,data.triangle*3+3)):null;
      const modes=engineering.fieldOptions(scoped());
      if(target.points){delete modes.area;delete modes.quality;delete modes.slope;delete modes.density;modes.csv='导入的逐点标量';}
      if(!Object.hasOwn(modes,state.scalarMode))state.scalarMode='z';
      const swatches=engineering.palette.map(h=>'#'+h.toString(16).padStart(6,'0')).join(',');
      return field('scalarMode','着色值',choices(modes,state.scalarMode))+
        actions(button('autoScale','自动色阶',true),button('clearScale','恢复材质',false,!scalar))+
        (scalar?`<div class="kml-legend"><span>${esc(engineering.fieldOptions(parts)[scalar.mode])}</span><div style="background:linear-gradient(90deg,${swatches})"></div>
          <label>最小<input type="number" data-key="low" value="${scalar.low}" step="any"></label>
          <label>最大<input type="number" data-key="high" value="${scalar.high}" step="any"></label>${button('rangeScale','应用范围')}</div>`:'')+
        actions(button('template','标量模板 CSV'),button('readColors','读入标量'),button('exportField',target.points?'导出点值':'导出逐面均值',false,!scalar))+
        text(target.points?'模板按点编号对齐，每点一行。':'模板按整机零件号和三角面号对齐，每面一行。数值超出范围时显示端点色。')+
        `<b>${esc(partName(target))}</b>`+rows([['网格 / 有索引',`${info.meshes} / ${info.indexed}`],['引用顶点',info.vertices],['三角面',info.triangles],
          ['开口边 / 异常边',`${info.open} / ${info.invalid}`],['退化面',info.degenerate],['最小坐标 mm',vec(target.min)],['最大坐标 mm',vec(target.max)]])+
        (target.points?rows([['采样点数',target.points],...(data?.mesh.points?[['点编号',data.pointIndex+1],['坐标 mm',vec(data.point)],['标量',fmt(src?.[data.pointIndex])]]:[])]):'')+
        (selected?rows([['三角面编号',selected.index+1],['点坐标 mm',vec(data.point)],['法向',vec(selected.normal)],
          ['面积 mm²',fmt(selected.area)],['三边 mm',vec(selected.lengths)],['质量',fmt(selected.quality)],...(picked?[['顶点标量',vec(picked)]]:[])]):text('轻点模型查看所在三角面。等边三角形质量为 1，退化面为 0。'))+
        actions(button('goWall','点测壁厚',false,!!target.points),button('blank','提取平板轮廓',false,!firstPart()||!!target.points))+
        (pattern && pattern.part===target?rows([['板厚 mm',fmt(pattern.thickness)],['轮廓数',pattern.rings.length],['净面积 mm²',fmt(pattern.area)]])+button('outBlank','导出平板 DXF',true):text('先选单件。仅提取无折弯等厚平板的实际轮廓，保留孔洞。'));
    }
    function scanResults() {
      if (scanToken) return button('stopScan','取消全件检查');
      if (!checks) return '';
      const r=checks;
      return rows([['组合数',r.total],['重叠 / 接触',`${r.overlap} / ${r.contact}`],['表面相交 / 未判定',`${r.surface} / ${r.unknown}`],['已排除',r.clear]])+
        actions(button('scanCSV','导出检查表'),button('restoreMask','恢复检查前显示'))+
        r.rows.slice(0,r.limit).map((a,i)=>button('inspectPair-'+i,`${a.a+1} ↔ ${a.b+1} · ${clashText[a.kind]}${a.reason?' · '+a.reason:''}`)).join('')+
        (r.limit<r.rows.length?button('morePairs','显示更多'):'');
    }
    async function inspectAssembly(mode) {
      const token={};scanToken=token;checks=null;const mask=parts.map(p=>p.shown);
      const target=mode==='scanSelected'?visible().filter(p=>chosen.has(p.index)):visible();state.clash=null;render();
      try {
        const r=await engineering.scan(target,{cancelled:()=>closed || scanToken!==token,progress:n=>status(`已复核 ${n} 个相邻组合`)});
        if (!closed && scanToken===token) {checks={...r,mask,limit:25};status(`已检查 ${r.total} 对，重叠 ${r.overlap} 对，未判定 ${r.unknown} 对`);}
      } finally {if(scanToken===token) {scanToken=null;render();}}
    }
    function scanReport() {
      const header=['总组合,已排除,重叠,接触,表面相交,未判定', [checks.total,checks.clear,checks.overlap,checks.contact,checks.surface,checks.unknown].join(','),
        '零件 A,零件 B,结果,X mm,Y mm,Z mm'];
      const rows=checks.rows.map(r=>[r.a+1,r.b+1,clashText[r.kind],...(r.point||['','',''])].join(','));
      return '\ufeff'+header.concat(rows).join('\r\n');
    }

    function redrawModel() {
      const direction=state.direction, k=axes.indexOf(direction), normal=[0,0,0];
      normal[state.axis]=state.flip?1:-1;
      const planes=extraPlanes || (state.clipped?[new T.Plane(new T.Vector3(...normal),state.offset*(state.flip?-1:1))]:null);
      for (const [i,p] of parts.entries()) {
        let vec=sub(p.center,box.center);
        if (norm(vec)<modelSize*.001) vec=[Math.cos(2*Math.PI*i/parts.length),Math.sin(2*Math.PI*i/parts.length),.2];
        if (k>=0) { vec=[0,0,0]; vec[k]=(i-(parts.length-1)/2)*2/parts.length; } else vec=unit(vec);
        p.delta=add(p.move,scale(vec,modelSize*state.explode*.75)); p.group.position.fromArray(p.delta); p.group.visible=available(p);
        for (const o of p.group.children) {
          look.prepare(o);
          const mat=o.material, init=o.userData.initial;
          let color=state.colors ? palette[i%palette.length] : p.finish?.color??o.userData.color;
          if (state.tab==='clash') { if (p.index===state.a) color=0x4388ff; else if (p.index===state.b) color=0xff935b; }
          else if (firstPart()===p && !p.finish && !['finish','appearance'].includes(state.tab)) color=0x397bff;
          if (mat.emissive) mat.emissive.setHex(state.scope==='multi' && chosen.has(p.index) && !mat.vertexColors ? 0x103062 : init.emissive);
          if (mat.vertexColors) color=0xffffff;
          mat.roughness=p.finish?.roughness??init.roughness; mat.metalness=p.finish?.metalness??init.metalness;
          mat.color.setHex(color); mat.wireframe=state.wire;
          const smooth=state.smooth??!init.flat;
          if(o.isMesh && smooth && !o.geometry.getAttribute('normal'))o.geometry.computeVertexNormals();
          if(o.isMesh && mat.flatShading===smooth){mat.flatShading=!smooth;mat.needsUpdate=true;}
          mat.opacity=state.opacity*(p.finish?.opacity??init.opacity);
          const transparent=mat.opacity<1 || !!mat.alphaMap || (!p.finish && init.transparent);
          if(mat.transparent!==transparent) mat.needsUpdate=true;
          mat.transparent=transparent;mat.depthWrite=!transparent && init.depthWrite!==false;
          const needs=mat.clippingPlanes?.length!==planes?.length; mat.clippingPlanes=planes;
          if (needs) mat.needsUpdate=true;
          look.paint(o);
        }
      }
      layer.updateMatrixWorld(true); s.refresh?.(); requestPaint();
    }
    function clearCut() {
      state.clipped=false;cut=null;extraPlanes=null;clipLimits=null;facePlane=null;state.waitFace=false;
      if (sectionObj) {dispose(sectionObj);sectionObj=null;}
    }
    function slice() {
      clearCut();resetMoves();state.explode=0;state.clipped=true;redrawModel();
      try {
        const items=scoped().filter(p=>p.shown);
        if (!items.length) fail('范围内没有可见零件');
        cut=section(items,state.axis,state.offset);
        const g=new T.BufferGeometry(), coords=new Float32Array(cut.lines.length*6);
        cut.lines.forEach(([a,b],i)=>{coords.set(a,6*i);coords.set(b,6*i+3);});
        g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
        sectionObj=new T.LineSegments(g,new T.LineBasicMaterial({color:0xff863b,depthTest:false,depthWrite:false}));
        sectionObj.renderOrder=1002; s.scene.add(sectionObj); status(`剖面 ${axes[state.axis]} = ${fmt(state.offset)} mm`);
      } catch (error) { status(error.message); }
      const result=$('.kml-cut-result'); if (result) result.innerHTML=cutInfo();
    }

    function requestPaint() {
      if (closed || pending) return;
      pending=requestAnimationFrame(()=>{pending=0; paint();});
    }
    function ports() {
      if (!state.multi) return;
      const cam=s.camera().clone(), dist=cam.position.distanceTo(controls.target);
      const dirs=[[0,0,1],[1,0,0],[0,1,.0001]];
      root.querySelectorAll('.kml-port canvas').forEach((c,i)=>{
        cam.position.set(...dirs[i]).normalize().multiplyScalar(dist).add(controls.target);
        cam.lookAt(controls.target); cam.updateMatrixWorld();
        s.renderer.render(s.scene,cam);
        if (c.width!==canvas.width || c.height!==canvas.height) { c.width=canvas.width; c.height=canvas.height; }
        c.getContext('2d').drawImage(canvas,0,0);
      });
      s.renderer.render(s.scene,s.camera());
    }
    function paint() {
      if (closed) return;
      const w=stage.clientWidth,h=stage.clientHeight; if (!(w && h)) return;
      const ratio=Math.min(2,window.devicePixelRatio||1);
      if (overlay.width!==Math.round(w*ratio) || overlay.height!==Math.round(h*ratio)) {
        overlay.width=Math.round(w*ratio); overlay.height=Math.round(h*ratio);
      }
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
      const c=s.camera(); c.updateMatrixWorld();
      const project=p=>{
        const q=new T.Vector3(...p).project(c);
        return q.z>=-1 && q.z<=1?[(q.x+1)*w/2,(1-q.y)*h/2]:null;
      };
      function path(points,color,width=2) {
        ctx.beginPath(); ctx.lineJoin='round'; ctx.lineCap='round'; ctx.strokeStyle=color; ctx.lineWidth=width;
        let started=false;
        for (const p of points) {
          const q=project(p);
          if (!q) {started=false;continue;}
          if (started) ctx.lineTo(...q); else ctx.moveTo(...q);
          started=true;
        }
        ctx.stroke();
      }
      function mark(p,label,color='#ffb242',image) {
        const q=project(p); if (!q) return;
        const [x,y]=q; if (x<0 || x>w || y<0 || y>h) return;
        ctx.fillStyle=color;ctx.strokeStyle='#182237';ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2); ctx.fill(); ctx.stroke();
        if (!label) return;
        ctx.font='600 12px sans-serif';
        const width=Math.min(w-8,ctx.measureText(label).width+16), left=Math.max(4,Math.min(x+6,w-width-4));
        const top=Math.max(2,Math.min(y-28,h-26));
        ctx.fillStyle='#132342ed'; ctx.fillRect(left,top,width,23);
        ctx.fillStyle='#fff'; ctx.fillText(label,left+7,top+16,Math.max(1,width-14));
        if (image?.naturalWidth) {
          const iw=Math.min(100,w/3), ih=iw*image.naturalHeight/image.naturalWidth;
          ctx.drawImage(image,Math.min(left,w-iw),top>ih?top-ih:top+23,iw,ih);
        }
      }
      if (state.tab==='mass' && report && !state.explode) {
        if (state.bbox) {
          const pts=Array.from({length:8},(_,i)=>xyz.map(k=>(i&(1<<k))?report.max[k]:report.min[k]));
          ctx.setLineDash([5,4]);
          for (let i=0;i<8;i++) for (const k of xyz) if (!(i&(1<<k))) path([pts[i],pts[i|(1<<k)]],'#61c9ff',1.3);
          ctx.setLineDash([]);
          for (const k of xyz) mark(midpoint(pts[0],pts[1<<k]),`${axes[k]} ${fmt(report.size[k]/units[state.unit])} ${state.unit}`,'#61c9ff');
        }
        if (state.center && report.centroid) mark(report.centroid,'重心');
      }
      if (state.tab==='clash' && state.clash?.point) mark(state.clash.point,'检测位置','#ff6c52');
      function drawNote(n) {
        const pts=n.points.map(rawPoint);
        if (!n.points.every(q=>byId.get(q.id)?.shown) || clipped(pts[0])) return;
        if (window.KantuSpatialMeasure?.validShape(n)) {
          for(const line of window.KantuSpatialMeasure.paths(n,pts))path(line,'#ffb542',2.5);
        } else if (pts.length>1) path(pts,n.kind==='pen'?'#ff704b':'#ffbf47',n.kind==='pen'?3:2);
        if (n.kind!=='pen') mark(pts[0],n.text,'#ffbf47',photos.get(n.photo));
      }
      if (state.showNotes) {
        for (const n of notes) if(noteInScope(n)) drawNote(n);
        for (const n of savedView?.notes||[]) if (byId.has(n.partIndex)) drawNote({text:n.text,points:[{id:n.partIndex,point:n.point}]});
      }
      if (state.pmi && pmi.length && !state.explode && visible().length===parts.length) {
        const order=state.focusPmi==null?pmi:pmi.filter((p,i)=>i!==state.focusPmi).concat(pmi[state.focusPmi]);
        for (const p of order) {
          if (!p?.point || p.hidden || clipped(p.point)) continue;
          const focused=p===pmi[state.focusPmi];
          if (focused) for (const a of p.anchors) if (!clipped(a.point)) mark(a.point,'','#62fbc7');
          mark(p.point,p.text,focused?'#ffbf47':'#65d7b7');
        }
      }
      if (state.tab==='measure') {
        if (measurement) drawNote(measurement);
        for (const p of selections) {
          const delta=byId.get(p.part.index).delta; mark(add(p.point,delta),'');
          for (const line of p.lines||[]) path(line.map(v=>add(v,delta)),'#ffbf47');
        }
      }
      if (shapeStart && state.tab==='notes' && byId.get(shapeStart.id)?.shown) mark(rawPoint(shapeStart),'第一点');
      if (pen) drawNote(pen);
      ports();
    }
    function cast(e) {
      const rect=canvas.getBoundingClientRect(), cam=s.camera(); cam.updateMatrixWorld();
      ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),cam);
      return ray.ray;
    }
    function hit(e) {
      cast(e);
      ray.params.Points.threshold=Math.max(1e-6,modelSize*.018);
      const h=ray.intersectObjects(visible().map(p=>p.group),true).find(h=>h.object.material.opacity>0 && !clipped(h.point.toArray()));
      if (!h) fail('请点选可见的零件表面');
      const {part:p,mesh}=h.object.userData, cam=s.camera();
      const half=cam.isOrthographicCamera?cam.top:cam.position.distanceTo(h.point)*Math.tan(cam.fov*Math.PI/360);
      if(mesh.points){
        const i=h.object.userData.original?h.index:mesh.index?mesh.index.indexOf(h.index):h.index;
        return {part:mesh.part,mesh,pointIndex:i,point:vertex(mesh,i)};
      }
      return {part:mesh.part, mesh, triangle:h.faceIndex-(mesh.index || h.object.userData.original || h.object.geometry.drawRange.start===0?0:mesh.first/3),point:sub(h.point.toArray(),p.delta),
        tolerance:Math.max(1e-6,half*32/(cam.zoom*stage.clientHeight)),visible:q=>!clipped(add(q,p.delta))};
    }
    const spatial=window.KantuSpatialMeasure;
    const combo=()=>Object.hasOwn(spatial.steps,state.filter);
    const shapeMode=()=>Object.hasOwn(spatial.shapes,state.kind);
    let shapeStart=null;
    function combinedMeasurement(h) {
      if(measurement){selections=[];measurement=null;}
      const sequence=spatial.steps[state.filter][1], kind=sequence[selections.length];
      if(kind!=='point' && h.mesh.points)fail('请选择具有对应特征的三角网格');
      if(kind!=='point' && lastTopology?.mesh!==h.mesh) lastTopology={mesh:h.mesh,t:window.CadFeatureMeasure.topology(h.mesh)};
      const pick=spatial.pick(kind,lastTopology?.t,h,s.native?.()||[]);
      const next=[...selections,pick];
      if(next.length===sequence.length) {
        measurement=spatial.result(state.filter,next);status(measurement.text);
      } else status(spatial.description(state.filter,next.length));
      selections=next;render();
    }
    function beginShape(point,id) {
      const anchor={id,point};
      if(!shapeStart){shapeStart=anchor;status('起点已固定，请在同件上选择终点');render();return;}
      const n=spatial.construct(state.kind,shapeStart,anchor,s.camera().getWorldDirection(new T.Vector3()).toArray());
      if(state.draft.trim())n.text=state.draft.trim();
      addNote(n);state.draft='';shapeStart=null;render();
    }
    function shapePanel() {
      const hint=state.kind==='circle3d'?'先选择圆心，再选择圆周位置':state.kind==='square3d'?'在同一零件上选择对角两点':'在同一零件上选择起点和终点';
      return `<div class="ksm-target"><strong>${hint}</strong><small>${shapeStart?'已选第一点，继续点选第二点。':'第二次点选时确定朝向，保存后与模型同步旋转。'}</small></div>`+
        `<label class="kml-row">标签<input data-key="draft" maxlength="160" placeholder="可选" value="${esc(state.draft)}"></label>`+
        (shapeStart?button('restartShape','重选起点'):'');
    }
    function measure(h) {
      if(combo())return combinedMeasurement(h);
      const filter=state.filter, api=window.CadFeatureMeasure;
      if (h.mesh.points && !['distance','angle'].includes(filter)) fail('点集可用于点距或夹角测量');
      const count=['planeDistance','centerDistance','distance'].includes(filter)?2:filter==='angle'?3:1;
      if (measurement) {selections=[]; measurement=null;}
      if (filter==='thickness') {
        const thickness=engineering.thickness(byId.get(h.part.index),h.mesh,h.triangle,h.point);
        measurement={kind:'dimension',text:`壁厚 ${fmt(thickness.value)} mm`,
          details:`同件三角面 ${thickness.entry+1} 至 ${thickness.exit+1}，沿选面内法线至首个出口。曲面受网格精度影响。`,
          points:[thickness.from,thickness.to].map(point=>({point,id:h.part.index}))};
        selections=[];status(measurement.text);render();return;
      }
      let pick={point:h.point,part:h.part};
      if (!['distance','angle'].includes(filter)) {
        if (!api) fail('特征测量模块未加载');
        if (lastTopology?.mesh!==h.mesh) lastTopology={mesh:h.mesh,t:api.topology(h.mesh)};
        pick=api.snap(filter,lastTopology.t,h,s.native?.()||[]);
      }
      const picks=[...selections,pick];
      if (picks.length<count) {selections=picks; status(`已选 ${picks.length} / ${count}，请继续点选`);requestPaint();return;}
      let label, details='装配原位 · 三角网格拾取', points=picks;
      if (filter==='distance') label=`距离 ${fmt(norm(sub(picks[1].point,picks[0].point)))} mm`;
      else if (filter==='angle') {
        const u=sub(picks[0].point,picks[1].point),v=sub(picks[2].point,picks[1].point);
        if (norm(u)*norm(v)<1e-12) fail('角度测量需要三个不同的点');
        label=`夹角 ${fmt(Math.atan2(norm(cross(u,v)),dot(u,v))*180/Math.PI)}°`;
      } else {
        const r=api.result(filter,picks,identity); label=r.text; details=`${r.method} · ${r.details}`; points=r.anchors;
      }
      selections=picks; measurement={kind:'dimension',text:label,details,points:points.map(p=>({point:p.point,id:p.part.index}))};
      status(label); render();
    }
    function noteOptions() {
      const opts={model:'整个模型',part:'仅选中关联件时'};
      views.forEach((v,i)=>opts['v'+i]='视图 · '+v.name);
      configs.forEach((v,i)=>opts['c'+i]='配置 · '+v.name);
      if (!Object.hasOwn(opts,state.noteScope)) state.noteScope='model';
      return opts;
    }
    function noteScope() {
      const k=state.noteScope, v=Number(k.slice(1));
      if(k[0]==='v' && views[v]) return {kind:'view',name:views[v].name};
      if(k[0]==='c' && configs[v]) return {kind:'config',name:configs[v].name};
      return {kind:k==='part'?'part':'model'};
    }
    function noteInScope(n) {
      const x=n.scope; if(!x || x.kind==='model')return true;
      if (x.kind==='part') return n.points.some(q=>String(q.id)===state.scope || (state.scope==='multi' && chosen.has(q.id)) || (state.scope==='visible' && byId.get(q.id)?.shown));
      return x.kind==='view'?x.name===state.viewName:x.name===state.configName;
    }
    function noteCaption(n) {
      const x=n.scope;
      return !x || x.kind==='model'?'整个模型':x.kind==='part'?'关联零件 '+[...new Set(n.points.map(p=>p.id+1))].join('、'):
        (x.kind==='view'?'视图 · ':'配置 · ')+x.name;
    }
    function addNote(n) {
      if (notes.length>=100) fail('单份审阅最多保存 100 条批注');
      const scope=noteScope(); if(scope.kind==='part')state.scope=String(n.points[0].id);
      notes.push({...n,scope,author:state.author,time:new Date().toISOString()}); changed('添加 '+n.text);
      state.showNotes=true; status('已添加批注'); render();
    }
    function tap(e) {
      const h=hit(e), id=h.part.index;
      if (state.tab==='appearance' && look.tap(h))return;
      if (state.tab==='cut' && state.waitFace) return clipByFace(h);
      if (state.tab==='mesh') {meshPick=h;pattern=null;}
      if (state.tab==='measure') return measure(h);
      if (state.tab==='notes') {
        if (mediaKind(state.kind)) {
          if(!attachment) fail('请先选择音频或视频文件');
          addNote({kind:state.kind,text:state.draft.trim()||attachment.name,media:attachment,points:[{point:h.point,id}]});
          attachment=null;state.draft='';render();return;
        }
        if (shapeMode())return beginShape(h.point,id);
        if (state.kind==='photo' && !photo) fail('请先选择照片');
        if (state.kind==='text' && !state.draft.trim()) fail('请先输入批注文字');
        addNote({points:[{point:h.point,id}],kind:state.kind,text:state.draft.trim()||'照片',photo:state.kind==='photo'?photo:undefined});
        state.draft=''; forgetDraft(); render(); return;
      }
      if (state.tab==='clash') {
        if (state.nextB) state.b=id; else state.a=id;
        state.nextB=!state.nextB; state.clash=null; status(state.nextB?'请再选择零件 B':'已选两件，点击检查干涉');
      } else if(state.scope==='multi') {toggleChoice(id);status('已选 '+chosen.size+' 件');}
      else {state.scope=String(id); status(partName(byId.get(id)));}
      if (state.clipped) slice();
      render();
    }
    function penStart(e) {
      if (!e.isPrimary) return;
      const h=hit(e), id=h.part.index, normal=s.camera().getWorldDirection(new T.Vector3());
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,new T.Vector3(...add(h.point,byId.get(id).delta)));
      pen={kind:'pen',text:'手绘',points:[{point:h.point,id}],plane}; overlay.setPointerCapture(e.pointerId);
    }
    function penMove(e) {
      if (!pen || !e.isPrimary || pen.points.length>=1500) return;
      const id=pen.points[0].id, pt=cast(e).intersectPlane(pen.plane,new T.Vector3());
      if (pt) pen.points.push({id,point:sub(pt.toArray(),byId.get(id).delta)}); requestPaint();
    }
    function penEnd(e) {
      if (!pen || !e.isPrimary) return;
      const n=pen; pen=null; delete n.plane;
      if (n.points.length>1) addNote(n);
    }

    function snapshot(name) {
      const {colors,wire,opacity,explode,direction,axis,offset,clipped,flip}=state;
      return {name,pose:pose(),mask:parts.map(p=>p.shown),style:{colors,wire,opacity,explode,direction,axis,offset,clipped,flip}};
    }
    function restore(v) {
      state.viewName=v.name;clearCut(); parts.forEach((p,i)=>p.shown=!p.removed && v.mask[i]); Object.assign(state,v.style);
      state.scope='visible'; state.clash=null; applyPose(v.pose);
      if (state.clipped) slice(); render(); status('已恢复 '+v.name);
    }
    async function loadImage(url) {
      const img=new Image();
      await new Promise((resolve,reject)=>{
        img.onload=resolve; img.onerror=()=>reject(new Error('照片解码失败')); img.src=url;
      });
      return img;
    }
    // A late permission response may arrive after the user navigates away. Never attach
    // that stream to a different capture attempt, even when the same tool is reopened.
    let capture=null, photoRequest=0, cameraHint='';
    const stopTracks=stream=>{for (const track of stream?.getTracks?.()||[]) track.stop();};
    function stopCapture() {
      const old=capture; capture=null;
      if (!old) return false;
      old.events?.abort(); stopTracks(old.stream);
      if (old.video) {old.video.pause();old.video.srcObject=null;}
      old.panel?.remove(); return true;
    }
    function cancelCapture(message='已取消拍照') {
      photoRequest++;
      if (stopCapture() && !closed) status(message);
    }
    function photoError(request,message) {
      if (request!==photoRequest || closed) return;
      stopCapture(); cameraHint=message; status(message); render();
    }
    async function receivePicture(source,width,height,request) {
      if (closed || request!==photoRequest) return;
      if (!(width>0 && height>0)) fail('相机还没有可用画面');
      const c=document.createElement('canvas'), k=Math.min(1,1024/Math.max(width,height));
      c.width=Math.max(1,Math.round(width*k)); c.height=Math.max(1,Math.round(height*k));
      c.getContext('2d').drawImage(source,0,0,c.width,c.height);
      stopCapture();
      const data=c.toDataURL('image/jpeg',.82), img=await loadImage(data);
      if (closed || request!==photoRequest) return;
      forgetDraft(); photo=data; photos.set(data,img); cameraHint='';
      status('照片已就绪，点模型表面添加批注'); render();
    }
    function forgetDraft() {
      if (photo && !notes.some(n=>n.photo===photo)) photos.delete(photo);
      photo=null;
    }
    async function receiveFile(file,request) {
      if (!file || closed || request!==photoRequest) return;
      const blob=file instanceof Blob?file:new Blob([file.bytes]);
      if (!blob.size || blob.size>16*1024*1024) fail('请选择不超过 16 MiB 的有效照片');
      const url=URL.createObjectURL(blob);
      try {
        const img=await loadImage(url);
        await receivePicture(img,img.naturalWidth,img.naturalHeight,request);
      } finally {URL.revokeObjectURL(url);}
    }
    async function choosePhoto() {
      stopCapture(); const request=++photoRequest;
      const file=await window.KantuFiles.pick(['jpg','jpeg','png','webp']);
      return receiveFile(file,request);
    }
    function captureFile() {
      stopCapture(); const request=++photoRequest;
      const input=document.createElement('input'); input.type='file'; input.accept='image/jpeg,image/png,image/webp';
      input.setAttribute('capture','environment');
      input.onchange=guard(()=>receiveFile(input.files?.[0],request)); input.click();
    }
    const nativeCamera=()=>typeof window.KantuFiles?.capture==='function' || !!window.Harmony?.studioRequest;
    async function openCamera() {
      if (capture || closed) return;
      const request=++photoRequest, native=nativeCamera();
      const pending=capture={native};
      if (native) {
        if (typeof window.KantuFiles?.capture!=='function') {
          photoError(request,'此应用版本未提供系统拍照，可选择已有照片'); return;
        }
        try {
          const file=await window.KantuFiles.capture();
          if (capture!==pending) return;
          stopCapture();
          if (!file) {status('已取消拍照');return;}
          await receiveFile(file,request);
        } catch (error) {
          photoError(request,error.name==='AbortError'?'已取消拍照':'系统相机不可用或未授权，可选择已有照片');
        }
        return;
      }
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        photoError(request,'此环境不支持实时预览，可使用系统拍照入口或选择照片'); return;
      }
      const panel=pending.panel=document.createElement('div'); panel.className='kml-camera';
      panel.setAttribute('role','dialog');panel.setAttribute('aria-label','相机预览');
      panel.innerHTML=`<video autoplay muted playsinline></video><p role="status">等待相机授权…</p>
        <div class="kml-actions">${button('cameraCancel','取消')}${button('snap','拍摄',true,true)}</div>`;
      root.append(panel);
      const video=pending.video=panel.querySelector('video'); video.muted=true;
      const events=pending.events=new AbortController();
      function unavailable() {
        if (pending===capture) photoError(request,'相机画面已中断，预览已停止。可重新拍照或选择已有照片');
      }
      try {
        const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        if (capture!==pending || closed || document.hidden) {stopTracks(stream);if(capture===pending) cancelCapture();return;}
        pending.stream=stream;
        const tracks=stream.getVideoTracks();
        if (!tracks.some(t=>t.readyState==='live')) return unavailable();
        for (const track of tracks) track.addEventListener('ended',unavailable,{signal:events.signal});
        video.addEventListener('error',unavailable,{signal:events.signal});
        video.srcObject=stream; await video.play();
        if (pending!==capture) return;
        panel.querySelector('p').textContent='拍完即关闭相机，点选模型放置照片';
        panel.querySelector('[data-do=snap]').disabled=false;
      } catch (error) {
        if (capture!==pending) return;
        const denied=['NotAllowedError','SecurityError'].includes(error.name);
        photoError(request,denied?'未获相机授权。可选择已有照片':'无法启动相机，可选择已有照片或使用系统拍照入口');
      }
    }
    async function snap() {
      const video=capture?.video, request=photoRequest; if (!video) return;
      try {await receivePicture(video,video.videoWidth,video.videoHeight,request);}
      catch {photoError(request,'拍摄失败，预览已停止。请重新拍照或选择照片');}
    }
    function photoControls() {
      const native=nativeCamera();
      return actions(button('camera','拍照',!photo),button('photo','选择照片'),photo?button('clearPhoto','撤销照片'):'')+
        (cameraHint?text(cameraHint)+(native?'':button('cameraFile','系统拍照或选图')):'')+
        (photo?`<div class="kml-item"><img src="${photo}" alt="待放置照片"><span>点模型表面添加这张照片</span></div>`:'');
    }
    let attachment=null;
    const mime={mp3:'audio/mpeg',wav:'audio/wav',ogg:'audio/ogg',m4a:'audio/mp4',aac:'audio/aac',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime'};
    const mediaKind=k=>k==='audio'||k==='video';
    function validAttachment(n) {
      if(!mediaKind(n.kind)) return !n.media;
      const media=n.media;if(!media || typeof media.name!=='string' || media.name.length>200 || typeof media.url!=='string' || media.url.length>17000000) return false;
      const type=mime[media.name.split('.').pop().toLowerCase()];
      if(typeof type!=='string'||!type.startsWith(n.kind+'/') || !media.url.startsWith('data:'+type+';base64,')) return false;
      const raw=media.url.slice(media.url.indexOf(',')+1);return raw.length%4===0 && /^[A-Za-z0-9+/]+={0,2}$/.test(raw);
    }
    async function pickMedia() {
      const kind=state.kind, exts=Object.keys(mime).filter(k=>mime[k].startsWith(kind+'/'));
      const f=await window.KantuFiles.pick(exts);if(!f || closed || state.kind!==kind)return;
      const ext=f.name.split('.').pop().toLowerCase();
      if(!exts.includes(ext)||!f.bytes.length||f.bytes.length>12*1024*1024)fail('请选择相应格式且不超过 12 MiB 的附件');
      const url=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('附件读取失败'));
        reader.readAsDataURL(new Blob([f.bytes],{type:mime[ext]}));
      });
      if (closed || state.kind!==kind)return;
      attachment={name:f.name.slice(-200),url};status('已选附件，点模型放置');render();
    }
    function mediaControl(n,i) {
      if(!n.media)return '';
      const tag=n.kind==='audio'?'audio':'video';
      return `<${tag} controls playsinline preload="metadata" class="kml-media" src="${esc(n.media.url)}"></${tag}>`+button('saveMedia-'+i,'另存附件');
    }
    function saveMedia(i) {
      const f=notes[i].media;return window.KantuFiles.save(f.name,Uint8Array.from(atob(f.url.slice(f.url.indexOf(',')+1)),c=>c.charCodeAt(0)));
    }
    function checkReview(d) {
      if (d?.format!=='kantu-model-review' || d.version!==1 || d.model?.signature!==identity.signature)
        fail('审阅文件格式不支持或模型指纹不匹配');
      const list=(x,n)=>Array.isArray(x)&&x.length<=n;
      const str=(x,n)=>typeof x==='string'&&x.length<=n;
      const coord=q=>byId.has(q?.id) && validPoint(q.point);
      const entry=n=>str(n?.text,500) && str(n.author,80) && str(n.time,50);
      const scopeOK=s=>s==null || ['model','part'].includes(s.kind) || (['view','config'].includes(s.kind) && str(s.name,100));
      const goodNote=n=>entry(n) && scopeOK(n.scope) && (['text','photo','dimension','pen','video','audio'].includes(n.kind) || spatial.validShape(n)) && validAttachment(n) && list(n.points,1500) &&
        n.points.length && n.points.every(coord) && (n.kind!=='photo' ? !n.photo :
          str(n.photo,2000000) && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(n.photo));
      function goodView(v) {
        const p=v?.pose, t=v?.style;
        return str(v?.name,100) && Array.isArray(v.mask) && v.mask.length===parts.length && v.mask.every(x=>typeof x==='boolean') &&
          v.mask.some(Boolean) && p && [p.eye,p.target,p.up].every(validPoint) && typeof p.ortho==='boolean' &&
          [p.zoom,p.near,p.far].every(x=>Number.isFinite(x)&&x>0&&x<1e15) && p.far>p.near &&
          (!p.ortho || (Number.isFinite(p.top)&&p.top>0&&p.top<1e15)) && norm(sub(p.eye,p.target))>0 && norm(p.up)>0 &&
          t && Object.keys(t).every(k=>['colors','wire','opacity','explode','direction','axis','offset','clipped','flip'].includes(k)) &&
          [t.colors,t.wire,t.clipped,t.flip].every(x=>typeof x==='boolean') && ['X','Y','Z','radial'].includes(t.direction) &&
          xyz.includes(t.axis) && Number.isFinite(t.offset) && Number.isFinite(t.opacity) && t.opacity>=.1 && t.opacity<=1 &&
          Number.isFinite(t.explode) && t.explode>=0 && t.explode<=1;
      }
      if (!list(d.notes,100) || !d.notes.every(goodNote) || !list(d.views,30) || !d.views.every(goodView) ||
          !list(d.history,200) || !d.history.every(entry)) fail('批注、视图或历史记录无效，已保留当前审阅');
    }
    async function importReview() {
      if (dirty) fail('请先另存本次审阅，再打开其他记录');
      const file=await window.KantuFiles.pick(['json']); if (!file || closed) return;
      if (file.bytes.byteLength>32*1024*1024) fail('审阅文件超过 32 MiB');
      let d; try { d=JSON.parse(new TextDecoder().decode(file.bytes)); } catch {fail('审阅文件不是有效的 JSON');}
      checkReview(d);
      const images=new Map();
      for (const n of d.notes) if (n.photo) images.set(n.photo,await loadImage(n.photo));
      if (closed || dirty) return;
      photos.clear(); for (const [k,img] of images) photos.set(k,img);
      notes=d.notes; views=d.views; history=d.history; photo=null; state.showNotes=true;
      status(`已载入 ${notes.length} 条批注、${views.length} 个视图`); render();
    }
    async function png() {
      paint(); s.renderer.render(s.scene,s.camera());
      const c=document.createElement('canvas'); c.width=canvas.width; c.height=canvas.height;
      const g=c.getContext('2d'); g.drawImage(canvas,0,0); g.drawImage(overlay,0,0,c.width,c.height);
      return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('未能生成图片')),'image/png'));
    }
    async function save(format) {
      let data,suffix=format;
      const previousEdit=history[0];
      if (format==='png') data=await png();
      else if (format==='json') {
        data=JSON.stringify({format:'kantu-model-review',version:1,model:identity,notes,views,history});
        if (new Blob([data]).size>32*1024*1024) fail('审阅文件超过 32 MiB，请减少照片');
        suffix='review.json';
      } else if (format==='csv') data=exportReport(analyze(scoped(),p=>p.density));
      else if (format==='dxf') {
        if (!cut) fail('请先生成剖面');
        data=exportProfile(cut); suffix=axes[state.axis]+'-section.dxf';
      } else data=exportMesh(scoped(),format);
      const name=String(identity.name).replace(/\.[^.]+$/,'')+(firstPart() && !['json','png'].includes(format)?'-'+(firstPart().index+1):'');
      const ok=await window.KantuFiles.save(name+'.'+suffix,data);
      if (ok===false || closed) return false;
      if (format==='json' && previousEdit===history[0]) dirty=false;
      hint('已导出 '+suffix); return true;
    }
    let xrSession=null, xrAvailable=false, xrRequest=null;
    function leaveXR() {
      if (xrRequest) {xrRequest.remove();xrRequest=null;}
      if (xrSession) xrSession.end().catch(()=>{});
    }
    async function placeXR() {
      if (!xrAvailable || xrSession || xrRequest || !visible().length) fail('当前环境无法启动平面放置，请导出 GLB');
      const panel=document.createElement('div'); panel.className='kml-xr'; panel.hidden=true;
      panel.innerHTML=`<div><div class="kml-actions">
        <button data-xr="lock" disabled>锁定观察</button><small role="status" class="kml-xr-notice"></small></div>
        <div class="kml-actions"><button data-xr="half">1∶2</button><button data-xr="one">1∶1</button><button data-xr="twice">2∶1</button>
        <button data-xr="exit">退出 AR</button></div>
        <div class="kml-actions"><button data-xr="X">剖 X</button><button data-xr="Y">剖 Y</button>
        <button data-xr="Z">剖 Z</button><button data-xr="flip">反向</button><button data-xr="off">完整</button></div>
        <label class="kml-row">剖切<input type="range" min="0" max="100" step="1"><output></output></label></div>`;
      root.append(panel); xrRequest=panel;
      let session,renderer,source,ring,ended=false;
      const cloned=[];
      let frozen=null,freezeRequested=false;
      const liveBackground='模型和视角已锁定，未取得可用相机帧，背景仍为实时画面';
      const releaseLock=()=>{
        freezeRequested=false;
        if (!frozen) return;
        renderer.xr.cameraAutoUpdate=frozen.auto; frozen.background?.release(); frozen=null;
      };
      const cleanup=()=>{
        if (ended) return; ended=true; releaseLock(); panel.remove();
        try {source?.cancel();} catch { /* The session can have already released this source. */ }
        renderer?.setAnimationLoop(null); renderer?.dispose();
        for (const m of cloned) m.dispose();
        if (ring) dispose(ring);
        if (xrRequest===panel) xrRequest=null;
        if (xrSession===session) xrSession=null;
      };
      try {
        session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test'],
          optionalFeatures:['dom-overlay','camera-access'],domOverlay:{root:panel}});
        if (closed || xrRequest!==panel) {await session.end().catch(()=>{});cleanup();return;}
        xrRequest=null; xrSession=session; session.addEventListener('end',cleanup,{once:true});
        renderer=new T.WebGLRenderer({alpha:true,antialias:true}); renderer.xr.enabled=true; renderer.localClippingEnabled=true;
        renderer.xr.setReferenceSpaceType('local'); await renderer.xr.setSession(session);
        if (ended || closed) return;
        const ref=renderer.xr.getReferenceSpace(), viewer=await session.requestReferenceSpace('viewer');
        if (ended || closed) return;
        source=await session.requestHitTestSource({space:viewer});
        if (ended) {source.cancel();return;}
        const world=new T.Scene(), cam=new T.PerspectiveCamera(), anchor=new T.Group(), asset=new T.Group();
        const b=merged(visible());
        for (const p of visible()) for (const obj of p.group.children) {
          const material=obj.material.clone(); cloned.push(material);
          const m=new T.Mesh(obj.geometry,material); m.matrixAutoUpdate=false; m.matrix.copy(obj.matrix); asset.add(m);
        }
        anchor.add(asset); anchor.visible=false; anchor.matrixAutoUpdate=false;
        const light=new T.DirectionalLight(0xffffff,1.3); light.position.set(2,3,1);
        world.add(anchor,new T.AmbientLight(0xffffff,1.1),light);
        const coords=[];
        for (let i=0;i<48;i++) for (const a of [i,i+1]) coords.push(.08*Math.cos(a*Math.PI/24),0,.08*Math.sin(a*Math.PI/24));
        const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
        ring=new T.LineSegments(g,new T.LineBasicMaterial({color:0x69fff0}));
        ring.visible=false; ring.matrixAutoUpdate=false; world.add(ring);
        const slider=panel.querySelector('input');
        let factor=1, axis=state.axis, flip=state.flip, enabled=state.clipped, preset=0;
        slider.value=enabled && b.size[axis]?100*(state.offset-b.min[axis])/b.size[axis]:50;
        const lockButton=panel.querySelector('[data-xr=lock]'), notice=panel.querySelector('.kml-xr-notice');
        function feedback(message) {
          notice.textContent=message;
          lockButton.textContent=freezeRequested?'取消锁定':frozen?'解锁观察':'锁定观察';
          lockButton.disabled=!anchor.visible;
          lockButton.setAttribute('aria-pressed',String(!!frozen)); lockButton.classList.toggle('kml-hot',!!frozen);
          if (!session.domOverlayState) status(message);
        }
        function unlock() {
          releaseLock(); feedback('已恢复实时追踪，点按圆环可重新放置');
        }
        function toggleLock() {
          if (frozen || freezeRequested) return unlock();
          if (!anchor.visible) return feedback('请先点按圆环放置模型');
          freezeRequested=true; feedback('正在锁定观察位置…');
        }
        function savePose(frame) {
          freezeRequested=false;
          const rig=renderer.xr.getCamera?.(), views=frame.getViewerPose?.(ref)?.views;
          if (!views?.length || !rig?.cameras?.length || rig.cameras.length!==views.length) {
            feedback('未获得有效视角，请等追踪稳定后重试'); return;
          }
          // Three updates the local eye transforms before each callback. Snapshot both
          // the array camera and each eye after its world transforms have been calculated.
          renderer.xr.updateCamera?.(cam);
          const transforms=[cam,rig,...rig.cameras].map(c=>({
            local:c.matrix.clone(),world:c.matrixWorld.clone(),inverse:c.matrixWorldInverse.clone(),
            projection:c.projectionMatrix.clone(),projectionInverse:c.projectionMatrixInverse.clone()
          }));
          frozen={transforms,anchor:anchor.matrix.clone(),auto:renderer.xr.cameraAutoUpdate,background:null};
          renderer.xr.cameraAutoUpdate=false;
          frozen.background=freezeCamera(renderer,session,views);
          if (!frozen.background) feedback(liveBackground);
        }
        function applyLock() {
          const rig=renderer.xr.getCamera(), cameras=[cam,rig,...rig.cameras];
          if (frozen.transforms.length!==cameras.length) {
            releaseLock();feedback('视口数量变化，已恢复实时追踪');return;
          }
          anchor.matrix.copy(frozen.anchor);anchor.matrixWorldNeedsUpdate=true;ring.visible=false;
          cameras.forEach((c,i)=>{
            const a=frozen.transforms[i];
            c.matrix.copy(a.local);c.matrix.decompose(c.position,c.quaternion,c.scale);
            c.matrixWorld.copy(a.world);c.matrixWorldInverse.copy(a.inverse);
            c.projectionMatrix.copy(a.projection);c.projectionMatrixInverse.copy(a.projectionInverse);
          });
          if (frozen.background) {
            try {
              frozen.background.draw(rig.cameras);renderer.autoClearColor=false;
              if (!frozen.shown) {frozen.shown=true;feedback('模型、视角和相机背景已定格');}
            } catch {
              frozen.background.release();frozen.background=null;feedback(liveBackground);
            }
          }
        }
        feedback('出现圆环后点按放置，再锁定观察');
        session.addEventListener('squeeze',toggleLock);
        session.addEventListener('visibilitychange',()=>{
          if (session.visibilityState==='hidden') {releaseLock();session.end().catch(()=>{});}
        });
        function updateXR() {
          const mm=.001*factor;
          asset.scale.setScalar(mm); asset.position.set(-b.center[0],-b.min[1],-b.center[2]).multiplyScalar(mm);
          anchor.updateMatrixWorld(true);
          const cut=b.min[axis]+b.size[axis]*Number(slider.value)/100;
          const normal=[0,0,0]; normal[axis]=flip?1:-1;
          // Materials expect a world-space clipping plane. Rebuild from model millimetres
          // after every placement, scale or clip change to avoid cumulative transforms.
          const planes=enabled?[new T.Plane(new T.Vector3(...normal),flip?-cut:cut).applyMatrix4(asset.matrixWorld)]:null;
          for (const m of cloned) {
            if (!!m.clippingPlanes!==enabled) m.needsUpdate=true;
            m.clippingPlanes=planes;
          }
          panel.querySelector('output').textContent=enabled?`${axes[axis]} ${fmt(cut)} mm`:'完整模型';
          for (const el of panel.querySelectorAll('button')) {
            const k=el.dataset.xr; if(k==='lock') continue;
            const active=({half:.5,one:1,twice:2})[k]===factor || (enabled && k===axes[axis]) ||
              (k==='off' && !enabled) || (k==='flip' && flip);
            el.classList.toggle('kml-hot',active); el.setAttribute('aria-pressed',String(active));
          }
        }
        panel.hidden=!session.domOverlayState;
        panel.addEventListener('beforexrselect',e=>{if(e.target!==panel)e.preventDefault();});
        panel.addEventListener('input',e=>{e.stopPropagation();enabled=true;updateXR();});
        panel.addEventListener('click',e=>{
          e.stopPropagation(); const k=e.target.dataset.xr; if (!k) return;
          if (k==='exit') {session.end().catch(()=>{});return;}
          if (k==='lock') return toggleLock();
          if (axes.includes(k)) {axis=axes.indexOf(k);enabled=true;}
          else if (k==='off') enabled=false;
          else if (k==='flip') {flip=!flip;enabled=true;}
          else factor=({half:.5,one:1,twice:2})[k]||1;
          updateXR();
        });
        updateXR();
        session.addEventListener('select',()=>{
          if (ended) return;
          if (frozen || freezeRequested) {if (!session.domOverlayState) unlock();return;}
          if (anchor.visible && !session.domOverlayState) {
            preset=(preset+1)%8; factor=[1,.5,2,1,1,1,1,1][preset]; enabled=preset>=3 && preset<=5;
            if (enabled) {axis=preset-3;slider.value=50;}
            if (preset===6) toggleLock();
            if (preset===7) {anchor.visible=false;feedback('请重新放置模型');}
          } else if (ring.visible) {
            anchor.matrix.copy(ring.matrix); anchor.matrixWorldNeedsUpdate=true; anchor.visible=true; preset=0;
            feedback('已放置，锁定时将尝试定格相机背景');
          }
          updateXR();
        });
        renderer.setAnimationLoop((time,frame)=>{
          if (!frame || ended || xrSession!==session) return;
          const clear=renderer.autoClearColor;
          try {
            if (freezeRequested) {
              try {savePose(frame);} catch {releaseLock();feedback('无法读取当前观察矩阵，已恢复实时追踪');}
            }
            if (frozen) applyLock();
            else {
              const hit=frame.getHitTestResults(source)[0]?.getPose(ref); ring.visible=!!hit;
              if (hit) {ring.matrix.fromArray(hit.transform.matrix);ring.matrixWorldNeedsUpdate=true;}
            }
            renderer.render(world,cam);
          } finally {renderer.autoClearColor=clear;}
        });
      } catch (error) {
        const cancelled=closed || ended || (!session && xrRequest!==panel);
        if (session && !ended) await session.end().catch(()=>{}); cleanup();
        if (cancelled || error.name==='AbortError') return;
        if (['NotAllowedError','SecurityError'].includes(error.name)) fail('未获 AR 授权，可导出 GLB 在兼容设备上查看');
        fail('设备未能建立 AR 平面检测，可导出 GLB 后用兼容设备查看');
      }
    }

    const actions=(...items)=>`<div class="kml-actions">${items.join('')}</div>`;
    const rows=items=>`<dl>${items.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
    function massInfo() {
      if (!scoped().length) return text('请选择可分析的零件');
      if (scoped().some(p=>p.points)) {
        report=null; const b=merged(scoped());
        return rows([['点数',scoped().reduce((n,p)=>n+(p.points||0),0)],['范围 mm',vec(b.size)]])+text('点集没有可验证的实体边界，无法估算质量及体积。')+button('goMesh','点集标量与属性',true);
      }
      const r=report=analyze(scoped(),p=>p.density), unit=state.unit, k=units[unit];
      const density=Number(new Set(r.rows.map(p=>p.density)).size===1?r.rows[0].density:0);
      const material=materials.findIndex(a=>a[1]===density);
      const quantity=(x,p)=>x===null?'无法确定':`${fmt(x/(k**p))} ${unit}${p===2?'²':'³'}`;
      const weight=r.mass===null?'无法确定':r.mass>=1000?fmt(r.mass/1000)+' kg':fmt(r.mass)+' g';
      return `<div class="kml-metrics"><div>表面积<b>${quantity(r.area,2)}</b></div><div>体积<b>${quantity(r.volume,3)}</b></div>
        <div>质量<b>${weight}</b></div><div>三角面<b>${r.triangles}</b></div></div>`+
        rows([['尺寸 XYZ',r.size.map(v=>fmt(v/k)).join(' × ')+' '+unit],['重心 XYZ',r.centroid?vec(scale(r.centroid,1/k))+' '+unit:'无法确定']])+
        (r.warnings.length?`<p class="kml-warn">${esc(r.warnings.slice(0,4).join('。'))}${r.warnings.length>4?'。其余见物性表':''}</p>`:'')+
        (state.explode?text('按装配原位计算。收拢后可查看包围盒与重心。'):actions(button('bbox','包围盒',state.bbox),button('center','重心',state.center,!r.centroid)))+
        field('unit','显示单位',choices({mm:'毫米',cm:'厘米',m:'米',in:'英寸'},unit))+
        field('material','应用材料',option(-1,density?'自定义':'混合材料',material)+materials.map(([n],i)=>option(i,n,material)).join(''))+
        `<label class="kml-row">密度 g/cm³<input type="number" data-key="density" step="any" min="0.000001" placeholder="分别设置" value="${density||''}"></label>`+
        text('默认按钢估算，可逐件指定密度。按原位网格计算，装配合计不扣除重叠。')+button('out-csv','导出物性表 CSV');
    }
    function tree() {
      const current=window.KantuFiles?.current?.(), bytes=current?.name===identity.name?current.bytes?.byteLength:null;
      const properties=rows([['文件名',identity.name],['三角面',visible().reduce((n,p)=>n+p.triangles,0)],['模型指纹',identity.signature],
        ['文件大小',bytes?fmt(bytes/1024)+' KiB':'未提供'],['原位单位','毫米']]);
      return `<details><summary>文件属性</summary>${properties}</details><details open><summary>结构树 · ${visible().length} / ${parts.filter(p=>!p.removed).length} 件可见</summary>
        <div class="kml-tree"><b>${esc(identity.name)}</b>${parts.map((p,i)=>p.removed?'':`<div><button data-do="part-${i}" class="${p===firstPart()?'kml-hot':''}">${esc(partName(p))}</button>
        ${button('show-'+i,p.shown?'隐藏':'显示')}</div>${p.meshes.length>1?`<small>${p.meshes.length} 个子网格</small>`:''}`).join('')}</div></details>`;
    }
    const range=(name,label,value,min,max,step,suffix)=>`<label class="kml-row"><span>${label}</span>
      <input type="range" data-key="${name}" min="${min}" max="${max}" step="${step}" value="${value}"><output>${fmt(value)}${suffix}</output></label>`;
    const configKey='kantu.model.config.v1:'+identity.signature+(s.visibility?.().includes(false)?'.'+parts.map(p=>p.index).join('-'):'');
    let configs=[];
    function validateConfigFile(data) {
      if (data?.format!=='kantu-model-config' || data.version!==1 || data.model?.signature!==identity.signature)
        fail('配置文件格式不支持或模型指纹不匹配');
      const valid=c=>c && typeof c.name==='string' && c.name.trim() && c.name.length<=60 &&
        [c.colors,c.wire].every(x=>typeof x==='boolean') && ['radial','X','Y','Z'].includes(c.direction) &&
        Number.isFinite(c.opacity) && c.opacity>=.1 && c.opacity<=1 && Number.isFinite(c.explode) && c.explode>=0 && c.explode<=1 &&
        Array.isArray(c.parts) && c.parts.length===parts.length && c.parts.some(q=>q?.shown===true) &&
        c.parts.every((q,i)=>q?.id===parts[i].index && typeof q.shown==='boolean' && (q.removed==null || (typeof q.removed==='boolean' && !(q.shown&&q.removed))) && (q.alias==null || (typeof q.alias==='string' && q.alias.length<=120 && q.alias.trim())) && Number.isFinite(q.density) && q.density>0 && q.density<1e6 && (q.finish==null || engineering.validFinish(q.finish)) && propsOK(q.properties));
      if (!Array.isArray(data.configs) || data.configs.length>30 || !data.configs.every(valid)) fail('配置中的零件或显示参数无效');
      return data.configs;
    }
    function configData(list) {
      return JSON.stringify({format:'kantu-model-config',version:1,model:identity,configs:list});
    }
    function storeConfigs(list) {
      if (list.length>30) fail('最多保留 30 个配置，请先移除不需要的配置');
      const data=configData(list);
      if (new Blob([data]).size>8*1024*1024) fail('配置超过 8 MiB，请减少保存的配置');
      try { window.localStorage.setItem(configKey,data); }
      catch { fail('本机存储不可用或空间不足，配置未更改'); }
      configs=list;
    }
    function saveConfig() {
      const name=$('[data-key=configName]').value.trim() || `配置 ${configs.length+1}`;
      if (configs.some(c=>c.name===name)) fail('已有同名配置，请换一个名称');
      if (!visible().length) fail('至少保留一个可见零件');
      const {colors,wire,direction,explode,opacity}=state;
      const saved={name,colors,wire,smooth:!!state.smooth,direction,explode,opacity,parts:parts.map(p=>({id:p.index,shown:available(p),removed:p.removed,alias:p.name===p.originalName?undefined:p.name,density:p.density,finish:p.finish,properties:p.properties}))};
      storeConfigs([...configs,saved]); state.configName=name;status('已保存配置 '+name);
    }
    function applyConfig(i) {
      const c=configs[i]; if (!c) return;
      stopAnimation(); clearCut(); state.scope='visible'; state.clash=null;
      for (const k of ['wire','colors','opacity','explode','direction']) state[k]=c[k];
      resetMoves();state.smooth=c.smooth===true;clearScalar();state.configName=c.name;state.viewName=null;finishHistory.length=0;propHistory.length=0;
      c.parts.forEach((q,j)=>{
        const p=parts[j]; look.restorePart(p,!!q.removed);p.name=q.alias||p.originalName;p.group.name=p.name;
        p.shown=q.shown;p.density=q.density;p.finish=q.finish??null;p.properties={...(q.properties||p.baseProperties)};
      });
      invalidateVisibility();
      status('已应用配置 '+c.name);
    }
    async function importConfigs() {
      const file=await window.KantuFiles.pick(['json']); if (!file || closed) return;
      if (file.bytes.byteLength>8*1024*1024) fail('配置文件超过 8 MiB');
      let data; try {data=JSON.parse(new TextDecoder().decode(file.bytes));} catch {fail('请选择有效的配置 JSON');}
      const incoming=validateConfigFile(data), merged=configs.slice();
      for (const c of incoming) {
        let suffix=1, name=c.name;
        while (merged.some(existing=>existing.name===name)) name=c.name.slice(0,50)+` (${++suffix})`;
        merged.push({...c,name});
      }
      storeConfigs(merged); status(`已导入 ${incoming.length} 个配置`); render();
    }
    try {
      const saved=window.localStorage.getItem(configKey);
      if (saved) configs=validateConfigFile(JSON.parse(saved));
    } catch { hint('本机配置不可用，可使用配置文件导入'); }
    function configPanel() {
      return `<div class="kml-config"><b>装配配置 · ${configs.length}</b>`+
        text('保存可见性、材料密度、拆解和显示样式。切换时保留当前视角。')+
        `<label class="kml-row">名称<input data-key="configName" maxlength="60" placeholder="配置 ${configs.length+1}"></label>`+
        actions(button('saveConfig','保存配置',true),button('readConfig','导入'),button('writeConfig','导出',false,!configs.length))+
        configs.map((c,i)=>actions(button('applyConfig-'+i,c.name),button('removeConfig-'+i,'移除'))).join('')+'</div>';
    }

    function assemblyInfo() {
      const single=firstPart() || (state.scope==='multi' && chosen.size), noSplit=parts.length<2;
      return `<label class="kml-row"><input data-key="query" type="search" placeholder="零件名、属性名、属性值">${button('queryParts','查找并选中')}</label>`+
        actions(button('isolate','隔离选件',false,!single),button('all','显示全部'),button('focus','聚焦',false,!single))+
        (noSplit?text('当前模型只有一个几何零件。'):field('direction','拆解方向',choices({radial:'按中心向外',X:'沿 X 轴',Y:'沿 Y 轴',Z:'沿 Z 轴'},state.direction))+
        range('explode','拆解',Math.round(state.explode*100),0,100,1,'%')+actions(button('play','演示拆解'),button('collapse','原位装配')))+
        actions(button('flat','平面着色',!state.smooth&&!state.wire),button('smooth','光滑着色',state.smooth&&!state.wire))+
        actions(button('drag','单件拖动',state.drag),button('resetMove','所选复位',false,!single),button('resetMoves','全部复位'))+
        (state.drag?text('在模型上拖动单件，仅改变显示位置。位移不计入物性、干涉或网格导出。'):'')+
        actions(button('colors','分件着色',state.colors),button('wire','线框',state.wire),button('ghost','透视内部',state.opacity<1))+
        range('opacity','不透明度',Math.round(state.opacity*100),10,100,1,'%')+button('manageConfig','装配配置')+tree();
    }
    function cutInfo() {
      if (extraPlanes) return text(facePlane?'已沿选中面的法向剖切。':'已启用六面剖切盒。');
      if (!cut) return text(state.clipped?'当前范围没有有效交线。':'剖切已关闭。');
      return rows([['截面积',cut.area===null?'轮廓未闭合':fmt(cut.area)+' mm²'],['交线总长',fmt(cut.perimeter)+' mm'],
        ['相交零件',cut.contours.length]])+text('橙色显示选定范围内可见件的实际交线。面积按各零件分别扣孔后相加。')+button('out-dxf','导出截面 DXF');
    }
    function cutPanel() {
      const axis=state.axis, step=(box.size[axis]||1)/500;
      return cutTools()+actions(...xyz.map(i=>button('axis-'+i,axes[i]+' 轴',!extraPlanes&&axis===i)),button('flip','反向',state.flip))+
        range('offset','位置',state.offset,box.min[axis],box.max[axis],step,' mm')+
        `<label class="kml-row">精确位置 mm<input data-key="cutAt" type="number" step="any" value="${fmt(state.offset)}"></label>`+
        actions(button('clip',state.clipped?'关闭剖切':'开启剖切',state.clipped),button('middle','居中'))+
        `<div class="kml-cut-result">${cutInfo()}</div>`;
    }
    function clashPanel() {
      const candidates=visible();
      if (candidates.length<2) return text('至少需要两个可见零件。请在装配页显示其他零件。');
      if(!available(byId.get(state.a)))state.a=candidates[0].index;
      if(!available(byId.get(state.b)))state.b=candidates.find(p=>p.index!==state.a).index;
      const r=state.clash;
      return field('a','零件 A',partOptions(state.a))+field('b','零件 B',partOptions(state.b))+
        actions(button('check','检查干涉',true),button('pair','仅看这两件'),button('all','显示全部'))+
        (r?`<p class="kml-result">${esc(clashText[r.kind])}</p>`+(r.point?rows([['检测位置',vec(r.point)+' mm']]):''):'')+
        text('蓝色为 A，橙色为 B。按原位网格检测三角面交叉和实体包含。接触与实体重叠分开显示。')+
        actions(button('scanAll','全部可见件检查',true,!!scanToken),button('scanSelected','检查多选件',false,!!scanToken||chosen.size<2))+scanResults();
    }
    function measurePanel() {
      const options={...filters,...Object.fromEntries(Object.entries(spatial.steps).map(([key,v])=>[key,v[0]]))};
      return field('filter','几何过滤',choices(options,state.filter))+
        (measurement?`<p class="kml-result">${esc(measurement.text)}</p>`+text(measurement.details):
        combo()?`<div class="ksm-target"><strong>${spatial.description(state.filter,selections.length)}</strong>
          <small>按装配原位和无限支撑线、面计算，曲边按网格估算。</small></div>`:
        text(state.filter==='angle'?'依次点选三个位置，第二点是顶点。':'在模型上点选符合过滤条件的几何要素。结果按装配原位计算。'))+
        actions(button('dimension','保存为尺寸批注',true,!measurement),button('resetMeasure','清空测量'));
    }
    const reviewButtons=()=>actions(button('out-json','另存审阅',true),button('import','打开审阅'));
    function pmiPanel() {
      const header=stepInfo?rows([['STEP 文件',stepInfo.name],['规范',stepInfo.schema||'未声明']])+stepInfo.warnings.map(text).join(''):'';
      if (!pmi.length) return header+text('未识别到显式制造信息。不会从网格尺寸推断标注。');
      const count=pmi.filter(m=>m.point).length;
      return header+actions(button('togglePmi',state.pmi?'整体隐藏':'整体显示',state.pmi),button('pmiAll','显示所有定位点'))+
        text(`${pmi.length} 条源记录，${count} 条可定位。定位会恢复原位并显示全部零件。`)+
        (state.explode || visible().length<parts.length?text('拆解或隐藏零件时暂停显示原位标注。'):'')+
        pmi.map((m,i)=>`<div class="kml-pmi" data-source="${esc(m.id)}"><b>${esc(m.id)} · ${esc(m.text)}</b>
          <small>${esc(m.entity)}</small>${m.point?text('原位坐标 '+vec(m.point)+' mm'):text('未确认三维锚点，仅显示原文')}
          ${actions(button('pmiLocate-'+i,'定位',state.focusPmi===i,!m.point),button('pmiShow-'+i,m.hidden?'显示':'隐藏',false,!m.point))}
          ${m.anchors.length>1?actions(...m.anchors.map((a,j)=>button(`instance-${i}-${j}`,`定位 ${j+1} · ${vec(a.point)}`))):''}
          <details><summary>来源与几何关联</summary>${text(m.sources.join('、'))}${m.anchors.map(a=>text(a.chain.join(' → '))).join('')}</details></div>`).join('');
    }
    function locatePmi(i) {
      const m=pmi[i]; if (!m?.point) return;
      clearCut(); stopAnimation(); state.explode=0; state.pmi=true; state.focusPmi=i; m.hidden=false;
      toggleVisible(null);
      const target=new T.Vector3(...m.point), shift=target.clone().sub(controls.target);
      const camera=s.camera(); camera.position.add(shift); controls.target.copy(target);
      controls.update(); camera.updateMatrixWorld(); status(`${m.id} · ${m.text}`);
    }
    function notesPanel() {
      return field('noteScope','批注范围',choices(noteOptions(),state.noteScope))+field('kind','批注类型',choices({text:'文字',pen:'手绘',dimension:'尺寸',photo:'照片',audio:'语音文件',video:'视频文件',...spatial.shapes},state.kind))+
        `<label class="kml-row">署名<input data-key="author" maxlength="40" value="${esc(state.author)}" placeholder="可选"></label>`+
        (shapeMode()?shapePanel():state.kind==='pen'?text('在模型表面起笔，沿当前视平面绘制。切换批注类型可继续旋转。'):
        state.kind==='dimension'?button('tab-measure','前往测量并保存尺寸',true):
        `<label class="kml-row">内容<input data-key="draft" maxlength="160" value="${esc(state.draft)}" placeholder="输入后点模型定位"></label>`+
        (state.kind==='photo'?photoControls():mediaKind(state.kind)?
          actions(button('pickMedia',attachment?'更换附件':'导入附件',true),attachment?button('clearMedia','撤销附件'):'')+
          text(attachment?attachment.name+' · 请点选绑定位置':'单个文件不超过 12 MiB。内嵌播放取决于设备解码能力，可另存原文件。'):''))+
        actions(button('toggleNotes',`批注 ${notes.length+(savedView?.notes?.length||0)}`,state.showNotes),button('togglePmi',`PMI ${pmi.length}`,state.pmi && pmi.length>0,!pmi.length))+
        (!pmi.length?text('当前场景未识别到 PMI 制造标注。'):button('tab-pmi','查看制造信息来源'))+
        notes.map((n,i)=>`<div class="kml-item">${n.photo?`<img src="${n.photo}" alt="批注照片">`:''}<span>${esc(n.text)}<small>${esc(noteCaption(n))}${noteInScope(n)?'':'（当前隐藏）'}</small><small>${esc(n.author)} ${esc(n.time.slice(0,10))}</small></span>${button('delete-'+i,'移除')}</div>${mediaControl(n,i)}`).join('')+
        reviewButtons()+`<details><summary>审阅历史 · ${history.length}</summary>${history.map(e=>text([e.time.slice(0,16).replace('T',' ')+' UTC',e.author,e.text].filter(Boolean).join(' · '))).join('')}</details>`;
    }
    function viewPanel() {
      return actions(...Object.entries({iso:'等轴',front:'前',top:'顶',right:'右',left:'左',back:'后',bottom:'底'}).map(([k,v])=>button('view-'+k,v)))+
        actions(button('multi',state.multi?'单视口':'四视口',state.multi),button('ortho',s.camera().isOrthographicCamera?'切换透视':'切换正交'))+
        `<label class="kml-row">视图名称<input data-key="viewName" maxlength="60" placeholder="视图 ${views.length+1}"></label>`+
        button('snapshot','记录当前视图',true)+views.map((v,i)=>actions(button('restore-'+i,v.name),button('removeView-'+i,'移除'))).join('')+reviewButtons();
    }
    function savePanel() {
      return `<b>原位模型</b>`+actions(button('out-stl','STL',true),button('out-obj','OBJ'),button('out-glb','GLB'))+
        text('按选取范围导出可见三角网格，不含隐藏件、移出件、显示位移、剖切、收缩和贴图。STL、OBJ 为毫米，GLB 为米。')+
        actions(button('out-png','主视图 PNG'),button('out-csv','物性表 CSV'))+reviewButtons()+
        text('审阅文件包括批注、照片、视图与历史，需配合同一模型打开。')+
        (xrAvailable?button('ar','AR 平面放置',true)+text('点按圆环放置后可锁定视角、缩放和剖切。进入 AR 会请求可选相机访问，锁定时才读取单帧。无法读取时只锁定模型和视角，背景保持实时。无屏幕控件时点按依次切换比例、三轴中剖、锁定、解锁与重新放置。'):
        text('AR 需要安全环境、WebXR 和平面检测支持。此处不可用，可导出 GLB 在兼容设备上查看。'))+tree();
    }
    function invalidateVisibility() {
      checks=null;state.clash=null;pattern=null;scanToken=null;meshPick=null;clearScalar();clearCut();
      for(const p of parts) if(!available(p)) chosen.delete(p.index);
      if(!scoped().length)state.scope='visible';
    }
    const look=window.KantuModelAppearance.create({T,parts,scope:scoped,state,first:firstPart,root,button,actions,field,choices,
      esc,text,range,render,status,clearScalar,layer,chosen,invalidate:invalidateVisibility,maxTexture:s.renderer.capabilities.maxTextureSize});
    const panels={mass:massInfo,finish:finishPanel,appearance:look.panel,mesh:meshPanel,assembly:assemblyInfo,config:configPanel,cut:cutPanel,clash:clashPanel,measure:measurePanel,pmi:pmiPanel,notes:notesPanel,views:viewPanel,save:savePanel};
    function render() {
      if (closed) return;
      root.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.do==='tab-'+state.tab)));
      const scope=$('.kml-scope');
      scope.hidden=['clash','views','measure','pmi','config'].includes(state.tab);
      scope.innerHTML=scope.hidden?'':field('scope','范围',option('all',`当前全部 · ${visible().length} 件`,state.scope)+
        option('visible',`可见 · ${visible().length} 件`,state.scope)+option('multi',`多选 · ${chosen.size} 件`,state.scope)+partOptions(state.scope))+
        (state.scope==='multi'?multiPanel():'');
      overlay.classList.toggle('kml-drawing',(state.tab==='notes' && state.kind==='pen') || (state.tab==='assembly' && state.drag));
      $('.kml-ports').classList.toggle('kml-multi',state.multi);
      body.querySelectorAll('.kml-media').forEach(el=>el.pause());
      body.innerHTML=panels[state.tab](); redrawModel();
    }

    function stopAnimation() { cancelAnimationFrame(animation); animation=0; }
    function tab(key) {
      if (state.tab!==key) {cancelCapture();leaveXR();}
      if (key!=='clash') scanToken=null;
      if (key!=='appearance') look.leave();
      if (key!=='notes')shapeStart=null;
      if (!Object.hasOwn(panels,key)) fail('未知三维工具');
      stopAnimation(); pen=null; state.tab=key;
      if (key==='cut') slice();
      if (['mass','pmi','clash'].includes(key)) resetMoves();
      if (key==='clash') {clearScalar();clearCut(); state.explode=0; state.clash=null;state.nextB=false;}
      if (key!=='cut') status(({mass:'轻点零件查看物性，拖动旋转',finish:'点选零件后编辑表面材质',appearance:'点选可见件，检查材质和网格',mesh:'轻点网格查看面属性和局部尺寸',assembly:'轻点零件或使用结构树选择',config:'保存或切换装配配置',measure:'请在模型上点选',
        pmi:'制造信息 · 选择源记录查看关联几何',notes:'选定批注类型后点模型放置',views:'调整视角后可记录当前视图',save:'选择导出格式',clash:'依次点选两个零件'})[key]);
      render(); $('.kml-scroll').scrollTop=0;
      $('nav [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    function change(el) {
      if(el.dataset.pick!=null) {toggleChoice(Number(el.dataset.pick));if (state.clipped) slice();render();return;}
      if(look.change(el))return;
      const key=el.dataset.key, val=el.value, num=Number(val);
      if (key==='kind') {cancelCapture();cameraHint='';attachment=null;shapeStart=null;}
      if (key==='scalarMode') {state.scalarMode=val;clearScalar();render();return;}
      if (key==='scope') {meshPick=null;pattern=null;state.scope=val; if (state.clipped) slice();}
      else if (key==='density' || key==='material') {
        if (key==='material' && num<0) { $('[data-key=density]').focus(); return; }
        const density=key==='density'?num:materials[num]?.[1];
        if (!(density>0 && density<1e6)) fail('密度需大于 0 且小于 100 万 g/cm³');
        for (const p of scoped()) p.density=density;
      } else if (key==='cutAt') {
        if (!val || !Number.isFinite(num) || num<box.min[state.axis] || num>box.max[state.axis]) fail('剖切位置超出模型范围');
        state.offset=num; slice();
      } else if (key==='a' || key==='b') {state[key]=num;state.clash=null;}
      else if (key==='filter') {state.filter=val;measurement=null;selections=[];}
      else if (['unit','kind','direction','noteScope'].includes(key)) state[key]=val;
      else return;
      render();
    }
    function slide(el) {
      const n=Number(el.value), key=el.dataset.key;
      if (key==='faceOffset') {facePlane.offset=n;applyFace();el.nextElementSibling.textContent=fmt(n)+' mm';return;}
      if (key==='maAngle' || key==='maShrink') {el.nextElementSibling.textContent=n+(key==='maAngle'?'°':'%');return;}
      if (['alpha','metal','rough'].includes(key)) {el.nextElementSibling.textContent=n+'%';return;}
      if (key==='offset') {
        state.offset=n; $('[data-key=cutAt]').value=fmt(n); slice();
      } else {
        if (key==='explode') {stopAnimation();clearCut();}
        state[key]=n/100;redrawModel();
      }
      el.nextElementSibling.textContent=fmt(n)+(key==='offset'?' mm':'%');
    }
    function animate() {
      stopAnimation(); clearCut();
      const start=performance.now();
      const tick=now=>{
        const f=Math.min(1,(now-start)/1300);
        state.explode=(1-Math.cos(Math.PI*f))/2; redrawModel(); fit();
        const slider=$('[data-key=explode]');
        if (slider) {slider.value=Math.round(state.explode*100);slider.nextElementSibling.textContent=slider.value+'%';}
        if (f<1) animation=requestAnimationFrame(tick); else render();
      };
      animation=requestAnimationFrame(tick);
    }
    function toggleVisible(indices) {
      for (const p of parts) p.shown=!p.removed && (!indices || indices.includes(p.index));
      if (state.clipped) slice(); redrawModel(); fit();
    }
    function setView(key) {
      const dirs={front:[0,0,1],right:[1,0,0],top:[0,1,.0001],bottom:[0,-1,.0001],left:[-1,0,0],back:[0,0,-1],iso:[1,.8,1]};
      const c=s.camera(), distance=c.position.distanceTo(controls.target);
      c.position.set(...dirs[key]).normalize().multiplyScalar(distance).add(controls.target);
      c.lookAt(controls.target); controls.update(); c.updateMatrixWorld(); requestPaint();
    }
    function pickPart(p) {
      state.scope=String(p.index); p.shown=true; status(partName(p));
      if (state.clipped) slice();
    }
    async function command(id) {
      const [key,value]=id.split('-'), i=Number(value);
      if (key==='tab') return tab(value);
      if (key==='showAppearance') return tab('appearance');
      if (key.startsWith('ma') && key!=='markAll' && key!=='manageConfig') return look.action(key,i);
      if (key==='view') return setView(value);
      if (key==='out') return save(value);
      if (key==='ar') return placeXR();
      if (key==='finish') {
        if (state.draft.trim() || photo || attachment) {
          $('.kml-confirm').hidden=true; tab('notes');
          status('还有未定位的批注，请点模型放置后另存'); return;
        }
        if (await save('json') && !dirty) close(); return;
      }
      if (key==='discard') return close();
      if (key==='close') return askClose();
      if (key==='cancel') { $('.kml-confirm').hidden=true;return; }
      if (key==='fit') return fit();
      if(key==='smooth'||key==='flat'){state.wire=false;state.smooth=key==='smooth';}
      if(key==='faceCut'){clearCut();state.waitFace=true;status('请点击一个网格表面');}
      if(key==='faceFlip'){facePlane.reverse=!facePlane.reverse;applyFace();}
      if(key==='clipBox')applyBox();
      if(key==='resetCut'){clearCut();status('裁切已关闭');}
      if(key==='drag'){clearCut();state.drag=!state.drag;status(state.drag?'拖动单件，选中后可复位':'已恢复旋转');}
      if(key==='resetMove')for (const p of scoped())p.move=[0,0,0];
      if(key==='resetMoves'||key==='collapse')resetMoves();
      if (key==='queryParts') queryParts();
      if (key==='setProp'||key==='removeProp') editProperties(key==='removeProp');
      if (key==='undoProp') for(const [p,props] of propHistory.pop()||[])p.properties=props;
      if (key==='propCSV') return window.KantuFiles.save(identity.name+'.properties.csv',propertyCSV());
      if (key==='markAll') for (const p of visible()) chosen.add(p.index);
      if (key==='clearChoice') chosen.clear();
      if (key==='invert') for (const p of visible()) toggleChoice(p.index);
      if (key==='applyFinish' || key==='resetFinish') editFinish(key==='resetFinish');
      if (key==='undoFinish') {for (const [p,f] of finishHistory.pop()||[]) p.finish=f; status('已撤销材质修改');}
      if (key==='goMesh') return tab('mesh');
      if (key==='goWall') {state.filter='thickness';measurement=null;selections=[];return tab('measure');}
      if (key==='autoScale' || key==='rangeScale') setScalar(key==='rangeScale');
      if (key==='clearScale') clearScalar();
      if (key==='readColors') return readColors();
      if (key==='template' || key==='exportField') {
        const scope=key==='template'?visible():visible().filter(p=>scalar.values.has(p.meshes[0]));
        return window.KantuFiles.save(identity.name+'.'+key+'.csv',engineering.scalarCSV(scope,identity.signature,key==='template'?null:scalar));
      }
      if (key==='blank') {const part=firstPart();pattern=null;pattern={part,...engineering.flatPattern(part)};}
      if (key==='outBlank' && pattern) return window.KantuFiles.save(identity.name+'.blank.dxf',engineering.patternDXF(pattern));
      if (['scanAll','scanVisible','scanSelected'].includes(key)) return inspectAssembly(key);
      if (key==='stopScan') {scanToken=null;status('已取消检查');}
      if (key==='morePairs') checks.limit+=25;
      if (key==='restoreMask') {parts.forEach((p,i)=>p.shown=!p.removed && checks.mask[i]);redrawModel();fit();}
      if (key==='scanCSV') return window.KantuFiles.save(identity.name+'.interference.csv',scanReport());
      if (key==='inspectPair') {
        const r=checks.rows[i];state.a=r.a;state.b=r.b;state.clash=r;toggleVisible([r.a,r.b]);status(clashText[r.kind]);
      }
      if (key==='play') return animate();
      if (key==='pickMedia')return pickMedia();
      if (key==='clearMedia')attachment=null;
      if (key==='saveMedia')return saveMedia(i);
      if (key==='photo') return choosePhoto();
      if (key==='camera') return openCamera();
      if (key==='cameraFile') return captureFile();
      if (key==='cameraCancel') return cancelCapture();
      if (key==='snap') return snap();
      if (key==='clearPhoto') {cancelCapture();forgetDraft();status('已撤销待放置照片');}
      if (key==='import') return importReview();
      if (key==='dimension') {
        if (measurement) {addNote(measurement);measurement=null;selections=[];tab('notes');} return;
      }
      if (['wire','bbox','center','colors','multi'].includes(key)) state[key]=!state[key];
      if (key==='ghost') state.opacity=state.opacity===1 ? .35 : 1;
      if (key==='ortho') window.toggleProjection?.();
      if (key==='part' && !parts[i].removed) pickPart(parts[i]);
      if (key==='show' && !parts[i].removed) {
        if (parts[i].shown && visible().length===1) fail('至少保留一个可见零件');
        parts[i].shown=!parts[i].shown; invalidateVisibility();
      }
      if (key==='isolate') {toggleVisible(scoped().map(p=>p.index));invalidateVisibility();}
      if (key==='all') toggleVisible(null);
      if (key==='focus') {const target=scoped();for(const p of target)p.shown=true;fit(target);}
      if (key==='collapse') {stopAnimation();state.explode=0;redrawModel();fit();}
      if (key==='axis') {state.axis=i;state.offset=box.center[i];slice();}
      if (key==='middle') {state.offset=box.center[state.axis];slice();}
      if (key==='flip') {state.flip=!state.flip;slice();}
      if (key==='clip') {if (state.clipped) {clearCut(); status('剖切已关闭');} else slice();}
      if (key==='pair') toggleVisible([state.a,state.b]);
      if (key==='check') {
        const a=byId.get(state.a), b=byId.get(state.b);
        if(!available(a)||!available(b))fail('请先选择两个可见件');
        state.clash=interference(a,b); status(clashText[state.clash.kind]);
      }
      if (key==='restartShape') {shapeStart=null;status('请重新选择起点');}
      if (key==='resetMeasure') {measurement=null;selections=[];status('请重新点选');}
      if (key==='toggleNotes') state.showNotes=!state.showNotes;
      if (key==='togglePmi') state.pmi=!state.pmi;
      if (key==='pmiLocate') locatePmi(i);
      if (key==='instance') {
        const j=Number(id.split('-')[2]);pmi[i].point=pmi[i].anchors[j].point;locatePmi(i);
      }
      if (key==='pmiShow') {pmi[i].hidden=!pmi[i].hidden; if(!pmi[i].hidden) state.pmi=true;}
      if (key==='pmiAll') {state.pmi=true;state.focusPmi=null;for (const m of pmi) m.hidden=false;}
      if (key==='manageConfig') return tab('config');
      if (key==='saveConfig') saveConfig();
      if (key==='applyConfig') applyConfig(i);
      if (key==='removeConfig') storeConfigs(configs.filter((c,j)=>j!==i));
      if (key==='readConfig') return importConfigs();
      if (key==='writeConfig') return window.KantuFiles.save(identity.name+'.config.json',configData(configs));
      if (key==='delete') {
        const removed=notes.splice(i,1)[0]; changed('移除 '+removed.text);
        if (removed.photo && removed.photo!==photo && !notes.some(n=>n.photo===removed.photo)) photos.delete(removed.photo);
      }
      if (key==='removeView') {changed('移除视图 '+views[i].name);views.splice(i,1);}
      if (key==='restore') return restore(views[i]);
      if (key==='snapshot') {
        if (views.length>=30) fail('单份审阅最多记录 30 个视图');
        const name=$('[data-key=viewName]').value.trim()||`视图 ${views.length+1}`;
        if (views.some(v=>v.name===name)) fail('已有同名视图，请更换名称');
        state.viewName=name;views.push(snapshot(name)); changed('记录视图 '+name);status('已记录 '+name);
      }
      render();
    }
    function askClose() {
      if (!dirty && !state.draft.trim() && !photo && !attachment) close();
      else $('.kml-confirm').hidden=false;
    }
    function back() {
      if (capture) {cancelCapture();return true;}
      if (shapeStart) {shapeStart=null;render();return true;}
      if (xrSession || xrRequest) {leaveXR();return true;}
      if (!$('.kml-confirm').hidden) $('.kml-confirm').hidden=true;
      else if (state.tab!=='mass') tab('mass');
      else askClose();
      return true;
    }
    const resize=new ResizeObserver(()=>{requestPaint();});
    function close() {
      if (closed) return; closed=true; active=null; stopAnimation(); cancelAnimationFrame(pending);
      body.querySelectorAll('.kml-media').forEach(el=>el.pause()); attachment=null;
      cancelCapture(); photos.clear(); abort.abort(); resize.disconnect(); controls.removeEventListener('change',requestPaint);
      leaveXR();
      scanToken=null;clearScalar();clearCut();look.dispose();dispose(layer); s.model.visible=wasVisible; s.renderer.localClippingEnabled=localClipping;
      for (const [o,visible] of previous) o.visible=visible;
      if (home.parentNode) home.replaceWith(view);
      root.remove(); controls.enabled=locked; applyPose(original); s.refresh?.();
    }
    function guard(fn) {
      return async e=>{
        try {await fn(e);} catch (error) {
          if (closed || error.name==='AbortError') return;
          const msg=error.message||'操作未完成'; status(msg);
          if (e?.type!=='pointerup') hint(msg);
        }
      };
    }
    const on=(target,name,handler)=>target.addEventListener(name,guard(handler),{signal:abort.signal});
    try {
      view.before(home); document.body.append(root); stage.prepend(view);
      for (const o of s.scene.children) if (o!==s.model && !o.isLight) {previous.push([o,o.visible]);o.visible=false;}
      s.model.visible=false; s.scene.add(layer); controls.enabled=true; s.renderer.localClippingEnabled=true;
      resize.observe(stage); controls.addEventListener('change',requestPaint);
      on(window,'pagehide',()=>{cancelCapture();leaveXR();});
      on(document,'visibilitychange',()=>{if (document.hidden && capture && !capture.native) cancelCapture('预览已停止');});
      on(root,'click',e=>{const b=e.target.closest('button[data-do]'); if (b) return command(b.dataset.do);});
      on(root,'input',e=>{
        const el=e.target; if (el.type==='range') slide(el);
        if (['draft','author'].includes(el.dataset.key)) state[el.dataset.key]=el.value;
      });
      on(root,'change',e=>{ if(e.target.type!=='range') change(e.target); });
      const onStage=(name,fn)=>stage.addEventListener(name,guard(e=>{
        if(e.target===canvas) fn(e);
      }),{signal:abort.signal,capture:true});
      onStage('pointerdown',e=>{firstTap=e.isPrimary && e.button===0?[e.clientX,e.clientY]:null;});
      onStage('pointercancel',()=>{firstTap=null;});
      onStage('pointerup',e=>{
        const start=firstTap; firstTap=null;
        if (start && e.isPrimary && Math.hypot(start[0]-e.clientX,start[1]-e.clientY)<6) tap(e);
      });
      on(overlay,'pointerdown',dragStart);on(overlay,'pointermove',dragMove);on(overlay,'pointerup',dragEnd);
      on(overlay,'pointercancel',e=>dragEnd(e,true));
      on(document,'keydown',e=>{ if(e.key==='Escape' && !document.querySelector('dialog[open]')) {e.preventDefault();back();} });
      tab('mass');
      requestAnimationFrame(()=>{if(!closed)fit();});
      if (window.isSecureContext && navigator.xr?.isSessionSupported && T.PerspectiveCamera)
        navigator.xr.isSessionSupported('immersive-ar').then(ok=>{xrAvailable=ok; if (state.tab==='save') render();}).catch(()=>{});
    } catch (error) {close();throw error;}
    return {close,back,tab,visible};
  }
  let active=null;
  function open() {
    if (active) return true;
    try {
      if (!window.KantuScene?.model?.children?.length) fail('请先打开三维模型');
      active=mount(window.KantuScene); return true;
    } catch (error) {hint(error.message);return false;}
  }
  function modelParts() {
    if (!window.KantuScene?.model?.children?.length) fail('请先打开三维模型');
    return active?active.visible():groupMeshes(sourceMeshes(window.KantuScene));
  }
  window.KantuModelLab=Object.freeze({open,close:()=>active?.close(),back:()=>active?.back()??false,
    modelParts,vertex,faces,tab:key=>active?.tab(key),toGLB:()=>exportMesh(modelParts(),'glb'),
    groupMeshes,analyze,section,profile,interference,exportMesh,exportProfile,exportReport});
})();
