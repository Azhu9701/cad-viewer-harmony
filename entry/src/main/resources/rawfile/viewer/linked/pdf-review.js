(() => {
  'use strict';
  const scaleSteps = [1, 1.5, 2, 3, 4, 6, 8];
  const verdicts = ['待复核', '一致', '不一致', '无法判断'];
  const drafts = new Map(); // Keep unsaved input while the user switches to the model or another page.
  let jump = null;

  function validPoint(point) {
    return point && [point.x, point.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1);
  }

  function readRecords(store) {
    const raw = localStorage.getItem(store);
    if (raw === null) return [];
    const records = JSON.parse(raw);
    // Keep unrecognised history intact. Never replace it with an empty list on a read error.
    if (!Array.isArray(records) || !records.every(record => {
      const box = record?.box;
      return typeof record?.id === 'string' && Number.isInteger(record.page) && record.page > 0 &&
        typeof record.dimension === 'string' && verdicts.includes(record.verdict) && validPoint(box) &&
        Number.isFinite(box.width) && Number.isFinite(box.height) && box.width > 0 && box.height > 0 &&
        box.x + box.width <= 1.000001 && box.y + box.height <= 1.000001 &&
        (record.target === null || validPoint(record.target));
    })) throw new Error('未知的复核记录格式');
    return records;
  }

  function mount({ container, image, page, pages, name, key, part, goPage }) {
    const sheet = image?.closest('.linked-page');
    if (!key || !Number.isInteger(page) || page < 1 || !container?.contains(sheet) || sheet.closest('.pdf-review')) return;
    const store = 'kantu-pdf-review-v1:' + key;
    const draftKey = JSON.stringify([key, page]);
    const title = String(name || 'PDF 图纸');
    const panel = document.createElement('section');
    panel.className = 'pdf-review';
    panel.setAttribute('aria-label', 'PDF 尺寸复核');
    panel.innerHTML = [
      '<div class="pr-bar">',
      '  <button type="button" data-pr="open" aria-expanded="false">尺寸复核</button>',
      '  <div class="pr-zoom"><button type="button" data-pr="minus" aria-label="缩小图纸">−</button>',
      '  <button type="button" data-pr="fit" aria-label="恢复适宽">100%</button>',
      '  <button type="button" data-pr="plus" aria-label="放大图纸">＋</button></div>',
      '</div>',
      '<div data-pr="tools" hidden>',
      '  <div class="pr-row"><button type="button" data-pr="pan">浏览</button>',
      '  <button type="button" data-pr="box">框选尺寸</button>',
      '  <button type="button" data-pr="target">引线落点</button>',
      '  <button type="button" data-pr="clear">移除落点</button></div>',
      '  <button type="button" data-pr="candidates" aria-expanded="false" hidden></button>',
      '  <div data-pr="options" role="group" aria-label="本页识别候选" hidden></div>',
      '  <p data-pr="scan" role="status"></p>',
      '  <div class="pr-row" data-pr="adopt" hidden></div>',
      '  <div data-pr="replace" role="alert" hidden><p data-pr="replaceText"></p>',
      '  <div class="pr-row"><button type="button" data-pr="keep">取消</button>',
      '  <button type="button" data-pr="proceed">继续</button></div></div>',
      '  <p data-pr="hint"></p>',
      '</div>',
      '<div class="pr-viewport" data-pr="viewport"></div>',
      '<div data-pr="details" hidden>',
      '  <div class="pr-bar"><strong data-pr="caption"></strong><button type="button" data-pr="new">新建复核</button></div>',
      '  <label>图纸尺寸与公差<input data-pr="dimension" placeholder="例如 ⌀8 +0/−0.10 mm" maxlength="240" autocomplete="off"></label>',
      '  <p data-pr="origin" hidden></p>',
      '  <div class="pr-row"><button type="button" data-pr="link">关联最近量测</button>',
      '  <button type="button" data-pr="unlink">解除关联</button>',
      '  <button type="button" data-pr="restore">恢复模型视点</button></div>',
      '  <p data-pr="feature"></p>',
      '  <label>特征说明（可手填）<input data-pr="note" maxlength="300" placeholder="例如 右视图中央孔"></label>',
      '  <label class="pr-verdict">人工判定<select data-pr="verdict"></select></label>',
      '  <label>问题与处理意见<textarea data-pr="issue" rows="2" maxlength="2000" placeholder="记录差异、疑点或复核依据"></textarea></label>',
      '  <div class="pr-row"><button type="button" data-pr="save">保存复核</button>',
      '  <button type="button" data-pr="export">导出交接单</button></div>',
      '  <p data-pr="status" role="status"></p>',
      '  <strong data-pr="history"></strong><ol data-pr="records"></ol>',
      '</div>',
    ].join('');
    const el = id => panel.querySelector(`[data-pr="${id}"]`);
    for (const text of verdicts) el('verdict').add(new Option(text, text));
    sheet.before(panel);
    const viewport = el('viewport');
    viewport.append(sheet);
    // The actual image defines the coordinates. Exclude the page border, scroll offsets and dock padding.
    const surface = document.createElement('div');
    surface.className = 'pr-surface';
    image.before(surface);
    surface.append(image);
    surface.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><rect/><line/><circle r="5"/><g/></svg>');
    const overlay = surface.querySelector('svg');
    const [rect, line, dot, tips] = overlay.children;
    const pct = n => (n * 100) + '%';
    function plot(box, target) {
      rect.style.display = box ? '' : 'none';
      if (box) for (const attr of ['x', 'y', 'width', 'height']) rect.setAttribute(attr, pct(box[attr]));
      line.style.display = dot.style.display = target && box ? '' : 'none';
      if (!box || !target) return;
      line.setAttribute('x1', pct(box.x + box.width / 2));
      line.setAttribute('y1', pct(box.y + box.height / 2));
      for (const axis of ['x', 'y']) {
        dot.setAttribute('c' + axis, pct(target[axis]));
        line.setAttribute(axis + '2', pct(target[axis]));
      }
    }

    let records = [], readable = true;
    try { records = readRecords(store); } catch { readable = false; }
    let current = drafts.get(draftKey) || {};
    let open = false, mode = 'pan', zoom = 1, drag = null;
    const fields = ['dimension', 'note', 'verdict', 'issue'];
    function say(text) { el('status').textContent = text; }
    function changed() {
      hideReplace();
      for (const field of fields) current[field] = el(field).value;
      current.zoom = zoom;
      drafts.set(draftKey, current);
      showOrigin();
      el('save').disabled = !readable;
      if (readable) say('尚未保存 · 切换模型或翻页后可继续填写');
    }
    for (const field of fields) el(field).oninput = () => {
      if (preview) { preview = null; paint(); }
      changed();
    };

    let suggestions, preview = null;
    const choices = el('candidates'), list = el('options');
    function setList(show) {
      list.hidden = !show;
      choices.setAttribute('aria-expanded', String(show));
      if (!choices.disabled) choices.textContent = show ? '收起候选' : preview ? `候选 · ${preview.text} ▾` : `本机识别 · ${suggestions?.length || 0} 条候选 ▾`;
    }
    choices.onclick = () => { hideReplace(); setList(list.hidden); };
    const sourceOf = text => !current.evidence ? 'manual' :
      text === current.evidence.text ? 'ocr-confirmed' : 'ocr-corrected';
    function origin(record) {
      const source = record.source === 'ocr-corrected' ? '本机识别 · 人工修正' :
        record.source === 'ocr-confirmed' ? '本机识别 · 已采用' : '手工录入';
      return source + ' · ' + (record.target ? record.targetSource === 'leader-confirmed' ? '已采用箭头' : '手动落点' : '落点未确认');
    }
    function showOrigin() {
      const text = el('dimension').value.trim();
      el('origin').hidden = !text;
      el('origin').textContent = origin({ ...current, source: sourceOf(text) }) +
        (current.evidence && current.evidence.text !== text ? ` · 识别原文 ${current.evidence.text}` : '');
    }
    // One scan per rendered page. Nothing is persisted until the user adopts and saves a result.
    function scan() {
      if (suggestions !== undefined) return;
      suggestions = [];
      choices.disabled = true; choices.hidden = false;
      choices.textContent = '本机识别中，可直接框选手填。';
      const run = () => {
        if (!panel.isConnected) return;
        try {
          if (!image.naturalWidth || !window.PdfOcr) throw Error();
          suggestions = window.PdfOcr.recognize(image);
          if (!suggestions.length) {
            choices.hidden = true;
            el('scan').textContent = '未识别到可靠尺寸。可放大后框选手填。';
            return;
          }
          suggestions.forEach((item, i) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = `${i+1}. ${item.text} · ${item.targets.length ? item.targets.length+' 个落点' : '落点不明'}`;
            button.onclick = () => previewItem(item);
            list.append(button);
          });
          choices.disabled = false;
          setList(false);
          el('scan').textContent = '';
        } catch {
          choices.hidden = true;
          el('scan').textContent = '本页无法自动识别，请框选手填。';
        }
      };
      if (image.complete) setTimeout(run, 0);
      else {
        image.addEventListener('load', run, { once: true });
        image.addEventListener('error', run, { once: true });
      }
    }
    function matchBox() {
      if (!suggestions?.length || el('dimension').value) return;
      const box = current.box;
      const hits = suggestions.filter(({box: b}) => b.x+b.width/2 >= box.x && b.x+b.width/2 <= box.x+box.width &&
        b.y+b.height/2 >= box.y && b.y+b.height/2 <= box.y+box.height);
      if (hits.length === 1) { preview = hits[0]; paint(); }
      else el('scan').textContent = hits.length ? '框内有多个候选，请从列表核对或手填。' : '框内未识别到可靠尺寸，请手填。';
    }
    function hideReplace() {
      el('replace').hidden = true;
      el('proceed').onclick = null;
    }
    function askReplace(question, apply) {
      el('replaceText').textContent = question;
      el('replace').hidden = false;
      el('proceed').onclick = () => { hideReplace(); apply(); };
      el('keep').focus({ preventScroll: true });
      el('replace').scrollIntoView({ block: 'nearest' });
    }
    el('keep').onclick = cancelPreview;
    function adopt(item, target) {
      const apply = () => {
        // Another dimension must not inherit the old judgment or linked feature.
        const next = { box: item.box, dimension: item.text, evidence: item, target: target || null, zoom };
        if (target) next.targetSource = 'leader-confirmed';
        load(next, true);
        changed();
        el('scan').textContent = target ? '已采用尺寸和落点，可手工修正。' : '已采用尺寸，落点可手动指定。';
      };
      if (drafts.has(draftKey)) askReplace('改用此候选？将替换本页未保存的尺寸、落点、关联和判定。已保存的记录保留。', apply);
      else apply();
    }
    function cancelPreview() {
      preview = null;
      setMode(current.box ? 'pan' : 'box');
      if (current.box) focusBox();
    }
    function paint() {
      plot(open && (preview?.box || current.box), !preview && current.target);
      tips.replaceChildren();
      const actions = el('adopt');
      actions.replaceChildren();
      actions.hidden = !preview;
      el('hint').hidden = !!preview;
      hideReplace();
      setList(false);
      if (!preview) {
        if (suggestions?.length) el('scan').textContent = '';
        return;
      }
      const item = preview;
      el('scan').textContent = '图像推测，待确认 · ' + (item.targets.length > 1 ? '多个箭头，按编号选落点或只用尺寸。' :
        item.targets.length ? '请核对原图和编号落点。' : '未找到可靠箭头，请手动指定。');
      function action(label, target) {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = label; button.onclick = () => adopt(item, target);
        actions.append(button);
      }
      action('只用尺寸');
      item.targets.forEach((target, i) => {
        const label = document.createElementNS(overlay.namespaceURI, 'text');
        label.setAttribute('x', pct(target.x)); label.setAttribute('y', pct(target.y));
        label.textContent = i ? '②' : '①'; tips.append(label);
        action('用尺寸和落点' + label.textContent, target);
      });
      const cancel = document.createElement('button');
      cancel.type = 'button'; cancel.textContent = '取消预览';
      cancel.onclick = cancelPreview; actions.append(cancel);
    }
    function previewItem(item) {
      preview = item;
      setMode('pan');
      frame(item.box, item.targets);
    }
    function frame(box, targets, scale) {
      const xs = [box.x, box.x+box.width, ...targets.map(t => t.x)];
      const ys = [box.y, box.y+box.height, ...targets.map(t => t.y)];
      const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
      setZoom(scale || Math.max(1, Math.min(8, .78/(x1-x0), .56/(y1-y0))), { x: (x0+x1)/2, y: (y0+y1)/2 });
    };

    function setMode(next) {
      drag = null;
      mode = open ? next : 'pan';
      for (const tool of ['pan', 'box', 'target']) el(tool).setAttribute('aria-pressed', String(mode === tool));
      el('target').disabled = !current.box;
      el('clear').hidden = !current.target;
      surface.classList.toggle('pr-picking', mode !== 'pan');
      if (!open || mode !== 'pan') preview = null;
      el('hint').textContent = mode === 'box' ? '拖框圈住尺寸和公差，或预览本机识别结果。' :
        mode === 'target' ? '轻点箭头所指的孔、边或轮廓。归属不明可留空。' :
        current.target ? '实心点为已选落点，可重新指定。' : '放大后滑动浏览，落点不确定可留空。';
      paint();
    }
    for (const tool of ['pan', 'box', 'target']) el(tool).onclick = () => setMode(tool);
    el('clear').onclick = () => { current.target = null; delete current.targetSource; changed(); setMode('pan'); };

    function point(event) {
      const bounds = image.getBoundingClientRect();
      const clamp = n => Math.max(0, Math.min(1, n));
      return { x: clamp((event.clientX - bounds.left) / bounds.width), y: clamp((event.clientY - bounds.top) / bounds.height) };
    }
    function selection(end) {
      return { x: Math.min(end.x, drag.x), y: Math.min(end.y, drag.y), width: Math.abs(end.x - drag.x), height: Math.abs(end.y - drag.y) };
    }
    overlay.onpointerdown = event => {
      if (mode === 'pan' || !image.naturalWidth || !event.isPrimary || event.button !== 0 || drag) return;
      event.preventDefault();
      overlay.setPointerCapture(event.pointerId);
      drag = { ...point(event), id: event.pointerId };
    };
    overlay.onpointermove = event => {
      if (drag?.id === event.pointerId && mode === 'box') plot(selection(point(event)), null);
    };
    overlay.onpointercancel = overlay.onlostpointercapture = event => {
      if (drag?.id === event.pointerId) setMode(mode);
    };
    overlay.onpointerup = event => {
      if (drag?.id !== event.pointerId) return;
      const end = point(event);
      if (mode === 'box') {
        const box = selection(end);
        const bounds = image.getBoundingClientRect();
        if (box.width * bounds.width < 4 || box.height * bounds.height < 4) {
          setMode('box');
          el('hint').textContent = '选框太小，请放大图纸后拖框。';
          return;
        }
        current.box = box;
        current.target = null;
        delete current.targetSource;
        delete current.evidence;
      } else { current.target = end; current.targetSource = 'manual'; }
      const picked = mode === 'box';
      setMode('pan');
      changed();
      if (picked) matchBox();
    };

    function setZoom(next, focus, preserveScroll = false) {
      const center = focus || { x: (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth,
        y: (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight };
      zoom = Number.isFinite(next) ? Math.max(1, Math.min(8, next)) : 1;
      sheet.style.width = zoom === 1 ? '' : pct(zoom);
      viewport.classList.toggle('pr-zoomed', zoom > 1);
      el('minus').disabled = zoom === 1;
      el('plus').disabled = zoom === scaleSteps.at(-1);
      el('fit').textContent = Math.round(zoom*100) + '%';
      if (!preserveScroll) {
        viewport.scrollLeft = center.x * viewport.scrollWidth - viewport.clientWidth / 2;
        viewport.scrollTop = center.y * viewport.scrollHeight - viewport.clientHeight / 2;
      }
      if (current === drafts.get(draftKey) && !preview) current.zoom = zoom;
    }
    el('minus').onclick = () => setZoom(scaleSteps.filter(step => step < zoom).at(-1));
    el('plus').onclick = () => setZoom(scaleSteps.find(step => step > zoom));
    el('fit').onclick = () => setZoom(1);
    window.KantuPrefs?.bindPage?.(viewport, sheet, { active: () => mode === 'pan', getZoom: () => zoom, setZoom });

    function showFeature() {
      const modelPart = current.part || part;
      const feature = current.feature;
      const label = [modelPart?.code, modelPart?.name].filter(Boolean).join(' · ');
      el('feature').textContent = [label, feature ? feature.text || feature.label : '尚未关联量测', feature?.details].filter(Boolean).join(' · ');
      el('unlink').hidden = !feature;
      el('restore').hidden = !current.view;
    }
    el('link').onclick = () => {
      const feature = window.lastCadFeature?.();
      if (!feature) { say('请先在 3D 中量测特征，返回此图后再关联。也可手填特征说明。'); return; }
      const modelPart = current.part || part;
      if (modelPart?.index >= 0 && feature.parts?.length && !feature.parts.some(p => p.index === modelPart.index)) {
        say('最近量测属于其他零件，请先核对零件再关联。'); return;
      }
      current.feature = JSON.parse(JSON.stringify(feature));
      changed();
      showFeature();
    };
    el('unlink').onclick = () => { current.feature = null; changed(); showFeature(); };
    el('restore').onclick = () => {
      const snapshot = { ...current.view, feature: current.feature || null };
      const ok = window.restoreCadView?.(JSON.parse(JSON.stringify(snapshot)));
      say(ok ? '已恢复保存时的模型视点' : '请先打开原模型，再恢复视点。');
    };

    function toggle(value) {
      open = value;
      // Keep the synthetic click following touchend off the underlying model link.
      surface.classList.toggle('pr-reviewing', open);
      el('tools').hidden = el('details').hidden = !open;
      el('open').setAttribute('aria-expanded', String(open));
      el('open').textContent = open ? '收起复核' : '尺寸复核' + (records.length ? ` · ${records.length}` : '');
      if (open) scan();
      setMode(current.box ? 'pan' : 'box');
    }
    el('open').onclick = () => toggle(!open);
    function focusBox() {
      const box = current.box;
      if (box) frame(box, current.target ? [current.target] : [], current.zoom || zoom);
      else setZoom(current.zoom || zoom);
    }
    function load(record, reveal) {
      current = record === drafts.get(draftKey) ? record : { ...record };
      for (const field of fields) el(field).value = current[field] || (field === 'verdict' ? verdicts[0] : '');
      const saved = !!current.id && current !== drafts.get(draftKey);
      el('caption').textContent = `第 ${page} 页 · ` + (current.id ? '复核记录' : '新复核');
      el('save').textContent = current.id ? '另存复核' : '保存复核';
      el('save').disabled = !readable || saved;
      el('new').textContent = drafts.has(draftKey) && saved ? '回到草稿' : '新建复核';
      preview = null;
      showFeature();
      showOrigin();
      toggle(reveal);
      if (reveal) focusBox();
      if (!readable) say('无法读取本机记录，已停止写入以保护原有数据。');
      else if (saved) say('这是已保存的记录。修改后将另存一条，保留原记录。');
      else say(drafts.has(draftKey) ? '尚未保存 · 已恢复本页草稿' : '仅保存在本机，导出交接单不含 PDF 原件。');
    }
    el('new').onclick = () => {
      const reset = () => {
        if (current === drafts.get(draftKey)) drafts.delete(draftKey);
        load(drafts.get(draftKey) || {}, true);
        panel.scrollIntoView({ block: 'start' });
      };
      if (current === drafts.get(draftKey)) askReplace('放弃本页未保存的复核，重新框选？', reset);
      else reset();
    };
    function locate(record) {
      if (record.page === page) {
        load(record, true);
        panel.scrollIntoView({ block: 'start' });
      } else if (typeof goPage === 'function' && !(pages > 0 && record.page > pages)) {
        jump = { key, page: record.page, id: record.id };
        goPage(record.page);
      } else say(`无法跳转。请核对原图第 ${record.page} 页。`);
    }
    function history() {
      el('export').disabled = !records.length;
      el('history').textContent = `本文件复核 · ${records.length} 条`;
      const list = el('records');
      list.replaceChildren();
      for (const record of records.slice().reverse()) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = `第 ${record.page} 页 · ${record.verdict} · ${record.dimension}`;
        const detail = document.createElement('small');
        detail.textContent = [new Date(record.createdAt).toLocaleString(), origin(record), record.issue].filter(Boolean).join(' · ');
        button.append(detail);
        button.onclick = () => locate(record);
        item.append(button);
        list.append(item);
      }
    }
    el('save').onclick = () => {
      if (preview) { say('请先采用或取消预览，再保存复核。'); return; }
      const dimension = el('dimension').value.trim();
      if (!current.box || !image.naturalWidth) { say('请在本页框选尺寸。'); setMode('box'); return; }
      if (!dimension) { say('请按原图录入尺寸与公差。'); el('dimension').focus(); return; }
      const snapshot = window.captureCadView?.() || current.view;
      const view = snapshot ? { ...snapshot } : null;
      // The latest 3D selection may have changed since linking. Keep only the explicit association.
      if (view) delete view.feature;
      const model = current.feature?.model;
      if (model && (model.signature !== view?.model?.signature || model.name !== view?.model?.name)) {
        say('量测与当前模型不匹配，请切回原模型或解除关联。'); return;
      }
      const record = {
        id: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        createdAt: new Date().toISOString(), previousId: current.id || null, page, zoom,
        imageSize: [image.naturalWidth, image.naturalHeight], box: current.box, target: current.target || null,
        source: sourceOf(dimension), targetSource: current.target ? current.targetSource || 'manual' : null,
        evidence: current.evidence, dimension, verdict: el('verdict').value, issue: el('issue').value.trim(),
        part: current.part || part || null, feature: current.feature || null, note: el('note').value.trim(), view,
      };
      try {
        const json = JSON.stringify([...readRecords(store), record]);
        localStorage.setItem(store, json);
        records = JSON.parse(json);
      } catch {
        say('本机写入失败，请检查存储空间与权限。原记录未覆盖，草稿仍在。'); return;
      }
      drafts.delete(draftKey);
      history();
      load(records.at(-1), true);
      say(view ? '复核与模型视点已保存到本机' : '复核已保存到本机，未记录模型视点');
    };
    el('export').onclick = async () => {
      const button = el('export');
      button.disabled = true;
      try {
        if (!window.CadExport?.save) { say('当前环境不支持导出。'); return; }
        const data = {
          format: 'kantu.pdf-review', version: 1, exportedAt: new Date().toISOString(),
          document: { key, name: title },
          coordinates: '页码从 1 开始。左上为原点，x 向右、y 向下，按页宽和页高归一化。box 为复核框，target 仅含用户采用或手点的落点。',
          sources: 'manual 手工录入，ocr-confirmed 采用本机识别，ocr-corrected 人工修正。evidence 为当时的识别候选，targets 是根据箭头形状推测的位置，不代表用户判定。',
          records: readRecords(store),
        };
        const file = title.replace(/\.pdf$/i, '').slice(0, 96);
        const saved = await window.CadExport.save(`${file}-复核.json`, JSON.stringify(data, null, 2));
        say(saved ? `已导出 ${data.records.length} 条记录，不含 PDF 原件` : '已取消导出');
      } catch { say('导出失败，本机记录仍保留。'); }
      finally { button.disabled = false; }
    };

    const selected = jump?.key === key && jump.page === page && records.find(item => item.id === jump.id);
    jump = null;
    history();
    load(selected || current, !!selected || drafts.has(draftKey));
    if (!open) setZoom(1);
    if (!image.complete) image.addEventListener('load', focusBox, { once: true });
  }

  window.PdfReview = { mount };
})();