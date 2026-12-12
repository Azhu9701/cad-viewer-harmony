// SPDX-License-Identifier: GPL-3.0-or-later
// Offline CAD plotter. One drawing unit stays in model space until the paper transform.
(() => {
  "use strict";
  const here = document.currentScript?.src || new URL("linked/studio/plot.js", document.baseURI).href;
  const PT = 72 / 25.4, TAU = 2 * Math.PI;
  const PAPERS = { A4: [210,297], A3: [297,420], A2: [420,594], A1: [594,841], A0: [841,1189], Letter: [215.9,279.4] };
  const MAX_BYTES = 64 * 1024 * 1024, MAX_PAGES = 60, MAX_ENTITIES = 150000;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const valid = p => p && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  const baseName = n => String(n || "图纸").replace(/[.][^.]+$/, "").replace(/[\\/:*?"<>|]/g, "_");
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  const mmUnit = u => ({mm:1,毫米:1,cm:10,厘米:10,m:1000,米:1000,in:25.4,inch:25.4,inches:25.4,英寸:25.4,ft:304.8,英尺:304.8,km:1000000})[String(u).toLowerCase()] || 1;
  const num = x => {
    if (!Number.isFinite(x) || Math.abs(x) > 1e10) throw Error("坐标超出可打印范围，请检查单位或窗口。");
    return String(+x.toFixed(5));
  };
  const mul = (a,b) => [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
  const apply = (m,x,y) => [x*m[0]+y*m[2]+m[4], x*m[1]+y*m[3]+m[5]];
  const rot = (p,x,y,r) => [p[0]+x*Math.cos(r)-y*Math.sin(r), p[1]+x*Math.sin(r)+y*Math.cos(r)];
  function normalize(box) {
    if (!box || box.length !== 4 || !box.every(Number.isFinite)) throw Error("请填写完整的窗口坐标。");
    const [x,y,X,Y] = box;
    if (x===X || y===Y) throw Error("窗口的宽度和高度必须大于零。");
    return [Math.min(x,X), Math.min(y,Y), Math.max(x,X), Math.max(y,Y)];
  }
  const colorCache = new Map();
  function color(c) {
    c = String(c || "#000000").toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(c)) return c;
    if (colorCache.has(c)) return colorCache.get(c);
    const ctx = color.ctx ||= document.createElement("canvas").getContext("2d");
    ctx.fillStyle = "#000000"; ctx.fillStyle = c;
    const value = ctx.fillStyle;
    const result = /^#[0-9a-f]{6}$/.test(value) ? value : "#000000";
    if (colorCache.size < 1024) colorCache.set(c,result);
    return result;
  }
  // Elliptic arcs are emitted as cubic Beziers, in spans no larger than 90 degrees.
  function arcCommands(p, rx, ry, angle, start, end) {
    if (!(rx>0 && ry>0)) return [];
    let span = (end - start) % TAU; if (span <= 0) span += TAU;
    const count = Math.ceil(span / (Math.PI/2)), delta = span/count;
    const at = (a,k=0) => rot(p,rx*(Math.cos(a)-k*Math.sin(a)),ry*(Math.sin(a)+k*Math.cos(a)),angle);
    const out = [["m", ...at(start)]];
    for (let i=0; i<count; i++) {
      const a=start+delta*i, b=a+delta, k=4/3*Math.tan(delta/4);
      out.push(["c", ...at(a,k), ...at(b,-k), ...at(b)]);
    }
    if (Math.abs(span-TAU)<1e-8) out.push(["h"]);
    return out;
  }
  function commands(e) {
    const p=e.points[0], r=Math.abs(e.r || 0);
    switch (e.type) {
      case "point": return [["m",...p]];
      case "line": case "polyline": {
        if (e.points.length<2) return [];
        const path=e.points.map(([x,y],i)=>[i?"l":"m",x,y]);
        if (e.closed) path.push(["h"]);
        return path;
      }
      case "arc": return arcCommands(p,r,r,0,e.start??0,e.end??TAU);
      case "circle": return arcCommands(p,r,r,0,0,TAU);
      case "ellipse": {
        const q=e.points[1], major=q?dist(p,q):e.rx || r;
        const a=q?Math.atan2(q[1]-p[1],q[0]-p[0]):e.rotation || 0;
        return arcCommands(p,major,e.ry || major*(e.ratio || 1),a,e.start??0,e.end??TAU);
      }
      default: return [];
    }
  }
  function prepare(doc, selection, space=selection?null:"Model") {
    const layers = new Map((doc.layers || []).map(l => [l.name,l]));
    const marks=[]; let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity,skipped=0;
    const include=(a,b)=>{ x=Math.min(x,a); y=Math.min(y,b); X=Math.max(X,a); Y=Math.max(Y,b); };
    const source=selection || (doc.entities || []).filter(e=>!space || (e.layout||"Model")===space);
    for (const e of source) {
      const layer=layers.get(e.layer);
      if (layer?.visible===false || layer?.frozen || e.visible===false || e.hidden) continue;
      if (!e.points?.length || !e.points.every(valid)) { skipped++; continue; }
      const stroke=color(e.color || layer?.color);
      const weight=Number(e.lineWidth || e.lineweight || 0);
      if (e.type==="text" && e.text) {
        const h=+e.height>0 ? +e.height : 2.5, a=e.rotation || 0;
        const lines=String(e.text).split(/\r?\n/);
        lines.forEach((text,i)=>{
          const p=rot(e.points[0],0,-i*h*1.3,a);
          const w=h*Array.from(text).reduce((s,c)=>s+(c.charCodeAt(0)>255?1:0.56),0);
          for (const dx of [0,w]) for (const dy of [-0.2*h,h]) include(...rot(p,dx,dy,a));
          marks.push({p,text,h,a,stroke});
        });
        continue;
      }
      const path=commands(e);
      if (!path.length) { skipped++; continue; }
      for (const op of path) for (let i=1;i<op.length;i+=2) include(op[i],op[i+1]);
      const fill=e.fillColor || e.fill || e.filled;
      marks.push({path,entity:e,stroke,weight,point:e.type==="point",fill:fill && fill!=="none" ? (typeof fill==="string" ? color(fill) : stroke) : null});
    }
    const shown=name=>layers.get(name)?.visible!==false && !layers.get(name)?.frozen;
    let images=0;
    if(space) for(const entry of doc.embedded || []) {
      if ((entry.layout||"Model")!==space || entry.hidden || !shown(entry.layer)) continue;
      if (!window.KantuEmbedded || entry.reason || entry.points?.length!==3 || !entry.points.every(valid)) {skipped++;continue;}
      const [a,b,c]=entry.points;include(...a);include(...b);include(...c);
      include(b[0]+c[0]-a[0],b[1]+c[1]-a[1]);images++;
    }
    if (!marks.length && !images) throw Error("没有可打印的可见图元。请检查图层、选择或文件格式。");
    if (x===X) { x-=0.5; X+=0.5; }
    if (y===Y) { y-=0.5; Y+=0.5; }
    return {doc,space,shown,images,marks,skipped,source,bounds:normalize([x,y,X,Y]),mm:mmUnit(doc.unit)};
  }
  function layout(item, options={}) {
    let geo=item.geometry || prepare(item.doc,item.selection,item.space || (item.selection?null:"Model"));
    if (options.annotations===false && geo.source?.some(e=>e.ktReviewId)) {
      geo=prepare(geo.doc,geo.source.filter(e=>!e.ktReviewId),geo.space);
    }
    const box=normalize(item.window || geo.bounds);
    const [x,y,X,Y]=box, w=X-x, h=Y-y;
    const dims=PAPERS[options.paper || "A4"];
    if (!dims) throw Error("请选择纸张尺寸。");
    const wide=options.orientation==="landscape" || (options.orientation!=="portrait" && w>h);
    const [W,H]=(wide?[dims[1],dims[0]]:dims).map(v=>v*PT);
    const margin=Number(options.margin??10)*PT, ratio=Number(options.ratio??0);
    if (!(margin>=0 && margin<Math.min(W,H)/2 && ratio>=0 && Number.isFinite(ratio))) throw Error("请检查留白和比例。");
    const fit=Math.min((W-2*margin)/w,(H-2*margin)/h);
    const scale=ratio ? geo.mm*PT/ratio : fit;
    const cw=Math.min(w*scale,W-2*margin), ch=Math.min(h*scale,H-2*margin);
    const map=(a,b)=>[W/2+(a-x-w/2)*scale,H/2+(b-y-h/2)*scale];
    const unmap=(a,b)=>[x+w/2+(a-W/2)/scale,y+h/2+(b-H/2)/scale];
    const clip=item.window ? [(W-cw)/2,(H-ch)/2,cw,ch] : [margin,margin,W-2*margin,H-2*margin];
    return {geo,W,H,clip,scale,map,unmap,cut:scale>fit+1e-6,ratio:geo.mm*PT/scale,mono:!!options.mono};
  }

  function render(plan, sink) {
    const {geo,scale,map,mono}=plan;
    const ink = c => mono || c==="#ffffff" ? "#000000" : c;
    for (const m of geo.marks) {
      const c=ink(m.stroke);
      if (m.p) { sink.text(map(...m.p),m.text,m.h*scale,m.a,c); continue; }
      const weight=clamp(m.weight || 0.20,0.08,3)*PT;
      const path=m.point ? arcCommands(map(m.path[0][1],m.path[0][2]),0.8,0.8,0,0,TAU) : m.path.map(op=>{
        const cmd=[op[0]];
        for (let i=1;i<op.length;i+=2) cmd.push(...map(op[i],op[i+1]));
        return cmd;
      });
      const dash=window.KantuEmbedded?.dash?.(geo.doc,m.entity,scale) || [];
      sink.path(path,c,weight,m.point?c:m.fill&&ink(m.fill),dash);
    }
  }
  function paintUnderlay(ctx, plan, onReady) {
    const {geo,map}=plan;
    if (!geo.images) return;
    ctx.save();
    if (plan.mono) ctx.filter="grayscale(1)";
    const drawn=window.KantuEmbedded.paint(ctx,geo.doc,geo.space,p=>map(p[0],p[1]),geo.shown,onReady);
    if (!onReady && drawn!==geo.images) throw Error("内嵌图片尚未解码或无法读取，请先检查图片或隐藏对应图层。");
    ctx.restore();
  }
  function preview(canvas, plan, image) {
    const {W,H,clip}=plan;
    const [ox,oy,w,h]=image?.frame || [0,0,W,H];
    const factor=(image?.pixels || 840)/Math.max(w,h);
    canvas.width=Math.max(1,Math.round(w*factor)); canvas.height=Math.max(1,Math.round(h*factor));
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(factor,0,0,-factor,-ox*factor,canvas.height+oy*factor);
    if (!image) {
      ctx.strokeStyle="#b9c1cf";ctx.lineWidth=1/factor;ctx.setLineDash([5,4]);
      ctx.strokeRect(...clip);ctx.setLineDash([]);
    }
    ctx.beginPath();ctx.rect(...clip);ctx.clip();
    canvas.kantuPlan=plan;
    paintUnderlay(ctx,plan,image?undefined:()=>{
      if (canvas.isConnected && canvas.kantuPlan===plan) preview(canvas,plan);
    });
    if (image?.onlyEmbed) return;
    render(plan,{
      text(p,s,size,angle,ink){
        ctx.save();ctx.translate(...p);ctx.rotate(angle);ctx.scale(1,-1);
        ctx.fillStyle=ink;ctx.font=size+"px sans-serif";ctx.fillText(s,0,0);ctx.restore();
      },
      path(path,ink,weight,fill,dash){
        ctx.setLineDash(dash);ctx.beginPath();
        for(const [op,...v] of path) {
          if(op==="m") ctx.moveTo(...v); else if(op==="l") ctx.lineTo(...v);
          else if(op==="c") ctx.bezierCurveTo(...v); else ctx.closePath();
        }
        if (fill) { ctx.fillStyle=fill;ctx.fill(); }
        ctx.strokeStyle=ink;ctx.lineWidth=Math.max(weight,1/factor);ctx.stroke();
      }
    });
  }
  function imageFrame(plan,trim) {
    if (!trim) return [0,0,plan.W,plan.H];
    const [x,y,X,Y]=plan.geo.bounds, [a,b]=plan.map(x,y), [c,d]=plan.map(X,Y);
    const [l,t,w,h]=plan.clip, ox=Math.max(l,a-2), oy=Math.max(t,b-2);
    const width=Math.min(l+w,c+2)-ox, height=Math.min(t+h,d+2)-oy;
    if (!(width>0 && height>0)) throw Error("选定窗口内没有可输出的图形。");
    return [ox,oy,width,height];
  }
  async function exportImage(source, options={}) {
    const format=options.format || "png", pixels=Number(options.pixels ?? 2048);
    if (!["jpeg","png"].includes(format) || !Number.isInteger(pixels) || pixels<128 || pixels>4096) throw Error("请选择 PNG 或 JPEG，长边像素范围 128 至 4096。");
    const item=source.entities ? {doc:source} : source;
    const plan=layout(item,options);
    if (plan.geo.images) await window.KantuEmbedded.ready(plan.geo.doc);
    const frame=options.trim && item.window ? plan.clip : imageFrame(plan,options.trim);
    const canvas=document.createElement("canvas");
    try {
      preview(canvas,plan,{pixels,frame});
      const type="image/"+format;
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,type,0.95));
      if (!blob || blob.type!==type) throw Error("设备无法生成此格式，请降低分辨率或选择 PNG。");
      return blob;
    } finally { canvas.width=canvas.height=0; }
  }
  function imageDialog(item,opts) {
    const pane=sheet("导出图片"), grid=element("div","","kp-grid");
    const format=choose(grid,"文件格式",[["png","PNG"],["jpeg","JPEG"]],"png");
    const pixels=UI().field(grid,"长边像素","2048","number");pixels.min="128";pixels.max="4096";
    const crop=choose(grid,"导出范围",[["trim",item.window?"仅框选窗口":"仅图形范围"],["paper","完整纸面"]],"trim");
    const summary=note("");
    function show() {
      const plan=layout(item,opts), trim=crop.value==="trim";
      const [,,w,h]=trim&&item.window?plan.clip:imageFrame(plan,trim);
      const factor=pixels.valueAsNumber/Math.max(w,h);
      summary.textContent=Number.isFinite(factor)&&factor>0?`${Math.max(1,Math.round(w*factor))} × ${Math.max(1,Math.round(h*factor))} px · 白色背景 · 当前页` : "请填写长边像素。";
    }
    grid.oninput=show;show();
    pane.body.append(grid,summary,UI().bar(button("保存图片",async()=>{
      const blob=await exportImage(item,{...opts,format:format.value,pixels:pixels.valueAsNumber,trim:crop.value==="trim"});
      await files().save(baseName(item.name)+(format.value==="png"?".png":".jpg"),blob);pane.close();
    },true)));
  }

  // All PDF data below is ASCII, including UTF-16BE hex strings. JS string lengths
  // are therefore exact PDF byte offsets, including cross-reference and stream sizes.
  const hex = n => n.toString(16).padStart(4,"0").toUpperCase();
  function glyphHex(text, chars) {
    let out="";
    for (let i=0;i<text.length;i++) {
      const u=text.charCodeAt(i);
      const key=hex(u<32?32:u);chars.add(key);out+=key;
    }
    return "<"+out+">";
  }
  function unicodeMap(chars) {
    const rows=["/CIDInit /ProcSet findresource begin", "12 dict begin", "begincmap",
      "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
      "/CMapName /Kantu-UCS def", "/CMapType 2 def", "1 begincodespacerange", "<0000> <FFFF>", "endcodespacerange"];
    const entries=Array.from(chars);
    for (let i=0;i<entries.length;i+=100) {
      const block=entries.slice(i,i+100);
      rows.push(block.length+" beginbfchar",...block.map(c=>`<${c}> <${c}>`),"endbfchar");
    }
    rows.push("endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end");
    return rows.join("\n");
  }
  const stream = s => `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
  const rgb = c => [1,3,5].map(i=>num(parseInt(c.slice(i,i+2),16)/255)).join(" ");
  function pageContent(plan,chars) {
    const out=["q", plan.clip.map(num).join(" ")+" re W n", "1 J 1 j"];
    if(plan.geo.images) out.push(`q ${num(plan.W)} 0 0 ${num(plan.H)} 0 0 cm /BG Do Q`);
    let priorDash="";
    render(plan,{
      text([x,y],text,h,angle,ink){
        const c=Math.cos(angle),s=Math.sin(angle), m=[c,s,-s,c,x,y].map(num).join(" ");
        out.push(`${rgb(ink)} rg BT /F1 ${num(h)} Tf ${m} Tm ${glyphHex(text,chars)} Tj ET`);
      },
      path(path,ink,weight,fill,dash){
        const pattern=dash.map(num).join(" ");
        if(pattern!==priorDash) {out.push(`[${pattern}] 0 d`);priorDash=pattern;}
        out.push(rgb(ink)+" RG "+num(weight)+" w");
        if (fill) out.push(rgb(fill)+" rg");
        for(const [op,...values] of path) out.push(values.map(num).join(" ")+" "+op);
        out.push(fill?"B":"S");
      }
    });
    out.push("Q");return out.join("\n");
  }
  function pdfBackground(plan) {
    const sheet=document.createElement("canvas");
    try {
      preview(sheet,plan,{pixels:Math.min(3072,Math.round(2*Math.max(plan.W,plan.H))),onlyEmbed:true});
      const data=sheet.toDataURL("image/jpeg",.95);
      if (!data.startsWith("data:image/jpeg;base64,")) throw Error("当前设备无法编码 PDF 底图。");
      const binary=atob(data.slice(data.indexOf(",")+1));
      const digits=Array.from({length:256},(_,n)=>n.toString(16).padStart(2,"0"));
      const chunks=[];
      for(let i=0;i<binary.length;i+=8192) {
        let slice="";for(let j=i;j<Math.min(binary.length,i+8192);j++) slice+=digits[binary.charCodeAt(j)];
        chunks.push(slice);
      }
      const content=chunks.join("")+">";
      return [`<< /Type /XObject /Subtype /Image /Width ${sheet.width} /Height ${sheet.height}`,
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${content.length} >>`,
        "stream",content,"endstream"].join(String.fromCharCode(10));
    } finally {sheet.width=sheet.height=0;}
  }
  async function exportPdfReady(items,options={}) {
    const docs=new Set((Array.isArray(items)?items:[items]).map(x=>x.doc || x.geometry?.doc || x));
    for (const doc of docs) if (doc.embedded?.length) await window.KantuEmbedded?.ready(doc);
    return exportPdf(items,options);
  }
  function exportPdf(items, options={}) {
    if (!Array.isArray(items)) items=[items];
    if (!items.length || items.length>MAX_PAGES) throw Error(`一次请选择 1 到 ${MAX_PAGES} 张图。`);
    const chars=new Set(), pages=[];
    const objects=[null,"<< /Type /Catalog /Pages 2 0 R >>",null,
      "<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /UniGB-UCS2-H /DescendantFonts [4 0 R] /ToUnicode 6 0 R >>",
      "<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (GB1) /Supplement 4 >> /FontDescriptor 5 0 R /DW 1000 /W [1 95 500] >>",
      "<< /Type /FontDescriptor /FontName /STSong-Light /Flags 6 /FontBBox [-25 -254 1000 880] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 700 /StemV 80 >>",null];
    let total=0;
    for (const src of items) {
      const plan=layout(src.entities ? {doc:src} : src,options);
      let background="";
      if (plan.geo.images) {
        const underlay=pdfBackground(plan);background=` /XObject << /BG ${objects.length} 0 R >>`;
        objects.push(underlay);total+=underlay.length;
      }
      const body=pageContent(plan,chars), id=objects.length;
      total+=body.length;
      if (total>MAX_BYTES) throw Error("生成的 PDF 超过 64 MB，请减少图纸或按选区分批导出。");
      pages.push(id+" 0 R");
      objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(plan.W)} ${num(plan.H)}] /Resources << /Font << /F1 3 0 R >>${background} >> /Contents ${id+1} 0 R >>`,stream(body));
    }
    objects[2]=`<< /Type /Pages /Kids [${pages.join(" ")}] /Count ${pages.length} >>`;
    objects[6]=stream(unicodeMap(chars));
    const xref=["0000000000 65535 f "];
    let result="%PDF-1.7\n%Kantu\n";
    for (let i=1;i<objects.length;i++) {
      xref.push(String(result.length).padStart(10,"0")+" 00000 n ");
      result+=`${i} 0 obj\n${objects[i]}\nendobj\n`;
    }
    result+=`xref\n0 ${objects.length}\n${xref.join("\n")}\ntrailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${result.length}\n%%EOF\n`;
    return new TextEncoder().encode(result);
  }

  // Keep the PDF engine out of CAD-only sessions. No worker or font URL is fetched.
  let engine;
  function loadPDF() {
    if (!engine) engine=(async()=>{
      for (const name of ["cmaps.js","pdf.worker.js","pdf.js"]) {
        await new Promise((resolve,reject)=>{
          const script=document.createElement("script");
          script.charset="utf-8";
          script.src=new URL("plot-vendor/"+name,here).href;
          script.onload=resolve;script.onerror=()=>reject(Error("无法加载本地 PDF 组件，请检查安装包。"));
          document.head.append(script);
        });
      }
      if (window.pdfjsLib?.version!=="6.5.438" || !window.pdfjsWorker) throw Error("当前 WebView 无法运行本地 PDF 组件。");
      return window.pdfjsLib;
    })().catch(e=>{ engine=null;throw e; });
    return engine;
  }
  class LocalData {
    async fetch({kind,filename}) {
      const b64 = kind==="cMapUrl" && window.KantuPlotCMaps[filename];
      if (!b64 || typeof b64!=="string") throw Error("未内置该字体资源");
      return Uint8Array.from(atob(b64), x=>x.charCodeAt(0));
    }
  }
  function pageRange(str,total) {
    if (!str || str==="全部") str=`1-${total}`;
    const nums=new Set();
    for (const token of String(str).replaceAll("，",",").split(",")) {
      const parts=token.trim().split("-").map(s=>s.trim());
      if (parts.length>2 || parts.some(v=>!/^[0-9]+$/.test(v))) throw Error("请按 1-3,5 的格式输入页码。");
      const [a,b=a]=parts.map(Number);
      if (a<1 || a>b || b>total) throw Error(`请在 1 到 ${total} 页中选择。`);
      for (let i=a;i<=b;i++) {
        nums.add(i); if (nums.size>MAX_PAGES) throw Error(`一次最多转换 ${MAX_PAGES} 页，请分批选择。`);
      }
    }
    return [...nums];
  }
  function midpoint(a,b) { return [(a[0]+b[0])/2,(a[1]+b[1])/2]; }
  // Subdivide in paper millimetres to keep the approximation independent of the PDF CTM.
  function cubic(a,b,c,d,out,depth=0) {
    const error = dist(a,b)+dist(b,c)+dist(c,d)-dist(a,d);
    if (depth>=11 || error<=0.006) { out.push(d);return; }
    const ab=midpoint(a,b),bc=midpoint(b,c),cd=midpoint(c,d);
    const m=midpoint(ab,bc),n=midpoint(bc,cd),p=midpoint(m,n);
    cubic(a,ab,m,p,out,depth+1);cubic(p,n,cd,d,out,depth+1);
  }
  function readPath(data, matrix, close, add) {
    let points=[],closed=false,curves=0;
    const finish=()=>{
      if (points.length>1) add(points,closed||close,curves);
      points=[];closed=false;curves=0;
    };
    let i=0;
    const xy=()=>apply(matrix,data[i++],data[i++]);
    while (i<data.length) {
      const op=data[i++];
      if (op===0) { finish();points.push(xy()); }
      else if (op===1) points.push(xy());
      else if (op===4) closed=true;
      else if ((op===2 || op===3) && points.length) {
        const a=points[points.length-1], b=xy(), c=xy();
        if (op===2) cubic(a,b,c,xy(),points);
        else cubic(a,[(a[0]+2*b[0])/3,(a[1]+2*b[1])/3],[(c[0]+2*b[0])/3,(c[1]+2*b[1])/3],c,points);
        curves++;
      } else throw Error("PDF 中的路径数据不完整。");
      if (points.length>500000) throw Error("单条曲线过长，请将 PDF 分割后再试。");
    }
    finish();
  }
  function bounds(points) {
    let l=Infinity,b=Infinity,r=-Infinity,t=-Infinity;
    for (const [x,y] of points) { l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y); }
    return [l,b,r,t];
  }
  const inside=(p,c)=>p[0]>=c[0]-1e-5 && p[1]>=c[1]-1e-5 && p[0]<=c[2]+1e-5 && p[1]<=c[3]+1e-5;
  function intersect(a,b) { return [Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])]; }
  function segment(a,b,c) {
    let t0=0,t1=1;
    const dx=b[0]-a[0],dy=b[1]-a[1];
    for (const [p,q] of [[-dx,a[0]-c[0]],[dx,c[2]-a[0]],[-dy,a[1]-c[1]],[dy,c[3]-a[1]]]) {
      if (!p && q<0) return null;
      if (p<0) t0=Math.max(t0,q/p); else if (p>0) t1=Math.min(t1,q/p);
      if (t0>=t1) return null;
    }
    return [[a[0]+t0*dx,a[1]+t0*dy],[a[0]+t1*dx,a[1]+t1*dy]];
  }
  function newDoc() {
    const doc=window.KantuDxf?.create?.() || {entities:[],layers:[],warnings:[],blocks:{},layouts:[]};
    doc.unit="mm"; return doc;
  }
  async function readPage(page,lib,budget) {
    // Rotate and crop first. Flipping before applying /Rotate reverses quarter turns.
    const view=page.getViewport({scale:1}), width=view.width/PT,height=view.height/PT;
    const viewport=mul([1/PT,0,0,-1/PT,0,height],view.transform), op=lib.OPS;
    const ops=await page.getOperatorList({annotationMode:lib.AnnotationMode.DISABLE});
    const doc=newDoc(), layers=new Set(doc.layers.map(l=>l.name)), stack=[];
    let state={matrix:viewport,stroke:"#000000",fill:"#000000",mode:0,clip:[0,0,width,height]};
    let clipping=false, images=0, controls=0;
    const runs=[];
    function emit(shape,group) {
      const layer=`P${page.pageNumber}-${group}`;
      if (!layers.has(layer)) { layers.add(layer);doc.layers.push({name:layer,color:"#404040",visible:true,locked:false}); }
      budget.entities++;budget.points+=shape.points.length;
      if (budget.entities>MAX_ENTITIES || budget.points>1200000) throw Error("图元数量过大，请缩小页码范围。");
      doc.entities.push({...shape,id:`pdf-${page.pageNumber}-${doc.entities.length+1}`,layer,layout:"Model"});
    }
    const paths=new Set([op.stroke,op.closeStroke,op.fill,op.eoFill,op.fillStroke,op.eoFillStroke,op.closeFillStroke,op.closeEOFillStroke]);
    const imageOps=new Set([op.paintImageXObject,op.paintInlineImageXObject,op.paintImageMaskXObject,op.paintImageXObjectRepeat,op.paintInlineImageXObjectGroup,op.paintImageMaskXObjectRepeat,op.paintImageMaskXObjectGroup]);
    function path(paint,data) {
      if (!data?.length) {clipping=false;return;}
      const stroke=paint!==op.fill && paint!==op.eoFill;
      const fill=paint!==op.stroke && paint!==op.closeStroke;
      const close=fill || paint===op.closeStroke;
      const ink=stroke?state.stroke:state.fill;
      let crop=null;
      readPath(data,state.matrix,close,(points,closed,curves)=>{
        if (!points.every(valid)) return;
        const bbox=bounds(points);
        if (clipping) crop=crop ? [Math.min(crop[0],bbox[0]),Math.min(crop[1],bbox[1]),Math.max(crop[2],bbox[2]),Math.max(crop[3],bbox[3])] : bbox;
        if (!paths.has(paint)) return;
        if (!stroke && ink==="#ffffff" && bbox[2]-bbox[0]>=width*0.98 && bbox[3]-bbox[1]>=height*0.98) return;
        if (dist(points[0],points[points.length-1])<1e-5) { closed=true;points.pop(); }
        if (points.length<2) return;
        if (!points.every(p=>inside(p,state.clip))) {
          for (let i=1;i<points.length+(closed?1:0);i++) {
            const pts=segment(points[i-1],points[i%points.length],state.clip);
            if (pts && dist(...pts)>1e-6) emit({type:"line",points:pts,color:ink},"线条");
          }
          return;
        }
        if (curves>0) controls++;
        if (curves===4 && closed && !fill) {
          const center=[(bbox[0]+bbox[2])/2,(bbox[1]+bbox[3])/2],r=(bbox[2]-bbox[0])/2;
          if (r>0 && points.every(p=>Math.abs(dist(p,center)-r)<Math.max(r*.001,.001))) {
            emit({type:"circle",points:[center],r,color:ink},"曲线");return;
          }
        }
        const shape={type:points.length===2?"line":"polyline",points,color:ink,closed};
        if (fill && points.length>=3) {
          if (stroke && state.fill!==ink && points.length<=4) {
            emit({...shape,filled:true,color:state.fill},"填充");
          } else { shape.filled=true;shape.fillColor=state.fill; }
        }
        emit(shape,shape.filled?"填充":curves?"曲线":"线条");
      });
      if (clipping && crop) state.clip=intersect(state.clip,crop);
      clipping=false;
    }
    for (let i=0;i<ops.fnArray.length;i++) {
      if ((i & 8191)===8191) await tick();
      const fn=ops.fnArray[i], v=ops.argsArray[i] || [];
      if (fn===op.save || fn===op.paintFormXObjectBegin) {
        stack.push({...state});
        if (fn===op.paintFormXObjectBegin && v[0]) state.matrix=mul(state.matrix,v[0]);
      } else if (fn===op.restore || fn===op.paintFormXObjectEnd) state=stack.pop() || state;
      else if (fn===op.transform) state.matrix=mul(state.matrix,v);
      else if (fn===op.setStrokeRGBColor) state.stroke=color(v[0]);
      else if (fn===op.setFillRGBColor) state.fill=color(v[0]);
      else if (fn===op.setTextRenderingMode) state.mode=v[0];
      else if (fn===op.clip || fn===op.eoClip) clipping=true;
      else if (fn===op.constructPath) path(v[0],v[1]?.[0]);
      else if (imageOps.has(fn)) images++;
      else if (fn===op.showText || fn===op.showSpacedText) {
        const str=(v[0]||[]).map(g=>g?.unicode || "").join("").replaceAll(" ","");
        if (str) runs.push({length:str.length,ink:state.mode%4===1?state.stroke:state.fill,hidden:state.mode%4===3});
      }
    }
    const text=await page.getTextContent();
    let idx=0, consumed=0;
    for (const item of text.items) {
      if (!item.str?.trim() || !item.transform) continue;
      const run=runs[idx];consumed+=item.str.replaceAll(" ","").length;
      while (runs[idx] && consumed>=runs[idx].length) consumed-=runs[idx++].length;
      if (run?.hidden) continue;
      const a=mul(viewport,item.transform), p=[a[4],a[5]];
      if (!valid(p) || !inside(p,[0,0,width,height])) continue;
      const heightMm=Math.hypot(a[2],a[3]) || item.height/PT;
      if (heightMm>0) emit({type:"text",points:[p],text:item.str,height:heightMm,rotation:Math.atan2(a[1],a[0]),color:run?.ink || "#000000"},"文字");
    }
    const count=doc.entities.length;
    const kind=images ? (count?"mixed":"scan") : (count?"vector":"empty");
    if (images) doc.warnings.push("此页包含位图。需复核扫描底图后才会合并识别图元。");
    if (controls) doc.warnings.push("除识别出的圆以外，曲线按纸面精度展开为多段线。");
    doc.layouts=[{name:"Model",count}];
    return {page:page.pageNumber,kind,images,width,height,doc};
  }

  // Only replay raster paint operations. Native PDF paths and text stay editable
  // in the original document, even when a scan and annotations overlap.
  // The bundled classic PDF.js build can return a blank image for CCITT G4.
  // Handle only an unambiguous page-owned image with a direct, raw G4 stream.
  // Keep the original PDF.js page transform, including crop and /Rotate.
  async function faxImage(bytes,page,op,ops,viewport,canvas) {
    const ids=[];
    ops.fnArray.forEach((v,i)=>{if (v===op.paintImageXObject) ids.push(i);});
    if (ids.length!==1 || !page.ref) return false;
    const [id,w,h]=ops.argsArray[ids[0]];
    if (page.objs.has(id) && page.objs.get(id)) return false;
    if (!(Number.isInteger(w) && Number.isInteger(h) && w>0 && h>0 && w*h<=25000000 && w<=32768 && h<=32768)) return false;
    const source=bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const raw=new TextDecoder("latin1").decode(source);
    function object(n,g) {
      const key=new RegExp("(?:^|[\\r\\n])"+Number(n)+" +"+Number(g)+" +obj\\b","g");
      const entry=key.exec(raw);if(!entry) return null;const start=key.lastIndex;
      const header=raw.slice(start,start+16384);
      const end=/endobj|stream(?:\r\n|\r|\n)/.exec(header);
      return end?{text:header.slice(0,end.index),at:start+end.index+end[0].length}:null;
    }
    const info=object(page.ref.num,page.ref.gen)?.text || "";
    const resources=info.match(/[/]Resources\s+(\d+)\s+(\d+)\s+R/);
    const res=resources?object(resources[1],resources[2])?.text:info;
    const dict=res?.match(/[/]XObject\s*<<([^<>]*)>>/)?.[1];
    const refs=[...(dict || "").matchAll(/[/][^/\s]+\s+(\d+)\s+(\d+)\s+R/g)];
    if(refs.length!==1) return false;
    const image=object(refs[0][1],refs[0][2]);if (!image) return false;
    const d=image.text;
    if (!/[/]Filter\s*(?:\[\s*[/]CCITTFaxDecode\s*\]|[/]CCITTFaxDecode\b)/.test(d) ||
        !/[/]K\s+-1\b/.test(d) || Number(d.match(/[/]Width\s+(\d+)/)?.[1])!==w ||
        Number(d.match(/[/]Height\s+(\d+)/)?.[1])!==h || /[/]EncodedByteAlign\s+true/.test(d)) return false;
    const len=d.match(/[/]Length\s+(\d+)(?:\s+(\d+)\s+R)?/);if(!len) return false;
    const length=len[2]?Number(object(len[1],len[2])?.text.trim()):Number(len[1]);
    if (!Number.isSafeInteger(length) || length<1 || image.at+length>source.byteLength) return false;
    if(!window.UTIF) await window.loadViewerFeature?.("tiff");
    if (!window.UTIF?.decode?._decodeG4) return false;
    const stride=Math.ceil(w/8), data=new Uint8Array(stride*h);
    try {window.UTIF.decode._decodeG4(source,image.at,length,data,0,w,1,h);} catch {return false;}
    const invert=/[/]BlackIs1\s+true/.test(d)!==/[/]Decode\s*\[\s*1\s+0\s*\]/.test(d);
    const ctx=canvas.getContext("2d");ctx.save();ctx.setTransform(...viewport.transform);
    const stack=[];let matrix=[1,0,0,1,0,0];
    for (let i=0;i<ids[0];i++) {
      const fn=ops.fnArray[i], args=ops.argsArray[i];
      if(fn===op.save) stack.push(matrix);
      if(fn===op.restore) matrix=stack.pop() || matrix;
      if(fn===op.transform) matrix=mul(matrix,args);
    }
    ctx.transform(...matrix);ctx.transform(1/w,0,0,-1/h,0,1);
    const stripe=document.createElement("canvas");stripe.width=w;stripe.height=Math.min(128,h);
    const draw=stripe.getContext("2d"), pixels=draw.createImageData(w,stripe.height), rgba=new Uint32Array(pixels.data.buffer);
    for(let top=0;top<h;top+=stripe.height) {
      const rows=Math.min(stripe.height,h-top);
      for (let y=0;y<rows;y++) for (let x=0;x<w;x++) {
        const black=!!(data[(top+y)*stride+(x>>3)]&(128>>(x%8)));
        rgba[y*w+x]=black!==invert?0xff000000:0xffffffff;
      }
      draw.putImageData(pixels,0,0);ctx.drawImage(stripe,0,0,w,rows,0,top,w,rows);
    }
    ctx.restore();return true;
  }
  async function rasterPage(bytes, number, maxEdge=2048) {
    if (!bytes?.byteLength || bytes.byteLength>MAX_BYTES) throw Error("请使用 64 MiB 以内的 PDF。");
    const lib=await loadPDF(), task=pdfTask(lib,bytes);
    try {
      const pdf=await task.promise, page=await pdf.getPage(number);
      const view=page.getViewport({scale:1});
      const scale=clamp(maxEdge,256,2600)/Math.max(view.width,view.height);
      const viewport=page.getViewport({scale}), canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(viewport.width));canvas.height=Math.max(1,Math.round(viewport.height));
      const mode=lib.AnnotationMode.DISABLE, ops=await page.getOperatorList({annotationMode:mode}), op=lib.OPS;
      const omit=new Set([op.showText,op.showSpacedText,op.nextLineShowText,op.nextLineSetSpacingShowText,op.shadingFill]);
      const operationsFilter=i=>{
        const fn=ops.fnArray[i];
        if (fn===op.constructPath) return ops.argsArray[i]?.[0]===op.endPath;
        return !omit.has(fn);
      };
      await page.render({canvas,canvasContext:canvas.getContext("2d"),viewport,annotationMode:mode,
        operationsFilter,background:"white"}).promise;
      const missing=ops.fnArray.some((fn,i)=>fn===op.paintImageXObject && page.objs.has(ops.argsArray[i][0]) && !page.objs.get(ops.argsArray[i][0]));
      if (missing && !await faxImage(bytes,page,op,ops,viewport,canvas)) throw Error("无法解码此页底图，请先转为 PNG 或 JPEG 再识别。");
      return {canvas,width:view.width/PT,height:view.height/PT};
    } finally { await task.destroy(); }
  }
  function pdfTask(lib,bytes) {
    return lib.getDocument({data:new Uint8Array(bytes).slice(),BinaryDataFactory:LocalData,
      disableWorkerRendering:true,useWorkerFetch:false,useWasm:false,isEvalSupported:false,
      disableFontFace:true,enableXfa:false,verbosity:0,maxImageSize:25000000});
  }
  // Returns a PDFDocumentProxy. The caller owns it and must await destroy().
  async function openPdf(bytes) {
    if (!bytes?.byteLength || bytes.byteLength>MAX_BYTES) throw Error("请使用不超过 64 MiB 的有效 PDF。");
    const task=pdfTask(await loadPDF(),bytes);
    try {
      const pdf=await task.promise;
      // PDF.js 6 moved disposal to the loading task. Keep the full native proxy.
      if (typeof pdf.destroy!=="function") Object.defineProperty(pdf,"destroy",{value:()=>task.destroy()});
      return pdf;
    } catch(error) {await task.destroy();throw error;}
  }
  async function importPdf(bytes, range="", progress=()=>{}) {
    if (!bytes?.byteLength || bytes.byteLength>MAX_BYTES) throw Error("请选择不超过 64 MB 的有效 PDF。");
    const lib=await loadPDF(), task=pdfTask(lib,bytes);
    try {
      const pdf=await task.promise, nums=pageRange(range,pdf.numPages), results=[];
      const budget={entities:0,points:0};
      for (const n of nums) {
        progress(n,pdf.numPages);await tick();
        const page=await pdf.getPage(n);
        try {results.push(await readPage(page,lib,budget));} finally {page.cleanup();}
      }
      return results;
    } catch(e) {
      if (e.name==="PasswordException") throw Error("PDF 已加密，请先提供解除密码保护的本地副本。");
      if (["InvalidPDFException","FormatError","UnknownErrorException"].includes(e.name)) throw Error("无法读取 PDF，请检查文件是否完整。");
      throw e;
    } finally { await task.destroy(); }
  }
  function combine(pages) {
    const doc=newDoc(), layers=new Set(doc.layers.map(l=>l.name));
    let offset=0;
    for (const page of pages) {
      if (!page.doc.entities.length) continue;
      for (const l of page.doc.layers) if (!layers.has(l.name)) {layers.add(l.name);doc.layers.push({...l});}
      for (const e of page.doc.entities) doc.entities.push({...e,points:e.points.map(([x,y])=>[x+offset,y])});
      for (const w of page.doc.warnings) if (!doc.warnings.includes(w)) doc.warnings.push(w);
      offset+=page.width+10;
    }
    doc.layouts=[{name:"Model",count:doc.entities.length}];
    if (!doc.entities.length) throw Error("没有可导出的图元。仅含扫描图的 PDF 需要先做图像识别。");
    return doc;
  }

  // All modals live on the studio stack so hardware Back and Close have the same result.
  const dialogs=[];
  const files=()=>window.KantuFiles;
  const UI=()=>window.KantuUI;
  const element=(tag,s="",css="")=>UI().el(tag,s,css);
  const button=(label,act,primary=false)=>UI().button(label,act,primary);
  const note=text=>element("p",text,"kp-hint");
  function sheet(title) {
    const pane=UI().sheet(title);
    pane.dialog.classList.add("kp-sheet");dialogs.push(pane);
    pane.dialog.addEventListener("close",()=>{
      const i=dialogs.indexOf(pane);if(i>=0)dialogs.splice(i,1);
    },{once:true});
    return pane;
  }
  function back() {
    const pane=[...dialogs].reverse().find(s=>s.dialog.open);
    if (!pane) return false;pane.close();return true;
  }
  function choose(box,title,options,value) {
    const label=element("label",title), select=element("select");
    for (const [key,text] of options) {const option=element("option",text);option.value=key;select.append(option);}
    select.value=value;label.append(select);box.append(label);return select;
  }
  async function loadCAD(file) {
    if (!file) return null;
    const input=await files().dxf(file);
    return input && {doc:window.KantuDxf.parse(input.bytes),name:file.name || input.name};
  }
  function showResults(pages,filename,bytes,active) {
    const pane=active || sheet("转换结果"), usable=pages.filter(p=>p.doc.entities.length);
    const pending=pages.filter(p=>p.images && !p.reviewed && !p.omit);
    const refresh=()=>showResults(pages,filename,bytes,pane);
    const scroll=pane.body.scrollTop;pane.body.replaceChildren();
    const labels={scan:"扫描或纯图片",mixed:"矢量与图片混合",vector:"矢量页",empty:"空白或无可用图元"};
    const count=usable.reduce((s,p)=>s+p.doc.entities.length,0);
    pane.body.append(element("strong",`${usable.length} / ${pages.length} 页可编辑 · ${count} 个图元`),
      note("按 PDF 纸面毫米导入。原模型比例需按已知尺寸校准，曲线可能转为多段线，复杂填充保留边界。"));
    if (pending.length) pane.body.append(note(`还有 ${pending.length} 页含位图。请逐页识别或明确跳过底图，再合并各页。原生文字和图形会保留。`));
    async function tracePage(p) {
      if (!window.KantuRaster) throw Error("未加载图片识别组件。");
      const layer=await rasterPage(bytes,p.page);
      if (!pane.dialog.open) return;
      p.originalDoc ||= p.doc;
      window.KantuRaster.review({...layer,name:filename,page:p.page,doc:p.originalDoc},result=>{
        Object.assign(p,result,{reviewed:true,omit:false});refresh();
      });
    }
    function actions(group,suffix) {
      const name=baseName(filename)+suffix+".dxf";
      const save=button("保存 DXF",async()=>{
        const doc=combine(group);
        const text=window.KantuDxf.write(doc);
        await files().save(name,text);
        if (doc.warnings.length) files().toast(doc.warnings[0]);
      });
      const edit=button("进入编辑",()=>{
        if (document.querySelector('[data-kantu-surface="drawing"]') && !window.confirm("当前编辑器将切换图纸。请先保存需要保留的修改，确定继续吗？")) return;
        const doc=combine(group);
        files().remember?.(null);window.KantuStudio.openDocument(doc,name);
      },true);
      return UI().bar(edit,save);
    }
    if (usable.length>1 && !pending.length) {
      pane.body.append(element("strong","合并可编辑页"),note("逐页向右排列，间隔 10 mm，页码保留在图层名中。"),actions(usable,"-合并"));
    }
    for (const p of pages) {
      const row=element("section","","kp-page");
      row.append(element("strong",`第 ${p.page} 页 · ${labels[p.kind]}`),note(`${p.width.toFixed(1)} × ${p.height.toFixed(1)} mm · ${p.doc.entities.length} 个图元`));
      if (p.images) {
        if (p.reviewed || p.omit) row.append(note(p.reviewed?"已确认，包含复核后的扫描图元。":"已跳过此页位图，原生矢量仍保留。"));
        const choices=UI().bar(button(p.reviewed?"重新识别位图":"识别扫描底图",()=>tracePage(p),!p.reviewed && !p.omit));
        if (!p.reviewed && !p.omit) choices.append(button(p.doc.entities.length?"仅保留矢量":"跳过本页",()=>{p.omit=true;refresh();}));
        row.append(choices);
      }
      if (p.doc.entities.length) {
        if (p.images && !p.reviewed && !p.omit) row.append(note("直接编辑或保存仅含原生矢量。"));
        row.append(actions([p],`-第${p.page}页`));
      }
      pane.body.append(row);
    }
    pane.body.scrollTop=scroll;
  }
  function pdfInput(file) {
    if (!file) return;
    const pane=sheet("PDF 转可编辑 DXF");
    pane.body.append(element("strong",file.name),note("文件只在本机解析。扫描底图可识别直线、轮廓、圆和圆弧，支持复核与校准。"));
    const range=UI().field(pane.body,"转换页码");
    range.placeholder="留空转全部，例如 1-3,5";
    const status=note("一次最多 60 页，文件上限 64 MB。");status.setAttribute("role","status");
    const go=button("开始转换",async()=>{
      status.textContent="正在加载本地解析器…";
      try {
        const pages=await importPdf(file.bytes,range.value.trim(),(n,total)=>{
          if (!pane.dialog.open) throw new DOMException("已取消","AbortError");
          status.textContent=`正在读取第 ${n} 页，共 ${total} 页`;
        });
        if (pane.dialog.open) {status.textContent=`已处理 ${pages.length} 页`;showResults(pages,file.name,file.bytes);}
      } catch(e) {status.textContent=e.message;throw e;}
    },true);
    pane.body.append(status,UI().bar(go));
  }
  function cropDialog(item,done) {
    const pane=sheet("框选打印窗口"), geo=item.full;
    const plan=layout({geometry:geo},{margin:5});
    const canvas=element("canvas","","kp-crop");canvas.setAttribute("aria-label","拖动框选打印区域");
    const wrap=element("div","","kp-preview");wrap.append(canvas);
    const grid=element("div","","kp-grid");
    const fields=["起点 X","起点 Y","终点 X","终点 Y"].map((s,i)=>UI().field(grid,s,String(+(item.window || geo.bounds)[i].toFixed(5)),"number"));
    const draw=()=>{
      preview(canvas,plan);
      if (fields.some(f=>f.value==="")) return;
      const [x,y,X,Y]=fields.map(f=>Number(f.value));
      const [a,b]=plan.map(x,y),[u,v]=plan.map(X,Y);
      const ctx=canvas.getContext("2d"), sx=canvas.width/plan.W, sy=canvas.height/plan.H;
      ctx.setTransform(sx,0,0,-sy,0,canvas.height);ctx.fillStyle="#2054ed24";ctx.strokeStyle="#2054ed";ctx.lineWidth=2/sx;
      ctx.fillRect(a,b,u-a,v-b);ctx.strokeRect(a,b,u-a,v-b);
    };
    for(const f of fields) {f.step="any";f.oninput=draw;}
    function point(e) {
      const r=canvas.getBoundingClientRect();
      return plan.unmap(clamp((e.clientX-r.left)/r.width,0,1)*plan.W,clamp((r.bottom-e.clientY)/r.height,0,1)*plan.H);
    }
    const setPair=(i,p)=>{fields[i].value=+p[0].toFixed(5);fields[i+1].value=+p[1].toFixed(5);};
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);setPair(0,point(e));setPair(2,point(e));draw();};
    canvas.onpointermove=e=>{if (canvas.hasPointerCapture(e.pointerId)) {setPair(2,point(e));draw();}};
    canvas.onpointerup=e=>{setPair(2,point(e));draw();};
    pane.body.append(note("拖动框选，或输入图纸坐标。窗口外不打印。"),wrap,grid,
      UI().bar(button("应用窗口",()=>{
        if (fields.some(f=>!f.value)) throw Error("请填写四个坐标。");
        item.window=normalize(fields.map(f=>Number(f.value)));item.geometry=item.full;item.mode="窗口";
        pane.close();done();
      },true)));draw();
  }
  function plotEditor(source) {
    if (!source) return;
    const pane=sheet("纸张与打印"), jobs=[];
    let index=0,busy=false;
    const grid=element("div","","kp-grid");
    const paper=choose(grid,"纸张",Object.keys(PAPERS).map(k=>[k,k]),"A4");
    const orientation=choose(grid,"方向",[["auto","自动"],["portrait","纵向"],["landscape","横向"]],"auto");
    const margin=UI().field(grid,"页边距（mm）","10","number");margin.min="0";margin.step="0.5";
    const ratio=UI().field(grid,"比例分母（0 适配）","0","number");ratio.min="0";ratio.step="any";
    const mode=choose(grid,"颜色",[["color","彩色"],["mono","黑白"]],"color");
    const annotations=choose(grid,"审阅批注",[["include","随图输出"],["exclude","不输出批注"]],"include");
    const controls=element("div","","kp-controls"), queue=element("div","","kp-queue");
    const previewBox=element("div","","kp-preview"), canvas=element("canvas");
    canvas.setAttribute("aria-label","当前图纸打印预览");previewBox.append(canvas);
    const summary=note(""), selected=element("strong"), alerts=note("");
    alerts.classList.add("kp-warn");alerts.setAttribute("role","status");
    const options=()=>({paper:paper.value,orientation:orientation.value,margin:margin.valueAsNumber,ratio:ratio.valueAsNumber,mono:mode.value==="mono",annotations:annotations.value==="include"});
    function showPlan() {
      const item=jobs[index];
      if (!item) return;
      try {
        const plan=layout(item,options());preview(canvas,plan);
        summary.textContent=`${item.mode} · ${plan.geo.marks.length} 个图元${plan.geo.images?` + ${plan.geo.images} 张底图`:""} · ${Math.round(plan.W/PT)} × ${Math.round(plan.H/PT)} mm · 1∶${+plan.ratio.toFixed(4)}`;
        const warnings=[];
        if (plan.cut) warnings.push("比例超出可打印范围，超出部分将裁掉。");
        const skipped=jobs.reduce((sum,j)=>sum+j.geometry.skipped,0);
        if (skipped) warnings.push(`有 ${skipped} 项图片或不支持的图元将跳过。`);
        if (!item.doc.unit) warnings.push("图纸无单位，按毫米处理。");
        alerts.textContent=warnings.join(" ");
        canvas.hidden=false;
      } catch(e) {summary.textContent="";alerts.textContent=e.message;canvas.hidden=true;}
    }
    function setup(item,space) {
      const subset=item.doc.entities.filter(e=>(e.layout||"Model")===space);
      const geometry=prepare(item.doc,subset,space);
      Object.assign(item,{space,full:geometry,geometry,mode:"整图",window:null});
    }
    function redraw() {
      const item=jobs[index];
      selected.textContent=`第 ${index+1} / ${jobs.length} 页 · ${item.name}`;
      controls.replaceChildren();queue.replaceChildren();
      if (item.spaces.length>1) {
        const space=choose(controls,"布局",item.spaces.map(n=>[n,n]),item.space);
        space.onchange=()=>{
          try {setup(item,space.value);redraw();} catch(e) {space.value=item.space;UI().report(e);}
        };
      }
      const whole=button("整图",()=>{item.geometry=item.full;item.window=null;item.mode="整图";redraw();});
      const crop=button("框选窗口",()=>cropDialog(item,redraw));
      const choices=[whole,crop];
      if (item.selection.length) choices.push(button(`已选 ${item.selection.length} 项`,()=>{
        item.geometry=prepare(item.doc,item.selection);item.window=null;item.mode="已选图元";redraw();
      }));
      choices.forEach((b,i)=>b.setAttribute("aria-pressed",String(["整图","窗口","已选图元"][i]===item.mode)));
      controls.append(UI().bar(...choices));
      if (jobs.length>1) jobs.forEach((job,i)=>{
        const row=element("div","","kp-job");
        const pick=button(`${i+1}. ${job.name} · ${job.mode}`,()=>{index=i;redraw();});
        pick.setAttribute("aria-pressed",String(index===i));row.append(pick);
        const up=button("上移",()=>{[jobs[i-1],jobs[i]]=[jobs[i],jobs[i-1]];index=i-1;redraw();});
        up.disabled=i===0;
        row.append(up,button("移除",()=>{jobs.splice(i,1);index=clamp(index-(i<index?1:0),0,jobs.length-1);redraw();}));
        queue.append(row);
      });
      showPlan();
    }
    function add({doc,name,selection=[],space,window:frame}) {
      if (jobs.length>=MAX_PAGES) throw Error(`一次最多 ${MAX_PAGES} 页。`);
      const spaces=[...new Set([...doc.entities,...(doc.embedded||[])].map(e=>e.layout || "Model"))];
      if (!spaces.length) throw Error("此文件中没有可打印的图元。");
      const item={doc,name,spaces,selection};
      setup(item,spaces.includes(space)?space:spaces.includes("Model")?"Model":spaces[0]);
      if (frame) {item.window=normalize(frame);item.mode="窗口";}
      index=jobs.push(item)-1;redraw();
    }
    async function output(print) {
      if (busy) return;
      const opts=options();
      if (jobs.some(j=>layout(j,opts).cut) && !window.confirm("部分页面在当前比例下会裁切，仍要继续吗？")) return;
      const name=baseName(jobs[0].name)+(jobs.length>1?`-合并${jobs.length}页`:"")+".pdf";
      busy=true;
      try {
        const bytes=await exportPdfReady(jobs,opts);
        if (print && typeof files().print==="function") {
          try {
            const ok=await files().print(name,bytes);
            if (ok===false) throw Error("未能打开系统打印界面。");
            files().toast("已打开系统打印界面，请在系统中确认打印。");
          } catch(e) {
            if (e.name!=="AbortError") {alerts.textContent="未能调用打印服务，请保存 PDF 后从系统文件中打印。";files().toast(alerts.textContent);}
          }
        } else {
          await files().save(name,bytes);
          if (print) files().toast("请从系统文件中打开保存的 PDF，选择打印。");
        }
      } finally { busy=false; }
    }
    const more=button("添加图纸",async()=>{
      const item=await loadCAD(await files().pick(["dxf","dwg"]));
      if (item && pane.dialog.open) add(item);
    });
    const duplicate=button("复制此页",()=>{
      if (jobs.length>=MAX_PAGES) throw Error(`一次最多 ${MAX_PAGES} 页。`);
      jobs.splice(index+1,0,{...jobs[index]});index++;redraw();
    });
    const actions=UI().bar(button("保存 PDF",()=>output(false),true),button(typeof files().print==="function"?"系统打印":"保存后打印",()=>output(true)));
    actions.classList.add("kp-actions");
    grid.oninput=showPlan;
    pane.body.append(selected,controls,previewBox,summary,alerts,grid,UI().bar(more,duplicate,button("导出图片",()=>imageDialog(jobs[index],options()))),queue,
      note("每张图纸占一页。复制此页后可分别框选图框。纸张和比例作用于所有页，白色线条在白纸上转黑。"),actions);
    try {for(const item of Array.isArray(source)?source:[source]) add(item);} catch(e) {pane.close();throw e;}
  }
  function open(doc,name) {
    const drawing=window.KantuDrawing;
    if (doc?.entities) {
      const live=drawing?.getDocument?.()===doc;
      const names=live?drawing.getVisibleLayers?.():null;
      if (names) {
        const visible=new Set(names);
        doc={...doc,layers:doc.layers.map(l=>({...l,visible:l.visible!==false && !l.frozen && visible.has(l.name)}))};
      }
      return plotEditor({doc,name:name||"图纸.dxf",selection:live?drawing.getSelection():[],space:live?drawing.getView?.()?.layout:null});
    }
    const pane=sheet("图纸转换与打印");
    const current=files().current?.();
    if (current && /[.](pdf|dxf|dwg|png|jpe?g|webp)$/i.test(current.name)) {
      pane.body.append(UI().row("使用当前文件",current.name,async()=>{
        const file=current.bytes?current:await files().readCurrent?.();
        if (!file) return;
        if (/[.](png|jpe?g|webp)$/i.test(file.name)) return window.KantuRaster.open(file);
        return /[.]pdf$/i.test(file.name)?pdfInput(file):plotEditor(await loadCAD(file));
      }));
    }
    pane.body.append(UI().row("CAD 出图与打印","选择 DXF 或 DWG，可框选窗口、按比例出图或合并多页 PDF",async()=>{
      const source=await loadCAD(await files().pick(["dxf","dwg"]));
      if (source) plotEditor(source);
    }),UI().row("PDF 转可编辑 DXF","提取矢量和文字，识别扫描底图",async()=>pdfInput(await files().pick(["pdf"]))),
      UI().row("图片转可编辑图纸","PNG、JPEG、WebP · 本机描图与比例校准",()=>window.KantuRaster.open()),
      note("转换在本机完成，图纸不会上传。"));
  }
  window.KantuPlot=Object.freeze({open,back,openSheets:plotEditor,exportPdf,exportPdfReady,exportImage,rasterPage,openPdf,importPdf,combine,pageRange,layout});
})();
