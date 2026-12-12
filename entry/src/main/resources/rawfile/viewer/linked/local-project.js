(() => {
  const launcher = document.getElementById('local-project-open');
  const urlFor = (file) => `https://cadviewer.local/project/file/${file.id}`;
  const stemOf = (file) => file.path.split('/').at(-1).replace(/\.[^.]+$/, '');
  const kindOf = (file) => file.kind.toLowerCase();

  const drawingKinds = new Set(['pdf', 'dwg', 'dxf', 'slddrw']);
  let project;
  let importing = false;
  let restored = false;
  let request = 0;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, action) {
    const control = element('button', 'chip', text);
    control.type = 'button';
    control.addEventListener('click', action);
    return control;
  }

  function input(label, type) {
    const control = element('input');
    control.type = type;
    control.setAttribute('aria-label', label);
    control.placeholder = label;
    return control;
  }

  const dialog = element('div', 'local-project-dialog');
  dialog.hidden = true;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'local-project-title');
  const panel = element('section', 'local-project-panel');
  const header = element('header', 'local-project-header');
  const heading = element('h2', '', '本地工程');
  heading.id = 'local-project-title';
  const controls = element('div', 'local-project-actions');
  const folderButton = button('导入目录', () => importProject('folder'));
  const zipButton = button('导入 ZIP', () => importProject('zip'));
  const search = input('搜索文件路径', 'search');
  const codeInput = input('零件编号', 'search');
  codeInput.enterKeyHint = 'search';
  codeInput.autocomplete = 'off';
  codeInput.addEventListener('focus', () => codeInput.select());
  const matchButton = button('按编号联查', () => findMatches(codeInput.value));
  const lookup = element('div', 'local-project-actions project-lookup');
  const status = element('p', 'local-project-status');
  status.setAttribute('role', 'status');
  const count = element('p', 'local-project-count');
  const results = element('ul', 'local-project-list');
  header.append(heading, button('关闭', () => closeDirectory()));
  const history = document.createElement('select');
  history.setAttribute('aria-label','切换已导入工程');
  history.onchange = () => {
    const id = history.value; history.selectedIndex = 0;
    if (!id || importing) return;
    setImporting(true); request++;
    try { window.Harmony.switchLocalProject(id); } catch (error) { ProjectLibrary.error(error.message); }
  };
  const compare = button('版本对比', () => {
    if (importing || !project) return;
    window.VersionDiff.open({ files:project.files, key:project.snapshot, getMesh:window.RobotoPreview.getMesh,
      workbook:async file => { const book=await LinkedDocs.loadWorkbook(urlFor(file)); return book.sheetNames.map(name=>book.read(name)); } });
  });
  controls.append(folderButton, zipButton, history, compare, search, codeInput, matchButton);
  panel.append(header, controls, status, count, results);
  dialog.append(panel);
  document.body.append(dialog);

  function setOpen(open) {
    dialog.hidden = !open;
    dialog.classList.toggle('is-open', open);
  }

  function closeDirectory(restoreFocus = true) {
    request++;
    if (!importing) status.textContent = '';
    setOpen(false);
    if (restoreFocus) launcher.focus();
  }

  function renderDirectory() {
    const files = project?.files ?? [];
    const query = search.value.trim().toLowerCase();
    const shown = files.filter((file) => file.path.toLowerCase().includes(query));
    heading.textContent = project?.name ? `本地工程 · ${project.name}` : '本地工程';
    count.textContent = project ? `显示 ${shown.length} / ${files.length} 个文件` : '';
    search.disabled = !files.length;
    codeInput.disabled = !files.length;
    matchButton.disabled = !files.length;
    history.replaceChildren(new Option('切换工程', ''));
    for (const item of project?.history || []) {
      const stamp = Number(item.id.split('-').at(-2));
      history.add(new Option(item.name + ' · ' + new Date(stamp).toLocaleString(), item.id));
    }
    history.hidden = !project?.history?.length; compare.hidden = !files.length;
    const list = document.createDocumentFragment();
    for (const file of shown) {
      const row = element('li');
      const details = element('details');
      details.setAttribute('name','project-original');
      details.append(element('summary', '', file.path));
      details.ontoggle = () => {
        if (!details.open) return;
        if (details.childElementCount === 1) {
          const actions = element('div', 'local-project-actions');
          actions.append(
            button('查看原件', () => openOriginal(file)),
            button('另存原件', () => window.Harmony.saveLocalOriginal(file.id)),
            button('联查', () => findMatches(stemOf(file), file)),
          );
          details.append(element('p', '', `${file.kind.toUpperCase()} · ${file.size.toLocaleString('zh-CN')} 字节`), actions);
        }
        details.scrollIntoView({block:'nearest'});
      };
      row.append(details);
      list.append(row);
    }
    results.replaceChildren(list);
  }

  function setImporting(active) {
    importing = active;
    folderButton.disabled = active;
    zipButton.disabled = active;
  }

  function importProject(mode) {
    if (importing) return;
    request++;
    setImporting(true);
    status.textContent = '请选择要导入的本地工程…';
    try {
      window.Harmony.importLocalProject(mode);
    } catch (error) {
      window.ProjectLibrary.error(error.message);
    }
  }

  function openOriginal(file) {
    closeDirectory(false);
    window.LocalProjectPreview.open(file, project.files);
  }

  function partPrefix(stem) {
    // Preserve numeric revisions and allow mixed Latin / Chinese descriptions.
    return stem.match(/^([A-Za-z]+[0-9]+_[0-9]+)(?=[_\s]+[^0-9])/)?.[1] ||
      stem.match(/^(.+?)[_\s]+(?=[\u3400-\u9fff])/)?.[1];
  }
  function codeFromSheet(stem, index) {
    const name=canonical(stem);
    if (index.byCode.has(name)) return name;
    for (let i=name.length-1; i>0; --i) {
      if (!/[_\s]/.test(name[i]) || /[0-9]/.test(name[i+1])) continue;
      const candidate=name.slice(0,i).trim();
      if (index.byCode.has(candidate)) return candidate;
    }
    return canonical(partPrefix(stem));
  }

  let indexPromise;
  const canonical = text => String(text ?? '').normalize('NFC').trim().toUpperCase();
  function group(map, key, row) {
    if (!key) return;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row);
  }
  function indexSheet(sheet, file, index) {
    const partColumns = new Set(), drawingColumns = new Set();
    const firstByColumn = new Map();
    for (const row of sheet.rows) {
      const {codes,drawings}=LinkedDocs.workbookColumns(row, true);
      if (codes.length || drawings.length) {
        codes.forEach(column=>partColumns.add(column));
        drawings.forEach(column=>drawingColumns.add(column));
        continue;
      }
      if (!partColumns.size) continue;
      const drawingCodes = Array.from(drawingColumns, col => row.cells.get(col)?.trim()).filter(Boolean);
      for (const column of partColumns) {
        const code = row.cells.get(column)?.trim();
        if (!code) continue;
        const match = { sheet:sheet.active, column, code, number:row.number, drawingCodes, file };
        const identity = canonical(code), key = column + ':' + identity;
        const first = firstByColumn.get(key);
        if (first) first.duplicate = match.duplicate = true;
        else firstByColumn.set(key, match);
        group(index.byCode, identity, match);
        for (const value of drawingCodes) group(index.byDrawing, canonical(value), match);
      }
    }
  }
  function buildIndex() {
    if (indexPromise) return indexPromise;
    const current = project;
    indexPromise = (async () => {
      const index = { byCode:new Map(), byDrawing:new Map(), errors:[] };
      for (const file of current.files) {
        if (current !== project) throw new Error('工程已切换');
        if (kindOf(file) !== 'xlsx') continue;
        try {
          const book = await window.LinkedDocs.loadWorkbook(urlFor(file));
          for (const name of book.sheetNames) {
            try { indexSheet(book.read(name),file,index); }
            catch (error) { index.errors.push(`${file.path} · ${name} · ${error.message}`); }
          }
        } catch (error) { index.errors.push(`${file.path} · ${error.message}`); }
      }
      if (current === project && index.errors.length) indexPromise = undefined;
      return index;
    })();
    return indexPromise;
  }
  async function related(target, source, alias = '') {
    const current = project;
    const index = await buildIndex();
    if (current !== project) return null;
    const prefix = (source || alias) && codeFromSheet(target,index);
    const keys = new Set([target, alias, prefix].filter(Boolean).map(canonical));
    const matches = new Set();
    for (const key of keys) for (const row of index.byCode.get(key) || []) matches.add(row);
    if (source && drawingKinds.has(kindOf(source))) {
      for (const row of index.byDrawing.get(canonical(stemOf(source))) || []) matches.add(row);
    }
    const drawings = new Set();
    for (const match of matches) {
      keys.add(canonical(match.code));
      for (const key of match.drawingCodes) drawings.add(canonical(key));
    }
    const files = current.files.filter(file => {
      if (file === source) return false;
      const stem = stemOf(file);
      return keys.has(canonical(stem)) || keys.has(codeFromSheet(stem,index)) ||
        (drawingKinds.has(kindOf(file)) && drawings.has(canonical(stem)));
    });
    return { files, rows:[...matches], errors:index.errors, byCode:index.byCode };
  }

  async function findMatches(query, source) {
    const target = query.trim();
    if (importing) {
      status.textContent = '工程正在导入，请稍候。';
      return;
    }
    if (!target) {
      status.textContent = '请输入零件编号。';
      codeInput.focus();
      return;
    }
    const id = ++request;
    const fromResult = lookup.isConnected;
    status.textContent = `正在查找「${target}」…`;
    try {
      const result = await related(target, source);
      if (id !== request || !result || (fromResult && !lookup.isConnected)) return;
      status.textContent = ''; closeDirectory(false);
      const {files, rows, errors} = result;
      if (rows.length === 1 && !errors.length) openMatch(target, {files, rows, errors}, rows[0]);
      else showFindings(target, {files, rows, errors});
    } catch (error) { if (id === request) status.textContent = error.message; }
  }

  // Move the same field and action between the directory and the original sheet.
  function lookupBar(target, result, showFiles = false) {
    codeInput.value = target;
    matchButton.textContent = '联查';
    matchButton.setAttribute('aria-label', '按编号联查');
    lookup.replaceChildren(codeInput, matchButton);
    if (showFiles && (result.files.length || result.rows.length > 1 || result.errors.length)) {
      const choices = result.rows.length > 1 || result.errors.length;
      const files = button(choices ? '候选' : `文件 ${result.files.length}`, () => showFindings(target, result));
      files.setAttribute('aria-label', choices ? '返回联查候选' : `查看 ${result.files.length} 个关联文件`);
      lookup.append(files);
    }
    const back = button('目录', showDirectory);
    back.setAttribute('aria-label', '返回工程目录');
    lookup.append(back, status);
    return lookup;
  }
  function openMatch(target, result, row) {
    window.LinkedDocs.openWorkbook({
      url: urlFor(row.file), sheet: row.sheet, keyColumn: row.column, rowNumber: row.number, code: row.code,
      lookup: { controls: () => lookupBar(target, result, true), source: row.file.path },
    });
  }
  function showFindings(target, result) {
    const { files: related, rows: matches, errors } = result;
    const content = window.LinkedDocs.openContent(`工程联查 · ${target}`);
    content.append(lookupBar(target, result));
    content.append(element('p', '', related.length || matches.length
      ? `${related.length} 个关联文件 · ${matches.length} 处清单命中`
      : '未找到同名文件或清单中的对应编号。'));
    if (errors.length) {
      const failures = element('details');
      const list = element('ul');
      for (const error of errors) list.append(element('li', '', error));
      failures.append(element('summary', '', `${errors.length} 项清单读取失败`), list);
      content.append(failures);
    }
    if (related.length) {
      const list = element('ul', 'local-project-list');
      for (const file of related) {
        const row = element('li');
        row.append(element('p', '', file.path), button('查看原件', () => openOriginal(file)));
        list.append(row);
      }
      content.append(element('h3', '', '关联文件'), list);
    }
    if (matches.length) {
      const list = element('ul', 'local-project-list');
      for (const match of matches) {
        const row = element('li');
        const label = `${match.file.path} · ${match.sheet} · 第 ${match.number} 行 · ${match.column} 列 · ${match.code}`;
        row.append(
          element('p', '', match.duplicate ? `${label}（该列有重复编号）` : label),
          button('定位原表行', () => openMatch(target, result, match)),
        );
        list.append(row);
      }
      content.append(element('h3', '', matches.length > 1 ? '多处清单命中，请核对后选择' : '清单原表'), list);
    }
  }

  function showDirectory() {
    request++;
    window.LinkedDocs?.clear();
    if (lookup.hasChildNodes()) {
      matchButton.textContent = '按编号联查';
      controls.append(codeInput, matchButton);
      panel.insertBefore(status, count);
      lookup.replaceChildren();
    }
    setOpen(true);
    if (!restored) {
      restored = true;
      window.Harmony.restoreLocalProject();
    }
    folderButton.focus({preventScroll:true});
  }

  launcher.addEventListener('click', showDirectory);
  search.addEventListener('input', renderDirectory);
  codeInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing) findMatches(codeInput.value);
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.isComposing) {
      event.stopPropagation();
      closeDirectory();
    }
  });
  function partFromModel(name, index, assembly) {
    const basename = name.replace(/\\/g,'/').split('/').at(-1);
    // Only strip an instance suffix after a format or a known part stem. A trailing number can be a real revision.
    let stem = basename.replace(/\.sld(prt|asm)(?:-\d+)?$/i, '');
    const noInstance = stem.replace(/-\d+$/, '');
    if (stem !== noInstance && !project.files.some(f=>canonical(stemOf(f))===canonical(stem)) &&
        project.files.some(f=>canonical(stemOf(f))===canonical(noInstance))) stem = noInstance;
    const code = partPrefix(stem) || stem;
    const title = stem === code ? stem : stem.slice(code.length).replace(/^[_ ]+/,'');
    const identity = canonical(code);
    const storageKey = JSON.stringify([project.snapshot, assembly.path, index, name]);
    return { index, name:title || code, code, stem, identity, storageKey, assembly:assembly.path };
  }
  const bindingKey = part => 'kantu.links.v1:' + part.storageKey;
  function bindings(part) {
    const raw = localStorage.getItem(bindingKey(part));
    if (raw === null) return {};
    try {
      const links = JSON.parse(raw);
      if (links && typeof links === 'object' && !Array.isArray(links) &&
          Object.values(links).every(value => typeof value === 'string')) return links;
    } catch { /* Keep the original value intact. */ }
    throw new Error('绑定记录格式异常，原记录已保留。');
  }
  function changeBinding(part, kind, key, feedback, done) {
    try {
      const next = bindings(part);
      if (key) next[kind] = key; else delete next[kind];
      localStorage.setItem(bindingKey(part), JSON.stringify(next));
    } catch (error) { feedback.textContent = '绑定未更新，原记录已保留。' + error.message; return; }
    done();
  }
  const choiceName = row => `${row.file.path} · ${row.sheet} · ${row.column}${row.number} · ${row.code}`;
  const rowKey = row => JSON.stringify([row.file.path,row.sheet,String(row.number),row.column,row.code]);
  const labelFor = part => part.name === part.code ? part.name : `${part.code} ${part.name}`;
  function bindOptions(part, kind, items, host, onPick) {
    const choices = element('section','cad-choices');
    const filter = input('筛选文件或清单编号','search');
    const list = element('div','cad-list');
    const feedback = element('p','');
    const show = () => {
      list.replaceChildren();
      const query = canonical(filter.value);
      const filtered = items.filter(item=>canonical(item.label).includes(query));
      feedback.textContent = `${filtered.length} 项 · 仅绑定到 ${labelFor(part)}（实例 ${part.index + 1}）`;
      for (const item of filtered.slice(0,80)) {
        list.append(button('绑定 · ' + item.label, () => {
          changeBinding(part,kind,item.key,feedback,onPick);
        }));
      }
      if (filtered.length > 80) list.append(element('p','','请缩小筛选范围，当前显示前 80 项。'));
    };
    filter.addEventListener('input',show); show(); choices.append(filter,feedback,list); host.append(choices);
  }
  function openSheet(part, row, dock=true) {
    return LinkedDocs.openWorkbook({ url:urlFor(row.file), dock, sheet:row.sheet, keyColumn:row.column, code:row.code, rowNumber:row.number,
      locateCell: (sheet,number,column,value) => {
        if (row.sheet===sheet && String(number)===String(row.number) && row.column===column && row.code===value) return part.code;
        return column===row.column && RobotoRepo.hasPart(value) ? value : null;
      } });
  }
  const pdfOrDrawing = file => ['pdf','slddrw'].includes(kindOf(file));
  async function openRelated(part, kind, choose=false) {
    const host = LinkedDocs.openContent(kind==='drawing' ? '零件图纸' : kind==='bom' ? '零件清单' : '工程原件',true);
    const current = project;
    try {
      const manual = bindings(part);
      const showFile = (file, coupled=false) => RobotoPreview.open(file,current.files,true,coupled ? part.code : '',coupled ? part : null);
      if (kind === 'files') {
        const query = input('筛选工程资料','search');
        const list = element('div','cad-list');
        const render = () => {
          list.replaceChildren();
          for (const file of current.files.filter(f=>['xlsx','pdf','slddrw','docx','pptx','urdf','md'].includes(f.kind) && canonical(f.path).includes(canonical(query.value))).slice(0,100)) {
            list.append(button(file.path,()=>showFile(file, file.path===manual.drawing)));
          }
        };
        query.oninput = render; render();
        host.append(element('h3','','工程原件'), query, list); return;
      }
      host.textContent = '正在查找关联原件…';
      const info = await related(part.stem, null, part.code);
      if (!host.isConnected || !info || current!==project) return;
      host.replaceChildren();
      const drawing = kind==='drawing';
      // Only enumerate every file / row when restoring or editing an explicit binding.
      let choices = [];
      if (choose || manual[kind]) {
        choices = drawing ? current.files.filter(pdfOrDrawing).map(file=>({label:file.path,key:file.path,file})) :
          Array.from(info.byCode.values()).flat().map(row=>({label:choiceName(row),key:rowKey(row),row}));
      }
      const direct = manual[kind] && choices.find(item=>item.key===manual[kind]);
      if (choose) {
        host.append(element('h3','',drawing?'绑定零件图纸':'绑定清单行'));
        if (direct) host.append(element('p','','已绑定 · '+direct.label),button('解除绑定',()=>{
          const feedback=element('p',''); host.append(feedback);
          changeBinding(part,kind,null,feedback,()=>openRelated(part,kind));
        }));
        host.append(button('返回资料',()=>openRelated(part,kind)));
        bindOptions(part,kind,choices,host,()=>openRelated(part,kind)); return;
      }
      let candidates = drawing ? info.files.filter(pdfOrDrawing) : info.rows;
      if (drawing && candidates.some(file=>file.kind==='pdf')) candidates=candidates.filter(file=>file.kind==='pdf');
      if (manual[kind] && !direct) { host.append(element('p','','绑定原件已变化，请重新选择。')); candidates=[]; }
      const picked = direct ? direct.file || direct.row : candidates.length===1 ? candidates[0] : null;
      if (picked && (!info.errors.length || direct || drawing)) {
        if (drawing) return showFile(picked,true);
        return openSheet(part,picked);
      }
      if (info.errors.length) host.append(element('p','','部分清单未读入 · '+info.errors.join('、')));
      if (candidates.length) {
        host.append(element('h3','',`找到 ${candidates.length} 项，请核对版本后选择`));
        for (const item of candidates) host.append(button(drawing?item.path:choiceName(item),()=>drawing?showFile(item,true):openSheet(part,item)));
      }
      host.append(button(drawing?'绑定图纸':'绑定清单行',()=>openRelated(part,kind,true)));
      if (!candidates.length && drawing && !manual.drawing) {
        const drafts=element('div',''); host.append(drafts); window.PartDrafts?.render(part,drafts);
      } else if (!candidates.length && !drawing) host.append(element('p','','未找到编号相同的清单行，请手动关联。'));
    } catch (error) { if (host.isConnected) host.textContent = error.message; }
  }

  window.ProjectLibrary = {
    partFromModel, openRelated, bindings,
    current: () => project,
    file: id => project?.files.find(file=>file.id===id),
    loaded(manifest) {
      const initialRestore = !restored && !project && !importing && dialog.hidden;
      restored = true;
      request++;
      setImporting(false);
      if (project && project.snapshot !== manifest.snapshot) {
        window.LinkedDocs.clear(); window.clearProjectModel?.();
        document.body.classList.add('kantu-home');
      }
      indexPromise = undefined; window.LinkedDocs.resetWorkbooks();
      project = manifest;
      search.value = '';
      codeInput.value = '';
      status.textContent = manifest.files.length ? '工程已导入。' : '工程目录中没有可列出的文件。';
      renderDirectory();
      if (initialRestore) window.KantuPrefs?.onRestore?.(manifest);
    },
    error(message) {
      setImporting(false);
      status.textContent = message || '无法导入本地工程。';
    },
  };
  renderDirectory();
})();
