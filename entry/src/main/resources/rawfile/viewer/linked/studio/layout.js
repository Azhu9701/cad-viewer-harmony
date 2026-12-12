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

  global.KantuLayout = Object.freeze({toModel});
  const studio = global.KantuStudio, ui = global.KantuUI, files = global.KantuFiles;
  if (!studio || !ui) return;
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
  function saveAs() {
    const doc = current(), {body} = ui.sheet("DXF / DWG 另存");
    const version = picker(body,"目标格式",[["original","DXF 保持原格式 · " + (doc.version || "当前图纸")],
      ["dwg","DWG 2000 · 兼容副本"],
      ...["2018","2013","2010","2007","2004","2000","R12"].map(key => [key,"DXF " + key])]);
    const layout = picker(body,"图纸范围",[["","全部空间"],...layouts(doc).map(n => [n,n === "Model" ? "模型空间" : n])]);
    const note = ui.el("p"), status = ui.el("p");
    status.setAttribute("role","status");
    let drawing = null;
    const save = ui.button("另存 DXF 副本", async () => {
      const kind = version.value, room = layout.value;
      const name = safe(base()+"-"+(room || "全部")+"-"+(kind === "original" ? "副本" : kind === "dwg" ? "R2000-副本" : kind));
      if (kind !== "dwg") {
        const bytes = D.encode({...doc,warnings:[]},{version:kind,layout:room});
        await files.save(name+".dxf",bytes); return;
      }
      if (!drawing || !drawing.entities.length) throw new Error("没有可导出的 DWG 基础图元。");
      if (typeof files.dwg !== "function") throw new Error("DWG 另存需要鸿蒙端的本地转换器。");
      version.disabled = layout.disabled = true;
      status.textContent = "正在本地生成 DWG 并回读校验…";
      try {
        const bytes = await files.dwg(D.encode(drawing,{version:"2000"}));
        if (!(bytes instanceof Uint8Array) || bytes.length < 256 || String.fromCharCode(...bytes.subarray(0,6)) !== "AC1015") {
          throw new Error("未收到有效的 R2000 DWG，未保存文件。");
        }
        await files.save(name+".dwg",bytes);
        status.textContent = "DWG 副本已交给系统保存。";
      } catch (error) {
        status.textContent = error?.name === "AbortError" ? "已取消保存。" : "未保存 DWG。请核对图纸或改用 DXF。";
        throw error;
      } finally { version.disabled = layout.disabled = false; }
    },true);
    function refresh() {
      const dwg = version.value === "dwg";
      layout.options[0].disabled = dwg;
      if (dwg && !layout.value) layout.value = "Model";
      status.textContent = ""; save.disabled = false; drawing = null;
      save.textContent = dwg ? "另存 DWG 副本" : "另存 DXF 副本";
      if (!dwg) {
        note.textContent = version.value === "original" ? "尽量保留原记录。选择单个布局只筛选图元，不裁剪视口。" :
          "兼容版按可编辑图元重建，块、尺寸和样条可能拆分，未解析对象、视口及扩展数据不保留。" +
          (version.value === "R12" ? "R12 使用索引色，图片和椭圆转为轮廓，多布局名称合并。" : "多布局图纸建议逐个转换为模型空间再导出。");
        return;
      }
      note.textContent = "DWG 2000 兼容副本只导出一个空间的基础图元。图纸布局将投影到模型空间，块、标注和样条会拆分，颜色转为索引色。图片、外部引用关系、专有对象和扩展数据不保留，请保留原件。";
      try {
        const selected = layout.value === "Model" ? doc : toModel(doc,layout.value);
        const items = selected.entities.filter(e => (e.layout || "Model") === "Model");
        const accepted = new Set(["line","arc","circle","ellipse","polyline","point","text"]);
        const entities = items.filter(e => accepted.has(e.type) && !(e.type === "polyline" && e.points.length < 2));
        const omitted = items.length - entities.length;
        const details = Object.entries(doc.unsupported || {}).map(([type,n]) => type + " × " + n);
        if (omitted) details.push("图片或不支持的图元 × " + omitted);
        note.textContent += ` 将写入 ${entities.length} 个图元。` + (details.length ? "无法原样保存的内容包括 " + details.join("、") + "。" : "");
        if (selected !== doc) note.textContent += selected.warnings.join(" ");
        if (!entities.length) throw new Error("所选空间没有可导出的基础图元。");
        drawing = {...selected,entities,warnings:[]};
      } catch (error) { status.textContent = error.message; save.disabled = true; }
    }
    layout.onchange = version.onchange = refresh;
    body.append(note,status,save); refresh();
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
    const doc = current(), {body} = ui.sheet("外部参照");
    const list = doc.xrefs || [], images = doc.entities.filter(e => e.type === "image");
    body.append(ui.el("p",`${list.length} 个外部图纸参照，${images.length} 张外链图片。不会自动访问任何路径。`));
    for (const ref of list) {
      body.append(ui.row(ref.name + (ref.overlay ? " · 覆盖" : " · 附着"),ref.path || "未记录路径",() => {
        const pane = ui.sheet(ref.name), path = ui.field(pane.body,"参照文件路径",ref.path);
        const apply = source => {
          if (current() !== doc) throw new Error("图纸已变化，请重新打开外部参照。");
          const changed = D.reference(doc,ref.name,source);
          ui.closeAll(); global.KantuDrawing.replaceDocument(changed);
          files.toast("已更新编辑副本，请核对后另存。");
        };
        pane.body.append(ui.el("p","更新路径只修改引用。绑定会把所选文件的模型空间基础图元写入当前块，沿用现有插入比例和同名图层，不再依赖该外部图纸。"),
          ui.bar(ui.button("更新路径",()=>apply(path.value)),ui.button("选择文件并绑定",async () => {
            const file = await files.pick(["dwg","dxf"]); if (!file) return;
            const source = D.parse((await files.dxf(file)).bytes);
            const confirm = ui.sheet("绑定外部参照");
            confirm.body.append(ui.el("p",`${file.name} · ${source.entities.length} 个图元。仅绑定可读取的模型空间图元。` + source.warnings.join(" ")),
              ui.button("绑定到编辑副本",()=>apply(source),true));
          },true)));
      }));
    }
    for (const image of images) body.append(ui.row(image.path || "图片路径缺失",image.layout || "Model",()=>{
      const pane = ui.sheet("图片路径"), path = ui.field(pane.body,"外链文件路径",image.path || "");
      pane.body.append(ui.button("更新图片路径",()=>{
        if (!path.value.trim()) throw new Error("请填写外链文件路径。");
        const copy = {...doc,entities:doc.entities.map(e => e === image ? {...image,path:path.value.trim()} : e),warnings:[]};
        const changed = D.parse(D.write(copy)); ui.closeAll(); global.KantuDrawing.replaceDocument(changed);
      },true));
    }));
  }
  function proxies() {
    const doc = current(), {body} = ui.sheet("代理图形提取");
    const items = doc.entities.filter(e => e.proxy), records = doc.proxies || [];
    body.append(ui.el("p",`${records.length} 个代理对象，已提取 ${items.length} 个基础图元，${records.filter(p=>p.partial).length} 个对象未完整解析。`),
      ui.el("p","只读取代理缓存中的平面点列、圆和圆弧。无法恢复天正专有属性、文字、网格及复杂变换，不保证 T3 兼容。"));
    if (items.length) body.append(ui.bar(ui.button("定位已提取图形",()=>{ui.closeAll();global.KantuDrawing.focus(items);}),
      ui.button("另存提取结果",()=>files.save(safe(base())+"-代理图形.dxf",D.encode({...doc,entities:items,warnings:[]},{version:"2007"})),true)));
  }
  studio.register("dxf-save-as","DXF / DWG 另存","DWG 2000 兼容副本、DXF 原格式或指定版本",saveAs);
  studio.register("layout-model","布局转模型","将纸面图元与矩形视口另存为模型空间图纸",convert);
  studio.register("xref","外部参照","查看路径、重新指定或绑定外部图纸",references);
  studio.register("proxy-graphics","代理图形提取","查看识别范围，另存可见基础图元",proxies);
})(window);
