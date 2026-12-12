(() => {
  const byId = (id) => document.getElementById(id);
  const body = document.body, doc = byId("linked-doc"), stage = byId("stage");
  const narrow = matchMedia("(width < 600px)");
  const controls = ["arm-project", "arm-model-head", "arm-tools"];
  let arm = false, mode = "rotate";
  byId("home-open").before(byId("arm-project"));
  const docHeader = doc.querySelector(":scope > header");
  const tabs = byId("linked-dock-tabs");
  byId("cad-isolate").onclick = () => {
    const index = RobotoRepo.context().part?.index;
    if (Number.isInteger(index)) window.focusCadParts([index], true);
  };
  function syncCamera(screenChanged = false) {
    const covered = doc.open && doc.classList.contains("linked-docked") && (narrow.matches || doc.classList.contains("arm-fullscreen"));
    stage.inert = covered;
    window.syncWorkspaceCamera?.(covered, screenChanged);
  }
  function documentChanged() {
    const dock = body.classList.contains("arm-layout") && doc.open && doc.classList.contains("linked-docked");
    const full = dock && doc.classList.contains("arm-fullscreen");
    for (const id of ["arm-doc-heading", "arm-doc-actions"]) byId(id).hidden = !dock;
    if (dock && tabs.parentNode !== docHeader) docHeader.prepend(tabs);
    if (!dock && tabs.parentNode === docHeader) docHeader.after(tabs);
    if (dock) byId("arm-widen").after(byId("arm-full"));
    else if (!byId("arm-doc-actions").contains(byId("arm-full"))) byId("arm-doc-actions").append(byId("arm-full"));
    byId("arm-widen").hidden = !dock || full;
    byId("arm-full").hidden = !dock || full;
    byId("arm-exit-full").hidden = !full;
    const label = byId("linked-title").textContent;
    const drawing = byId("linked-dock-tabs").querySelector('[data-document="drawing"][aria-pressed="true"]');
    const demo = window.RobotoRepo?.assemblyReady?.() && !window.RobotoRepo.context?.()?.assembly;
    const partName = byId("linked-dock-part").textContent;
    byId("arm-doc-name").textContent = label.startsWith("PDF") && drawing
      ? partName + (demo ? " · 网格投影图" : " 加工图")
      : label.startsWith("XLSX") ? (demo ? "整机清单" : "加工清单") : label;
    byId("arm-doc-type").textContent = /^(PDF|XLSX)/.test(label) ? label : "";
    byId("arm-doc-review").hidden = byId("linked-review").hidden;
  }
  function setFull(full) {
    doc.classList.toggle("arm-fullscreen", full);
    documentChanged(); syncCamera();
    byId(full ? "arm-exit-full" : "arm-full").focus({preventScroll:true});
  }
  function syncLayout() {
    const wide = arm && !narrow.matches && !body.classList.contains("kantu-home");
    body.classList.toggle("arm-layout", wide);
    window.setArmGrid?.(wide);
    if (!wide && mode !== "rotate") selectTool("rotate");
    for (const id of controls) byId(id).hidden = !wide;
    if (!wide && doc.classList.contains("arm-fullscreen")) doc.classList.remove("arm-fullscreen");
    if (wide && !doc.open && window.KantuPrefs?.get().layout !== "model") RobotoRepo.showPart();
    documentChanged();
  }
  narrow.addEventListener("change", () => { syncLayout(); syncCamera(true); });
  new MutationObserver(() => {
    if (!doc.open && doc.classList.contains("arm-fullscreen")) doc.classList.remove("arm-fullscreen");
    documentChanged(); syncCamera();
  }).observe(doc, { attributes: true, attributeFilter: ["open", "class"] });
  function showViewer() { body.classList.remove("kantu-home"); window.KantuPrefs?.reveal(); }
  byId("workspace-home").onclick = () => {
    if (doc.open && doc.classList.contains("linked-docked")) doc.close();
    body.classList.add("kantu-home"); syncLayout();
  };
  byId("home-open").onclick = () => byId("open").click();
  for (const shortcut of byId("file-home").querySelectorAll("[data-open]")) shortcut.onclick = () => byId(shortcut.dataset.open).click();
  byId("home-arm").onclick = () => RobotoRepo.openArm();
  byId("workspace-part").onclick = () => RobotoRepo.showPart();
  byId("workspace-model").onclick = () => byId("linked-close").click();
  byId("arm-doc-review").onclick = () => byId("linked-review").click();
  byId("arm-more").onclick = (event) => {
    const open = body.classList.toggle("arm-more-open");
    event.currentTarget.setAttribute("aria-expanded", String(open));
  };
  byId("arm-widen").onclick = (event) => {
    const wide = doc.classList.toggle("arm-wide-doc");
    event.currentTarget.setAttribute("aria-pressed", String(wide));
    event.currentTarget.textContent = wide ? "还原布局" : "加宽资料";
  };
  byId("arm-full").onclick = () => setFull(true);
  byId("arm-exit-full").onclick = () => setFull(false);
  doc.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && doc.classList.contains("arm-fullscreen")) { event.preventDefault(); setFull(false); }
  });
  const toolButtons = [...stage.querySelectorAll("[data-arm-tool]")];
  function selectTool(tool) {
    mode = tool;
    toolButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.armTool === tool)));
    byId("arm-explode-option").hidden = tool !== "explode";
    byId("arm-note-form").hidden = true;
    window.setArmTool?.(tool);
  }
  toolButtons.forEach(button => button.onclick = () => selectTool(button.dataset.armTool));
  stage.querySelectorAll("[data-arm-view]").forEach(button => button.onclick = () => window.setView(button.dataset.armView));
  byId("arm-explode").oninput = event => window.setExplode(Number(event.target.value) / 100);
  byId("arm-reset").onclick = () => { selectTool("rotate"); byId("arm-explode").value = 0; window.setExplode(0); window.resetView(); };
  byId("arm-note-cancel").onclick = () => { byId("arm-note-form").hidden = true; window.clearArmNoteDraft?.(); };
  byId("arm-note-form").onsubmit = (event) => {
    event.preventDefault();
    const input = byId("arm-note-text");
    if (window.addArmNote?.(input.value.trim())) { input.value = ""; byId("arm-note-form").hidden = true; }
  };
  const views = byId('cad-views'), list = byId('cad-view-list'), viewInfo=byId('cad-view-info');
  const form = byId('cad-view-form'), title = form.querySelector('input');
  const viewKey = state => {
    const source=window.RobotoRepo.context().assembly;
    return 'kantu.views.v1:'+JSON.stringify([source && ProjectLibrary.current().snapshot,source?.path,state.model.name,state.model.signature]);
  };
  const readViews = key => {
    const items=JSON.parse(localStorage.getItem(key)||'[]');
    if (!Array.isArray(items)) throw new Error('视点记录格式异常，原记录已保留');
    return items;
  };
  const control = (text,fn) => {
    const button=document.createElement('button'); button.className='chip'; button.type='button';
    button.textContent=text; button.onclick=fn; return button;
  };
  function showViews() {
    list.replaceChildren();
    const scene=window.captureCadView?.();
    form.hidden=!scene;
    if (!views.open) views.showModal();
    if (!scene) {viewInfo.textContent='先打开一个 3D 模型'; return;}
    const key=viewKey(scene);
    try {
      const rows=readViews(key);
      viewInfo.textContent=rows.length ? `当前模型 · ${rows.length} 个视点` : '随视点保存视角、剖切、可见零件与标注。';
      for (const item of rows) {
        const row=document.createElement('div'); row.className='cad-match';
        row.append(control(item.title,()=>{
          const snapshot=window.captureCadView?.();
          if (!snapshot || viewKey(snapshot)!==key || !window.restoreCadView(item.scene)) {viewInfo.textContent='模型不匹配，无法恢复视点'; return;}
          if (arm) selectTool('rotate');
          byId('arm-explode').value=Math.round(100*item.scene.explode); views.close();
          RobotoRepo.restorePart(item.partIndex, item.scene.visibility);
          if(doc.open && narrow.matches) doc.close();
        }),control('导出',async()=>{
          try {const ok=await CadExport.save(item.title+'.json',JSON.stringify(item,null,2));viewInfo.textContent=ok?'已导出视点':'已取消导出';}
          catch(error){viewInfo.textContent=error.message;}
        })); list.append(row);
      }
    } catch(error) { viewInfo.textContent=error.message; }
  }
  form.onsubmit=event=>{
    event.preventDefault(); const scene=window.captureCadView?.(); if(!scene||!title.value.trim()) return;
    try {
      const key=viewKey(scene), rows=readViews(key);
      const {assembly,part}=RobotoRepo.context();
      rows.unshift({title:title.value.trim(),savedAt:new Date().toISOString(),assembly:assembly?.path,partIndex:part?.index,scene});
      localStorage.setItem(key,JSON.stringify(rows)); title.value=''; showViews();
    } catch(error) {viewInfo.textContent='视点未保存 · '+error.message;}
  };
  for(const item of document.querySelectorAll('[data-views]')) item.onclick=showViews;
  for(const item of document.querySelectorAll('[data-close-panel]')) item.onclick=()=>item.closest('dialog').close();
  for(const item of document.querySelectorAll('[data-measure]')) item.onclick=()=>{
    if (arm) selectTool('rotate'); window.openFeatureMeasure();
  };
  let saving, serial=0;
  window.CadExport=Object.freeze({
    save(name,text) {
      if(saving) return Promise.reject(new Error('请先完成当前导出'));
      const clean=name.replace(/[\x00-\x1f\\/:*?"<>|]/g,'_');
      if (!window.Harmony?.exportCad) {
        const href=URL.createObjectURL(new Blob([text],{type:clean.endsWith('.svg')?'image/svg+xml':'application/json'}));
        const a=document.createElement('a'); a.download=clean; a.href=href; a.click(); setTimeout(()=>URL.revokeObjectURL(href),10000); return Promise.resolve(true);
      }
      return new Promise((resolve,reject)=>{
        saving={id:++serial,resolve,reject};
        try { Harmony.exportCad(saving.id,clean,text); } catch(error) {saving=null;reject(error);}
      });
    },
    done(id,ok,message) {
      if (!saving||id!==saving.id) return; const job=saving; saving=null;
      if (message) job.reject(new Error(message)); else job.resolve(ok);
    }
  });
  window.WorkspaceUI = Object.freeze({ showViewer, documentChanged,
    showArm(report) {
      arm = true; window.KantuPrefs?.reveal();
      if (report) {
        const assembly = typeof report === "string" ? JSON.parse(report) : report;
        byId("arm-count").textContent = Array.isArray(assembly.parts) ? `${assembly.parts.length} 个零件` : "";
      }
      syncLayout();
    },
    hideArm() { arm = false; body.classList.remove("arm-more-open"); if (mode !== "rotate") selectTool("rotate"); syncLayout(); },
    noteSelected() { if (mode === "note") { byId("arm-note-form").hidden = false; byId("arm-note-text").focus(); } },
  });
})();
