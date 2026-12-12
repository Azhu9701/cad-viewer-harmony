// SPDX-License-Identifier: GPL-3.0-or-later
// Read explicit STEP Part 21 dimensions, geometric tolerances and literal annotations.
// Keep entity numbers, associated geometry and provenance separate from the tessellated model.
(() => {
  'use strict';
  const tolerances={
    ANGULARITY_TOLERANCE:'倾斜度',CIRCULAR_RUNOUT_TOLERANCE:'圆跳动',COAXIALITY_TOLERANCE:'同轴度',
    CONCENTRICITY_TOLERANCE:'同心度',CYLINDRICITY_TOLERANCE:'圆柱度',FLATNESS_TOLERANCE:'平面度',
    LINE_PROFILE_TOLERANCE:'线轮廓度',PARALLELISM_TOLERANCE:'平行度',PERPENDICULARITY_TOLERANCE:'垂直度',
    POSITION_TOLERANCE:'位置度',ROUNDNESS_TOLERANCE:'圆度',STRAIGHTNESS_TOLERANCE:'直线度',
    SURFACE_PROFILE_TOLERANCE:'面轮廓度',SYMMETRY_TOLERANCE:'对称度',TOTAL_RUNOUT_TOLERANCE:'全跳动',
    GEOMETRIC_TOLERANCE:'几何公差'
  };
  const dimensions=['DIMENSIONAL_SIZE','DIMENSIONAL_SIZE_WITH_PATH','DIMENSIONAL_LOCATION',
    'DIMENSIONAL_LOCATION_WITH_PATH','ANGULAR_LOCATION','ANGULAR_SIZE','DIRECTED_DIMENSIONAL_LOCATION'];
  const kinds=[...dimensions,...Object.keys(tolerances),'TEXT_LITERAL','TEXT_LITERAL_WITH_DELINEATION'];
  const kindRE=new RegExp(`\\b(?:${kinds.join('|')})\\s*\\(`,'i');
  const label=v=>v?.text?.trim()||'';
  const ref=v=>v?.ref;
  const refs=args=>(args||[]).flatMap(v=>Array.isArray(v)?refs(v):ref(v)?[v.ref]:v?.args?refs(v.args):[]);
  function decodeString(s) {
    return s.slice(1,-1).replace(/''/g,"'").replace(/\\X([24])\\([a-f0-9]+)\\X0\\/gi,(whole,w,hex)=>{
      const step=Number(w)*2;
      if (hex.length%step) return whole;
      let out='';
      for (let i=0;i<hex.length;i+=step) {
        const n=parseInt(hex.slice(i,i+step),16); if (n>0x10ffff) return whole;
        out+=String.fromCodePoint(n);
      }
      return out;
    }).replace(/\\X\\([0-9a-f]{2})/gi,(_,n)=>String.fromCharCode(parseInt(n,16)));
  }
  // Scan complete records, respecting comments, embedded semicolons and doubled apostrophes.
  function records(source,visit) {
    let start=0,part='',quoted=false;
    for(let i=0;i<source.length;i++) {
      const c=source[i];
      if (c==="'") {
        if (quoted && source[i+1]==="'") {i++;continue;}
        quoted=!quoted;
      } else if (!quoted && c==='/' && source[i+1]==='*') {
        part+=source.slice(start,i)+' ';
        const end=source.indexOf('*/',i+2); if (end<0) break;
        i=end+1;start=i+1;
      } else if (!quoted && c===';') {
        if (visit((part+source.slice(start,i)).trim())===false) return;
        start=i+1;part='';
      }
    }
  }
  // Each component in a complex entity has its own argument list. References are
  // typed objects, so e.g. the annotation text '#12' can never become a geometry link.
  function components(body) {
    const tokens=body.match(/'(?:''|[^'])*'|#\d+|[A-Z_][A-Z0-9_]*|\.[A-Z_]+\.|[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?|[(),$*]/gi)||[];
    let cursor=0;
    function list(depth=0) {
      if (depth>24) throw new Error('STEP 嵌套超过限制');
      const out=[];
      while (cursor<tokens.length) {
        const v=tokens[cursor++];
        if (v===')') return out;
        if (v===',') continue;
        if (v==='(') out.push(list(depth+1));
        else if (v[0]==="'") out.push({text:decodeString(v)});
        else if (v[0]==='#') out.push({ref:v});
        else if (tokens[cursor]==='(') {cursor++; out.push({type:v.toUpperCase(),args:list(depth+1)});}
        else out.push(Number.isFinite(+v)?Number(v):v.toUpperCase());
      }
      if (depth) throw new Error('STEP 括号不匹配');
      return out;
    }
    const parts=list().flat();
    return new Map(parts.filter(t=>t?.type).map(t=>[t.type,t.args]));
  }
  function parse(bytes,name='') {
    const result={name,schema:'',items:[],warnings:[]};
    if ((bytes?.byteLength??bytes?.length??0)>64*1024*1024) {result.warnings.push('STEP 超过 64 MiB，未读取制造信息');return result;}
    const source=typeof bytes==='string'?bytes:new TextDecoder().decode(bytes);
    const rows=new Map(), cache=new Map(), candidates=[], links=[], units=[], contexts=[];
    let data=false,transformed=false; const transforms=[];
    const likely=kindRE.test(source);
    records(source,row=>{
      if (/^FILE_SCHEMA\s*\(/i.test(row)) result.schema=row.match(/'([^']+)'/)?.[1]||'';
      if (/^DATA\b/i.test(row)) {data=true;return likely;}
      if (/^ENDSEC\b/i.test(row)) {data=false;return;}
      if (!data || !likely) return;
      const r=/^(#\d+)\s*=\s*([\s\S]+)/.exec(row); if(!r) return;
      const [,id,body]=r;
      if (rows.has(id)) throw new Error('重复的 STEP 实体编号');
      rows.set(id,body);
      if (kindRE.test(body)) candidates.push(id);
      if (/^(?:GEOMETRIC_ITEM_SPECIFIC_USAGE|ITEM_IDENTIFIED_REPRESENTATION_USAGE|DRAUGHTING_MODEL_ITEM_ASSOCIATION|DIMENSIONAL_CHARACTERISTIC_REPRESENTATION|PLUS_MINUS_TOLERANCE|SHAPE_ASPECT_RELATIONSHIP|PROPERTY_DEFINITION|SHAPE_DEFINITION_REPRESENTATION)\b/i.test(body)) links.push(id);
      if (/\bGLOBAL_UNIT_ASSIGNED_CONTEXT\s*\(/i.test(body)) contexts.push(id);
      if (/\b(?:SI_UNIT|CONVERSION_BASED_UNIT)\s*\(/i.test(body)) units.push(id);
      if (/^(?:MAPPED_ITEM\b|REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION\b)|^\(.*?\bREPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION\s*\(/is.test(body)) {transformed=true;transforms.push(id);}
    });
    if (result.schema && !/AUTOMOTIVE_DESIGN|AP214|AP242|MANAGED_MODEL_BASED_3D_ENGINEERING/i.test(result.schema)) {
      result.warnings.push('当前仅提取 AP214 与 AP242 的显式制造信息'); return result;
    }
    if (!candidates.length) return result;
    function row(id) {
      if (!rows.has(id)) return new Map();
      if (!cache.has(id)) cache.set(id,components(rows.get(id)));
      return cache.get(id);
    }
    const args=(id,t)=>row(id).get(t);
    function unit(id,depth=0) {
      if (depth>6) return null;
      const si=args(id,'SI_UNIT');
      if (si) {
        if (si[1]==='.RADIAN.' && si[0]==='$') return {name:'rad'};
        if (si[1]!=='.METRE.') return null;
        const def={'.MILLI.':['mm',1],'.CENTI.':['cm',10],'.MICRO.':['µm',.001],'.DECI.':['dm',100],'$':['m',1000]}[si[0]];
        if (def) return {name:def[0],mm:def[1]};
      }
      const conversion=args(id,'CONVERSION_BASED_UNIT');
      if (conversion) {
        const m=measure(ref(conversion[1]),depth+1);
        const mm=m?.scale*m?.value;
        return {name:label(conversion[0]),mm:Number.isFinite(mm)&&mm>0?mm:null};
      }
      return null;
    }
    function measure(id,depth=0) {
      if (depth>6) return null;
      const r=row(id), v=r.get('MEASURE_WITH_UNIT') || r.get('LENGTH_MEASURE_WITH_UNIT') ||
        r.get('PLANE_ANGLE_MEASURE_WITH_UNIT') || r.get('MEASURE_REPRESENTATION_ITEM');
      if (!v?.length) return null;
      const a=v.length-2, literal=v[a], n=literal?.args?.[0]??literal;
      if (!Number.isFinite(n)) return null;
      const unitId=ref(v[a+1]), u=unit(unitId,depth+1);
      return {id,value:n,unitId,unit:u?.name||'',scale:u?.mm||null,role:label(r.get('REPRESENTATION_ITEM')?.[0])||label(v[0])};
    }
    function scaleOf(ids) {
      const lengths=ids.filter(id=>row(id).has('LENGTH_UNIT') || args(id,'SI_UNIT')?.[1]==='.METRE.');
      const factors=new Set(lengths.map(id=>unit(id)?.mm));
      return factors.size===1?[...factors][0]||null:null;
    }
    const contextUnits=id=>refs(args(id,'GLOBAL_UNIT_ASSIGNED_CONTEXT'));
    const globalScale=scaleOf(contexts.length?contexts.flatMap(contextUnits):units);
    const association=new Map(), nominal=new Map(), limits=new Map(), related=new Map(), property=new Map();
    const add=(map,id,value)=>{if(!id)return;if(!map.has(id))map.set(id,[]);map.get(id).push(value);};
    const associate=(aspect,id,rep,target)=>add(association,aspect,{id,rep,target});
    for (const id of links) {
      const r=row(id);
      const u=r.get('GEOMETRIC_ITEM_SPECIFIC_USAGE')||r.get('ITEM_IDENTIFIED_REPRESENTATION_USAGE')||r.get('DRAUGHTING_MODEL_ITEM_ASSOCIATION');
      if (u) for(const target of refs([u[4]])) associate(ref(u[2]),id,ref(u[3]),target);
      const d=r.get('DIMENSIONAL_CHARACTERISTIC_REPRESENTATION');
      if(d) add(nominal,ref(d[0]),{id,rep:ref(d[1])});
      const t=r.get('PLUS_MINUS_TOLERANCE'); if(t) add(limits,ref(t[1]),{id,range:ref(t[0])});
      const a=r.get('SHAPE_ASPECT_RELATIONSHIP'); if (a) add(related,ref(a[2]),{id,target:ref(a[3])});
      const p=r.get('PROPERTY_DEFINITION'); if (p && ref(p[2])) property.set(id,ref(p[2]));
    }
    for (const id of links) {
      const d=args(id,'SHAPE_DEFINITION_REPRESENTATION'); if (!d) continue;
      const aspect=property.get(ref(d[0])), rep=ref(d[1]);
      if (!aspect) continue;
      const shape=args(rep,'SHAPE_REPRESENTATION')||args(rep,'GEOMETRICALLY_BOUNDED_WIREFRAME_SHAPE_REPRESENTATION');
      for (const target of refs([shape?.[1]])) associate(aspect,id,rep,target);
    }
    // Follow topology, not an arbitrary supporting plane origin. Only the first reachable
    // boundary vertex is needed to locate a referenced face or edge.
    const paths={
      VERTEX_POINT:1,EDGE_CURVE:1,ORIENTED_EDGE:3,EDGE_LOOP:1,FACE_BOUND:1,FACE_OUTER_BOUND:1,
      ADVANCED_FACE:1,FACE_SURFACE:1,ORIENTED_FACE:2,AXIS2_PLACEMENT_3D:1,AXIS1_PLACEMENT:1,
      CIRCLE:1,ELLIPSE:1,TRIMMED_CURVE:1,POLYLINE:1,GEOMETRIC_CURVE_SET:1,GEOMETRIC_SET:1,
      TEXT_LITERAL:2,TEXT_LITERAL_WITH_DELINEATION:2,ANNOTATION_TEXT_OCCURRENCE:2,
      ANNOTATION_OCCURRENCE:2,DRAUGHTING_CALLOUT:1,COMPOSITE_TEXT:1
    };
    function geometry(id,seen=new Set()) {
      if (seen.size>=48 || seen.has(id)) return null;
      seen.add(id);
      const point=args(id,'CARTESIAN_POINT')?.[1];
      if (Array.isArray(point) && point.length===3 && point.every(Number.isFinite)) return {point,chain:[id]};
      for (const [type,v] of row(id)) {
        if (!Object.hasOwn(paths,type)) continue;
        for (const child of refs([v[paths[type]]])) {
          const g=geometry(child,seen);
          if (g) return {point:g.point,chain:[id,...g.chain]};
        }
      }
      return null;
    }
    function representationScale(id) {
      if (!id) return globalScale;
      for (const [type,v] of row(id)) {
        if (!/(?:REPRESENTATION|DRAUGHTING_MODEL)$/.test(type)) continue;
        const ids=contextUnits(ref(v[2]));
        if (ids.length) return scaleOf(ids);
      }
      return globalScale;
    }
    // Representation coordinates become millimetres before the placement change.
    // AXIS2_PLACEMENT_3D defines an orthonormal frame, not an arbitrary affine matrix.
    const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const valid3=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
    function normalize(v) {
      const len=valid3(v)?Math.hypot(...v):0;return len>1e-12?v.map(x=>x/len):null;
    }
    function direction(v,fallback) {
      return v==='$'?fallback:normalize(args(ref(v),'DIRECTION')?.[1]);
    }
    function frame(origin,z,x,scale) {
      const p=args(ref(origin),'CARTESIAN_POINT')?.[1];
      if (!valid3(p) || !z || !x || !scale) return null;
      const y=normalize(cross(z,x)); if (!y) return null;
      return {p:p.map(t=>t*scale),axes:[cross(y,z),y,z]};
    }
    function placement(id,scale) {
      const v=args(id,'AXIS2_PLACEMENT_3D'); if (!v) return null;
      const z=direction(v[2],[0,0,1]);
      return frame(v[1],z,direction(v[3],z && Math.abs(z[0])>.999999?[0,1,0]:[1,0,0]),scale);
    }
    function operator(id,scale) {
      const raw=args(id,'CARTESIAN_TRANSFORMATION_OPERATOR_3D');
      if (!raw || row(id).has('CARTESIAN_TRANSFORMATION_OPERATOR_3DNON_UNIFORM')) return null;
      const common=args(id,'CARTESIAN_TRANSFORMATION_OPERATOR');
      const [a,b,origin,s,z]=common?[...common.slice(-4),raw[0]]:raw.slice(-5);
      const factor=s==='$'?1:s; if (!Number.isFinite(factor) || factor<=0) return null;
      const xAxis=direction(a,[1,0,0]), yAxis=direction(b,null);
      const zAxis=direction(z,xAxis&&yAxis?normalize(cross(xAxis,yAxis)):[0,0,1]);
      const result=frame(origin,zAxis,xAxis,scale);
      if (!result || (b!=='$' && (!yAxis || dot(result.axes[1],yAxis)<1-1e-7))) return null;
      return {...result,factor};
    }
    const parents=new Map(), owners=new Map(), processed=new Set();
    let unresolved=false;
    if (transformed) {
      for (const [id,body] of rows) {
        if (!/^(?:[A-Z_0-9]*REPRESENTATION|DRAUGHTING_MODEL)\s*\(/i.test(body)) continue;
        const representation=[...row(id).values()][0];
        for (const item of refs([representation?.[1]])) add(owners,item,id);
      }
      function link(id,source,target,from,to,chain) {
        if (!source || !target || !rows.has(source) || !rows.has(target) || !from || !to) {unresolved=true;return;}
        add(parents,source,{target,chain:[id,...chain],move(point) {
          const local=from.axes.map(axis=>dot(sub(point,from.p),axis));
          return to.p.map((v,i)=>v+(to.factor||1)*dot(local,to.axes.map(axis=>axis[i])));
        }});
        processed.add(target);processed.add(source);
      }
      for (const id of transforms) {
        const map=args(id,'MAPPED_ITEM');
        if (map) {
          const sourceMap=ref(map[1]), r=args(sourceMap,'REPRESENTATION_MAP'), source=ref(r?.[1]);
          const containers=owners.get(id)||[];
          if (!containers.length) unresolved=true;
          for (const target of containers) {
            const origin=ref(r?.[0]), op=ref(map[2]);
            link(id,source,target,placement(origin,representationScale(source)),operator(op,representationScale(target)),[sourceMap,origin,op]);
          }
          continue;
        }
        const transform=args(id,'REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION');
        const relation=args(id,'REPRESENTATION_RELATIONSHIP')||transform;
        const source=ref(relation?.[2]),target=ref(relation?.[3]),tr=ref(transform?.at(-1));
        const t=args(tr,'ITEM_DEFINED_TRANSFORMATION'),a=ref(t?.[2]),b=ref(t?.[3]);
        link(id,source,target,placement(a,representationScale(source)),placement(b,representationScale(target)),[tr,a,b]);
      }
    }
    function occurrences(rep,point,chain=[],seen=new Set()) {
      if (!transformed) return [{point,chain}];
      if (unresolved || !processed.has(rep) || seen.has(rep) || seen.size>=24) return [];
      const list=parents.get(rep); if (!list) return [{point,chain}];
      const found=[];
      for (const p of list) {
        const moved=p.move(point); if (!valid3(moved)) continue;
        const next=occurrences(p.target,moved,[...chain,...p.chain,p.target],new Set([...seen,rep]));
        for (const hit of next) {found.push(hit); if(found.length>=32) return found;}
      }
      return found;
    }
    function attach(item,rep,g,fields) {
      const scale=representationScale(rep); if(!scale || !g || item.anchors.length>=32) return;
      for (const occurrence of occurrences(rep,g.point.map(x=>x*scale))) {
        if (item.anchors.length>=32 || !valid3(occurrence.point)) break;
        const chain=[...g.chain,...occurrence.chain];
        item.sources.push(...chain);
        item.anchors.push({...fields,chain,point:occurrence.point,instance:occurrence.chain});
      }
    }
    function locate(item,aspect,seen=new Set()) {
      if(!aspect || seen.has(aspect) || seen.size>48) return;
      seen.add(aspect);
      const links=association.get(aspect)||[];
      for (const link of links) {
        item.sources.push(aspect,link.id,link.rep,link.target);
        attach(item,link.rep,geometry(link.target),{aspect,target:link.target});
      }
      const composite=row(aspect).has('COMPOSITE_SHAPE_ASPECT') || row(aspect).has('COMPOSITE_GROUP_SHAPE_ASPECT');
      if (composite && !links.length) for (const link of related.get(aspect)||[]) {
        item.sources.push(link.id);locate(item,link.target,seen);
      }
    }
    const display=m=>`${m.value} ${m.unit||'（单位未解析）'}`;
    let skipped=0;
    for (const id of candidates) {
      const r=row(id);
      const size=dimensions.find(t=>r.has(t)), tolerance=Object.keys(tolerances).find(t=>r.has(t));
      const literal=r.has('TEXT_LITERAL')?'TEXT_LITERAL':r.has('TEXT_LITERAL_WITH_DELINEATION')?'TEXT_LITERAL_WITH_DELINEATION':null;
      if (!(size||tolerance||literal)) continue;
      const item={id,entity:size||tolerance||literal,sources:[id],anchors:[],values:[]};
      const addMeasure=(m,role)=>{
        if (!m) return '';
        item.values.push({...m,role:role||m.role});item.sources.push(m.id,m.unitId);return display(m);
      };
      const aspects=[];
      if (size) {
        item.kind='dimension';
        const args=r.get('DIMENSIONAL_SIZE') || r.get('DIMENSIONAL_LOCATION') || r.get(size);
        const isSize=/SIZE/.test(size), name=label(args[isSize?1:0]);
        if (isSize?!ref(args[0]):(!ref(args[2]) || !ref(args[3]))) {skipped++;continue;}
        item.text=(size.includes('ANGULAR')?'角度尺寸':'尺寸')+(name?' · '+name:'');
        aspects.push(...(isSize?[ref(args[0])]:[ref(args[2]),ref(args[3])]));
        for (const link of nominal.get(id)||[]) {
          const rep=row(link.rep).get('SHAPE_DIMENSION_REPRESENTATION') || row(link.rep).get('REPRESENTATION');
          item.sources.push(link.id,link.rep);
          for (const v of refs([rep?.[1]])) {
            const m=measure(v); if (!m) continue;
            item.text+=' · '+(m.role && !/^nominal value$/i.test(m.role)?m.role+' ':'')+addMeasure(m);
          }
        }
        for (const lim of limits.get(id)||[]) {
          const v=row(lim.range).get('TOLERANCE_VALUE'); if (!v) continue;
          item.sources.push(lim.id,lim.range);
          const lower=addMeasure(measure(ref(v[0])),'lower'), upper=addMeasure(measure(ref(v[1])),'upper');
          if (lower) item.text+=' · 下偏差 '+lower; if (upper) item.text+=' · 上偏差 '+upper;
        }
      } else if (tolerance) {
        const v=r.get('GEOMETRIC_TOLERANCE')||r.get(tolerance);
        if (!ref(v[2]) || !refs([v[3]]).length) {skipped++;continue;}
        item.kind='tolerance';
        const value=addMeasure(measure(ref(v[2])),'magnitude');
        item.text=[tolerances[tolerance],label(v[0]),label(v[1]),value].filter(Boolean).join(' · ');
        aspects.push(...refs([v[3]]));
      } else {
        const v=r.get(literal), text=label(v[1]);
        if (!text) continue;
        if (text.includes('\ufffd')) {skipped++;continue;}
        item.kind='annotation';item.text=text;
        const g=geometry(id);
        if (!transformed) attach(item,null,g,{target:ref(v[2])});
        else for (const rep of owners.get(id)||[]) attach(item,rep,g,{target:ref(v[2])});
      }
      for (const aspect of aspects) { item.sources.push(aspect); locate(item,aspect); }
      if (!item.anchors.length) locate(item,id);
      item.sources=[...new Set(item.sources.filter(Boolean))];
      item.point=item.anchors[0]?.point||null;
      result.items.push(item);
    }
    if (skipped) result.warnings.push(`已略过 ${skipped} 条结构残缺或文字解码不完整的记录`);
    if (transformed && result.items.some(item=>!item.point)) result.warnings.push('部分实例的装配变换或单位不明确，相关标注仅展示来源');
    else if (result.items.some(item=>!item.point)) result.warnings.push('部分标注缺少可确认的三维几何关联或坐标单位，仅展示源记录');
    return result;
  }
  let current=null;
  function readStep(bytes,name='') {
    current=null;
    try { current=parse(bytes,name); }
    catch { current={name,schema:'',items:[],warnings:['制造信息记录格式异常，未生成标注']}; }
    return current;
  }
  window.KantuPMI=Object.freeze({parse,readStep,current:()=>current,clear:()=>{current=null;}});
})();
