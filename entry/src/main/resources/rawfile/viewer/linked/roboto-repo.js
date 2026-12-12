(() => {
  const host = 'https://cadviewer.local/roboto/';
  const partCode = 'KT006';
  const titleForPart = `${partCode} 右臂支座`;
  const assemblyName = 'kt01.urdf';
  const byId = (id) => document.getElementById(id);
  const dialog = byId('roboto-repository');
  const results = byId('roboto-results');
  const count = byId('roboto-count');
  const filter = byId('roboto-search');
  const kind = byId('roboto-format');
  let snapshot;
  let assemblyActive = false;
  let loading = false;

  function button(label, onClick) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'chip';
    element.textContent = label;
    element.onclick = onClick;
    return element;
  }

  function render() {
    if (!snapshot) return;
    const query = filter.value.trim().toLowerCase();
    const files = snapshot.files.filter((entry) => (!kind.value || kind.value === entry.kind) && entry.path.toLowerCase().includes(query));
    count.textContent = `显示 ${files.length} / ${snapshot.files.length} 个文件 · KT-01 教学样件`;
    const fragment = document.createDocumentFragment();
    for (const file of files) {
      const row = document.createElement('li');
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = file.path.slice(snapshot.root.length);
      const metadata = document.createElement('p');
      metadata.textContent = `${file.kind.toUpperCase()} · ${file.size.toLocaleString('zh-CN')} 字节 · 内容摘要 ${file.sha.slice(0, 10)}`;
      details.append(summary, metadata);
      details.append(
        button('查看原件', () => { dialog.close(); RobotoPreview.open(file, snapshot.files); }),
        button('另存原件', () => Harmony.saveRobotoOriginal(file.sha, file.path.split('/').at(-1))),
      );
      if (file.path.endsWith('/' + assemblyName)) {
        details.append(button('打开整机装配', openArm));
      } else if (file.path.endsWith('/KT-01.xlsx')) {
        details.append(button('定位右臂支座', () => openBom()));
      }
      row.append(details);
      fragment.append(row);
    }
    results.replaceChildren(fragment);
  }

  async function showRepository() {
    if (!dialog.open) dialog.showModal();
    if (snapshot) return;
    count.textContent = '正在读取仓库索引…';
    try {
      const response = await fetch(host + 'index.json');
      if (!response.ok) throw new Error('无法读取仓库索引');
      snapshot = await response.json();
      for (const name of [...new Set(snapshot.files.map((entry) => entry.kind))].sort()) {
        kind.add(new Option(name.toUpperCase(), name));
      }
      render();
    } catch (error) {
      count.textContent = error.message;
    }
  }

  async function openArm() {
    if (loading) return;
    if (dialog.open) dialog.close();
    window.WorkspaceUI?.showViewer();
    if (assemblyActive && !localAssembly) {
      window.WorkspaceUI?.showArm();
      if (selectedPart && !byId("linked-doc").open && !matchMedia("(width < 600px)").matches) showPart();
      return;
    }
    loading = true;
    LinkedDocs.clear();
    showStatus('正在打开小衡 KT-01…');
    try {
      const response = await fetch(host + 'kt01.json');
      if (!response.ok) throw new Error('整机零件清单无法打开');
      const report = await response.json();
      if (!Array.isArray(report.parts) || !report.parts.length) throw new Error('整机中没有可显示的零件');
      await window.openMesh(host + 'kt01.cvm', '小衡 KT-01', 0);
      window.RobotoRepo.ready(report);
    } catch (error) {
      window.RobotoRepo.error(error.message || '整机装配无法打开');
    }
  }

  const codeOf = name => name.match(/^(KT[0-9]{3})(?=[_. -]|$)/i)?.[1].toUpperCase() || "";
  const shortName = (name) => name.replace(/[.]SLDPRT(?:-\d+)?$/i, "").replace(/-\d+$/, "");
  let assemblyParts = [], selectedPart = null, indexPromise, localAssembly = null;
  const docsFor = async () => {
    if (snapshot) return snapshot.files;
    if (!indexPromise) {
      indexPromise = fetch(host + "index.json").then(response => {
        if (!response.ok) throw new Error("关联资料索引无法读取");
        return response.json();
      }).then(value => value.files).catch(error => { indexPromise = null; throw error; });
    }
    return indexPromise;
  };
  function openDrawing(dock = false) {
    LinkedDocs.openPdf({ page:1, name:`${titleForPart} · 网格投影图`, dock, documentKey:"kt-01-v1-kt006", part:selectedPart, partCode },
      (page, id) => Harmony.renderRobotoDrawing(page, id));
  }
  function openBom(dock = false, code = partCode) {
    LinkedDocs.openWorkbook({ url: host + "cnc-bom.xlsx", sheet: "整机清单", keyColumn: "B", code, dock });
  }
  function sameDrawing(file, part) { return file.kind === "pdf" && part.code && codeOf(file.path.split("/").at(-1)) === part.code; }
  async function openPartDocument(part, kind) {
    if (kind === "drawing" && part.code === partCode) { openDrawing(true); return; }
    const target = LinkedDocs.openContent(kind === "drawing" ? "零件图纸" : "项目资料", true);
    target.textContent = "正在查找关联原件…";
    try {
      const files = await docsFor();
      if (!target.isConnected) return;
      const drawings = [...new Map(files.filter(file => sameDrawing(file,part)).map(file => [file.sha,file])).values()];
      if (kind === "drawing" && drawings.length === 1) { RobotoPreview.open(drawings[0],files,true,part.code,part); return; }
      target.replaceChildren();
      if (kind === "drawing" && !drawings.length) { window.PartDrafts?.render(part,target); return; }
      const entries = kind === "drawing" ? drawings : files.filter(file => {
        const name = file.path.split("/").at(-1);
        return sameDrawing(file, part) || file.kind === "xlsx" || (file.kind === "stl" && codeOf(name) === part.code) || file.kind === "urdf";
      });
      const heading = document.createElement("h3");
      heading.textContent = kind === "drawing" ? "同编号图纸" : "工程原件";
      target.append(heading);
      for (const file of new Map(entries.map(file => [file.sha,file])).values()) {
        const name = file.path.split("/").at(-1);
        const entry = button(`${file.kind.toUpperCase()} · ${name}`, () => RobotoPreview.open(file,files,true,sameDrawing(file,part) ? part.code : ""));
        const row = document.createElement("p"); row.append(entry); target.append(row);
      }
    } catch (error) { if (target.isConnected) target.textContent = error.message; }
  }
  function describe(index) {
    const item = assemblyParts[index];
    if (!item) return null;
    if (localAssembly) return ProjectLibrary.partFromModel(item.name,index,localAssembly);
    const code = codeOf(shortName(item.name));
    return {code, index, storageKey:JSON.stringify(['kt-01-v1',index,item.name]), name:shortName(item.name).replace(new RegExp('^'+code+'[_. ]*','i'),'')};
  }
  function metadata() {
    const local = Boolean(localAssembly);
    const part = selectedPart || (local ? null : {name:'右臂支座',code:partCode});
    const head = byId('arm-project');
    const label = local ? localAssembly.path.split('/').at(-1) : '整机装配';
    head.querySelector('small').textContent = local ? ProjectLibrary.current().name + ' / ' + label : '小衡 KT-01 / 整机装配';
    head.querySelector('strong').textContent = part?.name || '选择零件';
    head.querySelector('code').textContent = part && part.code!==part.name ? part.code : '';
    byId('arm-model-head').querySelector('strong').textContent = label;
    byId('workspace-part').textContent = (part?.name || '零件') + ' · 关联资料';
    byId('cad-parts').hidden = !assemblyActive;
    byId('arm-status').textContent = part && part.index != null ? `已选实例 ${part.index+1} · ${part.code || part.name}` : '拖动旋转装配';
    byId('cad-bind').hidden = !local || !selectedPart;
    byId('cad-isolate').hidden = !Number.isInteger(selectedPart?.index);
  }
  function showPart(part = selectedPart, first = "drawing") {
    if (!part && localAssembly) { openParts(); return; }
    part ||= { code:partCode, name:'右臂支座' };
    const name = part.code && part.code !== part.name ? `${part.code} ${part.name}` : part.name;
    const dispatch = kind => localAssembly ? ProjectLibrary.openRelated(part,kind) :
      kind === 'bom' ? openBom(true,part.code||'') : openPartDocument(part,kind);
    LinkedDocs.openPartDock(name, {drawing:()=>dispatch('drawing'),bom:()=>dispatch('bom'),files:()=>dispatch('files')},first);
  }
  function selectPart(index) {
    if (!assemblyActive || !assemblyParts[index] || !window.highlightAssemblyParts?.([index])) return false;
    const dock = byId("linked-doc");
    const tab = dock.open && dock.classList.contains("linked-docked")
      ? byId("linked-dock-tabs").querySelector("[aria-pressed=true]")?.dataset.document : undefined;
    selectedPart = describe(index); metadata(); showPart(selectedPart, tab); return true;
  }
  function restorePart(index,visibility) {
    if (!assemblyActive) return;
    const visible = assemblyParts.flatMap((p,i) => p.count>0 && visibility[i] ? [i] : []);
    // Old views did not save the selected instance. Only infer an unambiguous one.
    const target = visible.includes(index) ? index : visible.length===1 ? visible[0] : null;
    if (target===null) {
      if (selectedPart && !visible.includes(selectedPart.index)) {
        selectedPart=null; metadata(); window.LinkedDocs.clear();
      }
      return;
    }
    selectPart(target);
  }
  function matchingParts(code) {
    if (!assemblyActive || !code) return [];
    return assemblyParts.flatMap((part,index) => part.count > 0 && describe(index).code.toUpperCase()===code.toUpperCase() ? [index] : []);
  }
  function locatePart(code) {
    let indices = matchingParts(code);
    const source = byId("linked-doc");
    if (source.open && source.classList.contains("linked-docked") && indices.includes(selectedPart?.index)) {
      // Only an existing dock for this exact instance disambiguates repeated part numbers.
      indices = [selectedPart.index];
    } else if (localAssembly && selectedPart?.code === code) {
      try {
        const links = ProjectLibrary.bindings(selectedPart);
        const active = byId('linked-dock-tabs').querySelector('[aria-pressed=true]')?.dataset.document;
        if (links[active === 'bom' ? 'bom' : 'drawing']) indices=[selectedPart.index];
      } catch (error) { showStatus(error.message); return false; }
    }
    if (!indices.length) return false;
    window.focusCadParts?.(indices,false);
    if (!window.highlightAssemblyParts?.(indices)) return false;
    const docs = byId('linked-doc');
    if (matchMedia('(width < 600px)').matches || docs.classList.contains('arm-fullscreen')) docs.close();
    if (indices.length===1) {
      const changed = selectedPart?.index !== indices[0];
      selectedPart = describe(indices[0]);
      metadata();
      // The tab handlers captured the previous link. Rebind them to the newly focused row.
      if (changed && !localAssembly && docs.open && docs.classList.contains('linked-docked')) {
        const active = byId('linked-dock-tabs').querySelector('[aria-pressed=true]')?.dataset.document;
        showPart(selectedPart, active);
      }
    }
    showStatus(`已在 3D 中高亮 ${code}` + (indices.length>1 ? ` · ${indices.length} 个实例` : ''));
    return true;
  }
  function bindPart(part, row, index) {
    if (!assemblyActive || part.count <= 0) return false;
    const action = button('联查', event=>{event.preventDefault(); selectPart(index);});
    action.classList.add('roboto-part-link'); row.append(action); return true;
  }
  function openParts() {
    if (!assemblyActive) return;
    const list = byId('cad-part-results'), search = byId('cad-part-search');
    const panel = byId('cad-parts-list');
    const render = () => {
      const q=search.value.trim().normalize("NFC").toUpperCase(); list.replaceChildren();
      assemblyParts.forEach((raw,i)=>{
        if (!raw.count || !raw.name.normalize("NFC").toUpperCase().includes(q)) return;
        const row=document.createElement('div'); row.className='cad-match';
        const choose = (isolate) => {
          panel.close(); window.focusCadParts?.([i],isolate); selectPart(i);
          if (isolate && matchMedia('(width < 600px)').matches) byId('linked-doc').close();
        };
        const label=button(`${i+1} · ${raw.name}`,()=>choose(false));
        label.setAttribute('aria-label','定位并联查 '+raw.name+' 实例 '+(i+1));
        row.append(label,button('隔离',()=>choose(true))); list.append(row);
      });
      if(!list.childElementCount) list.textContent='没有匹配的零件';
    };
    search.oninput=render; render(); if(!panel.open) panel.showModal();
  }
  byId('cad-show-all').onclick = () => { byId('cad-unhide').click(); byId('cad-parts-list').close(); };
  byId('cad-parts').onclick = openParts; byId('cad-find-part').onclick = openParts;
  byId('cad-unhide').onclick = () => window.focusCadParts?.([]);
  byId('cad-bind').onclick = () => {
    const kind=byId('linked-dock-tabs').querySelector('[aria-pressed=true]')?.dataset.document;
    if (localAssembly && selectedPart) ProjectLibrary.openRelated(selectedPart,kind==='bom'?'bom':'drawing',true);
  };

  byId('roboto-open').onclick = () => {
    showRepository();
    if (snapshot) render();
  };
  byId('roboto-arm').onclick = openArm;
  byId('roboto-close').onclick = () => dialog.close();
  filter.oninput = render;
  kind.onchange = render;
  for (const id of ['arm', 'linked-demo']) {
    byId(id).addEventListener('click', () => window.RobotoRepo.resetAssembly());
  }
  window.RobotoRepo = {
    bindPart, openArm, showPart, selectPart, locatePart, restorePart,
    context: () => ({ assembly:localAssembly, part:selectedPart }),
    assemblyReady: () => assemblyActive, hasPart: code => matchingParts(code).length > 0,
    resetAssembly() {
      assemblyActive = false;
      assemblyParts = []; selectedPart = null; localAssembly = null; byId('cad-parts').hidden = true; byId('cad-bind').hidden = true;
      window.WorkspaceUI?.hideArm();
      byId('workspace-part').hidden = true;
    },
    ready(report, fileId) {
      localAssembly = fileId != null ? ProjectLibrary.file(fileId) : null;
      loading = false;
      assemblyActive = true;
      assemblyParts = (typeof report === "string" ? JSON.parse(report) : report).parts ?? [];
      const first = assemblyParts.findIndex(item => item.count > 0 && (localAssembly || codeOf(item.name) === partCode));
      selectedPart = first >= 0 ? describe(first) : null;
      byId('cad-part-search').value=''; byId('cad-unhide').hidden=true; metadata();
      window.setParts(report);
      byId('workspace-part').hidden = false;
      window.WorkspaceUI?.showArm(report);
      if (!localAssembly && selectedPart && !matchMedia("(width < 600px)").matches) showPart();
    },
    error(message) {
      loading = false;
      assemblyActive = false;
      showStatus(message);
    },
  };
})();
