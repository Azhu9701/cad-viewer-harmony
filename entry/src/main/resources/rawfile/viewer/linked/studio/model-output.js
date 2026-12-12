// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const F=window.KantuFiles, UI=window.KantuUI, Studio=window.KantuStudio;
  const encoding = new TextEncoder();
  const units = {mm:[1,"millimeter"], cm:[10,"centimeter"], m:[1000,"meter"], in:[25.4,"inch"]};
  const types = {png:"image/png",jpg:"image/jpeg",tiff:"image/tiff",bmp:"image/bmp",
    ply:"application/octet-stream",off:"application/octet-stream","3mf":"model/3mf",zip:"application/zip"};
  const fail = message=>{throw Error(message);};
  function source() {
    const s=window.KantuScene;
    if (!s?.model?.children.length || !s.model.visible) fail("请先打开三维模型，退出其他分析工具");
    if (!s.visibility().some(Boolean)) fail("没有可见零件，请先显示需要的零件");
    return s;
  }
  function blob(data,format) {
    const result=new Blob([data],{type:types[format]});
    if (result.size>128*1024*1024) fail("导出文件超过 128 MiB，请减少零件或截图尺寸");
    return result;
  }
  function archive(entries) {
    if (!window.fflate?.zipSync) fail("未能加载本地压缩组件");
    return window.fflate.zipSync(entries,{level:4});
  }
  const xml = s=>String(s).replace(/[\x00-\x1f\ufffe\uffff]/g," ").replaceAll("&","&amp;")
    .replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const hex = color=>"#"+(color>>>0).toString(16).padStart(6,"0").toUpperCase();
  const channels = color=>[color>>>16,(color>>8)&255,color&255];
  function visible(node,camera) {
    if (node?.layers && !camera.layers.test(node.layers)) return false;
    for (let o=node;o;o=o.parent) if (!o.visible) return false;
    return true;
  }
  // Native assemblies use a shared vertex pool. The scene visibility mask is indexed by
  // original part number, not by the material groups used for drawing.
  function partsFor(s) {
    const mask=s.visibility(), camera=s.camera();
    return window.KantuModelLab.modelParts().filter(p=>mask[p.index]===true && p.meshes.some(m=>
      !m.points && (!m.source || visible(m.source,camera))));
  }
  function ranges(m,node) {
    const end=m.first+m.count, g=node?.geometry, material=node?.material;
    // Native geometry.drawRange addresses the compacted GPU index buffer, not m.index.
    const drawn=m.source ? g.drawRange : null;
    const from=Math.max(m.first,drawn?.start || 0), to=Math.min(end,drawn ? drawn.start+drawn.count : end);
    const groups=Array.isArray(material) ? g.groups : [{start:from,count:to-from}];
    const spans=[];
    for (const group of groups) {
      const mat=Array.isArray(material) ? material[group.materialIndex] : material;
      if (!mat || !mat.visible || (mat.transparent && mat.opacity<=0)) continue;
      if (mat.clippingPlanes?.length) fail("网格保留完整三角面。请先关闭剖切，或改用视口截图");
      const start=Math.max(from,group.start), limit=Math.min(to,group.start+group.count);
      if (limit-start>=3) spans.push({start,limit,mat});
    }
    return spans;
  }
  function extract(s,opts) {
    const unit=opts.unit ?? "mm", factor=units[unit]?.[0];
    if (!factor) fail("请选择有效输出单位");
    if (s.renderer.clippingPlanes?.length) fail("请先关闭剖切，或改用视口截图");
    const chosen=opts.ids==null ? null : new Set(opts.ids);
    const parts=partsFor(s).filter(p=>!chosen || chosen.has(p.index));
    if (chosen && chosen.size!==parts.length) fail("选中零件已隐藏或不可用，请重新选择");
    if (!parts.length) fail("请选择至少一个可见的三角网格零件");
    const colors=new Map(), output=[];let triangles=0;
    for (const part of parts) {
      const pos=[],rgb=[],faces=[];
      for (const mesh of part.meshes) {
        if (mesh.points) continue;
        const native=!mesh.source;
        const node=mesh.source || (s.model.children.length===1 ? s.model.children[0] :
          s.model.children.find(o=>o.material?.color?.getHex?.()===(mesh.part.color ?? 0xcad1ee)));
        if (!node || !visible(node,s.camera())) continue;
        const displaced=native ? s.shift(part.index) : null;
        const matrix=node.matrixWorld, reverse=matrix.determinant()<0;
        const vec=new s.THREE.Vector3(), color=new s.THREE.Color();
        const attr=node.geometry.getAttribute("color");
        for (const {start,limit,mat} of ranges(mesh,node)) {
          const remap=new Map();
          const base=mat.color?.getHex?.() ?? mesh.color ?? mesh.part.color ?? 0xA6B8CA;
          function id(i) {
            const key=mesh.index ? mesh.index[i] : i;
            if (remap.has(key)) return remap.get(key);
            const p=window.KantuModelLab.vertex(mesh,i);
            if (native) {
              vec.fromArray(p);vec.x+=displaced[0];vec.y+=displaced[1];vec.z+=displaced[2];
              vec.applyMatrix4(matrix).toArray(p);
            }
            if (!p.every(Number.isFinite)) fail("遇到无效的网格坐标");
            const next=rgb.length;remap.set(key,next);pos.push(p[0]/factor,p[1]/factor,p[2]/factor);
            let ink=base;
            if (mat.vertexColors && attr) {
              color.setRGB(attr.getX(key),attr.getY(key),attr.getZ(key));
              if (mat.color) color.multiply(mat.color);ink=color.getHex();
            }
            if (!colors.has(ink)) colors.set(ink,colors.size);
            rgb.push(ink);return next;
          }
          for (let i=start;i+2<limit;i+=3) {
            if (++triangles>1500000) fail("超过 150 万个三角面，请选择部分零件导出");
            faces.push(id(i),id(i+(reverse?2:1)),id(i+(reverse?1:2)));
          }
        }
      }
      if (faces.length) output.push({id:part.index,name:String(part.name),pos,rgb,faces});
      else if (chosen) fail("选中零件没有可见三角面，请刷新零件范围");
    }
    if (!triangles) fail("没有可写入的可见三角面");
    return {output,colors,unit};
  }

  function flat(parts,unit,ply) {
    const counts=parts.reduce((s,p)=>[s[0]+p.rgb.length,s[1]+p.faces.length/3],[0,0]);
    const [nv,nf]=counts;
    if (ply) {
      const head=encoding.encode(["ply","format binary_little_endian 1.0",`comment unit ${unit}`,
        `element vertex ${nv}`,"property double x","property double y","property double z",
        "property uchar red","property uchar green","property uchar blue",
        `element face ${nf}`,"property list uchar uint vertex_indices","end_header",""].join("\n"));
      const bytes=new Uint8Array(head.length+27*nv+13*nf), buffer=new DataView(bytes.buffer);bytes.set(head);
      let v=head.length, f=v+27*nv, start=0;
      for (const p of parts) {
        for (let i=0;i<p.rgb.length;i++) {
          for (let j=0;j<3;j++,v+=8) buffer.setFloat64(v,p.pos[i*3+j],true);
          bytes.set(channels(p.rgb[i]),v);v+=3;
        }
        for (let i=0;i<p.faces.length;i+=3) {
          bytes[f++]=3;
          for (let j=0;j<3;j++,f+=4) buffer.setUint32(f,start+p.faces[i+j],true);
        }
        start+=p.rgb.length;
      }
      return bytes;
    }
    const lines=["COFF",`# unit ${unit}`,`${nv} ${nf} 0`];let start=0;
    for (const p of parts) for (let i=0;i<p.rgb.length;i++) {
      lines.push(`${p.pos[3*i]} ${p.pos[3*i+1]} ${p.pos[3*i+2]} ${channels(p.rgb[i]).join(" ")} 255`);
    }
    for (const p of parts) {
      for (let i=0;i<p.faces.length;i+=3) lines.push(`3 ${start+p.faces[i]} ${start+p.faces[i+1]} ${start+p.faces[i+2]}`);
      start+=p.rgb.length;
    }
    return encoding.encode(lines.join("\n")+"\n");
  }
  function manufacture({output,colors,unit},preserve) {
    const core="http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
    const material="http://schemas.microsoft.com/3dmanufacturing/material/2015/02";
    const declaration='<?xml version="1.0" encoding="UTF-8"?>';
    const model=[declaration,`<model unit="${units[unit][1]}" xml:lang="zh-CN" xmlns="${core}" xmlns:m="${material}">`,
      '<resources><m:colorgroup id="1">'];
    for (const color of colors.keys()) model.push(`<m:color color="${hex(color)}FF"/>`);
    model.push("</m:colorgroup>");const build=[];
    const groups=preserve ? output.map(part=>[part]) : [output];
    for (const [index,parts] of groups.entries()) {
      const id=index+2, name=parts.length===1 ? parts[0].name : "可见网格";
      model.push(`<object id="${id}" type="model" name="${xml(name)}" pid="1" pindex="${colors.get(parts[0].rgb[0])}"><mesh><vertices>`);
      for (const p of parts) for (let i=0;i<p.pos.length;i+=3) {
        model.push(`<vertex x="${p.pos[i]}" y="${p.pos[i+1]}" z="${p.pos[i+2]}"/>`);
      }
      model.push("</vertices><triangles>");let offset=0;
      for (const {faces,rgb} of parts) {
        for (let i=0;i<faces.length;i+=3) {
          const a=faces[i],b=faces[i+1],c=faces[i+2];
          model.push(`<triangle v1="${a+offset}" v2="${b+offset}" v3="${c+offset}" pid="1" p1="${colors.get(rgb[a])}" p2="${colors.get(rgb[b])}" p3="${colors.get(rgb[c])}"/>`);
        }
        offset+=rgb.length;
      }
      model.push("</triangles></mesh></object>");build.push(`<item objectid="${id}"/>`);
    }
    model.push("</resources><build>",build.join(""),"</build></model>");
    return archive({
      "[Content_Types].xml":encoding.encode(declaration+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
      "_rels/.rels":encoding.encode(declaration+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="r1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
      "3D/3dmodel.model":encoding.encode(model.join(""))
    });
  }
  function mesh(format,options={}) {
    if (!["ply","off","3mf"].includes(format)) fail("网格格式应为 PLY、OFF 或 3MF");
    const data=extract(source(),options), {output,unit}=data;
    if (format==="3mf") return blob(manufacture(data,options.parts!==false),format);
    if (!options.parts) return blob(flat(output,unit,format==="ply"),format);
    const entries={}, files=[];
    for (const [i,part] of output.entries()) {
      const filename=`part-${i+1}.${format}`;
      files.push({file:filename,name:part.name,vertices:part.rgb.length,triangles:part.faces.length/3});
      entries[filename]=flat([part],unit,format==="ply");
    }
    entries["parts.json"]=encoding.encode(JSON.stringify({unit,files},null,2));
    return blob(archive(entries),"zip");
  }

  // Read the WebGL buffer in the same task as rendering. ArkWeb may clear it after presentation.
  function snapshot() {
    const s=source(), renderer=s.renderer, camera=s.camera(), canvas=renderer.domElement;
    if (!canvas.width || !canvas.height || renderer.getContext().isContextLost()) fail("三维视口尚未就绪，请稍后再试");
    const out=document.createElement("canvas");out.width=canvas.width;out.height=canvas.height;
    const ctx=out.getContext("2d");
    if (!ctx) fail("无法创建截图，请关闭其他大图后重试");
    ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--model-bg").trim() || "#ffffff";
    ctx.fillRect(0,0,out.width,out.height);
    renderer.render(s.scene,camera);ctx.drawImage(canvas,0,0);return out;
  }
  function cropPixels(canvas,crop) {
    if (!Array.isArray(crop) || crop.length!==4 || !crop.every(v=>Number.isFinite(v) && v>=0 && v<=1)) fail("裁切框超出视口");
    const [x,y,r,b]=crop.map((v,i)=>Math.round(v*(i%2 ? canvas.height : canvas.width)));
    if (r<=x || b<=y) fail("裁切范围过小，请重新框选");
    return [x,y,r-x,b-y];
  }
  function artwork(source,{crop=[0,0,1,1],scale=1,watermark=""}={}) {
    const [x,y,w,h]=cropPixels(source,crop);
    if (!(scale>0 && scale<=4)) fail("请选择有效的输出倍率");
    const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
    if (width*height>16000000 || Math.max(width,height)>8192) fail("截图超过 1600 万像素或单边超过 8192，请缩小倍率或裁切范围");
    const out=document.createElement("canvas");out.width=width;out.height=height;
    const ctx=out.getContext("2d",{alpha:false});if (!ctx) fail("无法生成图片，请减小尺寸");
    ctx.imageSmoothingQuality="high";ctx.drawImage(source,x,y,w,h,0,0,width,height);
    const mark=String(watermark).trim().slice(0,100);
    if (mark) {
      const size=Math.max(1,Math.min(Math.max(13,Math.round(width/35)),height/8,width/7)), pad=size*.65;
      ctx.font=`600 ${size}px sans-serif`;ctx.textAlign="right";ctx.textBaseline="bottom";
      const len=Math.min(ctx.measureText(mark).width,width-4*pad);
      ctx.fillStyle="rgba(10,22,46,.78)";ctx.fillRect(width-len-3*pad,height-size-3*pad,len+2*pad,size+2*pad);
      ctx.fillStyle="#fff";ctx.fillText(mark,width-2*pad,height-2*pad,len);
    }
    return out;
  }
  function rgbImage(canvas,tiff) {
    const {width:w,height:h}=canvas, rgba=canvas.getContext("2d").getImageData(0,0,w,h).data;
    const stride=tiff ? 3*w : (3*w+3)&~3;
    // TIFF 6.0, little-endian, one uncompressed RGB strip with 8 bits per sample.
    const tags=13, bits=8+2+tags*12+4, resolution=bits+6, offset=tiff ? resolution+16 : 54;
    const bytes=new Uint8Array(offset+stride*h), data=new DataView(bytes.buffer);
    const u16=(i,v)=>data.setUint16(i,v,true), u32=(i,v)=>data.setUint32(i,v,true);
    if (tiff) {
      u16(0,0x4949);u16(2,42);u32(4,8);u16(8,tags);
      let i=10;
      function tag(id,type,v,n=1) {u16(i,id);u16(i+2,type);u32(i+4,n);u32(i+8,v);i+=12;}
      tag(256,4,w);tag(257,4,h);tag(258,3,bits,3);tag(259,3,1);tag(262,3,2);
      tag(273,4,offset);tag(277,3,3);tag(278,4,h);tag(279,4,stride*h);
      tag(282,5,resolution);tag(283,5,resolution+8);tag(284,3,1);tag(296,3,2);
      for (let j=0;j<3;j++) u16(bits+2*j,8);
      for (const j of [resolution,resolution+8]) {u32(j,96);u32(j+4,1);}
    } else {
      // BITMAPINFOHEADER, 24-bit bottom-up BGR rows padded to multiples of four bytes.
      u16(0,0x4d42);u32(2,bytes.length);u32(10,offset);u32(14,40);u32(18,w);u32(22,h);
      u16(26,1);u16(28,24);u32(34,stride*h);u32(38,3780);u32(42,3780);
    }
    for (let y=0;y<h;y++) {
      let j=offset+(tiff ? y : h-1-y)*stride;
      for (let i=y*w*4,end=i+w*4;i<end;i+=4) {
        bytes[j++]=rgba[i+(tiff?0:2)];bytes[j++]=rgba[i+1];bytes[j++]=rgba[i+(tiff?2:0)];
      }
    }
    return bytes;
  }
  async function screenshot(format,options={}) {
    if (!["png","jpg","bmp","tiff"].includes(format)) fail("请选择 PNG、JPG、BMP 或 TIFF 格式");
    const canvas=artwork(snapshot(),options);
    if (format==="bmp" || format==="tiff") return blob(rgbImage(canvas,format==="tiff"),format);
    const result=await new Promise(resolve=>canvas.toBlob(resolve,types[format],.94));
    if (!result || result.type!==types[format]) fail("系统未能编码所选图片格式");
    return result;
  }

  function option(parent,title,key,values) {
    const wrap=UI.el("label",title), input=UI.el("select");input.dataset.kmo=key;
    for (const [key,label] of values) input.add(new Option(label,key));
    wrap.append(input);parent.append(wrap);return input;
  }
  function check(parent,label,key,initial=false) {
    const wrap=UI.el("label","","kmo-check"), box=UI.el("input");box.type="checkbox";
    box.checked=initial;box.dataset.kmo=key;wrap.append(box,document.createTextNode(label));parent.append(wrap);return box;
  }
  function action(name,title,fn,primary=false) {
    const button=UI.button(title,fn,primary);button.dataset.kmo=name;return button;
  }
  function picturePanel(panel) {
    const {el}=UI, preview=el("canvas"), controls=el("div","","kmo-fields"), summary=el("p");
    const full=[0,0,1,1];let crop=full, start, source=snapshot(), previewCrop=false;
    const format=option(controls,"图片格式","image-format",[["png","PNG"],["jpg","JPG"],["tiff","TIFF"],["bmp","BMP"]]);
    const scale=option(controls,"输出尺寸","scale",[["1","原像素"],["0.5","缩小至 50%"],["2","放大至 200%"]]);
    const mark=UI.field(panel,"可选水印",""), label=mark.parentElement;
    mark.dataset.kmo="watermark";mark.maxLength=100;mark.placeholder="留空不加水印";
    preview.setAttribute("aria-label","拖动框选要保存的区域");preview.dataset.kmo="preview";
    const zoom=action("inspect","预览裁切",()=>{previewCrop=!previewCrop;draw();});
    const clear=action("full","恢复全幅",()=>{crop=full;previewCrop=false;draw();});
    const refresh=action("refresh","刷新视口",()=>{source=snapshot();draw();});
    const box=el("div","","kmo-canvas");box.append(preview);
    panel.append(box,UI.bar(zoom,clear,refresh),summary,controls,label);
    function draw() {
      const [x,y,w,h]=cropPixels(source,crop), maxEdge=1200;
      const shown=previewCrop ? artwork(source,{crop,watermark:mark.value}) : source;
      const ratio=Math.min(1,maxEdge/Math.max(shown.width,shown.height));
      preview.width=Math.max(1,Math.round(shown.width*ratio));preview.height=Math.max(1,Math.round(shown.height*ratio));
      preview.style.aspectRatio=`${preview.width} / ${preview.height}`;
      const ctx=preview.getContext("2d");ctx.drawImage(shown,0,0,preview.width,preview.height);
      if (!previewCrop && crop!==full) {
        ctx.fillStyle="rgba(9,18,37,.59)";ctx.beginPath();ctx.rect(0,0,preview.width,preview.height);
        ctx.rect(x*ratio,y*ratio,w*ratio,h*ratio);ctx.fill("evenodd");
        ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.strokeRect(x*ratio,y*ratio,w*ratio,h*ratio);
      }
      zoom.textContent=previewCrop ? "返回框选" : "预览裁切";
      summary.textContent=`${Math.max(1,Math.round(w*scale.value))} × ${Math.max(1,Math.round(h*scale.value))} 像素 · `+
        (previewCrop ? "含水印预览，按当前视口重新取图保存" : "在图片上拖动框选，输出不含工具栏");
    }
    const clamp=x=>Math.max(0,Math.min(1,x));
    function point(e) {const r=preview.getBoundingClientRect();return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];}
    preview.onpointerdown=e=>{
      if (!e.isPrimary || e.button!==0 || previewCrop) return;
      preview.setPointerCapture(e.pointerId);start=point(e);
    };
    preview.onpointermove=e=>{
      if (!start || !e.isPrimary) return;
      const [x,y]=point(e), [a,b]=start;
      if (Math.abs(x-a)*source.width<3 || Math.abs(y-b)*source.height<3) return;
      crop=[Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)];draw();
    };
    preview.onpointerup=preview.onpointercancel=()=>{start=null;};
    scale.onchange=mark.oninput=draw;draw();
    return async()=>{
      const ext=format.value;
      const file=await screenshot(ext,{crop,scale:Number(scale.value),watermark:mark.value});
      return {ext,file};
    };
  }
  function meshPanel(panel,initial) {
    const {el}=UI, controls=el("div","","kmo-fields"), box=el("div","","kmo-picker");
    const format=option(controls,"网格格式","mesh-format",[["3mf","3MF"],["ply","PLY"],["off","OFF"]]);
    const unit=option(controls,"输出单位","unit",[["mm","毫米"],["cm","厘米"],["m","米"],["in","英寸"]]);
    const scope=option(panel,"导出范围","scope",[["visible","所有可见零件"],["selected","仅勾选的可见零件"]]);
    const preserve=check(panel,"保留分件","parts",true), tip=el("p"), count=el("p");
    const parts=partsFor(source()), chosen=new Set(initial || []);
    if (initial) scope.value="selected";
    const search=UI.field(box,"搜索可见零件","","search");search.dataset.kmo="search";
    const list=el("div","","kmo-list");
    const matches=()=>parts.filter(p=>p.name.toLowerCase().includes(search.value.trim().toLowerCase()));
    box.append(UI.bar(action("all","选中搜索结果",()=>{matches().forEach(p=>chosen.add(p.index));paint();}),
      action("none","清空",()=>{chosen.clear();paint();})),list);
    panel.prepend(controls);panel.append(tip,box,count);
    function update() {
      box.hidden=scope.value!=="selected";
      tip.textContent=format.value==="3mf" ? (preserve.checked ? "每个零件写入独立对象，保留颜色和单位。" : "合并为一个对象，保留颜色和单位。") :
        (preserve.checked ? "按零件保存为 ZIP，内含分件清单。" : "输出单个彩色网格。")+"坐标按所选单位换算，单位写在文件注释中。";
      const selected=box.hidden ? parts : parts.filter(p=>chosen.has(p.index));
      count.textContent=`${selected.length} 个零件 · ${selected.reduce((n,p)=>n+p.triangles,0)} 个三角面 · 使用当前装配位置`;
    }
    function paint() {
      list.replaceChildren();
      for (const p of matches()) {
        const input=check(list,`${p.index+1} · ${p.name}（${p.triangles} 面）`,"part",chosen.has(p.index));
        input.value=String(p.index);input.onchange=()=>{
          if (input.checked) chosen.add(p.index);else chosen.delete(p.index);update();
        };
      }
      if (!list.childElementCount) list.append(el("p","没有符合条件的可见零件"));
      update();
    }
    format.onchange=()=>{preserve.checked=format.value==="3mf";update();};
    scope.onchange=preserve.onchange=update;search.oninput=paint;paint();
    return ()=>{
      const options={unit:unit.value,parts:preserve.checked};
      if (scope.value==="selected") options.ids=[...chosen];
      const file=mesh(format.value,options);
      return {file,ext:file.type===types.zip ? "zip" : format.value};
    };
  }
  let active;
  function open(options={}) {
    if (active?.dialog.open) return;
    const scene=source(), root=scene.model.children[0], {el}=UI;
    const sheet=active=UI.sheet("三维截图与导出"), {body,dialog,head}=sheet;
    dialog.classList.add("kmo-output");head.setAttribute("data-engineering-slot","");
    const images=el("section"), parts=el("section"), status=el("p","","kmo-status");
    status.setAttribute("role","status");let mode="", saveImage, saveMesh;
    function showError(error) {
      status.dataset.error="true";status.textContent=error.name==="AbortError" ? "已取消保存" : error.message || "保存失败";
    }
    function validate() {
      if (source().model.children[0]!==root) fail("模型已切换，请关闭工具重新打开");
    }
    function show(key) {
      try {
        validate();status.textContent="";
        if (key==="image" && !saveImage) saveImage=picturePanel(images);
        if (key==="mesh" && !saveMesh) saveMesh=meshPanel(parts,options.ids);
        mode=key;images.hidden=mode!=="image";parts.hidden=mode!=="mesh";
        for (const tab of [pictureTab,meshTab]) tab.setAttribute("aria-pressed",String(tab.dataset.kmo===mode));
        save.textContent=mode==="image" ? "保存截图" : "导出网格";
      } catch(error) {showError(error);}
    }
    const pictureTab=action("image","视口截图",()=>show("image")),meshTab=action("mesh","网格导出",()=>show("mesh"));
    const save=action("save","保存",async()=>{
      try {
        validate();status.dataset.error="false";status.textContent="正在生成文件…";
        const {file,ext}=await (mode==="image" ? saveImage() : saveMesh());
        if (!dialog.open) return;
        validate();
        const raw=scene.identity?.()?.name || "模型";
        const name=raw.split(/[\\/]/).pop().replace(/[.][^.]+$/,"") || "模型";
        const title=`${name}-${mode==="image" ? "视口" : "网格"}.${ext}`;
        await F.save(title,file);status.textContent=`已生成 ${title} · ${Math.ceil(file.size/1024)} KiB`;
      } catch(error) {showError(error);}
    },true);
    const footer=el("footer");footer.append(status,save);
    body.append(UI.bar(pictureTab,meshTab),images,parts);dialog.append(footer);
    body.addEventListener("input",()=>{status.textContent="";});
    body.addEventListener("click",()=>{status.textContent="";},true);
    dialog.addEventListener("close",()=>{if(active===sheet)active=null;},{once:true});
    show(options.ids ? "mesh" : "image");
  }
  // Export adapters receive compact triangle data only. No source buffers, paths or scene objects.
  function geometry(ids) {
    return extract(source(),{ids,unit:"mm"}).output.map(({id,pos,faces,rgb})=>({id,pos,faces,rgb}));
  }
  const parts=()=>partsFor(source()).map(p=>({id:p.index,name:p.name,triangles:p.triangles}));
  window.KantuModelOutput=Object.freeze({open,mesh,screenshot,geometry,parts,back(){if(!active?.dialog.open)return false;active.close();return true;}});
  Studio.register("model-output","三维截图与导出","裁切视口、加水印，另存可见零件为 PLY、OFF 或 3MF",()=>open(),"home");
})();
