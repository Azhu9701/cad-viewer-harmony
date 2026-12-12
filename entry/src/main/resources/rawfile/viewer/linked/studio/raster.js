// SPDX-License-Identifier: GPL-3.0-or-later
// Pixel coordinates are top-left until materialization. The editable document is in mm, Y up.
(() => {
  "use strict";
  const PI=Math.PI, TAU=2*PI, MAX_EDGE=2400, MAX_POINTS=360000;
  const hypot=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
  const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
  const round=n=>+n.toFixed(2);
  const ui=()=>window.KantuUI;
  const files=()=>window.KantuFiles;
  const node=(tag,s="",cls="")=>ui().el(tag,s,cls);
  const btn=(s,fn,primary=false)=>ui().button(s,fn,primary);
  const note=s=>node("p",s,"kr-note");
  const stem=n=>String(n||"扫描图").replace(/[.][^.]+$/,"");
  function canvas(w,h) {
    const c=document.createElement("canvas");c.width=w;c.height=h;return c;
  }
  function inkMask(image,options) {
    const {width:w,height:h,data}=image, n=w*h;
    if (w<5 || h<5 || n>7000000 || data?.length!==4*n) throw Error("图片尺寸无效，请先缩小或裁切图片。");
    const values=new Uint8Array(n), mask=new Uint8Array(n), hist=new Uint32Array(256);
    let sum=0;
    for (let i=0,j=0;i<n;i++,j+=4) {
      const luma=(data[j]*77+data[j+1]*150+data[j+2]*29)>>8;
      const gray=255-Math.round((255-luma)*data[j+3]/255);
      values[i]=gray;hist[gray]++;sum+=gray;
    }
    const invert=options.invert ?? (sum/n<110);
    let best=0, split=150, count=0, running=0;
    for (let v=0;v<255;v++) {
      count+=hist[v];running+=v*hist[v];
      if (!count || count===n) continue;
      const variance=(running*n-sum*count)**2/(count*(n-count));
      if (variance>best) {best=variance;split=v;}
    }
    // Keep faint paper grain out of the automatic mask, but allow a manual threshold.
    const threshold=Number(options.threshold) || clamp(invert?255-split:split+1,90,210);
    let pixels=0;
    for (let y=1;y<h-1;y++) for (let x=1;x<w-1;x++) {
      const i=y*w+x, v=invert?255-values[i]:values[i];
      if (v<threshold) {mask[i]=1; pixels++;}
    }
    if (pixels>n*.68) throw Error("墨迹覆盖过多，请切换深浅底色或调整阈值。");
    return {mask,threshold,invert,pixels};
  }
  // Two alternating deletion passes preserve the endpoints and junctions of narrow strokes.
  function thin(a,w,total) {
    const ink=new Uint32Array(total), drop=new Uint32Array(total);
    let len=0;
    for (let i=w;i<a.length-w;i++) if(a[i]) ink[len++]=i;
    for(let step=0;step<56;step++) {
      let changed=0;
      for (let sub=0;sub<2;sub++) {
        let size=0, live=0;
        for(let k=0;k<len;k++) {
          const i=ink[k]; if(!a[i]) continue; ink[live++]=i;
          const n=a[i-w], ne=a[i-w+1], e=a[i+1], se=a[i+w+1], s=a[i+w], sw=a[i+w-1], west=a[i-1], nw=a[i-w-1];
          const adj=n+ne+e+se+s+sw+west+nw;
          if (adj<2 || adj>6) continue;
          if (sub ? (n*e*west || n*s*west) : (n*e*s || e*s*west)) continue;
          if ((!n&&ne)+(!ne&&e)+(!e&&se)+(!se&&s)+(!s&&sw)+(!sw&&west)+(!west&&nw)+(!nw&&n)===1) drop[size++]=i;
        }
        len=live; for(let k=0;k<size;k++) a[drop[k]]=0;changed+=size;
      }
      if (!changed) break;
    }
  }
  // Walk each undirected edge once. Do not shortcut a right angle via a diagonal.
  function centerlines(mask,w,pixels,emit) {
    if (pixels>950000) throw Error("中心线区域过密，请切换轮廓或提高对比度。");
    thin(mask,w,pixels);
    const dirs=[1,1+w,w,w-1,-1,-1-w,-w,1-w];
    const links=new Uint8Array(mask.length), degree=new Uint8Array(mask.length);
    let budget=MAX_POINTS*2;
    for (let i=w;i<mask.length-w;i++) if(mask[i]) {
      for (let k=0;k<8;k++) {
        if (!mask[i+dirs[k]]) continue;
        if (k%2 && (mask[i+dirs[k-1]] || mask[i+dirs[(k+1)%8]])) continue;
        links[i]|=1<<k;degree[i]++;
      }
    }
    const coord=i=>[i%w+.5,Math.floor(i/w)+.5];
    function walk(start) {
      while (links[start]) {
        const chain=[coord(start)];let i=start;
        do {
          if(--budget<0) throw Error("线条过于密集，请缩小图像或调整阈值。");
          const k=31-Math.clz32(links[i]&-links[i]);
          links[i]&=~(1<<k);i+=dirs[k];links[i]&=~(1<<((k+4)%8));
          chain.push(coord(i));
        } while(i!==start && degree[i]===2 && links[i]);
        emit(chain,i===start);
      }
    }
    for(let i=w;i<links.length-w;i++) if(links[i] && degree[i]!==2) walk(i);
    for(let i=w;i<links.length-w;i++) if(links[i]) walk(i);
  }
  // Oriented cell boundaries preserve both the exterior and interior holes of filled regions.
  function outlines(mask,w,h,emit) {
    const stride=w+1, edges=new Uint8Array(stride*(h+1)), delta=[1,stride,-1,-stride];
    for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
      const i=x+y*w, p=x+y*stride; if(!mask[i]) continue;
      if(!mask[i-w]) edges[p]|=1;
      if(!mask[i+1]) edges[p+1]|=2;
      if(!mask[i+w]) edges[p+stride+1]|=4;
      if(!mask[i-1]) edges[p+stride]|=8;
    }
    let budget=MAX_POINTS*2;
    for(let start=0;start<edges.length;start++) while(edges[start]) {
      let i=start,d=0;const points=[];
      do {
        if(--budget<0) throw Error("轮廓过多，请裁切图片或调低阈值。");
        points.push([i%stride,Math.floor(i/stride)]);
        for(const turn of [1,0,3,2]) {
          const k=(d+turn)%4; if(!(edges[i]&(1<<k))) continue;
          d=k;edges[i]&=~(1<<d);i+=delta[d];break;
        }
      } while(i!==start && edges[i]);
      points.push(points[0]);emit(points,true);
    }
  }
  function simplify(points,epsilon) {
    const take=new Uint8Array(points.length), last=points.length-1, stack=[0,last];
    take[0]=take[last]=1;
    let limit=MAX_POINTS*18;
    while(stack.length) {
      const hi=stack.pop(),lo=stack.pop(), [a,b]=points[lo], [u,v]=points[hi];
      const dx=u-a,dy=v-b,d=dx*dx+dy*dy;let best=epsilon*epsilon, pick=0;
      for(let i=lo+1;i<hi;i++) {
        if (--limit<0) throw Error("单条轮廓过长，请降低识别精度。");
        const x=points[i][0]-a,y=points[i][1]-b,t=d?clamp((x*dx+y*dy)/d,0,1):0;
        const err=(x-t*dx)**2+(y-t*dy)**2;
        if(err>best) {best=err;pick=i;}
      }
      if (pick) {take[pick]=1;stack.push(lo,pick,pick,hi);}
    }
    return points.filter((_,i)=>take[i]);
  }
  function circleFit(points,closed,epsilon) {
    if (points.length<15) return null;
    let mx=0,my=0;
    for(const [x,y] of points) {mx+=x;my+=y;}
    mx/=points.length;my/=points.length;
    let xx=0,yy=0,xy=0,xz=0,yz=0;
    for(const [px,py] of points) {
      const x=px-mx,y=py-my,z=x*x+y*y;xx+=x*x;yy+=y*y;xy+=x*y;xz+=x*z;yz+=y*z;
    }
    const det=xx*yy-xy*xy; if(det<1e-6) return null;
    const c=[mx+(xz*yy-yz*xy)/(2*det),my+(yz*xx-xz*xy)/(2*det)];
    const r=Math.sqrt((xx+yy)/points.length+(mx-c[0])**2+(my-c[1])**2);
    if (!(r>4)) return null;
    let first,prev,total=0,sse=0,max=0;
    for(const [x,y] of points) {
      const dist=Math.abs(Math.hypot(x-c[0],y-c[1])-r);sse+=dist*dist;max=Math.max(dist,max);
      const angle=Math.atan2(c[1]-y,x-c[0]);
      if (prev==null) first=angle;
      else total+=Math.atan2(Math.sin(angle-prev),Math.cos(angle-prev));
      prev=angle;
    }
    const rms=Math.sqrt(sse/points.length),tol=Math.min(Math.max(.8,epsilon*.75),Math.max(.75,r*.022));
    if (rms>tol || max>tol*3.8 || Math.abs(total)<.68 || Math.abs(total)>TAU+.1) return null;
    if (closed && Math.abs(total)<TAU-.12) return null;
    if (closed) return {type:"circle",points:[c],r};
    return {type:"arc",points:[c],r,start:total>0?first:prev,end:total>0?prev:first};
  }
  // Collapse parallel ink rows into a single ruling. Individual spans remain
  // separate so a missing divider in a merged cell is not invented by the tracer.
  function tableGrid(mask,w,h,min,emit) {
    for(const vertical of [false,true]) {
      const major=vertical?h:w,minor=vertical?w:h;
      const at=(u,v)=>mask[vertical?u*w+v:v*w+u];
      const minRun=Math.max(min,Math.min(32,Math.round(major*.05)));
      const spans=[];let prev=[];
      for (let v=1;v<minor-1;v++) {
        const next=[];let a=-1,last=-1;
        for(let u=1;u<major+3;u++) {
          if(u<major && at(u,v)) {if(a===-1) a=u;last=u;continue;}
          if(a<0 || u-last<=2) continue;
          if(last-a>=minRun) {
            const match=prev.find(s=>Math.min(s.b,last)-Math.max(s.a,a)>.75*Math.max(last-a,s.b-s.a));
            if (match) {match.v1=v;match.a=Math.min(match.a,a);match.b=Math.max(match.b,last);next.push(match);}
            else {const span={v0:v,v1:v,a,b:last};spans.push(span);next.push(span);}
          }
          a=-1;
        }
        prev=next;
      }
      for (const s of spans) {
        const v=(s.v0+s.v1+1)/2;
        if(s.v1-s.v0>Math.max(8,(s.b-s.a)/3)) continue;
        emit({type:"line",points:vertical?[[v,s.a],[v,s.b+1]]:[[s.a,v],[s.b+1,v]]});
      }
    }
  }
  function trace(image,opts={}) {
    const {width:w,height:h}=image;
    const {mask,threshold,invert,pixels}=inkMask(image,opts), entities=[];
    const epsilon=clamp(+opts.tolerance||1.65,.4,8), min=clamp(+opts.minimum||10,3,500);
    const emit=(points,closed)=>{
      if (points.length<min) return;
      let shape=opts.curves===false?null:circleFit(points,closed,epsilon);
      if (!shape) {
        const pts=simplify(points,epsilon);
        if (closed) pts.pop();
        if (pts.length<(closed?3:2)) return;
        if (pts.length===2 && hypot(pts[0],pts[1])<min*.65) return;
        shape={type:pts.length===2?"line":"polyline",points:pts,closed};
      }
      if (entities.length>=12000) throw Error("图元超过 12000 个，请放大最短线条或调整底色。");
      entities.push(shape);
    };
    if (opts.mode==="table") tableGrid(mask,w,h,min,e=>{
      if (entities.length>=12000) throw Error("表格线过多，请提高最短线条阈值。");
      entities.push(e);
    });
    else if (opts.mode==="outline") outlines(mask,w,h,emit);else centerlines(mask,w,pixels,emit);
    return {entities,threshold,invert,pixels,width:w,height:h};
  }

  async function decode(blob) {
    const img=new Image(), url=URL.createObjectURL(blob);
    try {
      await new Promise((resolve,reject)=>{
        img.onload=resolve;img.onerror=()=>reject(Error("图像解码失败，请检查图片格式和内容。"));img.src=url;
      });
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
  async function imageSource(file) {
    const bytes=file?.bytes;
    if (!bytes?.byteLength || bytes.byteLength>64*1024*1024) throw Error("请使用不超过 64 MiB 的 PNG、JPEG 或 WebP 图像。");
    const a=new Uint8Array(bytes.buffer || bytes,bytes.byteOffset || 0,bytes.byteLength);
    const png=a[0]===137&&a[1]===80&&a[2]===78&&a[3]===71;
    const jpeg=a[0]===255&&a[1]===216&&a[2]===255;
    const webp=String.fromCharCode(...a.subarray(0,4))==="RIFF" && String.fromCharCode(...a.subarray(8,12))==="WEBP";
    if (!png&&!jpeg&&!webp) throw Error("只支持 PNG、JPEG 和 WebP，请检查原文件。");
    const image=await decode(new Blob([a],{type:png?"image/png":jpeg?"image/jpeg":"image/webp"}));
    const w=image.naturalWidth,h=image.naturalHeight;
    if (w<5||h<5||w*h>50000000) throw Error("请使用 5000 万像素以内且宽高至少为 5 像素的图像。");
    const ratio=Math.min(1,MAX_EDGE/Math.max(w,h));
    const c=canvas(Math.round(w*ratio),Math.round(h*ratio));
    if (Math.min(c.width,c.height)<5) throw Error("图片过窄，请先裁切有效的图纸区域。");
    const g=c.getContext("2d");g.fillStyle="white";g.fillRect(0,0,c.width,c.height);g.drawImage(image,0,0,c.width,c.height);
    return {canvas:c,name:file.name,width:w*25.4/96,height:h*25.4/96,standalone:true};
  }
  function rotated(source,degrees=0) {
    if(!Number.isFinite(degrees)) throw Error("请输入旋转角度。");
    const original=source.canvas,w=original.width,h=original.height;
    const angle=degrees*PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
    const width=Math.abs(w*cos)+Math.abs(h*sin),height=Math.abs(w*sin)+Math.abs(h*cos);
    const k=Math.min(1,MAX_EDGE/Math.max(width,height));
    const result=canvas(Math.ceil(width*k-1e-8),Math.ceil(height*k-1e-8));
    const g=result.getContext("2d",{willReadFrequently:true});
    g.fillStyle="white";g.fillRect(0,0,result.width,result.height);
    g.translate(result.width/2,result.height/2);g.scale(k,k);g.rotate(angle);g.drawImage(original,-w/2,-h/2);
    const mm=source.width/w/k;
    const vectorPixel=([x,y])=>{
      const dx=(x-source.width/2)/mm,dy=(source.height/2-y)/mm;
      return [result.width/2+cos*dx-sin*dy,result.height/2+sin*dx+cos*dy];
    };
    return {canvas:result,width:result.width,height:result.height,mm,angle,vectorPixel,source};
  }
  function calibration(a,b,distance) {
    const pixels=hypot(a,b);
    if (!(pixels>=3 && Number.isFinite(distance) && distance>0)) throw Error("请选择相距至少 3 像素的两点，并输入正的实际长度。");
    return distance/pixels;
  }
  function transformVector(entity,frame,scale) {
    const factor=scale/frame.mm;
    const out={...entity,points:entity.points.map(p=>{
      const [x,y]=frame.vectorPixel(p);return [x*scale,(frame.height-y)*scale];
    })};
    for(const key of ["r","height","width"]) if(entity[key]!=null) out[key]*=factor;
    if(entity.type==="arc") {out.start-=frame.angle;out.end-=frame.angle;}
    if(entity.type==="text") out.rotation=(out.rotation || 0)-frame.angle;
    return out;
  }
  function materialize(frame,items,scale=frame.mm) {
    if (!Number.isFinite(scale) || scale<=0 || scale>1e8) throw Error("请先检查毫米比例。");
    const src=frame.source, doc=window.KantuDxf.create(), prefix=src.page?`P${src.page}-`:"";
    doc.unit="mm";const names=new Set(doc.layers.map(l=>l.name));
    for(const layer of src.doc?.layers || []) if(!names.has(layer.name)) {doc.layers.push({...layer});names.add(layer.name);}
    for(const shape of src.doc?.entities || []) doc.entities.push(transformVector(shape,frame,scale));
    const types={circle:"圆弧",arc:"圆弧",line:"直线",polyline:"轮廓",text:"尺寸文字"};
    for (const item of items) {
      if (item.removed || item.type==="text" && !item.text?.trim()) continue;
      const layer=prefix+"扫描-"+types[item.type];
      if (!names.has(layer)) {doc.layers.push({name:layer,color:"#255ab8",visible:true,locked:false});names.add(layer);}
      const e={type:item.type,layer,layout:"Model",id:`trace-${src.page || 0}-${doc.entities.length+1}`,
        points:item.points.map(([x,y])=>[x*scale,(frame.height-y)*scale])};
      if(item.r) e.r=item.r*scale;
      if(item.type==="arc") {e.start=(item.start+TAU)%TAU;e.end=(item.end+TAU)%TAU;}
      if(item.closed) e.closed=true;
      if(item.type==="text") {e.text=item.text.trim();e.height=item.height*scale;e.rotation=0;}
      doc.entities.push(e);
    }
    if(!doc.entities.length) throw Error("没有保留图元。请调整阈值、切换底色或改用轮廓模式。");
    doc.layouts=[{name:"Model",count:doc.entities.length}];
    doc.warnings=(src.doc?.warnings || []).filter(w=>!w.includes("此页包含位图"));
    return {doc,width:frame.width*scale,height:frame.height*scale};
  }
  function drawShape(g,e,width,color) {
    const [[x,y]]=e.points;g.strokeStyle=color;g.lineWidth=width;g.beginPath();
    if(e.type==="text") {
      g.font=e.height+"px sans-serif";g.fillStyle=color;g.fillText(e.text,x,y);
      g.rect(x,y-e.height,e.width,e.height);
    } else if(e.type==="arc") g.arc(x,y,e.r,-e.start,-e.end,true);
    else if(e.type==="circle") g.arc(x,y,e.r,0,TAU);
    else {g.moveTo(x,y);for(let i=1;i<e.points.length;i++) g.lineTo(...e.points[i]);if (e.closed) g.closePath();}
    g.stroke();
  }
  function hitDistance(p,e) {
    const [x,y]=p, [[a,b]]=e.points;
    if(e.type==="text") return Math.hypot(Math.max(a-x,0,x-a-e.width),Math.max(b-e.height-y,0,y-b));
    if(e.r) {
      if(e.type==="arc" && (Math.atan2(b-y,x-a)-e.start+TAU)%TAU>(e.end-e.start+TAU)%TAU) {
        return Math.min(...[e.start,e.end].map(t=>Math.hypot(x-a-e.r*Math.cos(t),y-b+e.r*Math.sin(t))));
      }
      return Math.abs(Math.hypot(x-a,y-b)-e.r);
    }
    let best=Infinity;
    for(let i=1;i<e.points.length+(e.closed?1:0);i++) {
      const [x0,y0]=e.points[i-1],[x1,y1]=e.points[i%e.points.length];
      const dx=x1-x0,dy=y1-y0,t=clamp(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1),0,1);
      best=Math.min(best,Math.hypot(x-x0-t*dx,y-y0-t*dy));
    }
    return best;
  }
  async function readDimensions(frame) {
    let readings;
    if (window.KantuRasterOCR?.recognize) readings=await window.KantuRasterOCR.recognize(frame.canvas);
    else {
      if (!window.PdfOcr?.recognize) throw Error("此版本未载入本地尺寸识别器。");
      const blob=await new Promise(resolve=>frame.canvas.toBlob(resolve,"image/png"));
      if(!blob) throw Error("无法准备文字识别图像。");
      const image=await decode(blob);readings=window.PdfOcr.recognize(image);
    }
    if (!Array.isArray(readings)) throw Error("本地文字识别未返回有效结果。");
    return readings.filter(e=>typeof e?.text==="string" && e.text.trim() && e.box &&
      [e.box.x,e.box.y,e.box.width,e.box.height].every(Number.isFinite) && e.box.width>0 && e.box.height>0 &&
      e.box.x>=0 && e.box.y>=0 && e.box.x+e.box.width<=1.001 && e.box.y+e.box.height<=1.001)
      .slice(0,300).map(({text,box})=>({type:"text",text,height:box.height*frame.height,width:box.width*frame.width,
      points:[[box.x*frame.width,(box.y+box.height)*frame.height]]}));
  }

  function select(parent,label,options) {
    const box=node("label",label), field=node("select");
    for (const [value,text] of options) {const o=node("option",text);o.value=value;field.append(o);}
    box.append(field);parent.append(box);return field;
  }
  function review(source,accept) {
    const pane=ui().sheet(source.page?`复核第 ${source.page} 页位图`:"图片转可编辑图纸");
    pane.dialog.classList.add("kr-sheet");
    const {body}=pane, name=stem(source.name)+(source.page?`-第${source.page}页`:"")+"-识别.dxf";
    const bar=ui().bar, help=note(""), stat=note(""), alert=note(""), instructions=note("");
    const mount=node("div","","kr-mount"), display=canvas(1,1);mount.append(display);
    display.setAttribute("aria-label","扫描图元复核，点选线条排除或恢复");
    const controls=node("div","","kr-grid");
    const mode=select(controls,"识别方式",[["center","中心线"],["outline","外轮廓和孔洞"],["table","横竖表格线"]]);
    const background=select(controls,"底色",[["auto","自动判断"],["light","浅色背景"],["dark","深色背景"]]);
    const numeric=(title,value,min,max,step=1,parent=controls)=>{
      const field=ui().field(parent,title,String(value),"number");field.min=min;field.max=max;field.step=step;return field;
    };
    const threshold=numeric("阈值（0 自动）",0,0,255), minimum=numeric("最短线条（像素）",10,3,500);
    const tolerance=numeric("简化误差（像素）",1.65,.4,8,.05), degrees=numeric("顺时针角度",0,-360,360,"any");
    const details=node("details"), heading=node("summary","识别参数与纠偏");
    details.append(heading,controls);
    const calibrationBox=node("div","","kr-scale"), mm=numeric("两点实长（mm）",100,.00001,1e9,"any",calibrationBox);
    const textBox=node("div","","kr-text"), detail=note("");
    let frame,items=[],zoom=1,scale,calibrated=false,tool="toggle",anchors=[],viewMode=0,dirty=false,busy=false,undo=[];
    const doc=window.KantuDrawing?.getDocument?.();
    const sourceCount=source.doc?.entities.length || 0;
    const modes=["叠加对照","仅原图","仅图元"];
    const update=()=>{
      const grouping={line:0,polyline:0,arc:0,circle:0,text:0};
      for(const e of items) if(!e.removed) grouping[e.type]++;
      const {line,polyline,arc,circle,text}=grouping;
      stat.textContent=`直线 ${line} · 多段线 ${polyline} · 圆 ${circle} · 圆弧 ${arc} · 文字 ${text}`;
      if (sourceCount) stat.textContent+=` · 另保留原生图元 ${sourceCount}`;
      help.textContent=`${calibrated?"已校准":source.standalone?"暂按 96 dpi 估算":"PDF 纸面尺寸"} · ${round(frame.width*scale)} × ${round(frame.height*scale)} mm`;
      instructions.textContent=tool==="measure"?anchors.length===0?"请点第一个已知端点。":anchors.length===1?"请点第二个已知端点。":"修改实长后可再次应用校准。":"轻点图元排除或恢复。红色为已排除，蓝色为可编辑结果。";
      undoBtn.disabled=!undo.length;
    };
    const draw=()=>{
      if(!frame) return;
      display.width=frame.width;display.height=frame.height;
      display.style.width=zoom===1 ? `min(100%, ${41*frame.width/frame.height}dvh)` : `${zoom*100}%`;
      const g=display.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,frame.width,frame.height);
      if (viewMode!==2) {g.globalAlpha=viewMode===0 ? .24 : 1;g.drawImage(frame.canvas,0,0);g.globalAlpha=1;}
      const pixel=frame.width/(display.getBoundingClientRect().width||360);
      const stroke=clamp(pixel*1.28,1,6);
      for (const e of source.doc?.entities || []) {
        const p=e.points.map(frame.vectorPixel);g.save();
        if(e.type==="text") {
          g.translate(...p[0]);g.rotate(frame.angle-(e.rotation || 0));g.fillStyle=e.color||"#303942";
          g.font=e.height/frame.mm+"px sans-serif";g.fillText(e.text,0,0);
        } else drawShape(g,{...e,points:p,r:e.r/frame.mm},stroke,e.color||"#303942");
        g.restore();
      }
      if(viewMode!==1) for(const e of items) {
        if(e.removed && viewMode===2) continue;
        drawShape(g,e,stroke,e.removed?"#c82243":e.type==="text"?"#007158":"#155bd9");
      }
      if(anchors.length) {
        g.strokeStyle="#bf5700";g.fillStyle="#ff8a00";g.lineWidth=stroke*1.5;
        if(anchors.length===2){g.beginPath();g.moveTo(...anchors[0]);g.lineTo(...anchors[1]);g.stroke();}
        for (const p of anchors) {g.beginPath();g.arc(...p,4*stroke,0,TAU);g.fill();g.stroke();}
      }
      update();
    };
    const applyScale=()=>{
      if (anchors.length!==2) throw Error("请先在图上点选两个已知端点。");
      scale=calibration(anchors[0],anchors[1],mm.valueAsNumber);calibrated=true;tool="toggle";
      alert.textContent=`已将 ${round(hypot(...anchors))} 像素校准为 ${mm.valueAsNumber} mm。`;draw();
    };
    const undoBtn=btn("撤销排除",()=>{const last=undo.pop();if(last) last.removed=!last.removed;draw();});
    display.addEventListener("click",event=>{
      if (!frame || busy) return;
      const rect=display.getBoundingClientRect();
      const p=[(event.clientX-rect.left)*frame.width/rect.width,(event.clientY-rect.top)*frame.height/rect.height];
      if(tool==="measure") {
        if(anchors.length===2) anchors=[];anchors.push(p);draw();
        if(anchors.length===2) try {applyScale();}catch(e){alert.textContent=e.message;}
        return;
      }
      let best=14*frame.width/rect.width, nearest=null;
      for (const item of items) {const d=hitDistance(p,item);if(d<best) {best=d;nearest=item;}}
      if (!nearest) {alert.textContent="附近没有可切换的扫描图元，请放大后再点。";return;}
      nearest.removed=!nearest.removed;undo.push(nearest);if(undo.length>250)undo.shift();
      viewMode=0;switchView.textContent=modes[viewMode];alert.textContent=nearest.removed?"已排除此图元。":"已恢复此图元。";draw();
    });
    async function analyze() {
      if (busy) return;
      dirty=true;busy=true;alert.textContent="正在本机提取图元…";
      await tick();
      try {
        if (![threshold,minimum,tolerance,degrees].every(f=>f.value!=="" && f.checkValidity())) throw Error("请输入有效的阈值、最短线条、简化误差和角度。");
        const next=rotated(source,degrees.valueAsNumber);
        const factor=calibrated && frame?scale/frame.mm:1;
        const raw=next.canvas.getContext("2d").getImageData(0,0,next.width,next.height);
        const output=trace(raw,{mode:mode.value,threshold:threshold.valueAsNumber,minimum:minimum.valueAsNumber,
          tolerance:tolerance.valueAsNumber,invert:background.value==="auto"?undefined:background.value==="dark"});
        frame=next;scale=next.mm*factor;items=output.entities;anchors=[];undo=[];tool="toggle";dirty=false;
        textBox.replaceChildren();
        detail.textContent=`${frame.width} × ${frame.height} px · 阈值 ${output.threshold} · ${output.invert?"深底":"浅底"}`;
        alert.textContent=items.length?"请核对拟合曲线、断点和实长后再保存。":"没有提取到线条。可切换轮廓、调低最短线条或调整阈值。";
        draw();
      } catch(e) {alert.textContent=e.message;details.open=true;} finally {busy=false;}
    }
    const rotate=delta=>{degrees.value=(degrees.valueAsNumber+delta)%360;return analyze();};
    const switchView=btn(modes[0],()=>{viewMode=(viewMode+1)%3;switchView.textContent=modes[viewMode];draw();});
    const setZoom=delta=>{zoom=clamp(zoom+delta,1,5);draw();};
    const run=btn("重新识别",analyze);
    controls.oninput=()=>{dirty=true;alert.textContent="参数已改变，请重新识别后再导出。";};
    details.append(detail,note("重新识别会重置手动排除和文字修改。"),bar(run));
    const runOcr=btn(window.KantuRasterOCR?.recognize?"本机识别文字":"识别尺寸文字",async()=>{
      if (!frame || dirty || busy) throw Error("请先完成图元识别。");
      busy=true;
      try {
        const found=await readDimensions(frame);
        if (!found.length) {alert.textContent=window.KantuRasterOCR?.recognize?"未识别到文字，请调正方向或检查清晰度。":"未识别到带引线的尺寸文字。支持常见数字和工程符号，不识别通用段落。";return;}
        items=items.filter(e=>e.type!=="text");undo=[];textBox.replaceChildren();
        textBox.append(note("绿色为识别文字，请核对数值和公差。清空可排除，叠加笔画可点选排除。"));
        for(const e of found) {
          items.push(e);const f=ui().field(textBox,"尺寸文字",e.text);
          f.oninput=()=>{e.text=f.value;e.removed=!f.value.trim();draw();};
        }
        alert.textContent=`找到 ${found.length} 条候选标注。`;draw();
      } finally {busy=false;}
    });
    function result() {
      if (busy || dirty || !frame) throw Error("请先完成图元识别。");
      return materialize(frame,items,scale);
    }
    const actions=bar();actions.classList.add("kr-actions");
    if (accept) actions.append(btn("确认此页",()=>{accept(result());pane.close();},true));
    if (doc) actions.append(btn("插入当前图",()=>{
      if(window.KantuDrawing.getDocument()!==doc) throw Error("当前图纸已切换，请重新打开识别。");
      const factor=({m:.001,cm:.1,mm:1,in:1/25.4,ft:1/304.8,km:1e-6})[doc.unit] || 1;
      const list=result().doc.entities.map(s=>{
        const e={...s,points:s.points.map(p=>p.map(n=>n*factor))};delete e.layout;
        for (const key of ["r","height","width"]) if(e[key]!=null) e[key]*=factor;return e;
      });
      const inserted=window.KantuDrawing.addEntities(list);ui().closeAll();window.KantuDrawing.focus?.(inserted);
    },!accept));
    else if (!accept) actions.append(btn("进入编辑",()=>{
      const {doc}=result();files().remember?.(null);window.KantuStudio.openDocument(doc,name);
    },true));
    actions.append(btn("保存 DXF",async()=>{
      const {doc}=result();await files().save(name,window.KantuDxf.write(doc));
    }));
    const setAnchor=btn("两点校准",()=>{anchors=[];tool="measure";alert.textContent="请先填写两点实长，再在图上依次点两端。";draw();});
    calibrationBox.append(setAnchor,btn("应用实长",applyScale));
    alert.setAttribute("role","status");alert.classList.add("kr-alert");
    body.append(node("strong",source.name),help,mount,bar(switchView,btn("放大",()=>setZoom(1)),btn("缩小",()=>setZoom(-1)),undoBtn),stat,
      instructions,calibrationBox,alert,bar(btn("左转 90°",()=>rotate(-90)),btn("右转 90°",()=>rotate(90)),runOcr),details,textBox,actions);
    const ready=analyze();return {dialog:pane.dialog,ready};
  }
  async function open(file) {
    const input=file || await files().pick(["png","jpg","jpeg","webp"]);
    if (!input) return;
    return review(await imageSource(input));
  }
  window.KantuRaster=Object.freeze({open,review,trace,rotated,materialize,calibration,imageSource,readDimensions});
  window.KantuStudio.register("raster","图片转可编辑图纸","PNG、JPEG、WebP · 识别、校准、保存 DXF",()=>open(),"start");
  window.KantuStudio.register("raster-add","图片转图元","识别后插入当前图纸，可撤销",()=>open(),"more");
})();
