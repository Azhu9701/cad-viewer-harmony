// SPDX-License-Identifier: GPL-3.0-or-later
// Layout conversion and DXF compatibility tools. Uses the shared studio sheet styles.
(function (global) {
  "use strict";
  const D = global.KantuDxf;

  // Clip straight segments to the viewport rectangle in paper coordinates (Liang–Barsky).
  function clip(a,b,box) {
    const dx = b[0]-a[0], dy = b[1]-a[1];
    const p = [-dx,dx,-dy,dy], q = [a[0]-box[0],box[2]-a[0],a[1]-box[1],box[3]-a[1]];
    let lo = 0, hi = 1;
    for (let i = 0; i < 4; ++i) {
      if (!p[i]) { if (q[i] < 0) return null; continue; }
      if (p[i] < 0) lo = Math.max(lo,q[i]/p[i]);
      else hi = Math.min(hi,q[i]/p[i]);
      if (hi < lo) return null;
    }
    return [[a[0]+lo*dx,a[1]+lo*dy],[a[0]+hi*dx,a[1]+hi*dy]];
  }

  function toModel(doc,layout) {
    if (!layout || layout === "Model") throw new Error("请选择一个图纸布局。");
    const out = D.create(), messages = new Set();
    out.unit = doc.unit; out.layers = doc.layers.map(l => ({...l}));
    const off = new Set(out.layers.filter(l => l.visible === false).map(l => l.name));
    const emit = e => {
      if (out.entities.length >= 750000) throw new Error("投影超过 75 万个图元，请拆分布局。");
      const item = {...e,layout:"Model",id:"paper-" + out.entities.length};
      delete item.block; delete item.blockId; delete item.attributes; delete item.tag;
      out.entities.push(item);
    };
    for (const e of doc.entities) if (e.layout === layout) emit({...e,points:e.points.map(p => p.slice())});
    const views = (doc.viewports || []).filter(v => v.layout === layout && v.id !== 1 && v.status !== 0 && !(v.flags & 131072));
    if (views.length * doc.entities.length > 15000000) throw new Error("视口和模型图元过多，请分拆后转换。");
    for (const v of views) {
      if (!(v.width > 0 && v.height > 0 && v.viewHeight > 0) || v.oblique || v.flags & 65537) {
        messages.add("已跳过不完整、透视、斜视或非矩形视口。"); continue;
      }
      const k = v.height/v.viewHeight, a = v.twist, c = Math.cos(a), s = Math.sin(a);
      const [x,y] = v.center, box = [x-v.width/2,y-v.height/2,x+v.width/2,y+v.height/2];
      const inside = ([px,py]) => px >= box[0] && px <= box[2] && py >= box[1] && py <= box[3];
      function map(p) {
        const u = p[0]-v.target[0], w = p[1]-v.target[1];
        return [x + k*(u*c-w*s-v.viewCenter[0]), y + k*(u*s+w*c-v.viewCenter[1])];
      }
      for (const e of doc.entities) {
        if ((e.layout || "Model") !== "Model" || e.hidden || off.has(e.layer)) continue;
        const p = e.points.map(map);
        if (e.type === "text" || e.type === "point") {
          if (inside(p[0])) emit(e.type === "text" ? {...e,points:p,height:e.height*k,rotation:(e.rotation || 0)+a} : {...e,points:p});
          continue;
        }
        const path = D.sample(e).map(map);
        if (path.every(inside)) {
          const copy = {...e,points:p};
          if(e.vertices)copy.vertices=e.vertices.map(map);
          if(e.spline)copy.spline={...e.spline,controlPoints:e.spline.controlPoints.map(map)};
          if(e.constantWidth)copy.constantWidth=e.constantWidth*k;
          if(e.startWidths)copy.startWidths=e.startWidths.map(w=>w*k);
          if(e.endWidths)copy.endWidths=e.endWidths.map(w=>w*k);
          if (e.r) copy.r = e.r*k;
          if (e.type === "arc") { copy.start += a; copy.end += a; }
          emit(copy); continue;
        }
        for (let i = 1; i < path.length; ++i) {
          const points = clip(path[i-1],path[i],box);
          if (!points) continue;
          emit({type:"line",layer:e.layer,color:e.color,points});
          if (e.type !== "line") messages.add("跨视口边缘的曲线、填充和图片仅保留裁剪后的线段。");
        }
      }
    }
    if (views.length) messages.add("文字按锚点裁剪，未应用单个视口冻结图层或打印样式。");
    if (!out.entities.length) throw new Error("此布局没有可转换的图元，或只包含不支持的视口。");
    out.layouts = [{name:"Model",count:out.entities.length}];
    out.warnings = Array.from(messages);
    return out;
  }

  const releases=Object.freeze({dwg:["2000","AC1015"],"dwg-r14":["R14","AC1014"],"dwg-r13":["R13","AC1012"]});
  const signatures=new Set(["AC1006","AC1009","AC1012","AC1014","AC1015","AC1018","AC1021","AC1024","AC1027","AC1032"]);
  function dwgSignature(bytes) {
    if(!(bytes instanceof Uint8Array) || bytes.length<256)return "";
    const signature=String.fromCharCode(...bytes.subarray(0,6));
    return signatures.has(signature) && bytes.subarray(6,11).every(v=>v===0) ? signature : "";
  }
  async function openIncoming(file) {
    if(!file)return;
    const {name,bytes}=file, kkf=/\.kkf$/i.test(name);
    if(!dwgSignature(bytes))throw new Error(kkf?"这是未识别的 KKF 专有包，无法解包图纸和批注。请在原软件导出 DWG 或 DXF。":"文件未通过 DWG 完整签名检查，无法作为图纸打开。");
    const stem=name.replace(/\.(kkf|bin)$/i,""), copy=await files.dxf({name:stem+".dwg",bytes});
    if(!(copy?.bytes instanceof Uint8Array) || !copy.bytes.length)throw new Error("DWG 原生读取失败，未打开图纸。");
    const doc=D.parse(copy.bytes);
    if(!doc.entities.length && !doc.hatches.length && !doc.inserts.length && !doc.proxies.length)throw new Error("DWG 中没有可核对的图形内容。");
    studio.openDocument(doc,stem+".dxf");
    files.remember?.(file); files.toast("已按文件内容读取 DWG 副本，原文件未改动。");
    return doc;
  }

  global.KantuLayout=Object.freeze({toModel,dwgSignature,openIncoming,releases});
  const studio = global.KantuStudio, ui = global.KantuUI, files = global.KantuFiles;
  if (!studio || !ui) return;
  if(Array.isArray(studio.fileHandlers)) {
    studio.fileHandlers.unshift({matches:name=>/\.(kkf|bin)$/i.test(name),open:openIncoming});
    studio.register("drawing-signature","识别 KKF / BIN 来图","仅载入经本地解码核实的 DWG，不解包专有批注",async()=>openIncoming(await files.pick(["kkf","bin"])),"start");
  }
  const current = () => {
    const doc = global.KantuDrawing?.getDocument();
    if (!doc?.entities) throw new Error("请先打开二维图纸。");
    return doc;
  };
  const base = () => (studio.documentName || "图纸").replace(/\.(dxf|dwg)$/i,"");
  const safe = text => text.replace(/[\\/:*?"<>|]/g,"_");
  function picker(body,caption,items) {
    const label = ui.el("label",caption), select = ui.el("select");
    for (const [value,title] of items) {
      const opt = ui.el("option",title); opt.value = value; select.append(opt);
    }
    label.append(select); body.append(label); return select;
  }
  function layouts(doc) {
    return Array.from(new Set(["Model",...(doc.layouts || []).map(l=>l.name),...doc.entities.map(e=>e.layout || "Model")]));
  }
  function reportSheet(report,name) {
    const {body}=ui.sheet("转换损失清单");
    body.append(ui.el("p",`${report.format} ${report.version} · ${report.layout} · ${report.items.length} 项变化`));
    if(!report.items.length)body.append(ui.el("p","没有识别到结构变化。字体、显示效果仍需在目标软件中核对。"));
    body.append(ui.button("另存完整清单 JSON",()=>files.save(safe(name)+"-转换清单.json",JSON.stringify(report,null,2)),true));
    for(const entry of report.items.slice(0,80)) {
      const row=ui.el("p");
      row.append(ui.el("strong",`${entry.action} · ${entry.type} ${entry.handle || entry.id}`),ui.el("br"),
        ui.el("span",`${entry.layout} / ${entry.layer} · ${entry.reason}`)); body.append(row);
    }
    if(report.items.length>80)body.append(ui.el("p","这里只显示前 80 项，下载的清单包含全部记录。"));
  }
  function saveAs(defaultKind="original",ordinary=false) {
    const doc=current(),{body}=ui.sheet(ordinary?"普通图元副本":"DXF / DWG 另存");
    const version=picker(body,"目标格式",[...(!ordinary?[["original","DXF 保持原格式 · "+(doc.version||"当前图纸")]]:[]),
      ["dwg","DWG 2000 · 兼容副本"],["dwg-r14","DWG R14"],["dwg-r13","DWG R13"],
      ...["2018","2013","2010","2007","2004","2000","R12"].map(key=>[key,"DXF "+key])]);
    version.value=typeof defaultKind==="string"?defaultKind:"original";
    const layout=picker(body,"图纸范围",[["","全部空间"],...layouts(doc).map(n=>[n,n==="Model"?"模型空间":n])]);
    const note=ui.el("p"),status=ui.el("p"); status.setAttribute("role","status");
    let plan=null;
    const save=ui.button("另存 DXF 副本",async()=>{
      if(!plan)throw new Error("请先核对图纸范围和转换提示。");
      const release=releases[version.value], name=safe(base()+"-"+(layout.value || "全部")+"-"+
        (ordinary?"普通图元-":"")+(release?(release[0]==="2000"?"R2000":release[0])+"-副本":version.value==="original"?"副本":version.value));
      version.disabled=layout.disabled=true;
      try {
        const input=D.encode(plan.drawing,plan.options);
        if(!release) {
          const result=D.parse(input);
          if(plan.report.output && !result.entities.length && !result.hatches.length)throw new Error("DXF 回读没有图形，未保存。");
          plan.report.reloaded={entities:result.entities.length,hatches:result.hatches.length,layers:result.layers.length};
          await files.save(name+".dxf",input); status.textContent=`回读 ${result.entities.length} 个图元、${result.hatches.length} 个填充。`;return;
        }
        if(typeof files.dwg!=="function")throw new Error("DWG 另存需要鸿蒙端的本地转换器。");
        status.textContent="正在本地生成 DWG 并回读校验…";
        const bytes=await files.dwg(input,release[0]);
        if(dwgSignature(bytes)!==release[1])throw new Error("未收到有效的 "+release[0]+" DWG，未保存文件。");
        plan.report.reloaded={signature:release[1],bytes:bytes.length,verified:"原生逐图元校验通过"};
        await files.save(name+".dwg",bytes); status.textContent="DWG 副本已交给系统保存。";
      } catch(error) {
        status.textContent=error?.name==="AbortError"?"已取消保存。":"未保存文件，请查看转换清单或改用 DXF 原格式。";throw error;
      } finally {version.disabled=layout.disabled=false;}
    },true);
    const details=ui.button("查看转换损失清单",()=>reportSheet(plan.report,base()));
    function refresh() {
      const kind=version.value, release=releases[kind];
      layout.options[0].disabled=!!release; if(release && !layout.value)layout.value="Model";
      save.disabled=details.disabled=false;status.textContent="";plan=null;
      save.textContent=release?"另存 DWG 副本":"另存 DXF 副本";
      try {
        const paper=release && layout.value!=="Model", selected=paper?toModel(doc,layout.value):doc;
        plan=D.exportPlan(selected,{version:release?.[0] || kind,format:release?"dwg":"dxf",layout:paper?"Model":layout.value,flatten:ordinary});
        const {report}=plan;
        if(paper){
          report.layout=layout.value;
          for(const message of selected.warnings)report.items.push({type:"VIEWPORT",id:"",layout:layout.value,layer:"0",action:"投影",reason:message});
          if(selected.warnings.length)report.counts["投影"]=(report.counts["投影"]||0)+selected.warnings.length;
        }
        const summary=Object.entries(report.counts).map(([action,n])=>action+" "+n+" 项").join("，");
        const skipped=Object.entries(doc.unsupported || {}).map(([type,n])=>type+" × "+n);
        const omitted=report.items.filter(i=>i.action==="省略" && (i.type==="image" || i.type==="IMAGE")).length;
        if(omitted)skipped.push("图片或不支持的图元 × "+omitted);
        note.textContent=(release?`DWG ${release[0]} 兼容副本仅写入一个空间。块、标注和代理图形按基础图元保存，颜色转为索引色。`:
          !plan.options.version?"保持原格式及未修改记录。":"按目标版本重建副本，专有对象和扩展数据可能丢失。")+
          (ordinary?"可见图形展开不等于完整天正 T3 转换。":"")+` 范围内 ${report.output} 个基础图元。`+
          (summary?summary+"。":"")+(skipped.length?"需核对 "+skipped.join("、")+"。":"");
        if(release && !report.output){save.disabled=true;status.textContent="所选空间没有可导出的基础图元。";}
      } catch(error){save.disabled=details.disabled=true;status.textContent=error.message;}
    }
    layout.onchange=version.onchange=refresh;
    body.append(note,status,save,details);refresh();
  }
  function convert() {
    const doc = current(), {body} = ui.sheet("布局转模型");
    const names = layouts(doc).filter(n => n !== "Model");
    if (!names.length) { body.append(ui.el("p","当前图纸只有模型空间。")); return; }
    const select = picker(body,"图纸布局",names.map(n => [n,n]));
    const note = ui.el("p"), actions = ui.el("div");
    body.append(ui.el("p","保留纸面坐标，将正投影矩形视口内的模型按比例投到纸面。原图不变，图块和标注转为基础图元。"),note,actions);
    function preview() {
      actions.replaceChildren();
      try {
        const model = toModel(doc,select.value), name = safe(base()+"-"+select.value+"-模型")+".dxf";
        note.textContent = "可转换 " + model.entities.length + " 个图元。" + model.warnings.join(" ");
        actions.append(ui.bar(ui.button("另存为 DXF",()=>files.save(name,D.encode(model)),true),
          ui.button("打开转换副本",()=>studio.openDocument(model,name))));
      } catch (error) { note.textContent = error.message; }
    }
    select.onchange = preview; preview();
  }
  function references() {
    const doc=current(), {body}=ui.sheet("外部参照");
    const list=doc.xrefs || [], images=doc.entities.filter(e=>e.type==="image"), cached=list.filter(r=>r.cached);
    const replace=next=>{
      if(current()!==doc)throw new Error("图纸已变化，请重新打开外部参照。");
      global.KantuDrawing.replaceDocument(next); ui.closeAll();
      files.toast("编辑副本已更新，可撤销。请用 DXF 保持原格式另存。");
    };
    body.append(ui.el("p",`${list.length} 个外部图纸参照，${cached.length} 个含本地图形，${images.length} 张外链图片。不会自动访问路径。`));
    if(cached.length)body.append(ui.button("绑定所有已加载参照",()=>{
      const pane=ui.sheet("确认绑定已加载参照");
      pane.body.append(ui.el("p",`将 ${cached.length} 个已有图形的参照转为内嵌块，保留原有块内容。未加载的 ${list.length-cached.length} 个参照不动。`),
        ui.button("绑定到编辑副本",()=>replace(D.bindCached(doc)),true));
    }));
    for(const ref of list) body.append(ui.row(`${ref.name} · ${ref.overlay?"覆盖":"附着"} · ${ref.cached?"已加载":"未加载"}`,ref.path||"未记录路径",()=>{
      const pane=ui.sheet(ref.name),path=ui.field(pane.body,"参照文件路径",ref.path);
      async function pick(bind) {
        const file=await files.pick(["dwg","dxf"]); if(!file)return;
        const source=D.parse((await files.dxf(file)).bytes), confirm=ui.sheet(bind?"绑定外部参照":"重连外部参照");
        const model=source.entities.filter(e=>(e.layout || "Model")==="Model");
        confirm.body.append(ui.el("p",`${file.name} · 可导入 ${model.length} 个模型空间图元。沿用宿主文件的插入位置、缩放及同名图层。嵌套块、属性和尺寸按可读基础图元写入。`));
        if(source.unit && doc.unit && source.unit!==doc.unit)confirm.body.append(ui.el("p",`单位不同，参照为 ${source.unit}，宿主为 ${doc.unit}，不自动变换单位。`));
        if(source.hatches.length || source.xrefs.length || source.warnings.length)confirm.body.append(ui.el("p",`不载入 ${source.hatches.length} 个填充及 ${source.xrefs.length} 项嵌套外链关系。`+source.warnings.join(" ")));
        const link=bind?null:ui.field(confirm.body,"写回参照路径",file.name);
        const apply=ui.button(bind?"绑定到编辑副本":"重连并保留外链",()=>{
          replace(bind?D.reference(doc,ref.name,source):D.reconnect(doc,ref.name,source,link.value));
        },true);apply.disabled=!model.length;confirm.body.append(apply);
      }
      pane.body.append(ui.el("p","更新路径只改引用地址。重连会刷新块内容并保留文件引用。绑定会解除外链，保留本地图形。"),
        ui.bar(ui.button("更新路径",()=>replace(D.reference(doc,ref.name,path.value))),
          ui.button("选择文件并重连",()=>pick(false),true),ui.button("选择文件并绑定",()=>pick(true))));
    }));
    const defs=new Set();
    for(const image of images) {
      if(image.imageDef && defs.has(image.imageDef))continue;
      if(image.imageDef)defs.add(image.imageDef);
      body.append(ui.row(image.path||"图片路径缺失",image.layout||"Model",()=>{
        const pane=ui.sheet("图片路径"),path=ui.field(pane.body,"外链文件路径",image.path || "");
        const uses=images.filter(e=>image.imageDef?e.imageDef===image.imageDef:e===image).length;
        pane.body.append(ui.el("p",`将更新共用这项图片定义的 ${uses} 个图元，不会读取图片内容。`),ui.button("更新图片路径",()=>{
          if(!path.value.trim())throw new Error("请填写外链文件路径。");
          if(image.imageDef && !image.blockId)replace(D.imagePath(doc,image.imageDef,path.value));
          else replace(D.parse(D.write({...doc,entities:doc.entities.map(e=>e===image?{...e,path:path.value.trim()}:e),warnings:[]})));
        },true));
      }));
    }
  }
  function proxies() {
    const doc=current(), {body}=ui.sheet("代理图形提取");
    const items=doc.entities.filter(e=>e.proxy), records=doc.proxies || [];
    const partial=records.filter(p=>p.partial).length, tianzheng=records.filter(p=>p.tianzheng).length;
    body.append(ui.el("p",`${records.length} 个代理对象，其中 ${tianzheng} 个带天正类名。共提取 ${items.length} 个基础图元，${partial} 个对象未完整解析。`),
      ui.el("p","读取可见缓存中的文字、点列、圆弧、圆、椭圆和网格线。无法还原墙体、门窗等专有参数。普通图元副本不保证天正 T3 完整兼容。"));
    if(items.length)body.append(ui.bar(ui.button("定位已提取图形",()=>{ui.closeAll();global.KantuDrawing.focus(items);}),
      ui.button("另存提取结果",()=>files.save(safe(base())+"-代理图形.dxf",D.encode({...doc,entities:items,warnings:[]},{version:"2007"}))),
      ui.button("整图展开为普通图元",()=>saveAs("dwg",true),true)));
    if(records.length)body.append(ui.button("查看代理转换清单",()=>reportSheet(D.exportPlan(doc,{format:"dwg",version:"2000"}).report,base())));
    for(const rec of records.slice(0,50)) {
      const unknown=Object.entries(rec.skipped).map(([key,n])=>key+"×"+n).join("、");
      body.append(ui.el("p",`${rec.className} / ${rec.handle || rec.id} · ${rec.layout} / ${rec.layer} · ${rec.count} 个图元`+(unknown?"，未读命令 "+unknown:"")));
    }
  }
  studio.register("dxf-save-as","DXF / DWG 另存","DWG R13、R14、2000 与 DXF 版本转换和损失清单",()=>saveAs());
  studio.register("layout-model","布局转模型","将纸面图元与矩形视口另存为模型空间图纸",convert);
  studio.register("xref","外部参照","查看路径、重新指定或绑定外部图纸",references);
  studio.register("proxy-graphics","代理图形提取","天正等代理缓存、整图展开与损失清单",proxies);
})(window);
