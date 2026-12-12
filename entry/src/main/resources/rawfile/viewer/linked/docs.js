(() => {
  const resource = 'https://cadviewer.local/linked/';
  const sample = {
    code: 'ARM-01',
    name: '示例连杆',
    drawing: { page: 2, detail: '详图 A', bounds: [199 / 612, 310 / 792, 124 / 612, 129 / 792] },
    parts: { sheet: '零件清单', keyColumn: 'A' },
  };
  const byId = (id) => document.getElementById(id);
  const entry = byId('linked-demo');
  const part = byId('linked-part');
  const dialog = byId('linked-doc');
  const title = byId('linked-title');
  const body = byId('linked-body');
  const workspace = byId('viewer-workspace');
  const dockPart = byId('linked-dock-part');
  const dockTabs = byId('linked-dock-tabs');
  let request = 0;
  let sampleRequest = 0;
  let activeDrawing = sample.drawing;
  let activeRenderer;
  let engineeringSource;

  function setText(text) {
    const line = document.createElement('p');
    line.textContent = text;
    body.replaceChildren(line);
  }

  function openDocument(label, dock = false) {
    if (dialog.open && dialog.classList.contains('linked-docked') !== dock) dialog.close();
    workspace.classList.toggle('has-linked-dock', dock);
    dialog.classList.toggle('linked-docked', dock);
    dockPart.hidden = !dock;
    dockTabs.hidden = !dock;
    window.PreviewPlugins?.close();
    title.textContent = label;
    engineeringSource = { label: String(label) };
    document.getElementById("linked-review").hidden = true;
    window.WorkspaceUI?.documentChanged();
    if (!dialog.open) {
      if (dock) dialog.show();
      else dialog.showModal();
    }
    body.scrollTop = 0;
    return ++request;
  }

  function openPdf(drawing, render) {
    activeDrawing = drawing;
    activeRenderer = render;
    const id = openDocument(`PDF 图纸 · 第 ${drawing.page} 页`, drawing.dock);
    engineeringSource = { label: `${drawing.name || "PDF 图纸"} · 第 ${drawing.page} 页`, sample: drawing.reviewKey || "", drawing: id };
    window.EngineeringChat?.documentChanged();
    setText('正在打开图纸…');
    render(drawing.page, id);
  }

  function openDrawing() {
    openPdf(sample.drawing, (page, id) => window.Harmony.renderLinkedDrawing(page, id));
  }

  function showDrawing(id, url, error, pages = 0) {
    if (id !== request || !dialog.open) return;
    if (error) {
      setText(error);
      return;
    }
    const page = document.createElement('div');
    page.className = 'linked-page';
    const img = document.createElement('img');
    img.alt = `${activeDrawing.name ?? 'ARM-01 示例图纸'}，第 ${activeDrawing.page} 页`;
    img.onload = () => {
      if (img.naturalHeight) page.style.setProperty("--drawing-ratio", String(img.naturalWidth / img.naturalHeight));
    };
    img.src = url;
    const marker = document.createElement('div');
    marker.className = 'linked-marker';
    page.append(img);
    if (activeDrawing.bounds) {
      marker.textContent = activeDrawing.detail;
      const [left, top, width, height] = activeDrawing.bounds.map((value) => `${value * 100}%`);
      Object.assign(marker.style, { left, top, width, height });
      page.append(marker);
    }
    body.replaceChildren();
    const review = document.getElementById("linked-review");
    review.hidden = !activeDrawing.reviewKey || activeDrawing.page !== 1;
    review.onclick = () => window.DrawingReview?.openFromDrawing(activeDrawing.reviewKey);
    window.WorkspaceUI?.documentChanged();
    if (activeDrawing.browse && pages > 1) {
      const controls = document.createElement('div');
      controls.className = 'linked-actions';
      for (const [label, step] of [['上一页', -1], ['下一页', 1]]) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'chip';
        item.textContent = label;
        const target = activeDrawing.page + step;
        item.disabled = target < 1 || target > pages;
        item.onclick = () => openPdf({ ...activeDrawing, page: target }, activeRenderer);
        controls.append(item);
      }
      body.append(controls);
    }
    body.append(page);
    if (activeDrawing.partCode) {
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", "在 3D 中定位 " + activeDrawing.partCode);
      img.onclick = () => window.RobotoRepo?.locatePart(activeDrawing.partCode);
      img.onkeydown = (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); img.click(); } };
    }
    const drawing = activeDrawing;
    const renderer = activeRenderer;
    if (drawing.documentKey) window.PdfReview?.mount({container:body,image:img,page:drawing.page || 1,pages,
      name:drawing.name || drawing.title, key:drawing.documentKey, part:drawing.part || null,
      goPage: target => openPdf({...drawing, page:target},renderer)});
  }

  // The manifest owns file identity. Share one extraction and one decoded row set per sheet.
  const books = new Map();
  const numberHeader = /^(?:零件|零部件|部件|物料|产品|材料|配件|物品)(?:编号|编码|号|代号|代码)$|^(?:料号|货号|品号|pn|sku|part(?:number|no|code|#|id)|material(?:number|no|code)|manufacturerpart(?:number)?|mpn)$/i;
  const fallbackHeader = /^(?:型号|编码|编号|code)$/i;
  const drawingHeader = /^(?:图号|图纸(?:号|编号|编码)|drawing(?:number|no|code|#))$/i;
  const nameHeader = /^(?:(?:零件|物料|产品|部件|材料|元件)?名称|品名|partname|name|description)$/i;
  const quantityHeader = /^(?:(?:单台|总|需求|装配|采购|每套|单套)?(?:数量|用量)|qty|quantity|count|pcs|amount|总数|件数)(?:[(（].*?[）)])?$/i;
  const columnLabel = value => String(value ?? '').trim().replace(/[.\s_：:-]/g,'');
  function isHeaderOrTotal(id, draw, title, amount) {
    const code = columnLabel(id);
    return /^(?:合计|总计|小计|total|subtotal)$/i.test(columnLabel(id||draw||title)) ||
      numberHeader.test(code) || fallbackHeader.test(code) || drawingHeader.test(columnLabel(draw)) ||
      (nameHeader.test(columnLabel(title)) && quantityHeader.test(columnLabel(amount)));
  }
  function workbookColumns(row, linksOnly = false) {
    const codes = [], drawings = [], fallback = [];
    let name, qty;
    for (const [column, value] of row.cells) {
      if (!value) continue;
      const label = columnLabel(value);
      if (numberHeader.test(label)) codes.push(column);
      else if (drawingHeader.test(label)) drawings.push(column);
      else if (fallbackHeader.test(label)) fallback.push(column);
      if (linksOnly) continue;
      if (!name && nameHeader.test(label)) name = column;
      if (!qty && quantityHeader.test(label)) qty = column;
    }
    return { codes: codes.length || drawings.length ? codes : fallback, drawings, name, qty };
  }

  const decoder = new TextDecoder();
  const parser = new DOMParser();
  function decodeWorkbook(buffer) {
    const files = window.fflate.unzipSync(new Uint8Array(buffer), {
      filter: (file) => file.originalSize <= 2_000_000 && /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[\w.-]+\.xml)$/.test(file.name),
    });
    const xml = (path) => {
      const bytes = files[path];
      if (!bytes) throw new Error('工作簿缺少 ' + path);
      const doc = parser.parseFromString(decoder.decode(bytes), 'application/xml');
      if (doc.getElementsByTagName('parsererror').length) throw new Error('表格文件无法读取');
      return doc;
    };
    const elements = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));
    const sheets = elements(xml('xl/workbook.xml'), 'sheet');
    const sheetNames = sheets.map(item => item.getAttribute('name'));
    const relations = elements(xml('xl/_rels/workbook.xml.rels'), 'Relationship');
    const richText = node => {
      const first = node.firstElementChild;
      if (first?.localName === 't' && !first.nextElementSibling) return first.textContent;
      return elements(node, 't').map(text => text.textContent).join('');
    };
    const shared = files['xl/sharedStrings.xml'] ? elements(xml('xl/sharedStrings.xml'), 'si').map(richText) : [];
    const parsed = new Map();
    return { sheetNames, read(sheetName = sheetNames[0]) {
      if (parsed.has(sheetName)) return parsed.get(sheetName);
      const sheet = sheets.find(item => item.getAttribute('name') === sheetName);
      if (!sheet) throw new Error('找不到工作表「' + sheetName + '」');
      const id = sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      const target = relations.find(item => item.getAttribute('Id') === id)?.getAttribute('Target');
      if (!target) throw new Error('表格缺少工作表地址');
      const sheetPath = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
      const rows = elements(xml(sheetPath), 'row').map(row => {
        const cells = new Map();
        // A worksheet row contains direct c children. Avoid a live XML collection per cell.
        for (let cell = row.firstElementChild; cell; cell = cell.nextElementSibling) {
          if (cell.localName !== 'c') continue;
          const column = cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
          if (!column) continue;
          const type = cell.getAttribute('t');
          if (type === 'inlineStr') cells.set(column, richText(cell));
          else {
            let node = cell.firstElementChild;
            while (node && node.localName !== 'v') node = node.nextElementSibling;
            const value = node?.textContent ?? '';
            if (type === 's' && value) {
              if (!/^\d+$/.test(value.trim()) || shared[Number(value)] === undefined) throw new Error('清单引用的共享字符串缺失');
              cells.set(column, shared[Number(value)]);
            } else cells.set(column, value);
          }
        }
        return { number: row.getAttribute('r'), cells };
      });
      const result = { rows, active: sheetName, sheets: sheetNames };
      parsed.set(sheetName, result);
      delete files[sheetPath];
      return result;
    }};
  }
  function loadWorkbook(url) {
    if (books.has(url)) return books.get(url);
    const pending = fetch(url).then(response => {
      if (!response.ok) throw new Error('清单文件无法打开');
      return response.arrayBuffer();
    }).then(decodeWorkbook).catch(error => {
      if (books.get(url) === pending) books.delete(url);
      throw error;
    });
    books.set(url, pending);
    return pending;
  }

  async function openWorkbook({ url, sheet, keyColumn, code, rowNumber, dock = false, locateCell, lookup }) {
    const id = openDocument(sheet ? `XLSX 清单 · ${sheet}` : 'XLSX 工作簿', dock);
    setText('正在读取清单…');
    try {
      const book = await loadWorkbook(url);
      if (id !== request || !dialog.open) return;
      const render = (sheetName) => {
      const { rows, active, sheets } = book.read(sheetName);
      const matches = code ? rows.filter(row => row.cells.get(keyColumn)?.trim() === code &&
        (rowNumber == null || String(row.number) === String(rowNumber))) : [];
      if (code && matches.length !== 1) throw new Error(matches.length ? '清单中有多条相同编号' : '清单里没有该零件');
      const match = matches[0];
      title.textContent = lookup && match ? `${lookup.source} · ${active} · ${keyColumn}${match.number}` :
        match ? `XLSX · ${active} · 第 ${match.number} 行` : `XLSX · ${active}`;
      window.WorkspaceUI?.documentChanged();
      const columns = Array.from(new Set(rows.flatMap((row) => Array.from(row.cells.keys()))));
      const table = document.createElement('table');
      table.className = 'linked-table';
      const tbody = table.createTBody();
      let target;
      for (const row of rows) {
        const tr = tbody.insertRow();
        const index = document.createElement('th');
        index.scope = 'row';
        index.textContent = row.number;
        tr.append(index);
        for (const column of columns) {
          const value = row.cells.get(column) ?? '';
          const cell = tr.insertCell();
          if (lookup && row === match && column === keyColumn) target = cell;
          const destination = dock && value.trim() ? (locateCell ? locateCell(active, row.number, column, value.trim()) :
            window.RobotoRepo?.hasPart(value.trim()) && value.trim()) : null;
          if (destination) {
            const locate = document.createElement('button');
            locate.type = 'button'; locate.className = 'chip'; locate.textContent = value;
            locate.setAttribute('aria-label', '在 3D 中定位 ' + destination);
            locate.onclick = () => {
              if (!window.RobotoRepo.locatePart(destination)) return;
              tbody.querySelector('.linked-target')?.classList.remove('linked-target');
              tr.classList.add('linked-target');
            };
            cell.append(locate);
          } else cell.textContent = value;
        }
        if (row === match) {
          tr.className = 'linked-target';
          target ??= tr;
        }
      }
      body.replaceChildren();
      if (lookup) body.append(lookup.controls());
      if (sheets.length > 1 && !code) {
        const selector = document.createElement('select');
        selector.setAttribute('aria-label', '工作表');
        for (const name of sheets) selector.add(new Option(name, name, name === active, name === active));
        selector.onchange = () => {
          try { render(selector.value); } catch (error) { setText(error.message); }
        };
        body.append(selector);
      }
      body.append(table);
      if (target && dock) {
        const row = target.getBoundingClientRect();
        const viewport = body.getBoundingClientRect();
        body.scrollTop += row.top - viewport.top - (body.clientHeight - row.height) / 2;
      } else if (target) {
        const locate = () => {
          if (id === request && dialog.open && target.isConnected) target.scrollIntoView({ block: 'center', inline: 'nearest' });
        };
        // The table gesture controls are inserted by a MutationObserver before first paint.
        if (lookup) requestAnimationFrame(locate);
        else locate();
      }
      };
      render(sheet);
    } catch (error) {
      if (id === request && dialog.open) {
        setText(error.message || '清单无法读取');
        if (lookup) body.prepend(lookup.controls());
      }
    }
  }

  function openParts() {
    return openWorkbook({ url: resource + 'parts.xlsx', ...sample.parts, code: sample.code });
  }

  function clear() {
    sampleRequest++;
    entry.disabled = false;
    part.hidden = true;
    if (dialog.open) dialog.close();
  }

  entry.addEventListener('click', () => {
    clear();
    entry.disabled = true;
    window.Harmony.openLinkedSample(sampleRequest);
  });
  for (const id of ['open', 'pick', 'solid', 'browse', 'scan', 'arm']) {
    byId(id).addEventListener('click', clear);
  }
  byId('linked-select').addEventListener('click', () => {
    openDocument(`${sample.code} · ${sample.name}`);
    body.replaceChildren();
    const actions = document.createElement('div');
    actions.className = 'linked-actions';
    for (const [label, open] of [['查看 PDF 图纸', openDrawing], ['定位 XLSX 清单', openParts]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.textContent = label;
      button.addEventListener('click', open);
      actions.append(button);
    }
    body.append(actions);
  });
  byId('linked-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    workspace.classList.remove('has-linked-dock');
    window.PreviewPlugins?.close();
    request++;
    body.replaceChildren();
  });
  window.LinkedDocs = {
    engineeringContext() { return dialog.open && engineeringSource ? { ...engineeringSource } : null; },
    clear,
    showDrawing,
    openPdf,
    openWorkbook,
    readWorkbook: (buffer, sheetName) => decodeWorkbook(buffer).read(sheetName),
    loadWorkbook, workbookColumns, isHeaderOrTotal,
    resetWorkbooks() { books.clear(); },
    openPartDock(name, actions, first = "drawing") {
      dockPart.textContent = name;
      const tabs = Array.from(dockTabs.querySelectorAll('button'));
      for (const tab of tabs) {
        tab.onclick = () => {
          if (tab.getAttribute('aria-pressed') === 'true') return;
          for (const item of tabs) item.setAttribute('aria-pressed', String(item === tab));
          actions[tab.dataset.document]?.();
        };
        tab.setAttribute('aria-pressed', 'false');
      }
      (tabs.find(tab => tab.dataset.document === first) || tabs[0]).click();
    },
    openContent(label, dock = false) {
      openDocument(label, dock);
      body.replaceChildren();
      const content = document.createElement('section');
      content.className = 'roboto-preview';
      body.append(content);
      return content;
    },
    sampleReady(id, success) {
      if (id !== sampleRequest) return;
      entry.disabled = false;
      part.hidden = !success;
    },
  };
})();
