// SPDX-License-Identifier: GPL-3.0-or-later
// Offline, read-only viewers for fixed documents. No XML or package resource is inserted into the DOM.
(() => {
  "use strict";
  const U=window.KantuUI, F=window.KantuFiles, S=window.KantuStudio;
  const D=()=>window.KantuDrawing, P=()=>window.KantuPlot;
  const {el,button,bar,field}=U, note=s=>el("p",s,"ks-note");
  const MiB=1024*1024, mm=25.4/96, TAU=2*Math.PI;
  const stem=name=>name.replace(/[.][^.]+$/,"");
  const wait=()=>new Promise(ok=>setTimeout(ok,0));
  function valid(value,error="图页格式损坏或超出本机处理范围。") {if(!value) throw Error(error);}
  const ID=[1,0,0,1,0,0];
  const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
  const point=(m,x,y)=>[x*m[0]+y*m[2]+m[4],x*m[1]+y*m[3]+m[5]];
  const same=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-6;
  const inBox=([x,y],[l,b,r,t])=>x>=l-1e-6 && x<=r+1e-6 && y>=b-1e-6 && y<=t+1e-6;
  function bounds(points) {
    let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
    for(const [x,y] of points) {l=Math.min(l,x);b=Math.min(b,y);r=Math.max(r,x);t=Math.max(t,y);}
    return [l,b,r,t];
  }
  function cutSegment(a,b,box) {
    const [x,y]=a,dx=b[0]-x,dy=b[1]-y;let lo=0,hi=1;
    for(const [p,q] of [[-dx,x-box[0]],[dx,box[2]-x],[-dy,y-box[1]],[dy,box[3]-y]]) {
      if (!p && q<0) return null;
      if(p<0) lo=Math.max(lo,q/p);if(p>0) hi=Math.min(hi,q/p);
      if(lo>=hi) return null;
    }
    return [[x+dx*lo,y+dy*lo],[x+dx*hi,y+dy*hi]];
  }
  const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0);return n;});
  function crc(bytes) {let c=-1;for(const b of bytes) c=(c>>>8)^crcTable[(c^b)&255];return ~c>>>0;}
  const decoder=new TextDecoder("utf-8",{fatal:true});
  function pathKey(path) {
    let key;try {key=decodeURIComponent(path);} catch {throw Error("压缩包路径编码无效。");}
    valid(key.length<=1024 && !key.startsWith("/") && !key.includes(String.fromCharCode(92)) &&
      !key.includes(":") && !key.includes(String.fromCharCode(0)) && !key.split("/").some(x=>x===".." || x==="."),"不允许外部地址或跨目录路径。");
    return key;
  }
  // Index the central directory before inflating. Decode only explicitly requested package parts.
  function archive(raw) {
    const bytes=raw instanceof Uint8Array?raw:new Uint8Array(raw);
    valid(bytes.length>=22 && bytes.length<=64*MiB,"DWFx 文件无效或超过 64 MiB。");
    const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
    const u16=i=>dv.getUint16(i,true),u32=i=>dv.getUint32(i,true);
    valid(u32(0)===0x04034b50,"需要带二维固定页面的 DWFx 压缩包。未转换二进制 DWF。");
    let end=bytes.length-22;
    while(end>=Math.max(0,bytes.length-65557) && (u32(end)!==0x06054b50 || end+22+u16(end+20)!==bytes.length)) end--;
    valid(end>=0 && u32(end)===0x06054b50 && u16(end+4)===0 && u16(end+6)===0,"压缩包目录缺失或分卷不支持。");
    const total=u16(end+10),offset=u32(end+16),size=u32(end+12);
    valid(total>0 && total<=4096 && total===u16(end+8) && offset+size===end,"压缩包条目数或目录范围异常。");
    let p=offset, expanded=0;const entries=new Map();
    for(let i=0;i<total;i++) {
      valid(p+46<=end && u32(p)===0x02014b50);
      const flags=u16(p+8),method=u16(p+10),packed=u32(p+20),length=u32(p+24),at=u32(p+42),n=u16(p+28);
      valid(!(flags&1) && [0,8].includes(method),"不支持加密或特殊压缩算法。");
      valid(n>0 && n<=1024 && p+46+n<=end);
      const name=pathKey(decoder.decode(bytes.subarray(p+46,p+46+n)));
      valid(!entries.has(name),"压缩包有重复路径。");
      expanded+=length;
      valid(expanded<=256*MiB && length<=64*MiB && length<=Math.max(1024,packed*350),"压缩包展开大小或压缩比异常。");
      valid(at+30<offset && u32(at)===0x04034b50 && u16(at+8)===method && u16(at+6)===flags && u16(at+26)===n);
      const begin=at+30+n+u16(at+28);
      valid(begin+packed<=offset && pathKey(decoder.decode(bytes.subarray(at+30,at+30+n)))===name);
      entries.set(name,{begin,packed,length,method,crc:u32(p+16)});
      p+=46+n+u16(p+30)+u16(p+32);
    }
    valid(p===end);
    const readBytes=name=>{
      const entry=entries.get(name);valid(entry && entry.length>0 && entry.length<=12*MiB,"固定页面缺失或单个页面超出 12 MiB。");
      const {begin,length,packed,method}=entry;const data=bytes.subarray(begin,begin+packed);
      const content=method===0?data:window.fflate.inflateSync(data,{out:new Uint8Array(length+1)});
      valid(content.length===length && crc(content)===entry.crc,"图页长度或 CRC 校验失败。");
      return content;
    };
    const readXml=name=>{
      const xml=decoder.decode(readBytes(name));valid(!/<!DOCTYPE|<!ENTITY/i.test(xml),"不接受带文档类型声明或外部实体的图纸。");
      const dom=new DOMParser().parseFromString(xml,"application/xml");
      valid(!dom.querySelector("parsererror") && dom.documentElement,"图页 XML 损坏。");
      return dom.documentElement;
    };
    readXml.bytes=readBytes;readXml.has=name=>entries.has(name);
    readXml.names=[...entries.keys()];return readXml;
  }
  const attr=(n,k)=>n.getAttribute(k);
  function part(base,target) {
    valid(target && !target.startsWith("//"),"页面引用缺失或指向外部地址。");
    const prefix=base.slice(0,base.lastIndexOf("/")+1);
    return pathKey(target.startsWith("/")?target.slice(1):prefix+(target.startsWith("./")?target.slice(2):target));
  }
  const xpsNS=new Set(["http://schemas.microsoft.com/xps/2005/06","http://schemas.openxps.org/oxps/v1.0"]);
  function openDwfx(bytes) {
    const get=archive(bytes), types=get("[Content_Types].xml"), relations=get("_rels/.rels");
    valid(types.localName==="Types" && [...types.children].some(t=>/dwfx-dwfdocumentsequence/i.test(attr(t,"ContentType"))),"文件未声明 DWFx 文档类型。");
    const seq=[...relations.children].find(n=>attr(n,"Type")?.endsWith("/fixedrepresentation"));
    valid(seq && attr(seq,"TargetMode")!=="External","未找到可读取的二维固定文档。");
    const path=part("",attr(seq,"Target")), root=get(path);
    valid(root.localName==="FixedDocumentSequence" && xpsNS.has(root.namespaceURI));
    const parts=[],docs=new Set();
    for (const ref of root.children) if(ref.localName==="DocumentReference") {
      const file=part(path,attr(ref,"Source"));valid(!docs.has(file) && docs.size<64);docs.add(file);
      const doc=get(file);valid(doc.localName==="FixedDocument" && xpsNS.has(doc.namespaceURI));
      for (const node of doc.children) if(node.localName==="PageContent") {
        valid(parts.length<500,"固定页面超过 500 页，请先拆分文档。");
        parts.push(part(file,attr(node,"Source")));
      }
    }
    valid(parts.length,"未找到可用的二维固定页面，不处理专有三维流。");
    return {numPages:parts.length,read:n=>{valid(Number.isInteger(n) && n>0 && n<=parts.length,"没有此页。");return fixedPage(get(parts[n-1]),n);}};
  }

  function matrix(value) {
    if (!value) return ID;
    const m=value.trim().split(/[,\s]+/).map(Number);
    valid(m.length===6 && m.every(Number.isFinite),"不支持此图页变换。");return m;
  }
  // XPS abbreviated geometry uses endpoint elliptical arcs in a Y-down coordinate system.
  function arc(a,b,rx,ry,degrees,large,sweep,add) {
    rx=Math.abs(rx);ry=Math.abs(ry);
    if (!rx || !ry || same(a,b)) {add(...b);return;}
    const angle=degrees*Math.PI/180, c=Math.cos(angle), s=Math.sin(angle);
    const x=(a[0]-b[0])/2,y=(a[1]-b[1])/2, u=c*x+s*y, v=-s*x+c*y;
    const ratio=Math.hypot(u/rx,v/ry);if(ratio>1){rx*=ratio;ry*=ratio;}
    const q=(u/rx)**2+(v/ry)**2, k=(large===sweep?-1:1)*Math.sqrt(Math.max(0,(1-q)/q));
    const centerX=k*rx*v/ry,centerY=-k*ry*u/rx;
    const mx=(a[0]+b[0])/2+c*centerX-s*centerY,my=(a[1]+b[1])/2+s*centerX+c*centerY;
    const start=Math.atan2((v-centerY)/ry,(u-centerX)/rx);
    let span=Math.atan2((-v-centerY)/ry,(-u-centerX)/rx)-start;
    if(!sweep && span>0) span-=TAU;if(sweep && span<0) span+=TAU;
    const steps=Math.max(3,Math.ceil(Math.abs(span)*18));
    for(let i=1;i<steps;i++) {
      const t=start+span*i/steps, a=rx*Math.cos(t), b=ry*Math.sin(t);
      add(mx+c*a-s*b,my+s*a+c*b);
    }
    add(...b);
  }
  function paths(data,m,emit,budget) {
    valid(data && data.length<=3000000,"单条路径超出限制。");
    const token=/[A-Za-z]|[+-]?(?:[0-9]+[.]?[0-9]*|[.][0-9]+)(?:[eE][+-]?[0-9]+)?/g;
    const t=[];let last=0;
    for(const match of data.matchAll(token)) {
      valid(!/[^,\s]/.test(data.slice(last,match.index)) && t.length<1000000,"路径指令无效。");
      t.push(match[0]);last=match.index+match[0].length;
    }
    valid(!/[^,\s]/.test(data.slice(last)));
    let i=0,cmd=null,pos=[0,0],origin=pos,prev=null,curve=null,row=[];
    const value=()=>{const n=Number(t[i++]);valid(Number.isFinite(n) && Math.abs(n)<1e13,"路径参数无效。");return n;};
    const finish=closed=>{if(row.length>1)emit(row,closed);row=[];};
    function add(x,y){
      valid(++budget.points<=650000,"图页超过 65 万个路径点，请选择其他页。");
      const p=point(m,x,y);valid(p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e9));
      if(!row.length || !same(row[row.length-1],p))row.push(p);
    }
    while(i<t.length){
      if(/^[A-Za-z]$/.test(t[i])) cmd=t[i++];
      valid(cmd,"路径缺少绘制指令。");
      const op=cmd.toUpperCase(),rel=op!==cmd,[x,y]=pos;
      const pair=()=>[value()+(rel?x:0),value()+(rel?y:0)];
      if(op==="F"){value();cmd=null;continue;}
      if(op==="Z"){finish(true);pos=origin;cmd=null;prev=null;continue;}
      if(op==="M") {finish(false);pos=origin=pair();add(...pos);cmd=rel?"l":"L";prev=null;continue;}
      if(!row.length)add(...pos);
      if(op==="L") pos=pair();
      else if(op==="H") pos=[value()+(rel?x:0),y];
      else if(op==="V") pos=[x,value()+(rel?y:0)];
      else if(op==="A") {
        const rx=value(),ry=value(),angle=value(),large=value(),sweep=value(),next=pair();
        arc(pos,next,rx,ry,angle,large,sweep,add);pos=next;prev=null;continue;
      } else if(["Q","T","C","S"].includes(op)) {
        const quad=op==="Q" || op==="T",smooth=op==="T" || op==="S";
        const a=smooth?(prev && curve===quad?[2*x-prev[0],2*y-prev[1]]:pos):pair();
        const b=quad?a:pair(),end=pair();
        for(let j=1;j<=20;j++){
          const f=j/20,g=1-f;
          const component=k=>quad?g*g*pos[k]+2*g*f*a[k]+f*f*end[k]:g**3*pos[k]+3*g*g*f*a[k]+3*g*f*f*b[k]+f**3*end[k];
          add(component(0),component(1));
        }
        pos=end;prev=b;curve=quad;continue;
      } else throw Error("包含不支持的路径指令。");
      add(...pos);prev=null;
    }
    finish(false);
  }
  function ink(s) {
    if (!s || s==="Transparent" || /^#00[0-9a-f]{6}$/i.test(s)) return null;
    if (/^#[0-9a-f]{8}$/i.test(s)) return "#"+s.slice(3);
    return /^#[0-9a-f]{6}$/i.test(s)?s:"#394451";
  }
  function fixedPage(root,n) {
    valid(root.localName==="FixedPage" && xpsNS.has(root.namespaceURI),"不是受支持的 XPS 固定页面。");
    const width=Number(attr(root,"Width"))*mm,height=Number(attr(root,"Height"))*mm;
    valid(width>0 && height>0 && width<100000 && height<100000,"图纸尺寸无效。");
    const doc=window.KantuDxf.create(),layer=`图页-${n}`, warnings=new Set(), budget={points:0,elements:0};
    doc.unit="mm";doc.layers.push({name:layer,color:"#141923",visible:true,locked:false});
    const emit=e=>{
      valid(doc.entities.length<120000,"图页超过 12 万个图元。");
      doc.entities.push({...e,layer,layout:"Model",id:`ks-${n}-${doc.entities.length+1}`});
    };
    function visit(node,parent,clip,depth) {
      valid(depth<72 && ++budget.elements<160000,"图页元素过多或嵌套过深。");
      if(!xpsNS.has(node.namespaceURI)) {warnings.add("扩展元素已跳过");return;}
      const name=node.localName;
      if(["Canvas.Resources","FixedPage.Resources","ResourceDictionary"].includes(name))return;
      if (node.hasAttribute("Opacity") && !(Number(attr(node,"Opacity"))>0)) return;
      if (attr(node,"Visibility")==="Hidden" || attr(node,"Visibility")==="Collapsed")return;
      if (node.hasAttribute("OpacityMask") || [...node.children].some(el=>/[.](Clip|OpacityMask|RenderTransform)$/.test(el.localName))) {
        warnings.add("不支持的遮罩或变换已跳过");return;
      }
      const m=multiply(parent,matrix(attr(node,"RenderTransform")));
      if(node.hasAttribute("Clip")) {
        const regions=[];paths(attr(node,"Clip"),m,pts=>regions.push(pts),budget);
        const p=regions[0] || [],b=bounds(p);
        if(regions.length!==1 || p.length<4 || !p.every(([x,y])=>
          (Math.abs(x-b[0])<1e-4 || Math.abs(x-b[2])<1e-4) && (Math.abs(y-b[1])<1e-4 || Math.abs(y-b[3])<1e-4))) {
          warnings.add("非矩形裁切已跳过");return;
        }
        clip=[Math.max(clip[0],b[0]),Math.max(clip[1],b[1]),Math.min(clip[2],b[2]),Math.min(clip[3],b[3])];
        if(clip[0]>=clip[2] || clip[1]>=clip[3])return;
      }
      if(name==="Canvas" || name==="FixedPage") {
        for(const child of node.children) visit(child,m,clip,depth+1);return;
      }
      const fill=ink(attr(node,"Fill")),stroke=ink(attr(node,"Stroke"));
      if(name==="Glyphs") {
        const text=attr(node,"UnicodeString"),p=point(m,+attr(node,"OriginX"),+attr(node,"OriginY"));
        if (!text || !text.trim())return;
        const height=Number(attr(node,"FontRenderingEmSize"))*Math.hypot(m[2],m[3]);
        if (inBox(p,clip) && fill && height>0 && height<1e6) emit({type:"text",points:[p],text,color:fill,height,rotation:Math.atan2(m[1],m[0])});
        return;
      }
      if(name!=="Path" || !attr(node,"Data")){warnings.add("位图、资源或复杂路径已跳过");return;}
      if(!stroke && !fill)return;
      if (attr(node,"StrokeDashArray")) warnings.add("虚线按中心路径处理");
      if (/[aAcCqQsStT]/.test(attr(node,"Data")))warnings.add("曲线已展开为多段线");
      const color=stroke || fill;
      paths(attr(node,"Data"),m,(points,closed)=>{
        if (same(points[0],points[points.length-1])) {points.pop();closed=true;}
        if (points.length<2)return;
        if (fill && points.length>=3) closed=true;
        if(points.every(p=>inBox(p,clip))) {
          emit({type:points.length===2?"line":"polyline",points,closed,color,filled:!!fill && points.length<=4 && points.length>2});
          if (fill && points.length>4)warnings.add("复杂填充保留边界");
        } else for(let i=1;i<points.length+(closed?1:0);i++){
          const segment=cutSegment(points[i-1],points[i%points.length],clip);
          if (segment && !same(...segment)) emit({type:"line",points:segment,color});
        }
      },budget);
    }
    visit(root,[mm,0,0,-mm,0,height],[0,0,width,height],0);
    doc.layouts=[{name:"Model",count:doc.entities.length}];doc.warnings=[...warnings];
    return {page:n,width,height,doc};
  }

  function sheet(name) {const pane=U.sheet(name);pane.dialog.classList.add("ks-sheet");return pane;}
  function select(container,title,options) {
    const label=el("label",title), select=el("select");
    for(const [value,text] of options){const o=el("option",text);o.value=value;select.append(o);}
    label.append(select);container.append(label);return select;
  }
  function checkBox(container,title,on=true) {
    const label=el("label","","ks-check"), input=el("input");input.type="checkbox";input.checked=on;
    label.append(input,el("span",title));container.append(label);return input;
  }
  function drawFixed(page,longEdge) {
    const c=el("canvas"), k=longEdge/Math.max(page.width,page.height);
    c.width=Math.max(1,Math.round(page.width*k));c.height=Math.max(1,Math.round(page.height*k));
    const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
    ctx.lineWidth=Math.max(.65,k*.13);ctx.lineJoin="round";
    for(const e of page.doc.entities){
      const [x,y]=e.points[0];ctx.fillStyle=ctx.strokeStyle=e.color;
      if(e.type==="text"){
        ctx.save();ctx.translate(x*k,c.height-y*k);ctx.rotate(-e.rotation);ctx.font=`${e.height*k}px sans-serif`;ctx.fillText(e.text,0,0);ctx.restore();
      } else {
        ctx.beginPath();for(const [px,py] of e.points)ctx.lineTo(px*k,c.height-py*k);
        if(e.closed)ctx.closePath();if(e.filled)ctx.fill();else ctx.stroke();
      }
    }
    return c;
  }
  async function links(pdf,page,n,view) {
    const annotations=await page.getAnnotations({intent:"display"}), out=[];
    for(const item of annotations){
      if(item.subtype!=="Link" || !item.rect || (item.annotationFlags&34))continue;
      let dest=item.dest,target=0;
      try {
        if(typeof dest==="string")dest=await pdf.getDestination(dest);
        if(Array.isArray(dest) && dest[0]!=null) target=1+(Number.isInteger(dest[0])?dest[0]:await pdf.getPageIndex(dest[0]));
        else target=({NextPage:n+1,PrevPage:n-1,FirstPage:1,LastPage:pdf.numPages})[item.action] || 0;
      } catch { target=0; }
      if(target<1 || target>pdf.numPages)target=0;
      const [a,b,c,d]=item.rect;
      const [x,y]=point(view.transform,a,b),[X,Y]=point(view.transform,c,d);
      const box=[Math.min(x,X)/view.width,Math.min(y,Y)/view.height,Math.abs(x-X)/view.width,Math.abs(y-Y)/view.height];
      const external=!target && typeof item.url==="string" && /^https?:[/][/]/i.test(item.url)?item.url.slice(0,1024):"";
      out.push({target,box,external});
    }
    return out;
  }
  function pdfReader(pdf,bytes) {
    return {numPages:pdf.numPages,kind:"PDF",dispose:()=>pdf.destroy(),
      async read(n){return (await P().importPdf(bytes,String(n)))[0];},
      async texts(n){
        const page=await pdf.getPage(n), view=page.getViewport({scale:1}), {items}=await page.getTextContent();
        const words=[];
        for(const item of items) if(item.str?.trim() && item.transform) {
          const m=multiply(view.transform,item.transform),w=item.width*(view.scale || 1),h=Math.hypot(m[2],m[3]);
          const len=Math.hypot(m[0],m[1])||1,dx=w*m[0]/len,dy=w*m[1]/len;
          const [x,y,X,Y]=bounds([[m[4],m[5]],[m[4]+dx,m[5]+dy],[m[4]+m[2],m[5]+m[3]],[m[4]+dx+m[2],m[5]+dy+m[3]]]);
          words.push({text:item.str,box:[x/view.width,y/view.height,(X-x||h)/view.width,(Y-y||h)/view.height]});
        }
        return words;
      },
      async draw(n,pixels,marks){
        const page=await pdf.getPage(n), raw=page.getViewport({scale:1});
        const v=page.getViewport({scale:pixels/Math.max(raw.width,raw.height)}),c=el("canvas");
        c.width=Math.max(1,Math.round(v.width));c.height=Math.max(1,Math.round(v.height));
        const annotationMode=marks?window.pdfjsLib.AnnotationMode.ENABLE:window.pdfjsLib.AnnotationMode.DISABLE;
        const ctx=c.getContext("2d");
        await page.render({canvas:c,canvasContext:ctx,viewport:v,annotationMode,background:"rgba(0,0,0,0)"}).promise;
        const ops=await page.getOperatorList({annotationMode});
        if (ops.fnArray.some((fn,i)=>fn===window.pdfjsLib.OPS.paintImageXObject && page.objs.has(ops.argsArray[i][0]) && !page.objs.get(ops.argsArray[i][0]))) {
          const layer=await P().rasterPage(bytes,n,pixels);
          ctx.save();ctx.globalCompositeOperation="destination-over";ctx.drawImage(layer.canvas,0,0,c.width,c.height);ctx.restore();
        }
        ctx.save();ctx.globalCompositeOperation="destination-over";ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height);ctx.restore();
        const refs=await links(pdf,page,n,v);
        return {canvas:c,links:refs,width:raw.width*25.4/72,height:raw.height*25.4/72};
      }
    };
  }
  function fixedReader(file) {
    const doc=openDwfx(file.bytes);
    return {...doc,kind:"DWFx",
      texts(n){
        const {doc:page,width,height}=doc.read(n);
        return page.entities.filter(e=>e.type==="text").map(e=>({text:e.text,box:[e.points[0][0]/width,
          1-(e.points[0][1]+e.height)/height,e.text.length*e.height*.7/width,e.height/height]}));
      },
      draw(n,pixels){
        const page=doc.read(n);return {...page,canvas:drawFixed(page,pixels),links:[]};
      }
    };
  }
  function box(node,[x,y,w,h]) {
    const pct=v=>`${Math.min(100,Math.max(0,v*100))}%`;
    Object.assign(node.style,{left:pct(x),top:pct(y),width:pct(w),height:pct(h)});
  }
  function toPng(canvas) {
    return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("无法生成图页图片。")),"image/png"));
  }
  function openEditor(doc,name) {
    valid(doc.entities.length,"本页没有可编辑的矢量图元，请使用扫描识别。");
    if (D()?.getDocument?.() && !window.confirm("即将切换到导入结果，请确认已保存需要保留的修改。")) return;
    S.openDocument(doc,name);
  }
  function batch(reader,name,current,include) {
    const p=sheet("按页批量导出"), {body}=p;
    const range=field(body,"页码范围",String(current));
    range.placeholder="例如 1-3,6";
    const format=select(body,"格式",[["png","PNG 图页压缩包"],["dxf","可编辑 DXF 压缩包"],["merge","合并为一张 DXF"]]);
    const marks=checkBox(body,"PNG 随页输出可见 PDF 批注",include);
    marks.parentElement.hidden=reader.kind!=="PDF";
    const hint=note("每次最多 60 页。DXF 保留可提取的矢量和文字，不包含位图、超链接或 PDF 批注。纯扫描页请使用扫描识别。");
    const status=note("");status.setAttribute("role","status");
    let stop=false;const cancel=button("取消处理",()=>{stop=true;});cancel.hidden=true;
    const run=button("导出所选页",async()=>{
      const nums=P().pageRange(range.value,reader.numPages),type=format.value,keep=marks.checked;
      stop=false;cancel.hidden=false;
      try {
        const files=Object.create(null), pages=[];let bytes=0;
        for(const n of nums) {
          if(stop || !p.dialog.open) return;status.textContent=`正在处理第 ${n} 页…`;await wait();
          const base=`page-${String(n).padStart(4,"0")}`;
          if(type==="png"){
            const {canvas}=await reader.draw(n,1800,keep);const blob=await toPng(canvas);canvas.width=0;
            files[base+".png"]=new Uint8Array(await blob.arrayBuffer());bytes+=blob.size;
          } else {
            const page=await reader.read(n);valid(page.doc.entities.length,`第 ${n} 页没有矢量图元，请调整页码或改存 PNG。`);
            const data=window.KantuDxf.encode(page.doc);bytes+=data.length;
            if(type==="merge")pages.push(page);else files[base+".dxf"]=data;
          }
          valid(bytes<=60*MiB,"批次超过 60 MiB，请减少页数。");
        }
        if(stop || !p.dialog.open)return;
        const value=type==="merge"?window.KantuDxf.encode(P().combine(pages)):window.fflate.zipSync(files,{level:type==="png"?0:4});
        await F.save(stem(name)+(type==="merge"?"-合并.dxf":`-${type}.zip`),value);
        status.textContent=`已处理 ${nums.length} 页。`;
      } finally {cancel.hidden=true;if(stop) status.textContent="已取消本次批量导出。";}
    },true);
    body.append(hint,status,bar(button("选择全部",()=>{range.value=`1-${reader.numPages}`;}),run,cancel));
  }
  function searchSheet(reader,jump) {
    const p=sheet("跨页查找文字"), box=field(p.body,"文字关键词","","search");
    const report=note("按可提取的文本搜索。扫描笔画需先识别，不检索隐藏的图像内容。"), list=el("div");
    let generation=0;
    async function find() {
      const q=box.value.trim().normalize("NFKC").toLocaleLowerCase();valid(q,"请输入要查找的文字。");
      const token=++generation;let hits=0;list.replaceChildren();
      for(let n=1;n<=reader.numPages && hits<250;n++) {
        if(token!==generation || !p.dialog.open)return;
        report.textContent=`正在查找第 ${n} 页…`;const items=await reader.texts(n);
        for (const item of items) {
          if (!item.text.normalize("NFKC").toLocaleLowerCase().includes(q))continue;
          list.append(U.row(`第 ${n} 页`,item.text.slice(0,180),async()=>{p.close();await jump(n,item.box);}));
          if(++hits>=250) break;
        }
        await wait();
      }
      if (token===generation) report.textContent=hits>=250?"显示前 250 条匹配，请缩小关键词范围。":`找到 ${hits} 条匹配。`;
    }
    box.oninput=()=>{generation++;list.replaceChildren();report.textContent="";};
    const go=button("开始检索",find,true);box.onkeydown=e=>{if(e.key==="Enter")go.click();};
    p.body.append(bar(go),report,list);
  }
  async function open(file) {
    file ||= await F.pick(["pdf","dwfx","dwf"]);if (!file) return;
    const {name,bytes}=file;
    if (/[.]dwf$/i.test(name)) {
      const p=sheet("DWF 原件");
      p.body.append(note("未解析专有二进制 DWF。可在创建端重新发布含二维固定页的 DWFx，或导出 PDF。"),button("另存原件",()=>F.save(name,bytes)));return;
    }
    valid(/[.](pdf|dwfx)$/i.test(name),"请选择 PDF 或 DWFx。");
    const reader=/[.]pdf$/i.test(name)?pdfReader(await P().openPdf(bytes),bytes):fixedReader(file);
    const p=sheet(reader.kind+" 图页"),body=p.body;let current=1, generation=0, activeRender=Promise.resolve(), last=[];
    const nav=el("div","","ks-nav"),jump=field(nav,"页码",1,"number");jump.min="1";jump.max=reader.numPages;
    const style=select(nav,"阅读",[["one","单页"],["many","连续 3 页"]]);
    const zoom=select(nav,"比例",[["1","适宽"],["1.6","放大 1.6 倍"],["2.5","放大 2.5 倍"]]);
    const include=checkBox(body,"显示及导出 PDF 批注");include.parentElement.hidden=reader.kind!=="PDF";
    const status=note(""), canvasHost=el("section","","ks-pages"), linksList=el("section","","ks-links");
    const previous=button("上一页",()=>go(Math.max(1,current-1)));
    const next=button("下一页",()=>go(Math.min(reader.numPages,current+1)));
    function markActive(n) {
      current=n;jump.value=n;prevState();
      for (const row of canvasHost.children) row.classList.toggle("ks-current",+row.dataset.page===n);
      listLinks();
    }
    function prevState() {previous.disabled=current<=1;next.disabled=current>=reader.numPages;}
    function listLinks() {
      const refs=last.find(r=>r.index===current)?.links || [];linksList.replaceChildren();
      if (reader.kind!=="PDF")return;
      linksList.append(note(refs.length?`第 ${current} 页 · ${refs.length} 个链接`:`第 ${current} 页未发现超链接。`));
      for(const r of refs.slice(0,100)) {
        if (r.target) linksList.append(button(`跳到第 ${r.target} 页`,()=>go(r.target)));
        else linksList.append(note(r.external?"外部网址仅供核对  "+r.external:"已忽略外部动作或无效目标。"));
      }
    }
    async function paint(start,hit,token) {
      if(token!==generation || !p.dialog.open)return;
      status.textContent="正在读取本地图页…";canvasHost.replaceChildren();last=[];linksList.replaceChildren();
      const end=Math.min(reader.numPages,start+(style.value==="many"?2:0));
      const errors=[];
      try {
        for(let n=start;n<=end;n++) {
          const page=await reader.draw(n,Math.round(1120*Math.sqrt(+zoom.value)),include.checked);
          if(token!==generation || !p.dialog.open)return;
          last.push({...page,index:n});
          const section=el("article","","ks-page");section.dataset.page=n;
          const label=button(`第 ${n} 页 · ${+page.width.toFixed(1)} × ${+page.height.toFixed(1)} mm`,()=>markActive(n));
          const frame=el("div","","ks-frame");frame.style.width=(+zoom.value*100)+"%";frame.append(page.canvas);
          page.canvas.setAttribute("aria-label",`第 ${n} 页图纸`);page.canvas.onclick=()=>markActive(n);
          for(const r of page.links) if(r.target) {
            const b=button("",()=>go(r.target));b.className="ks-link";b.setAttribute("aria-label",`图内链接到第 ${r.target} 页`);
            box(b,r.box);frame.append(b);
          }
          if(hit && n===start) {const marker=el("span","","ks-hit");box(marker,hit);frame.append(marker);}
          section.append(label,frame);
          if(page.doc) {
            section.append(note(`${page.doc.entities.length} 个二维图元。${page.doc.warnings.join("，")}`));
            if(!page.doc.entities.length)errors.push(`第 ${n} 页无可编辑矢量`);
          }
          canvasHost.append(section);
        }
        markActive(start);status.textContent=`第 ${start}${end>start?"–"+end:""} 页，共 ${reader.numPages} 页。`+errors.join("，");
        canvasHost.scrollTop=0;canvasHost.scrollLeft=0;
        const found=canvasHost.querySelector(".ks-hit");if(found)found.scrollIntoView({block:"center",inline:"center"});
      } catch(e) {status.textContent=e.message;throw e;}
    }
    function go(value,hit) {
      valid(Number.isInteger(value)&&value>=1 && value<=reader.numPages,`请输入 1 到 ${reader.numPages} 的页码。`);
      const token=++generation;current=value;jump.value=value;prevState();
      activeRender=activeRender.catch(()=>{}).then(()=>paint(value,hit,token));return activeRender;
    }
    function refresh(){go(current).catch(U.report);}
    style.onchange=include.onchange=zoom.onchange=refresh;
    jump.onkeydown=e=>{if(e.key==="Enter")Promise.resolve().then(()=>go(+jump.value)).catch(U.report);};
    const edit=button("编辑当前页",async()=>{
      const page=await reader.read(current);const next=stem(name)+`-第${current}页.dxf`;
      if (page.images) {
        const layer=await P().rasterPage(bytes,page.page);
        return window.KantuRaster.review({...layer,doc:page.doc,page:page.page,name},r=>openEditor(r.doc,next));
      }
      openEditor(page.doc,next);
    },true);
    body.prepend(el("strong",name),nav);
    body.append(bar(previous,button("跳转",()=>go(+jump.value)),next,button("查找文字",()=>searchSheet(reader,go))),status,canvasHost,linksList,
      bar(edit,button("批量导出",()=>batch(reader,name,current,include.checked)),button("另存原件",()=>F.save(name,bytes))));
    if(reader.kind==="DWFx")body.append(note("只读二维固定页，尺寸按纸面毫米。未还原专有三维流、字体资源和原始模型单位。"));
    else body.append(note("连续模式下点页头选定当前页。批注开关只控制独立 PDF 批注，已合入原图的文字和线条仍可见。"));
    p.dialog.addEventListener("close",()=>{generation++;activeRender.catch(()=>{}).finally(()=>reader.dispose?.()).catch(()=>{});},{once:true});
    try {await go(1);} catch(e) {p.close();throw e;}
    return p;
  }

  function visibleDoc(source,layout,include=true,visible=null) {
    const layers=new Map(source.layers.map(l=>[l.name,l]));
    const allowed=e=>{
      const layer=layers.get(e.layer);
      return !e.hidden && e.visible!==false && (e.layout||"Model")===layout && !layer?.frozen &&
        layer?.visible!==false && (!visible || visible.has(e.layer||"0")) && (include || !e.ktReviewId);
    };
    return {...source,entities:source.entities.filter(allowed),embedded:(source.embedded||[]).filter(allowed)};
  }
  function splitDoc(source,layout,box,include=true,visible=null,pick=null) {
    const src=visibleDoc(source,layout,include,visible), doc=window.KantuDxf.create();
    doc.unit=src.unit;doc.layers=src.layers.filter(l=>!l.frozen && l.visible!==false).map(l=>({...l}));
    doc.lineTypes=src.lineTypes;doc.lineTypeScale=src.lineTypeScale;
    const add=e=>doc.entities.push({...e,id:"split-"+doc.entities.length,layout:"Model"});
    for (const e of src.entities) {
      if(pick && !pick.has(e.id))continue;
      if(e.type==="image")continue;
      if (!box) {add(e);continue;}
      if(e.type==="text" || e.type==="point"){if(inBox(e.points[0],box))add(e);continue;}
      const points=window.KantuDxf.sample(e);
      if(!points?.length)continue;
      if(points.every(p=>inBox(p,box)))add(e);
      else for(let i=1;i<points.length;i++){
        const seg=cutSegment(points[i-1],points[i],box);
        if(seg && !same(...seg))add({type:"line",points:seg,color:e.color,layer:e.layer});
      }
    }
    doc.layouts=[{name:"Model",count:doc.entities.length}];return doc;
  }
  function frames(source) {
    const out=[], used=new Set();
    for (const e of source.entities) {
      if (e.type!=="polyline" || !e.closed || e.points.length<4 || e.points.length>5)continue;
      const frame=bounds(e.points),[l,b,r,t]=frame;
      if(!(r>l && t>b))continue;
      const corners=new Set(e.points.map(([x,y])=>`${x},${y}`));
      if (corners.size!==4 || !e.points.every(([x,y])=>(x===l||x===r)&&(y===b||y===t))) continue;
      if(used.has(String(frame)))continue; used.add(String(frame));
      out.push({frame,id:e.id,area:(r-l)*(t-b)});
    }
    return out.sort((a,b)=>b.area-a.area).slice(0,60);
  }
  function currentSheet() {
    const source=D().getDocument(),view=D().getView();valid(source && view,"请先打开二维图纸。");
    const cv=document.querySelector('[data-kantu-surface="drawing"] canvas');
    const hw=cv?.clientWidth/2/view.scale,hh=cv?.clientHeight/2/view.scale;
    const viewport=[view.center[0]-hw,view.center[1]-hh,view.center[0]+hw,view.center[1]+hh];
    const visible=D().getVisibleLayers?.(), layerSet=visible?new Set(visible):null;
    const name=stem(S.documentName||"图纸.dxf"), layout=view.layout||"Model";
    const frameList=frames(visibleDoc(source,layout,false,layerSet));
    const selected=new Set(D().getSelection().map(e=>e.id));
    const p=sheet("当前分图与定位"),b=p.body;
    const choices=[["all","当前布局 · 可见内容"]];
    if(hw>0&&hh>0)choices.unshift(["view","当前屏幕范围"]);
    if(selected.size)choices.push(["selected",`已选 ${selected.size} 项`]);
    frameList.forEach(({frame:[x,y,X,Y]},i)=>choices.push([String(i),`候选图框 ${i+1} · ${+(X-x).toFixed(2)} × ${+(Y-y).toFixed(2)}`]));
    const mode=select(b,"分图范围",choices),marks=checkBox(b,"包含已应用的审阅批注");
    const query=field(b,"在当前分图中定位文字","","search");
    const brief=note(""), results=el("div");
    const area=()=>mode.value==="view"?viewport:frameList[Number(mode.value)]?.frame;
    function piece(box=area()) {
      valid(D().getDocument()===source,"图纸已切换，请重新选择范围。");
      return splitDoc(source,layout,box,marks.checked,layerSet,mode.value==="selected"?selected:null);
    }
    function refresh() {
      const search=query.value.trim().toLocaleLowerCase(),frame=area();results.replaceChildren();
      const data=visibleDoc(source,layout,marks.checked,layerSet);
      const found=data.entities.filter(e=>(mode.value!=="selected"||selected.has(e.id)) && e.type==="text" &&
        (!frame||inBox(e.points[0],frame)) && e.text.toLocaleLowerCase().includes(search));
      brief.textContent=`${layout} · ${frameList.length} 个候选矩形 · ${found.length} 条文字`;
      for(const e of found.slice(0,100))results.append(U.row(e.text,`${e.layer} · ${e.points[0].map(x=>+x.toFixed(2)).join(", ")}`,()=>{
        U.closeAll();D().focus([e]);
      }));
    }
    function asJob(doc,i) {valid(doc.entities.length,"该范围没有可导出的图形。");return {doc,name:name+`-分图${i}.dxf`,space:"Model"};}
    const actions=bar(button("保存当前分图",async()=>{
      const item=asJob(piece(),1);await F.save(item.name,window.KantuDxf.encode(item.doc));
    },true),button("预览与打印",()=>P().openSheets([asJob(piece(),1)])));
    if (frameList.length) actions.append(button("按候选图框批量出图",()=>{
      const list=frameList.filter(r=>!selected.size || selected.has(r.id));
      valid(list.length,"已选图元不含候选图框，取消选择可处理全部图框。");
      valid(list.length*source.entities.length<3000000,"自动分图量较大，请先选择部分矩形框。");
      const jobs=list.map(({frame},i)=>asJob(splitDoc(source,layout,frame,marks.checked,layerSet),i+1));
      P().openSheets(jobs);
    }));
    b.append(brief,actions,note("候选框来自轴对齐的闭合矩形，按面积从大到小排列。内框也可能入选，请在打印前核对。分图只导出可见几何和文字，文字按插入点筛选，跨界曲线分段，不复制媒体或外链。"),results);
    query.oninput=mode.onchange=marks.onchange=refresh;refresh();
  }
  const matches=name=>/[.](pdf|dwfx|dwf)$/i.test(name || "");
  S.fileHandlers.push({matches,open});
  S.register("sheets","图页与链接","PDF 连续阅读、文本定位、批量导出，DWFx 二维预览",()=>open(),"home");
  S.register("sheet-current","当前分图与定位","视口、矩形图框、可见图层和文字查找",currentSheet,"more");
  window.KantuSheets=Object.freeze({open,openDwfx,archive,part,links,splitDoc,frames,currentSheet});
})();
