// SPDX-License-Identifier: GPL-3.0-or-later
// Shared by the canvas, measurement review and the batch report. Values are drawing units.
(function (global) {
  "use strict";
  const tau=2*Math.PI, eps=1e-10;
  const distance=(a,b)=>Math.hypot(b[0]-a[0], b[1]-a[1]);
  const sweep=(start,end)=>((end-start)%tau+tau)%tau || tau;
  const valid=p=>Array.isArray(p) && p.length===2 && p.every(Number.isFinite);
  const ensure=(ok,msg)=>{ if (!ok) throw Error(msg); };
  const utf8=new TextEncoder();
  const labels={distance:"距离",area:"面积",angle:"角度",radius:"半径",diameter:"直径",length:"连续长度",
    arcLength:"弧长",sideArea:"立面面积",pointLine:"点到直线",fixed:"定距",contour:"轮廓面积",curveLength:"对象长度"};

  // Adaptive Simpson quadrature on each knot span, or on short ellipse intervals.
  function integrate(f,a,b,tolerance=1e-11) {
    function refine(x,y,fa,fm,fb,sum,tol,depth) {
      const m=(x+y)/2, l=f((x+m)/2), r=f((m+y)/2);
      const left=(m-x)*(fa+4*l+fm)/6, right=(y-m)*(fm+4*r+fb)/6;
      const d=left+right-sum;
      if (!depth || Math.abs(d)<=15*tol) return left+right+d/15;
      return refine(x,m,fa,l,fm,left,tol/2,depth-1)+refine(m,y,fm,r,fb,right,tol/2,depth-1);
    }
    const mid=f((a+b)/2), fa=f(a), fb=f(b);
    return refine(a,b,fa,mid,fb,(b-a)*(fa+4*mid+fb)/6,tolerance,17);
  }
  function measures(e) {
    const p=e.vertices || e.points || [], segments=[];
    let area=0, length=0, closed=false, approximate=!!e.approximate;
    if (e.type==="arc" || e.type==="circle") {
      closed=e.type==="circle";
      length=e.r*(closed?tau:sweep(e.start,e.end));
      if (closed) area=Math.PI*e.r*e.r;
      segments.push(length);
    } else if (e.type==="ellipse") {
      const a=distance(p[0],p[1]), ratio=e.ratio??1, t=e.start??0, span=sweep(t,e.end??tau);
      ensure(a>0 && ratio>0 && Number.isFinite(span),"椭圆参数无效");
      const speed=u=>Math.hypot(Math.sin(u),ratio*Math.cos(u));
      for (let i=0;i<8;i++) length+=a*integrate(speed,t+span*i/8,t+span*(i+1)/8);
      segments.push(length); closed=Math.abs(span-tau)<eps;
      if (closed) area=Math.PI*a*a*ratio;
    } else if (e.spline && !e.approximate) {
      return splineMeasures(e.spline);
    } else if ((e.type==="line" || e.type==="polyline") && p.length>1) {
      approximate ||= e.sourceType==="SPLINE";
      const repeat=distance(p[0],p.at(-1))<eps;
      closed=e.type==="polyline" && (!!e.closed || repeat && p.length>2);
      const edges=p.length-1+(closed && !repeat?1:0), [x,y]=p[0];
      let signed=0;
      for(let i=0;i<edges;i++) {
        const a=p[i], b=p[(i+1)%p.length], chord=distance(a,b), bulge=e.bulges?.[i] || 0;
        if (!chord) continue;
        signed+=((a[0]-x)*(b[1]-y)-(a[1]-y)*(b[0]-x))/2;
        let part=chord;
        if (bulge) {
          const t=4*Math.atan(bulge), r=chord*(Math.abs(bulge)+1/Math.abs(bulge))/4;
          part=Math.abs(t)*r;
          // Add the signed circular segment omitted by the chord polygon.
          const delta=Math.abs(t)<.01 ? t**3*(1/6-t*t/120+t**4/5040) : t-Math.sin(t);
          signed+=r*r*delta/2;
        }
        length+=part; segments.push(part);
      }
      if (closed) area=Math.abs(signed);
    }
    ensure(Number.isFinite(area) && Number.isFinite(length) && length>=0,"曲线数值超出范围");
    return {length,area,segments,closed,approximate};
  }

  function splineMeasures({degree:d,controlPoints:p,knots:k,weights=[],closed=false,periodic=false}) {
    ensure(Number.isInteger(d) && d>=1 && d<=25 && p?.length>d && k?.length===p.length+d+1 &&
      p.every(valid) && k.every((t,i)=>Number.isFinite(t) && (!i || t>=k[i-1])) &&
      (!weights.length || weights.length===p.length && weights.every(w=>Number.isFinite(w) && w>0)),"样条控制数据无效");
    const [x0,y0]=p[0], offsets=p.map(([x,y],i)=>{
      const w=weights[i]??1;return [(x-x0)*w,(y-y0)*w,w,0,0,0];
    });
    // Homogeneous de Boor recursion with first derivatives. Knot endpoints use the current span.
    let budget=24000000;
    function evaluate(span,t) {
      ensure((budget-=d*d)>0,"样条计算量过大，请分段测量");
      const q=offsets.slice(span-d,span+1).map(v=>v.slice());
      for (let r=1;r<=d;r++) for (let j=d;j>=r;j--) {
        const i=span-d+j, den=k[i+d+1-r]-k[i], a=den?(t-k[i])/den:0;
        const u=q[j-1], v=q[j];
        for (let l=0;l<3;l++) {
          v[l+3]=(1-a)*u[l+3]+a*v[l+3]+(den?(v[l]-u[l])/den:0);
          v[l]=(1-a)*u[l]+a*v[l];
        }
      }
      const [x,y,w,dx,dy,dw]=q[d];
      return [x/w,y/w,(dx-x/w*dw)/w,(dy-y/w*dw)/w];
    }
    const segments=[]; let start,end,area=0,length=0;
    closed=!!(closed||periodic);
    for(let i=d;i<p.length;i++) {
      const a=k[i], b=k[i+1]; if (b<=a) continue;
      start ||= evaluate(i,a); end=evaluate(i,b);
      const scale=Math.max(1,distance(p[i-1],p[i]));
      const delta=integrate(t=>{const [,,x,y]=evaluate(i,t);return Math.hypot(x,y);},a,b,scale*1e-11);
      length+=delta; segments.push(delta);
      if(closed) area+=integrate(t=>{const [x,y,dx,dy]=evaluate(i,t);return (x*dy-y*dx)/2;},a,b,scale**2*1e-11);
    }
    ensure(start && Number.isFinite(length) && Number.isFinite(area),"样条无有效区间");
    const gap=distance(start,end);
    if(closed && gap>eps) {length+=gap;segments.push(gap);area+=(end[0]*start[1]-end[1]*start[0])/2;}
    return {length,area:Math.abs(area),segments,closed,approximate:closed && gap>1e-7*Math.max(1,length)};
  }

  // Synchronous SHA-256 works on offline WebViews too. The digest identifies content, not authorship.
  const constants=[
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const rotr=(n,k)=>(n>>>k)|(n<<(32-k));
  function digest(bytes) {
    if (typeof bytes==="string") bytes=utf8.encode(bytes);
    const h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const w=new Uint32Array(64);
    const n=bytes.byteLength, last=n-n%64, tail=new Uint8Array(n-last<56?64:128);
    tail.set(bytes.subarray(last)); tail[n-last]=128;
    const end=new DataView(tail.buffer);
    end.setUint32(tail.length-8,Math.floor(n/0x20000000));end.setUint32(tail.length-4,n*8);
    const main=new DataView(bytes.buffer,bytes.byteOffset,n);
    for (let i=0;i<last+tail.length;i+=64) {
      const view=i<last?main:end, offset=i<last?i:i-last;
      for (let j=0;j<16;j++) w[j]=view.getUint32(offset+j*4);
      for (let j=16;j<64;j++) {
        const a=w[j-15], b=w[j-2];
        w[j]=w[j-16]+(rotr(a,7)^rotr(a,18)^(a>>>3))+w[j-7]+(rotr(b,17)^rotr(b,19)^(b>>>10));
      }
      let [a,b,c,d,e,f,g,k]=h;
      for (let j=0;j<64;j++) {
        const t1=k+(rotr(e,6)^rotr(e,11)^rotr(e,25))+((e&f)^(~e&g))+constants[j]+w[j];
        const t2=(rotr(a,2)^rotr(a,13)^rotr(a,22))+((a&b)^(a&c)^(b&c));
        k=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
      }
      h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=k;
    }
    return Array.from(h,v=>v.toString(16).padStart(8,"0")).join("");
  }
  function fingerprint(doc) {
    return digest(global.KantuDxf.encode({...doc,warnings:[]}));
  }
  function geometryKey(e) {
    // DXF serializes angles in degrees. Quantize harmless conversion noise for source lookup only.
    const geometry=[e.type,e.layout||"Model",e.layer||"0",e.vertices||e.points,e.r,e.ratio,e.start,e.end,!!e.closed,
      e.bulges?.some(Boolean)?e.bulges:null,e.text,e.rotation||0,e.height,e.spline];
    return digest(JSON.stringify(geometry,(_,v)=>typeof v==="number" ? Number(v.toPrecision(12)) : v));
  }

  const FORMAT="kantu.measurements", MAX_SIZE=2*1024*1024, MAX_RECORDS=1000;
  const token=()=>global.crypto?.randomUUID?.() || Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
  const isKey=k=>typeof k==="string" && /^[a-f0-9]{64}$/.test(k);
  const isId=k=>typeof k==="string" && /^[A-Z0-9._-]{1,100}$/i.test(k);
  const isText=(s,max)=>typeof s==="string" && s.length<=max;
  const same=(a,b)=>Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
  const prefix=id=>"kantu.measurements.v1:"+id;
  const units=(type,unit)=>type==="angle"?"°":(unit||"单位")+(["area","contour","sideArea"].includes(type)?"²":"");
  function computed(m) {
    const k=m.type==="angle"?1:m.ratio;
    return m.drawingValue*k*(["area","contour"].includes(m.type)?k:m.type==="sideArea"?m.height:1);
  }
  function encode(fingerprint,unit,records) {
    ensure(records.length<=MAX_RECORDS,"单张图纸最多导出 1000 条测量记录");
    const packet={format:FORMAT,version:1,fingerprint,unit:unit||"",records};
    const result=JSON.stringify({...packet,checksum:digest(JSON.stringify(packet))});
    ensure(utf8.encode(result).length<=MAX_SIZE,"测量复核包超过 2 MiB，请先拆分记录");
    return result;
  }
  function merge(local,updates) {
    const all=new Map(local.map(m=>[m.id,m]));
    for (const m of updates) {
      const current=all.get(m.id);
      if (!current) { all.set(m.id,m); continue; }
      const core=v=>JSON.stringify({...v,reviews:[]});
      ensure(core(current)===core(m),"相同记录编号的测量内容冲突，未合并");
      const reviews=new Map(current.reviews.map(r=>[r.id,r]));
      for (const rev of m.reviews) {
        ensure(!reviews.has(rev.id)||JSON.stringify(reviews.get(rev.id))===JSON.stringify(rev),"复核意见冲突，未合并");
        reviews.set(rev.id,rev);
      }
      ensure(reviews.size<=100,"单条记录的复核次数超过上限");
      all.set(m.id,{...current,reviews:[...reviews.values()]});
    }
    return [...all.values()];
  }
  function validate(input,doc,fingerprint) {
    const raw=typeof input==="string"?input:input instanceof Uint8Array?new TextDecoder("utf-8",{fatal:true}).decode(input):JSON.stringify(input);
    ensure(typeof raw==="string" && utf8.encode(raw).length<=MAX_SIZE,"测量复核包不得超过 2 MiB");
    let packet;try {packet=JSON.parse(raw);} catch {throw Error("不是有效的测量 JSON");}
    ensure(packet?.format===FORMAT && packet.version===1 && Array.isArray(packet.records) && packet.records.length<=MAX_RECORDS,"不支持的测量复核包");
    ensure(isKey(packet.fingerprint) && packet.fingerprint===fingerprint && packet.unit===(doc.unit||""),"图纸指纹或单位不匹配，请打开对应版本，未导入");
    const {checksum,...payload}=packet;
    ensure(checksum===digest(JSON.stringify(payload)),"测量复核包校验失败，文件可能已被改动");
    const layouts=new Set(["Model",...(doc.layouts||[]).map(x=>x.name||x)]);
    const wanted=new Set(packet.records.map(m=>m?.source).filter(isKey)), targets=new Map();
    for(const e of doc.entities) {
      layouts.add(e.layout||"Model");
      if(wanted.size && e.points?.length) {
        const key=geometryKey(e);
        if(wanted.delete(key)) targets.set(key,e);
      }
    }
    const ids=new Set();
    for (const m of packet.records) {
      const p=m?.points, kind=m?.type;
      ensure(m && isId(m.id) && !ids.has(m.id) && Number.isSafeInteger(m.created) &&
        typeof kind==="string" && Object.hasOwn(labels,kind) && isText(m.label,80) && m.label.trim() &&
        isText(m.layout,255) && layouts.has(m.layout) && m.unit===units(kind,doc.unit) &&
        Number.isInteger(m.precision) && m.precision>=0 && m.precision<=8 &&
        Number.isFinite(m.ratio) && m.ratio>0 && m.ratio<=1e12 && Number.isFinite(m.drawingValue) && m.drawingValue>=0 &&
        Array.isArray(p) && p.length>=2 && p.length<=50000 && p.every(valid) &&
        Array.isArray(m.reviews) && m.reviews.length<=100 && (!m.height || Number.isFinite(m.height)) &&
        (kind!=="sideArea" || Number.isFinite(m.height) && m.height>0),"测量记录的取点、精度或单位无效");
      ids.add(m.id);
      const comments=new Set();
      for (const r of m.reviews) {
        ensure(r && isId(r.id) && !comments.has(r.id) && Number.isSafeInteger(r.created) && isText(r.reviewer,60) &&
          isText(r.note,500) && ["checked","recheck"].includes(r.verdict),"复核意见格式无效");
        comments.add(r.id);
      }
      let expected;
      if (["arcLength","contour","curveLength","radius","diameter"].includes(kind)) {
        const e=targets.get(m.source);
        ensure(e && (e.layout||"Model")===m.layout,"原测量对象无法定位，请复核图纸版本");
        const result=measures(e);
        if (kind==="contour") {ensure(result.closed,"闭合测量对象已变化");expected=result.area;}
        else if (kind==="radius" || kind==="diameter") expected=e.r*(kind==="diameter"?2:1);
        else expected=result.length;
      } else if (kind==="area" || kind==="angle") {
        ensure(kind==="area"?p.length>=3:p.length===3,"测量点数有误");
        if (kind==="angle") {
          const x=p[0][0]-p[1][0], y=p[0][1]-p[1][1], u=p[2][0]-p[1][0], v=p[2][1]-p[1][1];
          ensure(Math.hypot(x,y)>0 && Math.hypot(u,v)>0,"零长度角度边");
          expected=Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI;
        } else expected=measures({type:"polyline",points:p,closed:true}).area;
      } else {
        ensure(["length","sideArea"].includes(kind)||p.length===2,"距离测量应为两个取点");
        expected=measures({type:"polyline",points:p}).length;
      }
      ensure(same(expected,m.drawingValue) && same(computed(m),m.value),"测量值与图元、取点或比例不符，未导入");
    }
    return packet.records;
  }
  function load(doc,key) {
    const text=global.localStorage?.getItem(prefix(key));
    return text?validate(text,doc,key):[];
  }
  function save(doc,key,records) {
    const text=encode(key,doc.unit,records);
    ensure(global.localStorage,"浏览器存储不可用");
    global.localStorage.setItem(prefix(key),text);
  }
  function divide(e,count) {
    ensure(Number.isInteger(count) && count>=2 && count<=1000,"等分数应在 2 到 1000 之间");
    const m=measures(e), pts=e.vertices||e.points;
    ensure(m.length>0 && !e.spline && !m.approximate,"请选择直线、圆、圆弧、椭圆或普通多段线");
    const out=[], first=m.closed?0:1;
    let seg=0, base=0;
    for(let i=first;i<count;i++) {
      const d=m.length*i/count;
      if(e.type==="arc" || e.type==="circle") {
        const a=(e.start||0)+(e.type==="circle"?tau:sweep(e.start,e.end))*i/count;
        out.push([pts[0][0]+e.r*Math.cos(a),pts[0][1]+e.r*Math.sin(a)]);continue;
      }
      if(e.type==="ellipse") {
        const start=e.start||0, speed=t=>Math.hypot(Math.sin(t),e.ratio*Math.cos(t));
        const c=pts[0], ux=pts[1][0]-c[0], uy=pts[1][1]-c[1];
        let l=start,r=l+sweep(l,e.end??tau);
        for(let k=0;k<42;k++){
          const v=(l+r)/2;
          if(integrate(speed,start,v)*Math.hypot(ux,uy)<d)l=v;else r=v;
        }
        const t=(l+r)/2;out.push([c[0]+ux*Math.cos(t)-uy*e.ratio*Math.sin(t),c[1]+uy*Math.cos(t)+ux*e.ratio*Math.sin(t)]);continue;
      }
      while(seg<m.segments.length-1 && base+m.segments[seg]<d)base+=m.segments[seg++];
      const a=pts[seg], b=pts[(seg+1)%pts.length], bulge=e.bulges?.[seg]||0;
      const f=(d-base)/m.segments[seg], dx=b[0]-a[0], dy=b[1]-a[1];
      if(!bulge)out.push([a[0]+dx*f,a[1]+dy*f]);
      else {
        const k=(1/bulge-bulge)/4, cx=(a[0]+b[0])/2-k*dy, cy=(a[1]+b[1])/2+k*dx;
        const t=4*Math.atan(bulge)*f, x=a[0]-cx,y=a[1]-cy;
        out.push([cx+x*Math.cos(t)-y*Math.sin(t),cy+x*Math.sin(t)+y*Math.cos(t)]);
      }
    }
    return out;
  }

  global.KantuMeasurements=Object.freeze({measures,divide,digest,geometryKey,fingerprint,token,labels,encode,validate,merge,load,save,computed});
})(window);
