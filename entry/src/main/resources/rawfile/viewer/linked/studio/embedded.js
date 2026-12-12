// SPDX-License-Identifier: GPL-3.0-or-later
// Only inspect bounded raster payloads. Never instantiate OLE, follow links, or load external resources.
(function(global) {
  "use strict";
  const MAX_BYTES=16*1024*1024, MAX_PIXELS=12000000;
  const crcTable=Uint32Array.from({length:256},(_,v)=>{
    for(let i=0;i<8;i++)v=v&1?0xedb88320^(v>>>1):v>>>1;
    return v>>>0;
  });
  const sizeOK=(w,h)=>w>0 && h>0 && w<=8192 && h<=8192 && w*h<=MAX_PIXELS;
  const starts=(bytes,i,magic)=>magic.every((n,j)=>bytes[i+j]===n);
  const pngSignature=[137,80,78,71,13,10,26,10];
  function png(bytes,view,pos) {
    if(pos+33>bytes.length || !starts(bytes,pos,pngSignature))return;
    const width=view.getUint32(pos+16),height=view.getUint32(pos+20);
    if(!sizeOK(width,height))return;
    let data=false,parts=0;
    for(let i=pos+8;i+12<=bytes.length && ++parts<=4096;) {
      const n=view.getUint32(i), end=i+n+12, name=view.getUint32(i+4);
      if(end>bytes.length || parts===1 && (n!==13 || name!==0x49484452) || name===0x6163544c)return;
      let crc=0xffffffff;
      for(let j=i+4;j<end-4;j++)crc=crcTable[(crc^bytes[j])&255]^(crc>>>8);
      if(((crc^0xffffffff)>>>0)!==view.getUint32(end-4))return;
      if(name===0x49444154 && n)data=true;
      if(name===0x49454e44)return data && !n ? {mime:"image/png",bytes:bytes.slice(pos,end),width,height}:undefined;
      i=end;
    }
  }
  function jpeg(bytes,view,pos) {
    if(!starts(bytes,pos,[255,216,255]))return;
    let i=pos+2,width=0,height=0,entropy=false,scans=0;
    while(i+1<bytes.length) {
      if(bytes[i++]!==255){if(entropy)continue;return;}
      while(i<bytes.length && bytes[i]===255)i++;
      const marker=bytes[i++];
      if(entropy && (!marker || marker>=208&&marker<=215))continue;
      entropy=false;
      if(marker===217)return scans && sizeOK(width,height) ? {mime:"image/jpeg",bytes:bytes.slice(pos,i),width,height}:undefined;
      if(i+2>bytes.length || marker===216)return;
      const n=view.getUint16(i);
      if(n<2 || i+n>bytes.length)return;
      if(marker===192 || marker===193 || marker===194) {
        if(n<8 || width)return;
        height=view.getUint16(i+3);width=view.getUint16(i+5);
        if(!sizeOK(width,height))return;
      }
      if(marker===218){if(!width || ++scans>128)return;entropy=true;}
      i+=n;
    }
  }
  function bitmap(bytes,view,pos,dib) {
    const off=pos+(dib?0:14);
    if(off+40>bytes.length || view.getUint32(off,true)!==40)return;
    const w=view.getInt32(off+4,true),h=Math.abs(view.getInt32(off+8,true)),bits=view.getUint16(off+14,true);
    if(!sizeOK(w,h) || view.getUint16(off+12,true)!==1 || ![24,32].includes(bits) || view.getUint32(off+16,true)!==0)return;
    const start=dib?40:view.getUint32(pos+10,true), stride=4*Math.ceil(w*bits/32), end=pos+start+h*stride;
    if(start<(dib?40:54) || end>bytes.length || end-pos>MAX_BYTES)return;
    if(!dib && view.getUint32(pos+2,true)!==end-pos)return;
    let data=bytes.slice(pos,end);
    if(dib) {
      const bmp=new Uint8Array(14+data.length), header=new DataView(bmp.buffer);
      bmp[0]=66;bmp[1]=77;header.setUint32(2,bmp.length,true);header.setUint32(10,54,true);bmp.set(data,14);data=bmp;
    }
    return {mime:"image/bmp",bytes:data,width:w,height:h,wrappedDib:dib};
  }
  function raster(bytes) {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let attempts=0;
    for(let i=0;i+16<=bytes.length;i++) {
      let result;
      if(bytes[i]===137 && starts(bytes,i,pngSignature))result=png(bytes,view,i);
      else if(bytes[i]===255 && bytes[i+1]===216 && bytes[i+2]===255)result=jpeg(bytes,view,i);
      else if(bytes[i]===66 && bytes[i+1]===77)result=bitmap(bytes,view,i,false);
      else if(bytes[i]===40 && view.getUint32(i,true)===40)result=bitmap(bytes,view,i,true);
      else continue;
      if(result)return result;
      if(++attempts>64)break;
    }
    return null;
  }
  function extract(groups,m=[1,0,0,1,0,0],budget={bytes:MAX_BYTES,pixels:MAX_PIXELS}) {
    const val=k=>{const i=groups.indexOf(k);return i<0?NaN:Number(groups[i+1]);};
    if(val(71)===1)return {reason:"外部链接对象，未访问目标"};
    const declared=val(90);
    if(!Number.isInteger(declared) || declared<16 || declared>MAX_BYTES || declared>budget.bytes)return {reason:"数据长度无效或超过预览上限"};
    const data=new Uint8Array(declared);let n=0;
    for(let i=0;i<groups.length;i+=2) if(groups[i]===310) {
      const chunk=groups[i+1].trim();
      if(chunk.length%2 || n+chunk.length/2>declared || !/^[0-9a-f]+$/i.test(chunk))return {reason:"嵌入数据损坏"};
      for(let j=0;j<chunk.length;j+=2)data[n++]=parseInt(chunk.slice(j,j+2),16);
    }
    if(n!==declared)return {reason:"嵌入数据不完整"};
    budget.bytes-=n;
    const world=([x,y])=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
    let points=[[val(10),val(21)],[val(11),val(21)],[val(10),val(20)]];
    const hasHeader=starts(data,0,[128,85]) && n>=128;
    if(hasHeader) {
      const view=new DataView(data.buffer);
      if(view.getUint32(124,true)!==n-128)return {reason:"内嵌预览头与数据长度不符"};
      const p=offset=>[view.getFloat64(offset,true),view.getFloat64(offset+8,true)];
      const corners=[p(74),p(50),p(2)];
      if(corners.flat().every(Number.isFinite) && (corners[0][0]!==corners[1][0] || corners[0][1]!==corners[1][1]))points=corners;
    }
    points=points.map(world);
    const [[x,y],[r,s],[u,v]]=points;
    if(!points.flat().every(Number.isFinite) || Math.abs((r-x)*(v-y)-(s-y)*(u-x))<1e-12)return {reason:"图框位置缺失或退化"};
    const image=raster(hasHeader?data.subarray(128):data);
    if(!image)return {reason:"没有可验证的连续 PNG、JPEG 或 BMP 预览"};
    if(image.width*image.height>budget.pixels)return {reason:"本图嵌入像素总量超限"};
    budget.pixels-=image.width*image.height;
    return {...image,points};
  }

  const cache=new WeakMap(), tables=new WeakMap();
  async function decode(item) {
    if(!["image/png","image/jpeg","image/bmp"].includes(item.mime) || !(item.bytes instanceof Uint8Array) ||
        !sizeOK(item.width,item.height) || item.bytes.length>MAX_BYTES)throw new Error("光栅数据不在支持范围内");
    const blob=new Blob([item.bytes],{type:item.mime});
    if(typeof global.createImageBitmap==="function") {
      try { return await global.createImageBitmap(blob,{imageOrientation:"none"}); } catch (_) {}
    }
    const src=URL.createObjectURL(blob);
    try {
      const image=new Image();
      await new Promise((ok,fail)=>{ image.onload=ok;image.onerror=fail;image.src=src; });
      return image;
    } finally { URL.revokeObjectURL(src); }
  }
  function load(item,onReady) {
    if(item.reason || !item.bytes)return null;
    let current=cache.get(item);
    if(!current) {
      current={callbacks:new Set()};cache.set(item,current);
      current.promise=decode(item).then(image=>{
        if(image.width!==item.width || image.height!==item.height) {image.close?.();throw new Error("光栅尺寸不符");}
        current.image=image;return true;
      }).catch(()=>{current.error="浏览器无法解码已识别的光栅数据";return false;}).finally(()=>{
        for(const fn of current.callbacks)fn();
        current.callbacks.clear();
      });
    }
    if(onReady && !current.image && !current.error)current.callbacks.add(onReady);
    return current;
  }
  async function ready(doc) {
    let count=0;
    for(const item of doc.embedded || []) if(await load(item)?.promise)count++;
    return count;
  }
  function paint(ctx,doc,layout,screen,shown,onReady) {
    let drawn=0;
    for(const item of doc.embedded || []) {
      if(item.reason || item.hidden || item.layout!==layout || (shown?!shown(item.layer):doc.layers?.find(l=>l.name===item.layer)?.visible===false))continue;
      const image=load(item,onReady)?.image; if(!image)continue;
      const [a,b,c]=item.points.map(p=>screen(p));
      ctx.save();
      try {
        ctx.transform(b[0]-a[0],b[1]-a[1],a[0]-c[0],a[1]-c[1],c[0],c[1]);
        ctx.drawImage(image,0,0,1,1); drawn++;
      } finally { ctx.restore(); }
    }
    return drawn;
  }
  function lookup(doc) {
    let index=tables.get(doc);
    if(!index || index.layers!==doc.layers || index.types!==doc.lineTypes) {
      index={layers:doc.layers,types:doc.lineTypes,byLayer:new Map((doc.layers||[]).map(l=>[l.name,l])),
        byType:new Map((doc.lineTypes||[]).map(t=>[t.name.toUpperCase(),t]))};
      tables.set(doc,index);
    }
    return index;
  }
  function dash(doc,e,pxPerUnit=1) {
    if(!doc || !e || doc.lineTypesVisible===false)return [];
    const index=lookup(doc), layer=index.byLayer.get(e.layer || "0");
    if(layer?.lineTypeEnabled===false)return [];
    let name=String(e.lineType || "BYLAYER").toUpperCase();
    if(name==="BYLAYER" || name==="BYBLOCK")name=String(layer?.lineType || "CONTINUOUS").toUpperCase();
    if(name==="CONTINUOUS")return [];
    const t=index.byType.get(name),scale=Math.abs(pxPerUnit*(doc.lineTypeScale || 1)*(e.lineTypeScale || 1));
    if(!t || t.complex || t.invalid || !t.pattern.length || !(scale>0 && Number.isFinite(scale)))return [];
    const out=[0];
    for(const v of t.pattern) {
      const gap=v<0, len=v===0?1:Math.min(1e6,Math.abs(v)*scale);
      if(gap===(out.length%2===1))out.push(len);else out[out.length-1]+=len;
    }
    if(out.length<2)return [];
    if(out.length%2)out.push(0);
    return out;
  }
  function setLayer(doc,name,options) {
    const current=lookup(doc).byLayer.get(name); if(!current)throw new Error("图层不存在。");
    const change={};
    for(const key of ["visible","lineTypeEnabled"])if(typeof options[key]==="boolean")change[key]=options[key];
    if(options.lineType) {
      const key=options.lineType.toUpperCase();
      if(key!=="CONTINUOUS" && !lookup(doc).byType.has(key))throw new Error("图纸中没有该线型。");
      change.lineType=key==="CONTINUOUS"?key:lookup(doc).byType.get(key).name;
    }
    return {...doc,layers:doc.layers.map(layer=>layer===current?{...layer,...change}:layer)};
  }
  function open() {
    const drawing=global.KantuDrawing,doc=drawing?.getDocument(),ui=global.KantuUI;
    if(!doc)throw new Error("请先打开图纸。");
    const pane=ui.sheet("嵌入图片与线型"),body=pane.body;
    const images=doc.embedded || [], types=doc.lineTypes || [];
    const replace=next=>{
      if(drawing.getDocument()!==doc)throw new Error("文档已经变化，请重新打开面板。");
      drawing.replaceDocument(next);ui.closeAll();
    };
    body.append(ui.el("p",`${images.length} 个嵌入对象。只预览经过校验的光栅，不运行对象、不访问外部链接。`));
    for(const [i,item] of images.entries()) {
      const title=`嵌入对象 ${i+1} · ${item.layer}`;
      if(item.reason){body.append(ui.el("p",title+" · "+item.reason+"，原始记录保留。"));continue;}
      body.append(ui.row(title,`${item.mime.slice(6).toUpperCase()} · ${item.width} × ${item.height} · ${item.layout}`,async()=>{
        const record=load(item);await record.promise;
        if(!record.image)throw new Error(record.error);
        const panel=ui.sheet(title),canvas=ui.el("canvas","","ke-raster");
        const k=Math.min(1,1200/item.width,900/item.height);
        canvas.width=Math.max(1,Math.round(k*item.width));canvas.height=Math.max(1,Math.round(k*item.height));
        Object.assign(canvas.style,{display:"block",width:"100%",maxWidth:"100%",height:"auto",margin:"auto"});
        canvas.getContext("2d").drawImage(record.image,0,0,canvas.width,canvas.height);
        panel.body.append(canvas,ui.el("p","这是内嵌光栅预览。原始 OLE 对象不被执行或编辑。"));
      }));
    }
    body.append(ui.el("h3","按图层显示"),ui.el("p","虚线、点线按图纸和图元的比例显示。复杂字形线型或定义缺失时显示实线。线型显示开关只影响当前视图和出图。"));
    body.append(ui.button(doc.lineTypesVisible===false?"恢复全图线型":"全图显示实线",()=>replace({...doc,lineTypesVisible:doc.lineTypesVisible===false})));
    const target=ui.el("select"),label=ui.el("label","选择图层");
    for(const layer of doc.layers) {const opt=ui.el("option",layer.name);opt.value=layer.name;target.append(opt);}
    const controls=ui.el("div"); label.append(target);body.append(label,controls);
    function settings() {
      const layer=lookup(doc).byLayer.get(target.value);if(!layer)return;
      const names=Array.from(new Set(["CONTINUOUS",...types.filter(t=>!t.invalid && !t.complex && !/^BY(LAYER|BLOCK)$/i.test(t.name)).map(t=>t.name)]));
      const choice=ui.el("select"),label=ui.el("label","图层线型");
      for(const name of names){const opt=ui.el("option",name==="CONTINUOUS"?"实线 · CONTINUOUS":name);opt.value=name;choice.append(opt);}
      choice.value=layer.lineType || "CONTINUOUS";label.append(choice);
      const apply=opts=>replace(setLayer(doc,layer.name,opts));
      controls.replaceChildren(ui.el("p",`当前线型 ${layer.lineType || "CONTINUOUS"}，图纸线型比例 ${doc.lineTypeScale || 1}。`),label,
        ui.bar(ui.button(layer.visible===false?"显示图层":"隐藏图层",()=>apply({visible:layer.visible===false})),
          ui.button(layer.lineTypeEnabled===false?"恢复本层线型":"本层显示实线",()=>apply({lineTypeEnabled:layer.lineTypeEnabled===false})),
          ui.button("应用图层线型",()=>apply({lineType:choice.value,lineTypeEnabled:true}),true)));
    }
    target.onchange=settings;settings();
  }
  global.KantuEmbedded=Object.freeze({extract,ready,paint,dash,setLayer,open});
  global.KantuStudio?.register("embedded-media","嵌入图片与线型","查看只读光栅、切换图层与线型显示",open,"more");
})(window);
