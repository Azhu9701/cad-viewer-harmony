// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const F = window.KantuFiles;
  const stack = [];
  const el = (tag, text = "", cls = "") => {
    const node = document.createElement(tag);
    if (text !== "") node.textContent = String(text);
    if (cls) node.className = cls;
    return node;
  };
  function report(e) {
    if (e?.name !== "AbortError") F.toast(e?.message || String(e));
  }
  function button(text, action, primary = false) {
    const b = el("button", text, primary ? "kt-solid" : ""); b.type = "button";
    b.onclick = async () => {
      if (b.disabled) return; b.disabled = true;
      try { await action(); } catch (e) { report(e); } finally { b.disabled = false; }
    }; return b;
  }
  function row(label, detail, action) {
    const node = button("", action); node.className = "kt-row";
    const copy = el("span"); copy.append(el("strong", label));
    if (detail) copy.append(el("small", detail)); node.append(copy); return node;
  }
  function field(box, label, value = "", type = "text") {
    const container = el("label", label);
    const item = el(type === "textarea" ? "textarea" : "input");
    if (type !== "textarea") item.type = type;
    item.value = value; container.append(item); box.append(container); return item;
  }
  const bar = (...children) => { const div = el("div", "", "kt-bar"); div.append(...children); return div; };
  function closeAll() { [...stack].reverse().forEach(d => d.close()); }
  function sheet(title) {
    const dialog = el("dialog", "", "kt-sheet"); dialog.setAttribute("aria-label", title);
    const body = el("div", "", "kt-body"), head = el("header");
    const close = () => { if (dialog.open) dialog.close(); };
    head.append(el("h2", title), button("关闭", close));
    dialog.append(head, body); document.body.append(dialog); stack.push(dialog);
    dialog.onclose = () => { const k = stack.indexOf(dialog); if (k >= 0) stack.splice(k,1); dialog.remove(); sync(); };
    dialog.addEventListener("click", event => { if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientY < r.top || event.clientY > r.bottom || event.clientX < r.left || event.clientX > r.right) close();
    } });
    dialog.showModal(); sync(); return { dialog, body, close, head };
  }
  let active = false;
  const surface = () => [...document.querySelectorAll("[data-kantu-surface]")].reverse().find(n => n.getClientRects().length);
  function sync() {
    const next = stack.some(d => d.open) || !!surface();
    if (active !== next) { active = next; window.Harmony?.studioVisible?.(next); }
  }
  function back() {
    const modal = [...stack].reverse().find(s => s.open);
    if (modal) return modal.close();
    const page = surface()?.dataset.kantuSurface;
    if (page === "drawing") return window.KantuDrawing.back();
    if (page === "model") return window.KantuModelLab.back();
    if (page && window.KantuStudio.pages[page]) return window.KantuStudio.pages[page].back();
    sync();
  }
  new MutationObserver(sync).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","open","data-kantu-surface"]});
  window.KantuUI = { el, button, row, sheet, bar, field, closeAll, report, sync };
  const tools = {};
  function register(key, name, hint, action, group = "more") {
    tools[key] = { key, name, hint, action, group };
  }
  function showGroup(title, items) {
    const pane = sheet(title);
    for (const t of items) pane.body.append(row(t.name, t.hint, t.action));
    return pane;
  }
  async function edit(file) {
    if (!file) return;
    const copy = await F.dxf(file);
    const doc = window.KantuDxf.parse(copy.bytes);
    openDocument(doc, copy.name);
    F.remember(file);
    if (doc.warnings?.length) F.toast(doc.warnings[0]);
  }
  function openDocument(doc, name) {
    closeAll();
    window.KantuDrawing.open(doc, name);
    api.documentName = name; F.remember(null); sync();
  }
  function blank() {
    openDocument(window.KantuDxf.create(), "未命名.dxf");
  }
  function drawing() {
    const entries = [
      { name: "打开图纸副本", hint: "DWG、DXF · 保留原件", action: async () => edit(await F.pick(["dwg", "dxf"])) },
      { name: "新建图纸", hint: "绘制、标注后可另存为 DXF", action: blank },
    ];
    if (/[.](dwg|dxf)$/i.test(F.current()?.name || "")) entries.unshift({ name: "继续编辑", hint: F.current().name, action: async () => edit(await F.readCurrent()) });
    showGroup("二维绘图", [...entries, ...Object.values(tools).filter(t => t.group === "start")]);
  }
  function more2d() {
    const entries = Object.values(tools).filter(t => t.group === "more");
    entries.push({ name: "打印与转换", hint: "输出当前图纸", action: () => window.KantuPlot.open(window.KantuDrawing.getDocument(), api.documentName) });
    entries.push({ name: "同步至项目", hint: "自行选择团队与目标文件夹", action: () => window.KantuCloud.open({ name: api.documentName, bytes: window.KantuDxf.encode(window.KantuDrawing.getDocument()) }) });
    showGroup("图纸工具",entries);
  }
  function model() {
    if (!window.KantuScene?.model?.children.length) throw new Error("请先打开三维文件或装配");
    closeAll(); window.WorkspaceUI?.showViewer(); window.KantuModelLab.open(); sync();
  }
  async function openFile(file) {
    if (!file) return;
    if (/[.](dxf|dwg)$/i.test(file.name)) return edit(file);
    if (/[.](step|stp)$/i.test(file.name)) {
      const url = URL.createObjectURL(new Blob([file.bytes]));
      try {
        closeAll(); window.WorkspaceUI?.showViewer();
        await window.openStep(url, file.name); F.remember(file);
      } finally { URL.revokeObjectURL(url); }
      return;
    }
    if (api.fileHandlers.some(h => h.matches(file.name))) {
      const delegate = api.fileHandlers.find(h => h.matches(file.name));
      await delegate.open(file); F.remember(file); return;
    }
    await F.save(file.name, file.bytes); F.toast("已交给系统保存，可用打开文件继续查看");
  }
  function menu() {
    const entries = [
      { name: "二维绘图与测量", hint: "图层、尺寸、编辑与标注", action: drawing },
      { name: "三维分析", hint: "对已打开的模型进行分析、审阅与导出", action: model },
      { name: "图纸转换与打印", hint: "DWG、DXF、PDF", action: () => window.KantuPlot.open() },
      { name: "项目协作", hint: "连接自有服务器，同步图纸和批注", action: () => window.KantuCloud.open() },
    ];
    showGroup("工具", [...entries, ...Object.values(tools).filter(t => t.group === "home")]);
  }
  let pendingOffer;
  function offer(ticket,name) {
    if(!Number.isSafeInteger(ticket)||typeof name!=="string")return;
    pendingOffer?.close();const request=sheet("打开收到的图纸");pendingOffer=request;
    let used=false;
    function answer(open){
      if(used)return;used=true;
      if(pendingOffer===request)pendingOffer=null;request.close();
      window.Harmony?.incomingAnswer?.(ticket,open);
    }
    request.body.append(el("strong",name),el("p","只读打开原件。当前正在编辑的图纸可从多图切换返回。"),
      bar(button("取消",()=>answer(false)),button("打开副本",()=>answer(true),true)));
    request.dialog.addEventListener("close",()=>answer(false),{once:true});
  }
  const api = window.KantuStudio = { pages: {}, fileHandlers: [], documentName: "", offer,
    openFile, openDocument, drawing, model, menu, more2d, register, back };
  for (const item of document.querySelectorAll("[data-kt]")) {
    item.addEventListener("click", () => {
      const actions = { drawing, tools: menu, convert: () => window.KantuPlot.open(), share: () => window.KantuCloud.open() };
      try { actions[item.dataset.kt](); } catch (e) { report(e); }
    });
  }
})();
