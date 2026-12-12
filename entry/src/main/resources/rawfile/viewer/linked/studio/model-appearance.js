// SPDX-License-Identifier: GPL-3.0-or-later
// Preview-only display data. Geometry descriptors and borrowed textures remain immutable.
(() => {
  'use strict';
  const fail=message=>{throw new Error(message);};
  const channels={map:['基础色','RGB'],metalnessMap:['金属度','B'],roughnessMap:['粗糙度','G'],
    normalMap:['法线','RGB'],aoMap:['环境遮蔽','R'],emissiveMap:['自发光','RGB'],alphaMap:['不透明度','G']};
  const keys=Object.keys(channels);
  const namedUV=n=>n?`uv${n}`:'uv';
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const xyz=[0,1,2];
  const sub=(a,b)=>xyz.map(i=>a[i]-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function unit(v) {const l=Math.hypot(...v)||1;return v.map(x=>x/l);}
  function channel(material,key) {
    if (!Object.hasOwn(channels,key)) fail('未知贴图通道');
    const alpha=key==='alphaMap' && !material.alphaMap;
    const map=alpha?material.map:material[key];
    return {map,component:alpha?'A':channels[key][1],uv:namedUV(map?.channel||0)};
  }
  function unpack(attribute) {
    if (!attribute.isInterleavedBufferAttribute && !attribute.normalized) return attribute.array;
    const out=new Float32Array(attribute.itemSize*attribute.count);
    for (let i=0;i<attribute.count;i++) for(let j=0;j<attribute.itemSize;j++) out[i*attribute.itemSize+j]=attribute.getComponent(i,j);
    return out;
  }
  function sources(s) {
    const mask=s.visibility?.()||s.model.children.map(o=>o.visible), native=s.meshes?.();
    if (native) return Array.from(native).filter(m=>mask[m.part.index]!==false);
    const meshes=[];s.model.updateMatrixWorld(true);
    s.model.children.forEach((root,index)=>{
      if (mask[index]===false) return;
      root.traverseVisible(obj=>{
        if ((!obj.isMesh&&!obj.isPoints)||obj.userData?.isPMI||obj.userData?.pmi) return;
        const g=obj.geometry, pos=g?.getAttribute('position');if (!pos?.count || pos.itemSize!==3) return;
        const ids=g.index?.array, total=ids?.length??pos.count, r=g.drawRange||{start:0,count:Infinity};
        const multi=Array.isArray(obj.material);
        const groups=multi?g.groups:[{start:0,count:total}];
        const fields=Array.isArray(obj.userData?.scalarFields)?obj.userData.scalarFields.slice():[];
        for(const [name,attr] of Object.entries(g.attributes)) if(attr.itemSize===1 && !fields.some(f=>f.name===name))
          fields.push({name,unit:'',values:unpack(attr)});
        const positions=unpack(pos);
        for(const group of groups) {
          const mat=multi?obj.material[group.materialIndex]:obj.material;
          if(!mat || mat.visible===false || (mat.transparent && mat.opacity<=0)) continue;
          const first=Math.max(r.start,group.start), end=Math.min(total,r.start+r.count,group.start+group.count);
          if(first>=end)continue;
          meshes.push({part:{index,name:root.name||obj.name},matrix:obj.matrixWorld.elements.slice(),
            points:!!obj.isPoints,source:obj,material:mat,scalarFields:fields,properties:obj.userData?.properties||{},
            positions,index:ids,first,count:end-first,color:mat.color?.getHex?.()});
        }
      });
    });
    return meshes;
  }
  function material(T,m,g,color) {
    const src=m.material||m.source?.material;
    if (src) {
      for(const key of ['uv','uv1','uv2','uv3','normal','tangent','color']) {
        const attr=m.source.geometry.getAttribute(key); if(!attr) continue;
        g.setAttribute(key,new T.BufferAttribute(new Float32Array(unpack(attr)),attr.itemSize));
      }
    }
    if(m.points || src?.isMeshStandardMaterial) return src.clone();
    const mat=new T.MeshStandardMaterial({color,side:T.DoubleSide,flatShading:true,roughness:.65,metalness:.08});
    if (src) {
      for (const key of [...keys,'opacity','transparent','alphaTest','vertexColors','side','depthWrite']) if(src[key]!=null)mat[key]=src[key];
    }
    return mat;
  }
  // Expand faces into independent corner attributes. All edits below use a fresh copy.
  function displayGeometry(T,base) {
    if (base.index) return base.toNonIndexed();
    const g=new T.BufferGeometry(), r=base.drawRange;
    for (const [name,a] of Object.entries(base.attributes)) {
      const end=Math.min(a.count,r.start+r.count);
      g.setAttribute(name,new T.BufferAttribute(a.array.slice(r.start*a.itemSize,end*a.itemSize),a.itemSize,a.normalized));
    }
    return g;
  }
  // Weighted vertex normals are computed from unshrunk faces, welding identical seams.
  function surface(positions,amount=0,overrides=new Map(),smooth=false,authored=null) {
    if (positions.length%9 || !Number.isFinite(amount) || amount<0 || amount>.9) fail('三角网格或收缩量无效');
    const points=new Float32Array(positions), normals=new Float32Array(points.length), sums=new Map();
    const faces=[], needSmooth=[...overrides.values()].includes(true) || smooth;
    for(let i=0;i<points.length;i+=9){
      const tri=xyz.map(j=>xyz.map(k=>positions[i+j*3+k]));
      const normal=cross(sub(tri[1],tri[0]),sub(tri[2],tri[0]));
      const center=xyz.map(k=>(tri[0][k]+tri[1][k]+tri[2][k])/3);
      const ids=[];
      for(const j of xyz) {
        let sum;
        if (needSmooth) {
          const key=tri[j].join(',');sum=sums.get(key);
          if (!sum) {sum=[0,0,0];sums.set(key,sum);}
          for (const k of xyz)sum[k]+=normal[k];
        }
        ids.push(sum);
        for(const k of xyz)points[i+3*j+k]=tri[j][k]*(1-amount)+center[k]*amount;
      }
      faces.push({normal:unit(normal),ids});
    }
    for(const [i,f] of faces.entries())for(const j of xyz){
      const k=9*i+3*j, flag=overrides.get(i);
      const n=flag===false?f.normal:flag===true?unit(f.ids[j]):authored?authored.subarray(k,k+3):smooth?unit(f.ids[j]):f.normal;
      normals.set(n,k);
    }
    return {points,normals};
  }
  // Draw only boundary/crease edges above the requested angle. Zero includes triangulation.
  function outline(positions,degrees) {
    const edges=new Map(), threshold=Math.cos(degrees*Math.PI/180);
    for(let i=0;i<positions.length;i+=9) {
      const tri=xyz.map(j=>xyz.map(k=>positions[i+j*3+k]));
      const n=unit(cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])));
      if(dot(n,n)<.5)continue;
      for (const j of xyz) {
        const a=tri[j],b=tri[(j+1)%3],key=[a.join(','),b.join(',')].sort().join('|');
        const old=edges.get(key);if(!old) edges.set(key,{a,b,n,count:1});
        else {old.count++;old.crease ||= degrees===0 || dot(n,old.n)<threshold;}
      }
    }
    const lines=[];for (const q of edges.values())if(q.count!==2||q.crease)lines.push(...q.a,...q.b);
    return new Float32Array(lines);
  }
  function planar(T,o,axes) {
    const attr=o.geometry.getAttribute('position'),m=o.userData.mesh, i='xyz'.indexOf(axes[0]), j='xyz'.indexOf(axes[1]);
    const bounds=[[Infinity,-Infinity],[Infinity,-Infinity]];
    for(let t=m.first;t<m.first+m.count;t++){
      const id=m.index?m.index[t]:t;
      for(const [d,axis] of [i,j].entries()) {
        const v=attr.getComponent(id,axis);bounds[d][0]=Math.min(bounds[d][0],v);bounds[d][1]=Math.max(bounds[d][1],v);
      }
    }
    if(bounds.some(([lo,hi])=>!(hi>lo)))fail('此投影方向退化，请选择另一坐标平面');
    const uv=new Float32Array(attr.count*2);
    for(let k=0;k<attr.count;k++)for(const [d,axis] of [i,j].entries()){
      const [a,b]=bounds[d];uv[k*2+d]=(attr.getComponent(k,axis)-a)/(b-a);
    }
    return new T.BufferAttribute(uv,2);
  }

  function create(api) {
    const {T,parts,scope,state,first,root,button,actions,field,choices,esc,text,range,render,status,clearScalar,layer}=api;
    const info=new Map();
    let selected='map',projection='source',filter='visible',faceTool=null,busy=false,disposed=false;
    const objects=p=>p.group.children.filter(o=>o.isMesh);
    const available=p=>p.shown && !p.removed;
    const targets=()=>scope().filter(available);
    const chosen=()=>targets().flatMap(objects);
    const input=key=>root.querySelector(`[data-key="${key}"]`);
    const cleanMat=view=>{view.diag?.dispose();view.diag=null;view.mode=null;};
    function cleanShape(view) {
      if (view.line) {view.line.removeFromParent();view.line.geometry.dispose();view.line.material.dispose();view.line=null;}
      view.geometry?.dispose();view.geometry=null;
    }
    for(const p of parts){
      p.originalName=p.name; p.removed=false;
      for(const o of objects(p)){
        const mat=o.material, mesh=o.userData.mesh;
        const sourceMaps=Object.fromEntries(keys.map(key=>[key,mat[key]||null]));
        info.set(o,{base:o.geometry,mat,mesh,sourceMaps,local:new Map(),generated:new Set(),
          faces:new Map(),edges:false,angle:35,shrink:0,mode:null,geometry:null,line:null,diag:null});
      }
    }
    function prepare(o) {
      const v=info.get(o);if(!v)return;
      if(o.geometry===v.geometry)o.geometry=v.base;
      if(o.material===v.diag)o.material=v.mat;
      if(v.line)v.line.visible=false;
      v.mat.polygonOffset=false;
    }
    function before() {for(const o of info.keys())prepare(o);}
    function previewGeometry(o,v) {
      const smooth=state.smooth??!o.userData.initial.flat;
      if(v.geometry && v.smooth!==smooth) cleanShape(v);
      if(!v.geometry){
        const g=displayGeometry(T,v.base);
        const pos=g.getAttribute('position'), norms=g.getAttribute('normal');
        const data=surface(pos.array,v.shrink,v.faces,smooth,smooth?norms?.array:null);
        g.setAttribute('position',new T.BufferAttribute(data.points,3));
        g.setAttribute('normal',new T.BufferAttribute(data.normals,3));
        v.geometry=g;v.smooth=smooth;
      }
      o.geometry=v.geometry;
      if(v.mat.flatShading){v.mat.flatShading=false;v.mat.needsUpdate=true;}
      if(v.edges) {
        if(!v.line) {
          const g=new T.BufferGeometry();
          g.setAttribute('position',new T.BufferAttribute(outline(v.geometry.getAttribute('position').array,v.angle),3));
          const mat=new T.LineBasicMaterial({color:0x13244d,depthWrite:false});
          v.line=new T.LineSegments(g,mat);v.line.raycast=()=>{}; v.line.renderOrder=4; o.add(v.line);
        }
        v.line.visible=true;
        v.line.material.clippingPlanes=v.mat.clippingPlanes;
        v.mat.polygonOffset=true;v.mat.polygonOffsetFactor=1;v.mat.polygonOffsetUnits=1;
      }
    }
    function diagnostic(v,mode) {
      const {map,component}=channel(v.mat,mode);if(!map)return null;
      const mat=new T.MeshBasicMaterial({map,side:v.mat.side,toneMapped:false,depthWrite:v.mat.depthWrite});
      mat.customProgramCacheKey=()=>`kantu-map-${component}`;
      mat.onBeforeCompile=shader=>{
        const rgb=component==='RGB'?'texel.rgb':`vec3(texel.${component.toLowerCase()})`;
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          `vec4 texel=texture2D(map,vMapUv); diffuseColor.rgb=${rgb};`);
      };
      return mat;
    }
    function paint(o) {
      const v=info.get(o); if(!v || !o.userData.part.group.visible || v.mat.opacity<=0)return;
      if(v.local.has('alphaMap')) {v.mat.transparent=true;v.mat.depthWrite=false;}
      if(v.local.has('emissiveMap') && !o.userData.initial.emissive) v.mat.emissive.setHex(0xffffff);
      if (o.userData.original) return;
      if (!['appearance','assembly','finish','save','views'].includes(state.tab))return;
      if(v.shrink || v.edges || v.faces.size)previewGeometry(o,v);
      if(v.mode && state.tab==='appearance') {
        v.diag ||= diagnostic(v,v.mode);
        if(v.diag) {
          const mat=v.diag;mat.clippingPlanes=v.mat.clippingPlanes;mat.transparent=v.mat.transparent;
          mat.depthWrite=v.mat.depthWrite;mat.opacity=v.mat.opacity;mat.wireframe=state.wire;o.material=mat;
        }
      }
    }
    function releaseTexture(v,key) {
      const assigned=v.local.get(key);if(!assigned)return;
      v.mat[key]=v.sourceMaps[key];v.mat.needsUpdate=true;v.local.delete(key);assigned.map.dispose();
      if(key==='emissiveMap' && assigned.emission) v.mat.emissive.copy(assigned.emission);
      if (v.generated.has(assigned.uv) && ![...v.local.values()].some(x=>x.uv===assigned.uv)) {
        v.base.deleteAttribute(assigned.uv);v.generated.delete(assigned.uv);
      }
    }
    function restore(o,key) {
      const v=info.get(o);prepare(o);cleanMat(v);cleanShape(v);releaseTexture(v,key);
    }
    async function assignLocal() {
      const list=chosen(),key=selected,uvMode=projection;if(!list.length)fail('请选择可见的表面网格');
      if(!T.CanvasTexture) await window.KantuExchange?.extended?.();
      if(disposed || state.tab!=='appearance')return;
      if(!T.CanvasTexture) fail('查看器未提供本地贴图接口');
      const prepared=list.map(o=>{
        const v=info.get(o), old=v.sourceMaps[key], uv=namedUV(old?.channel||0);
        let generated;
        if(!v.base.getAttribute(uv) || v.generated.has(uv)) {
          if(uvMode==='source' && !v.generated.has(uv)) fail('源模型缺少 UV，请先选择投影平面');
          generated=uvMode==='source'?v.base.getAttribute(uv):planar(T,{geometry:v.base,userData:o.userData},uvMode);
        }
        return {o,v,old,uv,generated};
      });
      busy=true;
      try {
        const f=await window.KantuFiles.pick(['png','jpg','jpeg','webp']); if (!f || disposed) return;
        if(!f.bytes?.length || f.bytes.length>16*1024*1024)fail('贴图须为 16 MiB 以内的图片');
        const url=URL.createObjectURL(new Blob([f.bytes]));const image=new Image();
        try {image.src=url;await image.decode();}
        catch {fail('无法读取图片，请重新选择 PNG、JPEG 或 WebP');}
        finally {URL.revokeObjectURL(url);}
        if(disposed || selected!==key || projection!==uvMode || state.tab!=='appearance')return;
        const active=chosen();if(list.length!==active.length || list.some(o=>!active.includes(o)))return;
        const limit=Math.min(8192,api.maxTexture||4096);
        if(Math.max(image.naturalWidth,image.naturalHeight)>limit)fail(`贴图尺寸超限，最长边应不超过 ${limit} 像素`);
        for (const {o,v,old,uv,generated} of prepared) {
          restore(o,key);
          const map=new T.CanvasTexture(image);
          map.colorSpace=(key==='map'||key==='emissiveMap')?(T.SRGBColorSpace||'srgb'):'';
          map.channel=old?.channel||0;map.flipY=old?.flipY??v.mat.map?.flipY??false;
          if(old) {
            map.wrapS=old.wrapS;map.wrapT=old.wrapT;map.rotation=old.rotation;
            map.offset.copy(old.offset);map.repeat.copy(old.repeat);map.center.copy(old.center);
          }
          map.needsUpdate=true;
          if(generated) {v.base.setAttribute(uv,generated);v.generated.add(uv);}
          const emission=key==='emissiveMap'?v.mat.emissive.clone():null;
          v.mat[key]=map; v.mat.needsUpdate=true;v.local.set(key,{map,uv,emission});
        }
        status(`已为 ${list.length} 个网格指定本地贴图`);
      } finally {busy=false;}
    }
    function inspectMaps() {
      const list=chosen(), details=list.map(o=>info.get(o)), first=details[0];
      if(!first)return text('请选择可见的三角网格，点集可在网格页查看标量。');
      const labels=Object.fromEntries(keys.map(k=>[k,channels[k][0]]));
      const chosenMap=channel(first.mat,selected);
      const lines=keys.map(k=>{
        const {map,component,uv}=channel(first.mat,k);
        const image=map?.image, width=image?.naturalWidth||image?.videoWidth||image?.width;
        const height=image?.naturalHeight||image?.videoHeight||image?.height;
        const size=width&&height?`${width}×${height}`:'尺寸未知';
        const origin=first.local.has(k)?'本地':'源文件';
        const desc=map?`${component} · ${uv.toUpperCase()} · ${size} · ${origin}`:'未指定';
        return `<div class="kma-map"><span>${channels[k][0]}</span><span>${desc}</span></div>`;
      }).join('');
      const canInspect=details.some(v=>{const q=channel(v.mat,selected);return q.map && v.base.getAttribute(q.uv);});
      const canRestore=details.some(v=>v.local.has(selected));
      return `<details open><summary>材质贴图 · ${list.length} 个网格</summary><div class="kma-block">${lines}`+
        text('清单为所选首个网格。金属度取蓝色，粗糙度取绿色，环境遮蔽取红色。透明度优先用独立图的绿色，其次用基础色的 Alpha。')+
        field('maChannel','诊断通道',choices(labels,selected))+
        actions(button('maInspect','查看通道',true,!canInspect),button('maEnd','恢复着色'))+
        field('maProjection','缺少 UV 时',choices({source:'保留原始坐标',xy:'局部 XY 投影',xz:'局部 XZ 投影',yz:'局部 YZ 投影'},projection))+
        actions(button('maAssign','指定本地贴图',false,busy),button('maRevert','恢复该通道',false,!canRestore))+
        text(`本地贴图仅用于本次观察。当前通道取 ${selected==='alphaMap'?'独立贴图 G':chosenMap.component} 分量。`)+ '</div></details>';
    }
    function transparent(p) {
      return p.group.children.some(o=>{const mat=info.get(o)?.mat||o.material;return mat.transparent || mat.opacity<1 || mat.alphaMap;});
    }
    function matches(p) {
      if(filter==='removed')return p.removed;
      if(filter==='hidden')return !p.removed && !p.shown;
      return available(p) && (filter==='visible'||transparent(p)===(filter==='transparent'));
    }
    function panel() {
      const list=chosen(), target=first(), piece=info.get(list[0]), items=parts.filter(matches);
      const edgeActive=list.length>0 && list.every(o=>info.get(o).edges);
      const edgePanel=!piece?'':`<details open><summary>网格显示</summary><div class="kma-block">`+
        actions(button('maEdges',edgeActive?'关闭边线':'叠加边线',edgeActive),button('maReset','复原网格'))+
        range('maAngle','特征角',piece.angle,0,90,1,'°')+range('maShrink','三角面收缩',Math.round(piece.shrink*100),0,90,1,'%')+
        actions(button('maApply','应用显示参数',true),button('maSmooth','点面光滑',faceTool==='smooth'),button('maFlat','点面平面',faceTool==='flat'))+
        text('特征角为 0 时显示全部棱边。点面工具只修改点中的三角面。收缩与边线仅用于观察，量测时恢复原位几何。')+'</div></details>';
      const filters={visible:'在场可见',opaque:'不透明件',transparent:'透明件',hidden:'本次隐藏',removed:'已移出'};
      const name=target&&available(target)?`<label class="kml-row">选件名称<input data-key="maName" maxlength="120" value="${esc(target.name)}"></label>`+
        actions(button('maRename','更名'),button('maOriginal','还原名称')):text('选择单个可见件后可更名。');
      const rows=items.map(p=>`<div class="kma-object"><span>${p.index+1} · ${esc(p.name)}</span>${p.removed?button('maRestore-'+p.index,'还原'):!p.shown?button('maUnhide-'+p.index,'显示'):button('maPick-'+p.index,'选中',p===target)}</div>`).join('');
      return `<div class="kma-block"><b>可见范围 · ${targets().length} 件</b>`+name+
        actions(button('maHide','隐藏所选',false,!targets().length),button('maRemove','移出场景',false,!targets().length))+
        field('maFilter','筛选',choices(filters,filter))+`<div class="kma-list">${rows||text('没有符合条件的零件')}</div>`+
        text('只操作当前预览。移出的零件不参与当前计算和导出。')+'</div>'+edgePanel+inspectMaps();
    }
    function change(el) {
      const key=el.dataset.key;
      if(key==='maChannel')selected=el.value;else if(key==='maProjection')projection=el.value;
      else if(key==='maFilter')filter=el.value;else return false;
      render();return true;
    }
    function restorePart(p,removed) {
      if(removed) {p.group.removeFromParent();p.shown=false;}
      else if(!p.group.parent) layer.add(p.group);
      p.removed=removed;
    }
    async function action(key,i) {
      if(busy)fail('正在读取贴图，请稍候');
      const current=targets(),list=chosen(),target=first();
      if(key==='maPick'||key==='maUnhide'||key==='maRestore') {
        const p=parts.find(item=>item.index===i); if(!p)return;
        if(key==='maRestore')restorePart(p,false);
        if(p.removed)return;
        p.shown=true;state.scope=String(p.index);filter='visible';
      } else if(key==='maHide'||key==='maRemove') {
        if (parts.filter(available).length<=current.length)fail('请至少保留一个可见件');
        for(const p of current){
          if(key==='maRemove')restorePart(p,true);else p.shown=false;
          api.chosen.delete(p.index);
        }
        state.scope='visible';filter=key==='maRemove'?'removed':'hidden';api.invalidate();
      } else if(key==='maRename'||key==='maOriginal'){
        if(!target || !available(target))fail('请选择单个可见件');
        const next=key==='maOriginal'?target.originalName:input('maName').value.trim();
        if(!next||/[\x00-\x1f]/.test(next))fail('请输入有效的零件名称');
        target.name=next;target.group.name=next;status('已更新预览名称，保存配置可保留更名');
      } else {
        if (!list.length)fail('请选择可见的三角网格');
        before();clearScalar();
        if(key==='maEdges'||key==='maApply'||key==='maReset'){
          const enable=!list.every(o=>info.get(o).edges), angle=Number(input('maAngle').value);
          const shrink=Number(input('maShrink').value)/100;
          for (const o of list) {
            const v=info.get(o);cleanShape(v);
            if(key==='maReset'){v.shrink=0;v.angle=35;v.faces.clear();v.edges=false;}
            else {v.angle=angle;v.shrink=shrink;if (key==='maEdges')v.edges=enable;}
          }
          faceTool=null;
        } else if(key==='maSmooth'||key==='maFlat') {
          const tool=key==='maSmooth'?'smooth':'flat';faceTool=faceTool===tool?null:tool;
          status(faceTool?'请在已选范围内点一个三角面':'已退出点面操作');
        } else if(key==='maInspect'||key==='maEnd'){
          let n=0;
          for(const o of list){
            const v=info.get(o);cleanMat(v);const desc=channel(v.mat,selected);
            if(key==='maInspect'&&desc.map&&v.base.getAttribute(desc.uv)) {v.mode=selected;n++;}
          }
          status(key==='maEnd'?'已恢复材质着色':`显示 ${channels[selected][0]} · ${n} / ${list.length} 个网格有对应纹理和 UV`);
        } else if(key==='maAssign') await assignLocal();
        else if(key==='maRevert') {for(const o of list)restore(o,selected);status('已恢复源贴图');}
      }
      if (!disposed) render();
    }
    function tap(h) {
      if(!faceTool)return false;
      const object=chosen().find(o=>o.userData.mesh===h.mesh);if (!object)fail('请在所选可见件上点选三角面');
      const v=info.get(object);prepare(object);cleanShape(v);
      v.faces.set(h.triangle,faceTool==='smooth');status(`已将第 ${h.triangle+1} 面设为${faceTool==='smooth'?'光滑':'平面'}着色`);
      faceTool=null;render();return true;
    }
    function dispose() {
      disposed=true;before();
      for(const [o,v] of info) {
        cleanShape(v);cleanMat(v);for (const k of [...v.local.keys()])releaseTexture(v,k);
      }
      for(const p of parts) if(!p.group.parent) layer.add(p.group);
      info.clear();
    }
    return {panel,change,action,tap,before,prepare,paint,dispose,restorePart,leave:()=>{faceTool=null;}};
  }
  window.KantuModelAppearance=Object.freeze({sources,material,surface,outline,channel,create});
  window.KantuStudio?.register('model-appearance','三维显示与贴图','可见件、边线、逐面着色和贴图通道检查',()=>{
    window.KantuStudio.model();window.KantuModelLab.tab('appearance');
  },'home');
})();
