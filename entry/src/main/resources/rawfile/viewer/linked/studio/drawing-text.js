// SPDX-License-Identifier: GPL-3.0-or-later
// Local-only font previews and text selection. Never fetch a font referenced by a drawing.
(function(global) {
  "use strict";
  const U=global.KantuUI, F=global.KantuFiles, sessions=new WeakMap();
  const MAX_BYTES=32*1024*1024, EPS=1e-8;
  let active=null, serial=0;
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const base=path=>String(path||"").split(/[\\/]/).at(-1).trim();
  const styleOf=e=>String(e.textStyle||"STANDARD").toUpperCase();
  const annotation=e=>!!(e.ktReviewId||e.measurementId||e.kantuDim||e.dimensionKind||e.reviewId||/^KT-(DIM-|审阅(?:-|$))/.test(e.layer));
  function checksum(view,at,size) {
    let sum=0;
    for(let i=0;i<size;i+=4)sum=(sum+view.getUint32(at+i))>>>0;
    return sum;
  }
  function fontFile(input) {
    check(input instanceof Uint8Array && input.length>=12 && input.length<=MAX_BYTES,"字体文件长度无效，单文件上限为 32 MiB");
    const src=new DataView(input.buffer,input.byteOffset,input.byteLength);
    const ensure=(pos,len)=>check(pos>=0 && len>=0 && pos+len<=src.byteLength,"字体表越界或文件不完整");
    const collection=src.getUint32(0)===0x74746366;
    const count=collection?src.getUint32(8):1;
    check(count>=1 && count<=128,"字体集合的字面数量无效");
    if(collection)ensure(12,4*count);
    function directory(index) {
      check(Number.isInteger(index)&&index>=0&&index<count,"请指定有效字面");
      const offset=collection?src.getUint32(12+4*index):0;ensure(offset,12);
      const tag=src.getUint32(offset), n=src.getUint16(offset+4);
      check([0x00010000,0x4f54544f,0x74727565].includes(tag),"仅支持浏览器可解码的 TTF、OTF 或 TTC 字面");
      check(n>0 && n<=256,"字体表数量无效");ensure(offset,12+n*16);
      const tables=[],used=new Set();
      let size=12+n*16;
      for(let i=0;i<n;i++) {
        const dir=offset+12+16*i,id=src.getUint32(dir),at=src.getUint32(dir+8),len=src.getUint32(dir+12);
        ensure(at,len);check(!used.has(id),"字体包含重复表");used.add(id);
        tables.push({id,at,len,target:size});size+=Math.ceil(len/4)*4;
        check(size<=MAX_BYTES,"拆分后的字体过大");
      }
      const head=tables.find(t=>t.id===0x68656164);
      check(head?.len>=54 && used.has(0x636d6170) && used.has(0x6e616d65),"缺少必要的字体表");
      return {offset,n,tag,tables,head,size};
    }
    function name(i) {
      const item=directory(i).tables.find(t=>t.id===0x6e616d65), pos=item.at;
      if(item.len<6)return "";
      const num=src.getUint16(pos+2), begin=src.getUint16(pos+4);
      if(num>1024 || 6+num*12>item.len)return "";
      let result="", rank=0;
      for(let j=0;j<num;j++){
        const at=pos+6+j*12,platform=src.getUint16(at), id=src.getUint16(at+6);
        const len=src.getUint16(at+8), off=begin+src.getUint16(at+10);
        if(![0,3].includes(platform)||![1,4,16].includes(id)||off+len>item.len||len>512||len%2)continue;
        const weight=(id===4?8:id===16?4:2)+(src.getUint16(at+4)===2052?1:0);
        if(weight<=rank)continue;
        let text="";for(let k=0;k<len;k+=2)text+=String.fromCharCode(src.getUint16(pos+off+k));
        if(text.trim()){result=text.trim();rank=weight;}
      }
      return result;
    }
    function extract(i) {
      const {offset,n,head,tables,size}=directory(i);
      if(!collection)return input.slice();
      // TTC table offsets are absolute in the collection. Rebase and checksum a standalone sfnt.
      const result=new Uint8Array(size), dest=new DataView(result.buffer);
      result.set(input.subarray(offset,offset+12+n*16));
      for(const [idx,t] of tables.entries()){
        result.set(input.subarray(t.at,t.at+t.len),t.target);
        if(t===head)dest.setUint32(t.target+8,0);
        const entry=12+idx*16;
        dest.setUint32(entry+8,t.target);dest.setUint32(entry+4,checksum(dest,t.target,t.len));
      }
      dest.setUint32(head.target+8,(0xb1b0afba-checksum(dest,0,size))>>>0);
      return result;
    }
    return {collection,count,name,extract};
  }

  function fontReport(doc,available=()=>false) {
    const styles=new Map((doc.textStyles||[]).map(t=>[String(t.name).toUpperCase(),t]));
    const used=new Map();
    for(const e of doc.entities)if(e.type==="text")used.set(styleOf(e),(used.get(styleOf(e))||0)+1);
    if(!used.size)used.set("STANDARD",0);
    return [...used].map(([style,count])=>{
      const info=styles.get(style), filename=base(info?.font), bigFont=base(info?.bigFont);
      const family=filename.replace(/\.(ttf|ttc|otf)$/i,"");
      const unsupported=/\.(shx|shp|sht)$/i.test(filename);
      const generic=!filename || /^(txt|simplex|standard)$/i.test(filename);
      const matched=!generic && !unsupported && available(family);
      const hint=!info && style!=="STANDARD"?"缺少文字样式":unsupported?"形字体需替代":generic?"系统默认":matched?"已匹配本机字体":"未匹配到本机字体";
      return {style,count,filename,bigFont,family:matched?family:"",hint,missing:!matched && !generic || !info&&style!=="STANDARD" || !!bigFont};
    });
  }
  function usedLayers(doc) {
    const names=new Set(["0","DEFPOINTS"]);
    for(const key of ["entities","inserts","hatches","embedded","unread","proxies","xrefs","viewports"]) {
      for(const item of doc[key]||[])if(item.layer)names.add(item.layer);
    }
    for(const block of Object.values(doc.blocks||{}))for(const e of block.entities||[])if(e.layer)names.add(e.layer);
    return names;
  }
  function emptyLayers(doc,initial) {
    const used=usedLayers(doc);
    return doc.layers.filter(l=>l.userCreated && !l.locked && !used.has(l.name) && !initial.has(l.name) && !/^KT-|^DEFPOINTS$/i.test(l.name));
  }
  function restore(doc,initial) {
    return {...doc,layers:doc.layers.map(layer=>{
      const original=initial.get(layer.originalName||layer.name);if(!original)return layer;
      const updated={...layer};
      for(const key of ["visible","frozen","locked","color","lineType","lineTypeEnabled"]) {
        if(Object.hasOwn(original,key))updated[key]=original[key];else delete updated[key];
      }
      return updated;
    })};
  }

  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function onEdge(p,a,b) {
    const tol=EPS*Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1]));
    return Math.abs(cross(a,b,p))<=tol && p[0]>=Math.min(a[0],b[0])-EPS && p[0]<=Math.max(a[0],b[0])+EPS &&
      p[1]>=Math.min(a[1],b[1])-EPS && p[1]<=Math.max(a[1],b[1])+EPS;
  }
  function inside(point,poly) {
    const [x,y]=point;let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
      const a=poly[i],b=poly[j];
      if(onEdge(point,a,b))return true;
      if((a[1]>y)!==(b[1]>y) && x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))hit=!hit;
    }
    return hit;
  }
  function intersects(a,b,c,d,strict=false) {
    if(!strict && (onEdge(a,c,d)||onEdge(b,c,d)||onEdge(c,a,b)||onEdge(d,a,b)))return true;
    return cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0;
  }
  function polygon(points) {
    check(Array.isArray(points) && points.length>=3 && points.length<=512 &&
      points.every(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])),"请指定 3 到 512 个有效顶点");
    let area=0;
    for(let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length];
      check(a[0]!==b[0] || a[1]!==b[1],"选区顶点重复");area+=cross(points[0],a,b);
      for(let j=i+2;j<points.length;j++) {
        if(i===0&&j===points.length-1)continue;
        check(!intersects(a,b,points[j],points[(j+1)%points.length]),"选区边界交叉，请退回重选");
      }
    }
    check(Math.abs(area)>1e-14,"选区面积过小");return points;
  }
  function textBox(e,width) {
    const [x,y]=e.points[0], h=e.height || 2.5, a=e.rotation||0, c=Math.cos(a),s=Math.sin(a);
    const lines=String(e.text||"").split("\n"), base=-(lines.length-1)*h*1.25;
    const w=width??lines.reduce((n,str)=>Math.max(n,str.length),1)*h*.62;
    return [[0,base],[w,base],[w,h],[0,h]].map(([u,v])=>[x+u*c-v*s,y+u*s+v*c]);
  }
  function selectText(doc,layout,points,{mode="anchor",visible,box=textBox,query=""}={}) {
    const region=polygon(points), layers=new Map(doc.layers.map(l=>[l.name,l]));
    const needle=query.trim().toLocaleLowerCase();
    return doc.entities.filter(e=>{
      if(e.type!=="text" || e.hidden || e.visible===false || (e.layout||"Model")!==layout || !e.text)return false;
      const l=layers.get(e.layer);
      if(l?.frozen || (visible?!visible(e.layer):l?.visible===false))return false;
      if(needle && !e.text.toLocaleLowerCase().includes(needle))return false;
      if(mode==="anchor")return inside(e.points[0],region);
      const corners=box(e), contained=corners.map(q=>inside(q,region));
      const edgesIntersect=strict=>corners.some((a,i)=>region.some((b,j)=>
        intersects(a,corners[(i+1)%corners.length],b,region[(j+1)%region.length],strict)));
      if(mode==="inside")return contained.every(Boolean) && !edgesIntersect(true);
      return contained.some(Boolean)||region.some(q=>inside(q,corners))||edgesIntersect(false);
    }).sort((a,b)=>b.points[0][1]-a.points[0][1] || a.points[0][0]-b.points[0][0]);
  }

  function choice(parent,title,rows,initial) {
    const label=U.el("label",title),select=U.el("select");
    for(const [key,name] of rows)select.append(new Option(name,key));
    if(initial!=null)select.value=initial;label.append(select);parent.append(label);return select;
  }
  function connect(host) {
    const {root,canvas,getDocument,getView,screen,world,shown,notify}=host;
    const board=canvas.parentElement;
    let state=sessions.get(root);
    if(!state) {
      state={initial:new Map(getDocument().layers.map(l=>[l.name,{...l}])),current:host.current(),
        gray:false,fonts:new Map(),mapping:new Map(),diagnosed:false};
      sessions.set(root,state);
    }
    const detector=document.createElement("canvas").getContext("2d"), coverage=new Map();
    for(const item of state.fonts.values())document.fonts?.add(item.face);
    function widthOf(str,family) {detector.font="32px "+family;return detector.measureText(str).width;}
    function testFamily(name) {
      if(!coverage.has(name)) {
        const sample="Aa0123jWm! 图纸尺寸", family=JSON.stringify(name);
        const mono=widthOf(sample,family+",monospace"),serif=widthOf(sample,family+",serif");
        coverage.set(name,Math.abs(mono-serif)<.001 && (mono!==widthOf(sample,"monospace") || serif!==widthOf(sample,"serif")));
      }
      return coverage.get(name);
    }
    let styles, resolved=new Map();
    function resolve() {
      const doc=getDocument();
      if(styles!==doc.textStyles) {
        styles=doc.textStyles;resolved=new Map(fontReport(doc,testFamily).map(r=>[r.style,r.family]));
      }
    }
    function family(e) {
      resolve();const style=styleOf(e), replacement=state.fonts.get(state.mapping.get(style));
      const stack=replacement?.family || resolved.get(style);
      return stack?JSON.stringify(stack)+", sans-serif":"sans-serif";
    }
    function box(e) {
      const stack=family(e), h=e.height||2.5;
      const width=String(e.text||"").split("\n").reduce((n,line)=>Math.max(n,widthOf(line,stack)),1);
      return textBox(e,width*h/32);
    }
    function diagnose() {
      if(state.diagnosed)return;state.diagnosed=true;
      const missing=fontReport(getDocument(),testFamily).filter(r=>r.missing && r.count>0);
      if(missing.length)notify(`${missing.length} 种文字样式可能缺字，可在“标注显示与文字提取”中替代`);
    }

    function ensureActive(doc) {check(active?.root===root && getDocument()===doc,"图纸已切换，请重新打开工具");}
    function fontPanel() {
      const doc=getDocument(), {body}=U.sheet("字体诊断与本机替代");
      const report=fontReport(doc,testFamily);
      body.append(U.el("p","按文字样式和浏览器的字体度量检查，文件名未必等于字体家族名。未匹配不代表设备一定没有该字体。"));
      const styles=choice(body,"替代哪种文字样式",report.map(r=>[r.style,`${r.style} · ${r.count} 段文字`]));
      const detail=U.el("p","","kdt-info");body.append(detail);
      const picker=choice(body,"本图字体库",[["","恢复原显示"]]);
      const sample=U.el("p","Aa 123 机械装配图","kdt-font-sample");body.append(sample);
      function update() {
        const r=report.find(t=>t.style===styles.value), applied=state.fonts.get(state.mapping.get(r.style));
        const big=r.bigFont?` · 大字体 ${r.bigFont} 需检查`:"";
        detail.textContent=`${r.filename||"未指明字库"}${big} · ${r.hint} · ${applied?"替代为 "+applied.label:"未替代"}`;
        picker.replaceChildren(new Option("恢复原显示",""));
        for(const [key,entry] of state.fonts)picker.append(new Option(entry.label,key));
        picker.value=state.mapping.get(r.style)||"";
        const first=doc.entities.find(e=>e.type==="text" && styleOf(e)===r.style);
        sample.textContent=String(first?.text||"Aa 123 机械装配图").slice(0,100);
        sample.style.fontFamily=family({textStyle:r.style});
      }
      function apply(value) {
        ensureActive(doc);
        if(value)state.mapping.set(styles.value,value);else state.mapping.delete(styles.value);
        update();host.regenerate();
      }
      async function install(file,font,i) {
        ensureActive(doc);check(global.FontFace && document.fonts,"此浏览器不支持本机字体加载");
        check(state.fonts.size<16,"本图已加载 16 个字面，请先卸载不使用的字体");
        const key="KantuDrawingFont"+(++serial),label=font.name(i)||`${base(file.name)} · ${i+1}`;
        let face;
        try {face=await new FontFace(key,font.extract(i)).load();}
        catch {throw Error("浏览器无法解码该字面，保留原字体。请检查文件格式和完整性");}
        ensureActive(doc);document.fonts.add(face);
        state.fonts.set(key,{face,family:key,label});apply(key);
      }
      async function load() {
        const file=await F.pick(["ttf","otf","ttc"]);if(!file)return;ensureActive(doc);
        check(/\.(?:ttf|otf|ttc)$/i.test(file.name),"仅可选择 TTF、OTF 或 TTC 字体文件");
        const font=fontFile(file.bytes);
        if(font.count===1){await install(file,font,0);return;}
        const panel=U.sheet("选择集合字面");
        for(let i=0;i<font.count;i++)panel.body.append(U.row(font.name(i)||`字面 ${i+1}`,`第 ${i+1} 个字面`,async()=>{
          await install(file,font,i);panel.close();
        }));
      }
      styles.onchange=update;picker.onchange=()=>{
        const item=state.fonts.get(picker.value);sample.style.fontFamily=item?item.family:"sans-serif";
      };
      body.append(U.bar(U.button("选择字体文件",load,true),U.button("应用所选字体",()=>apply(picker.value)),U.button("卸载所选字体",()=>{
        ensureActive(doc);const key=picker.value,item=state.fonts.get(key);check(item,"请先选择已加载的字体");
        document.fonts.delete(item.face); state.fonts.delete(key);
        for(const [style,id] of state.mapping)if(id===key)state.mapping.delete(style);
        update();host.regenerate();
      })),U.el("p","请使用获准使用的 TTF、OTF 或 TTC 文件。仅在当前图纸会话中替代，不上传、不嵌入 DXF。SHX 等形字体不能直接加载。"));
      const list=U.el("div","","kdt-list");
      for(const r of report)list.append(U.row(r.style,`${r.filename||"默认字体"} · ${r.hint} · ${r.count} 段`,()=>{styles.value=r.style;update();}));
      body.append(list);update();
    }
    function layerPanel() {
      const doc=getDocument(), {body}=U.sheet("冻结和整理图层");
      const layer=choice(body,"目标图层",doc.layers.map(l=>[l.name,l.name]),host.current());
      const info=U.el("output","","kdt-info"), freeze=U.button("冻结",()=>{
        ensureActive(doc);const layers=doc.layers.map(l=>l.name===layer.value?{...l,frozen:!l.frozen}:l);
        host.changeLayers({...doc,layers});U.closeAll();notify("已更新冻结状态，可撤销");
      });
      function view() {
        const row=doc.layers.find(l=>l.name===layer.value);
        info.textContent=[row.visible===false?"隐藏":"显示",row.locked?"锁定":"未锁定",row.frozen?"冻结":"未冻结",row.color||"随层颜色"].join(" · ");
        freeze.textContent=row.frozen?"解冻图层":"冻结图层";
      }
      layer.onchange=view; view();
      body.append(info,U.bar(freeze,U.button("恢复初始图层",()=>{
        ensureActive(doc);host.restoreLayers(restore(doc,state.initial),state.current);U.closeAll();notify("已恢复打开图纸时的图层属性，可撤销");
      })),U.el("p","冻结层不绘制、不可拾取。恢复操作重置已有层的显示、冻结、锁定、颜色与线型，并退出隔离。保留新增图层和图元。"));
      const empty=emptyLayers(doc,state.initial);
      body.append(U.el("strong","未使用的自建空层"),U.el("p",empty.map(l=>l.name).join("、") || "没有可清理的空层"));
      const clean=U.button("清理自建空层",()=>{
        ensureActive(doc);
        const remove=new Set(emptyLayers(doc,state.initial));check(remove.size>0,"没有可清理的空层");
        host.changeLayers({...doc,layers:doc.layers.filter(l=>!remove.has(l))});
        U.closeAll();notify(`已清理 ${remove.size} 个空层，可撤销`);
      });clean.disabled=!empty.length;body.append(clean);
    }
    function results(region,mode) {
      const doc=getDocument(),layout=getView().layout, {body}=U.sheet("区域文字结果");
      const selected=selectText(doc,layout,region,{mode,visible:shown,box});
      const query=U.field(body,"在结果中查找"),count=U.el("output","","kdt-info");body.append(count);
      const output=U.field(body,"提取文字","","textarea");output.readOnly=true;output.rows=5;
      const list=U.el("div","","kdt-list");let rows=[];
      function location(items) {
        ensureActive(doc);check(items.length,"没有符合条件的文字");U.closeAll();host.focus(items);
      }
      const locate=U.button("定位全部",()=>location(rows));
      const save=U.button("导出文本",async()=>{
        ensureActive(doc);check(rows.length,"没有符合条件的文字");
        const name=(global.KantuStudio.documentName||"图纸").replace(/[.][^.]+$/,"");
        await F.save(name+"-区域文字.txt",output.value);
      },true);
      body.append(U.bar(locate,save),list);
      function update() {
        const input=query.value.trim().toLocaleLowerCase();
        rows=selected.filter(e=>e.text.toLocaleLowerCase().includes(input));
        count.textContent=`命中 ${rows.length} 段 · 选区可见文字 ${selected.length} 段`;
        output.value=rows.map(e=>e.text).join("\n");locate.disabled=save.disabled=!rows.length;list.replaceChildren();
        for(const e of rows.slice(0,80))list.append(U.row(e.text,e.layer,()=>location([e])));
        if(rows.length>80)list.append(U.el("p","仅列前 80 项。导出和定位使用全部命中。"));
      }
      query.oninput=update;update();
    }

    let region=null;
    function cancel() {
      if(!region)return false;
      document.removeEventListener("keydown",region.key,true);region.overlay.remove();region.bar.remove();
      root.removeAttribute("data-kdt-active");region=null;return true;
    }
    function select(kind,mode) {
      U.closeAll();host.reset();cancel();
      const overlay=U.el("canvas","","kdt-region"),bar=U.el("div","","kdt-toolbar"),tip=U.el("span");
      overlay.setAttribute("aria-label","文字区域画布");root.dataset.kdtActive="true";
      const doc=getDocument(), points=[];let start=null,pointer;
      const local=ev=>{const bounds=overlay.getBoundingClientRect();return [ev.clientX-bounds.left,ev.clientY-bounds.top];};
      function rect(a,b){return [a,[b[0],a[1]],b,[a[0],b[1]]];}
      function draw(preview) {
        overlay.width=canvas.width;overlay.height=canvas.height;
        const ctx=overlay.getContext("2d"),vertices=points.map(screen);
        ctx.scale(canvas.width/canvas.clientWidth,canvas.height/canvas.clientHeight);
        if(preview)vertices.push(preview);
        const path=kind==="rect" && vertices.length===2?rect(...vertices):vertices;
        ctx.strokeStyle="#2463ea";ctx.fillStyle="rgba(52,110,244,.16)";ctx.lineWidth=2;ctx.beginPath();
        for(const q of path)ctx.lineTo(...q);
        if(path.length>=3){ctx.closePath();ctx.fill();}ctx.stroke();
        ctx.fillStyle="#2463ea";for(const [x,y] of path)ctx.fillRect(x-4,y-4,8,8);
        tip.textContent=kind==="rect"?"拖出矩形或点两个对角":`逐点圈选文字 · ${points.length} 点`;
      }
      function finish() {
        ensureActive(doc);
        const bounds=kind==="rect" && points.length===2?rect(...points):points;
        try {polygon(bounds);} catch(e){notify(e.message);return;}
        cancel();results(bounds,mode);
      }
      function toggle(){points.length=0;start=null;kind=kind==="rect"?"polygon":"rect";draw();}
      function key(ev) {
        if(ev.key==="Shift" && !ev.repeat) {ev.preventDefault();toggle();}
        if(ev.key==="Enter" && ev.target===document.body)finish();
      }
      region={overlay,bar,key};
      bar.append(tip,U.button("切换",toggle),U.button("退点",()=>{points.pop();draw();}),U.button("取消",cancel),U.button("完成",finish,true));
      board.append(overlay,bar);draw();document.addEventListener("keydown",key,true);
      overlay.addEventListener("pointerdown",ev=>{
        if(start || ev.button!==0)return;pointer=ev.pointerId;overlay.setPointerCapture(pointer);start=local(ev);
      });
      overlay.addEventListener("pointermove",ev=>{
        if(!start || pointer!==ev.pointerId)return;
        if(kind==="rect" && !points.length) {points.push(world(start));draw(local(ev));points.pop();}
        else draw(local(ev));
      });
      overlay.addEventListener("pointercancel",()=>{start=null;draw();});
      overlay.addEventListener("pointerup",ev=>{
        if(!start || pointer!==ev.pointerId)return;
        const p=local(ev), first=start;start=null;
        if(kind==="rect" && !points.length && Math.hypot(p[0]-first[0],p[1]-first[1])>8)points.push(world(first));
        if(points.length>=512){notify("已达 512 个顶点，请完成选区");return;}
        if(kind==="polygon" && points.length>=3) {
          const a=screen(points[0]);if(Math.hypot(a[0]-p[0],a[1]-p[1])<=8){finish();return;}
        }
        points.push(world(p));draw();
        if(kind==="rect" && points.length===2) {
          if(points[0][0]===points[1][0] || points[0][1]===points[1][1]){points.pop();draw();notify("请点选不同的对角");return;}
          finish();
        }
      });
    }
    function menu() {
      const {body}=U.sheet("标注显示与文字提取");
      body.append(U.row("字体诊断与本机替代","检查缺失字库，选择本机 TTF、OTF 或 TTC 字面",fontPanel),
        U.row(state.gray?"取消原图灰显":"原图灰显","灰显图纸底图，保留尺寸和批注颜色",()=>{state.gray=!state.gray;host.render();U.closeAll();}),
        U.row("冻结和整理图层","冻结与解冻、恢复初始层、清理自建空层",layerPanel),U.el("strong","按区域提取文字"));
      const match=choice(body,"命中条件",[["anchor","文字插入点在范围内"],["inside","整个字框在范围内"],["cross","与字框相交"]]);
      body.append(U.bar(U.button("矩形选字",()=>select("rect",match.value)),U.button("异形选字",()=>select("polygon",match.value),true)),
        U.el("p","逐点圈选，按 Shift 或点切换改变选区形状。只提取当前布局可见的文字对象。"));
    }
    function dispose() {
      cancel();for(const item of state.fonts.values())document.fonts?.delete(item.face);
      if(active?.root===root)active=null;
    }
    active={root,menu,family,box,cancel,dispose,diagnose,get gray(){return state.gray;},dimmed:e=>state.gray&&!annotation(e)};
    return active;
  }
  function menu() {check(active,"请先打开图纸");active.menu();}
  global.KantuDrawingText=Object.freeze({connect,fontFile,fontReport,emptyLayers,restore,inside,polygon,textBox,selectText,annotation,menu});
  global.KantuStudio?.register("drawing-text","标注显示与文字提取","字体、灰显、冻结、区域文字选择",menu,"more");
})(window);
