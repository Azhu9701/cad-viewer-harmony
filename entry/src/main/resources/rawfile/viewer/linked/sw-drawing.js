// SolidWorks modern drawing cache. See openswx internal/modern_parser.cc and
// drawing_display_list_geometry.cc for the stream header and text commands.
// The preview is only the paper background. Selection comes from the original
// object IDs shared by Definition and DisplayLists, in sheet coordinates.
(() => {
  'use strict';
  const utf8 = new TextDecoder();
  const utf16 = new TextDecoder('utf-16le');
  const viewOf = a => new DataView(a.buffer, a.byteOffset, a.byteLength);
  const crcTable = Uint32Array.from({ length: 256 }, (_, v) => {
    for (let i = 0; i < 8; i++) v = (v >>> 1) ^ ((v & 1) ? 0xedb88320 : 0);
    return v;
  });

  function crc32(bytes) {
    let v = -1;
    for (let i = 0; i < bytes.length; i++) v = (v >>> 8) ^ crcTable[(v ^ bytes[i]) & 255];
    return ~v >>> 0;
  }

  function streamReader(bytes) {
    const wanted = new Set(['swXmlContents/KeyWords', 'Contents/Definition', 'Contents/DisplayLists', 'PreviewPNG', 'SheetPreviews/SheetNames']);
    const entries = new Map();
    const a = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const d = viewOf(a), key = a[7] & 7;
    const word = i => d.getUint32(i, true);
    let budget = 64 * 1024 * 1024;
    for (let i = a.indexOf(20); i >= 0 && i + 26 <= a.length; i = a.indexOf(20, i + 1)) {
      if (word(i) !== 0x60014 || d.getUint16(i + 4, true) !== 8) continue;
      const size = word(i + 18), packed = word(i + 14), n = word(i + 22);
      const start = i + 26 + n, end = start + packed;
      if (!packed || !size || !n || n > 64 || end > a.length) continue;
      let name = '';
      for (let j = i + 26; j < start; j++) name += String.fromCharCode(((a[j] << key) | (a[j] >>> (8 - key))) & 255);
      if (!wanted.has(name) && !/^Images\/Sheet_\d{1,5}$/.test(name)) continue;
      // Index offsets first. Multi-sheet drawings do not use PreviewPNG, and
      // a single-sheet drawing does not need to inflate two copies of its image.
      if (size > budget || packed > budget) continue;
      entries.set(name, { start, end, size, crc: word(i + 10), older: entries.get(name) });
    }
    return name => {
      // Directory entries can repeat the stream marker. Accept only a payload
      // whose decoded length and CRC both match.
      for (let item = entries.get(name); item; item = item.older) {
        const { start, end, size, crc } = item;
        if (size > budget) continue;
        budget -= size;
        let data;
        try {
          data = window.fflate.inflateSync(a.subarray(start, end), { out: new Uint8Array(size + 1) });
        } catch { continue; }
        if (data.length === size && crc32(data) === crc) return data;
      }
    };
  }

  // MFC Unicode CString. Extended lengths are used by long notes.
  function eachString(a, callback) {
    const d = viewOf(a);
    let count = 0;
    for (let i = a.indexOf(255); i >= 0 && i + 4 <= a.length; i = a.indexOf(255, i + 1)) {
      if (a[i + 1] !== 254 || a[i + 2] !== 255) continue;
      let n = a[i + 3], start = i + 4;
      if (n === 255 && start + 2 <= a.length) { n = d.getUint16(start, true); start += 2; }
      const end = start + n * 2;
      if (!n || n > 8192 || end > a.length) continue;
      if (++count > 200000) throw new Error('原件文字记录过多');
      const value = utf16.decode(a.subarray(start, end));
      if (!value.includes('\0')) { callback(i, value, end); i = end - 1; }
    }
  }

  // SheetNames gives the zero-based index of Images/Sheet_N. Keywords may be
  // unordered and includes sheet templates, which are not additional pages.
  function sheetInfo(xml, table) {
    if (!xml) throw new Error('缺少工程图页信息');
    const decoded = utf8.decode(xml);
    const start = decoded.indexOf('<?xml');
    if (start < 0 || /<!(DOCTYPE|ENTITY)/i.test(decoded)) throw new Error('无法读取工程图页信息');
    const documentXml = new DOMParser().parseFromString(decoded.slice(start), 'application/xml');
    const metadata = new Map(), withViews = [];
    for (const node of documentXml.querySelectorAll('Keywords > Sheet')) {
      const name = node.getAttribute('Name'), id = node.getAttribute('id');
      if (!name || metadata.has(name) || !/^\d+$/.test(id)) throw new Error('图纸名称或编号不明确');
      const references = new Map();
      for (const view of node.querySelectorAll('View')) {
        const key = view.getAttribute('Name');
        if (key) references.set(key, view.textContent.trim().split(/[\\/]/).pop());
      }
      metadata.set(name, { id: Number(id), type: node.getAttribute('Type'), references });
      if (references.size) withViews.push(name);
    }
    const names = [];
    if (table?.length >= 2) {
      const count = viewOf(table).getUint16(0, true);
      let next = 2;
      eachString(table, (pos, value, end) => {
        if (pos !== next || names.length >= count) throw new Error('工程图页索引损坏');
        names.push(value); next = end;
      });
      if (count !== names.length) throw new Error('工程图页索引不完整');
    } else if (withViews.length === 1) {
      // A sheet without views may still exist. Never infer that a single
      // populated entry is the only page if its sheet type repeats.
      const first = metadata.get(withViews[0]);
      if (first.type && [...metadata.values()].filter(m => m.type === first.type).length === 1) names.push(withViews[0]);
    }
    const pages = new Map(), ids = new Set();
    for (const name of names) {
      const info = metadata.get(name);
      if (!info || pages.has(name) || ids.has(info.id)) throw new Error('无法核对工程图页名与编号');
      ids.add(info.id);
      pages.set(name, { name, id: info.id, views: [], dimensions: [], annotations: [], unplacedViews: info.references.size });
    }
    if (!pages.size || withViews.some(name => !pages.has(name))) throw new Error('缺少完整的工程图页索引');
    return { metadata, pages };
  }

  const inRange = (n, min, max) => n >= min && n <= max;
  function displayObjects(a, pages) {
    const d = viewOf(a), u = i => d.getUint32(i, true), f = i => d.getFloat64(i, true);
    const objects = new Map(), loose = new Map();
    let current, height = 0.0035;
    eachString(a, (pos, value, end) => {
      if (value.endsWith('-Active') && pages.has(value.slice(0, -7))) { current = null; return; }
      const id = /^<objID=(\d{1,9})>$/.exec(value);
      if (id) {
        if (objects.size >= 20000) throw new Error('原件对象过多');
        // A duplicated ID cannot establish which page owns the glyphs.
        const key = Number(id[1]);
        current = objects.has(key) ? null : { id: key, displayOffset: pos, runs: [] };
        objects.set(key, current);
        return;
      }
      if (!current || pos < 48) return;
      if (u(pos - 36) === 10 && inRange(f(pos - 32), 0.0001, 0.04)) height = f(pos - 32);
      const op = u(pos - 48);
      if (!inRange(op, 156, 1156) || op % 10 !== 6 || u(pos - 44) !== 18) return;
      const x = f(pos - 40), y = f(pos - 32), angle = f(pos - 12);
      if (!inRange(angle, -6.284, 6.284) || !inRange(x, -1, 12) || !inRange(y, -1, 12)) return;
      // The text command's float advances give the native glyph width.
      let width = 0;
      if (end + 6 + value.length * 4 <= a.length && d.getUint16(end, true) === 1 && u(end + 2) === value.length) {
        for (let i = 0; i < value.length; i++) width += d.getFloat32(end + 6 + i * 4, true);
      }
      if (inRange(width, 0.0001, 10)) {
        current.runs.push({ text: value, x, y, angle, height, width });
      } else if (value.trim()) {
        // View-arrow glyphs have no object tag or advances. Require a matching
        // moViewArrow definition before exposing this separately positioned label.
        loose.set(value, loose.has(value) ? null : { text: value, x, y, angle, height, width: height * value.length, displayOffset: pos });
      }
    });
    return { objects, loose };
  }

  function dimensionText(raw) {
    // SolidWorks stores the sign and number columns separately, top then bottom.
    const stack = /<STACK\b[^>]*>([^<]*)<OVER>([^<]*)<\/STACK><STACK\b[^>]*>([^<]*)<OVER>([^<]*)<\/STACK>/gi;
    return raw.replace(stack, (_, high, low, a, b) => `（上偏差 ${high.trim()}${a.trim()}，下偏差 ${low.trim()}${b.trim()}）`)
      .replace(/<Border\b[^>]*>([^<]*)<\/Border>/gi, '[$1]')
      .replace(/<STACK\b[^>]*valign=BOTTOM[^>]*>(.*?)<OVER>(.*?)<\/STACK>/gi, '$1\n$2')
      .replace(/<MOD-DIAM>/gi, '⌀').replace(/<MOD-DEG>/gi, '°').replace(/<HOLE-DEPTH>/gi, ' 深 ').trim();
  }

  function textBounds(runs, sheet) {
    let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
    for (const run of runs) {
      const c = Math.cos(run.angle), s = Math.sin(run.angle);
      for (const dx of [0, run.width]) for (const dy of [0, run.height]) {
        const x = run.x + c * dx - s * dy, y = run.y + s * dx + c * dy;
        left = Math.min(left, x); bottom = Math.min(bottom, y);
        right = Math.max(right, x); top = Math.max(top, y);
      }
    }
    if (right <= 0 || top <= 0 || left >= sheet.width || bottom >= sheet.height) return null;
    return [Math.max(0, left), Math.max(0, bottom), Math.min(sheet.width, right), Math.min(sheet.height, top)];
  }

  function readDefinition(a, { metadata, pages }, { objects, loose }) {
    const d = viewOf(a), u = i => d.getUint32(i, true), f = i => d.getFloat64(i, true);
    const records = [], views = [], captions = new Map(), arrows = new Map();
    // Only join unique IDs. The display stream interleaves templates and body
    // text from different pages, so its -Active marker is not a page boundary.
    const claimed = new Map();
    for (let i = a.indexOf(191); i >= 0 && i + 27 <= a.length; i = a.indexOf(191, i + 1)) {
      if (i < 3 || u(i - 3) !== 0xbf800000 || u(i + 1) !== 0) continue;
      const pos = i + 5, id = u(pos), flags = u(pos + 18);
      if (flags !== 0x80080 && flags !== 0x80082) continue;
      const obj = objects.get(id);
      if (!obj) continue;
      const record = { pos, obj, dim: flags === 0x80080 };
      if (claimed.has(id)) { claimed.get(id).obj = null; continue; }
      claimed.set(id, record); records.push(record);
    }
    // Read all pages in a single pass. Definition headers contain the exact
    // sheet name AND XML id. A renamed or absent header must never extend the
    // preceding page over another sheet. Only commit a complete partition.
    const sections = [];
    let section, index = -1, arrow;
    eachString(a, (pos, value, end) => {
      const header = end + 20 <= a.length && Math.abs(f(end)) === 2 && u(end + 16) === 0xfffeff;
      const info = header && metadata.get(value);
      if (info && u(end + 8) === info.id) {
        const sheet = pages.get(value);
        if (sheet) {
          if (section) section.end = pos;
          section = { sheet, start: pos, end: a.length, references: info.references };
          sections.push(section); arrow = null;
        } else if (section) section.formatStart = pos;
        return;
      }
      if (!section) return;
      const { sheet, references } = section;
      if (loose.size && pos >= 21 && u(pos - 21) === 0x1ffff && utf8.decode(a.subarray(pos - 15, pos - 2)) === 'moViewArrow_c') {
        arrow = { pos, name: value, sheet };
      } else if (arrow && pos - arrow.pos < 512 && value.trim()) {
        arrows.set(value, arrows.has(value) ? null : arrow); arrow = null;
      }
      if (pos >= 24 && /\.slddrt$|\.drt$/i.test(value) && inRange(f(pos - 24), 0.05, 12) && inRange(f(pos - 16), 0.05, 12)) {
        if (section.formatStart && !section.formatEnd) section.formatEnd = pos;
        section.width = f(pos - 16); section.height = f(pos - 24);
      }
      if (header && references.has(value)) {
        views.push({ sheet, item: { type: 'view', label: value, reference: references.get(value), offset: pos } });
      }
      if (value.length <= 100 && value.startsWith('*')) captions.set(pos, value.slice(1));
      while (index + 1 < records.length && records[index + 1].pos < pos) index++;
      const record = records[index];
      if (!record?.dim || record.pos < section.start || pos - record.pos > 32768) return;
      if (/^RD\d+$/.test(value)) record.rd = value;
      // The final composed string follows the editable fields, with both flags set.
      if (pos >= 4 && end + 8 <= a.length && !u(pos - 4) && u(end) === 1 && u(end + 4) === 1 &&
          value.trim() && ((pos >= 8 && u(pos - 8) === 0xfffeff) || (value.startsWith(' ') && value.endsWith(' ')) || value.includes('\n'))) {
        record.raw = value; record.textOffset = pos;
      }
    });
    if (sections.length !== pages.size || new Set(sections.map(s => s.sheet)).size !== pages.size) return;
    for (const { sheet, start, end, width, height } of sections) {
      Object.assign(sheet, { offset: start, endOffset: end, width, height });
    }
    // Consume only the first bounds record for each view, even if it falls
    // off the page. A later view must not supply a replacement bounding box.
    index = -1;
    for (let i = a.indexOf(192, 55); i >= 0 && i + 33 <= a.length; i = a.indexOf(192, i + 1)) {
      const pos = i + 1;
      if (f(pos - 8) !== -2 || f(pos - 16) !== 1 || f(pos - 24) !== 1 || f(pos - 32) !== 1 ||
          f(pos - 40) !== -1 || f(pos - 48) !== -1 || f(pos - 56) !== -1) continue;
      while (index + 1 < views.length && views[index + 1].item.offset < pos) index++;
      const entry = views[index];
      if (!entry || entry.closed || pos + 32 > entry.sheet.endOffset) continue;
      entry.closed = true;
      const { sheet, item } = entry;
      const box = [f(pos), f(pos + 8), f(pos + 16), f(pos + 24)];
      if (!(box[0] >= 0 && box[0] < box[2] && box[2] <= sheet.width &&
          box[1] >= 0 && box[1] < box[3] && box[3] <= sheet.height)) continue;
      item.box = box; item.boxOffset = pos; item.orientation = captions.get(pos + 58) || '';
      sheet.views.push(item); sheet.unplacedViews--;
    }
    let pageIndex = 0; index = -1;
    for (const rec of records) {
      const { obj, pos, dim } = rec;
      if (!obj || !obj.runs.length || (dim && !rec.raw)) continue;
      while (pageIndex + 1 < sections.length && pos >= sections[pageIndex].end) pageIndex++;
      const { sheet, formatStart, formatEnd } = sections[pageIndex];
      if (!sheet.width || pos < sheet.offset || pos >= sheet.endOffset) continue;
      while (index + 1 < views.length && views[index + 1].item.offset < pos) index++;
      const label = dim ? dimensionText(rec.raw) : obj.runs.map(run => run.text).join('').trim();
      // Untagged section letters can follow the last dimension in a view.
      // Keep only glyphs present in that dimension’s composed text.
      const runs = dim ? obj.runs.filter(run => run.text.trim() && label.includes(run.text.trim())) : obj.runs;
      const box = textBounds(runs, sheet);
      if (!label || !box) continue;
      const view = views[index]?.item;
      const item = { type: dim ? 'dimension' : 'annotation', id: obj.id, label, box, offset: pos,
        displayOffset: obj.displayOffset, format: pos > formatStart && pos < formatEnd,
        view: view && view.offset >= sheet.offset && pos < view.boxOffset ? view.label : '' };
      if (dim) {
        Object.assign(item, { raw: rec.raw, textOffset: rec.textOffset, rd: rec.rd });
        sheet.dimensions.push(item);
      } else sheet.annotations.push(item);
    }
    for (const [text, target] of arrows) {
      const run = loose.get(text);
      if (!target?.sheet.width || !run) continue;
      const box = textBounds([run], target.sheet);
      if (box) target.sheet.annotations.push({ type: 'annotation', label: text, arrow: target.name, offset: target.pos,
        displayOffset: run.displayOffset, format: false, box });
    }
    for (const sheet of pages.values()) sheet.annotations.sort((a, b) => Number(a.format) - Number(b.format));
  }

  function isPreview(png) {
    if (!png || png.length < 33) return false;
    const p = viewOf(png);
    return p.getUint32(0) === 0x89504e47 && p.getUint32(4) === 0x0d0a1a0a && p.getUint32(12) === 0x49484452 &&
      inRange(p.getUint32(16) * p.getUint32(20), 1, 16000000);
  }

  function parse(bytes) {
    const read = streamReader(bytes);
    const table = read('SheetPreviews/SheetNames');
    if (!table && read('Images/Sheet_1')) throw new Error('缺少图纸页名索引');
    const info = sheetInfo(read('swXmlContents/KeyWords'), table);
    const sheets = Array.from(info.pages.values()), previews = new Map();
    const definition = read('Contents/Definition'), display = read('Contents/DisplayLists');
    if (definition && display) readDefinition(definition, info, displayObjects(display, info.pages));
    for (const [i, sheet] of sheets.entries()) {
      // PreviewPNG represents the last active sheet only. An absent image on
      // a multi-sheet drawing is never replaced with the global thumbnail.
      const primary = sheets.length === 1 ? read('PreviewPNG') : null;
      const png = isPreview(primary) ? primary : read(`Images/Sheet_${i}`);
      if (isPreview(png)) previews.set(sheet.name, png);
      if (sheets.length === 1 && !sheet.views.length && !sheet.dimensions.length && !sheet.annotations.length) {
        throw new Error('原件对象流缺失、校验失败或无法定位');
      }
    }
    if (!previews.size && !sheets.some(s => s.width)) throw new Error('工程图没有可核实的图纸缓存');
    return { sheets, previews, png: sheets.length === 1 ? previews.get(sheets[0].name) : undefined };
  }

  function element(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }

  function button(parent, label, action, title) {
    const b = element(parent, 'button', '', label);
    b.type = 'button';
    if (title) b.setAttribute('aria-label', title);
    b.onclick = action;
    return b;
  }

  function svg(parent, tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, value] of Object.entries(attrs)) el.setAttribute(k, String(value));
    parent.append(el);
    return el;
  }

  function pngUrl(png) {
    let binary = '';
    for (let i = 0; i < png.length; i += 16384) binary += String.fromCharCode(...png.subarray(i, i + 16384));
    return 'data:image/png;base64,' + btoa(binary);
  }

  function mount(container, bytes, name) {
    const result = parse(bytes);
    showSheet(container, name, result, 0);
    return result;
  }

  function showSheet(container, name, result, number) {
    const { sheets, previews } = result, sheet = sheets[number];
    const { views, dimensions, annotations } = sheet, png = previews.get(sheet.name);
    const hasObjects = views.length || dimensions.length || annotations.length;
    const width = sheet.width || (png && viewOf(png).getUint32(16));
    const height = sheet.height || (png && viewOf(png).getUint32(20));

    const groups = { view: views, dimension: dimensions, annotation: annotations };
    const titles = { view: '视图', dimension: '尺寸', annotation: '标注' };
    const root = document.createElement('section');
    root.className = 'sw-drawing';
    root.setAttribute('aria-label', name || 'SolidWorks 工程图');
    const layout = element(root, 'div', 'swd-layout');
    const drawing = element(layout, 'div', 'swd-paper');
    const index = element(layout, 'div', 'swd-index');
    const tools = element(drawing, 'div', 'swd-tools');
    const mm = n => Number((n * 1000).toFixed(2));
    root.dataset.swSheet = String(number + 1);
    const description = sheet.width ? `${sheet.name} · ${mm(sheet.width)} × ${mm(sheet.height)} mm` : sheet.name;
    if (sheets.length > 1) {
      const go = i => {
        if (i !== number && Number.isInteger(i) && i >= 0 && i < sheets.length) showSheet(container, name, result, i);
      };
      button(tools, '‹', () => go(number - 1), '上一页').disabled = number === 0;
      const page = element(tools, 'input', 'swd-page');
      page.setAttribute('aria-label', '图纸页码');
      page.inputMode = 'numeric'; page.value = String(number + 1);
      page.onfocus = () => page.select();
      page.onchange = () => {
        if (/^\d+$/.test(page.value)) go(Number(page.value) - 1);
        page.value = String(number + 1);
      };
      page.onkeydown = event => { if (event.key === 'Enter') page.blur(); };
      element(tools, 'small', '', `/ ${sheets.length}`);
      button(tools, '›', () => go(number + 1), '下一页').disabled = number + 1 === sheets.length;
    }
    const label = element(tools, 'span', '', sheets.length > 1 ? sheet.name : description);
    label.title = description;
    const hints = element(root, 'div', 'swd-foot');
    if (sheets.length > 1) hints.append(`${description}。`);
    if (!png && !hasObjects) {
      element(drawing, 'div', 'swd-detail', '本页缺少可核验的预览和对象缓存，请用同编号 PDF 或 SolidWorks 打开原件。');
      container.replaceChildren(root); return;
    }
    const minus = button(tools, '−', () => zoom(scale / 1.6), '缩小图纸');
    const reset = () => { zoom(1); clearSelection(); };
    button(tools, '全图', reset);
    const plus = button(tools, '+', () => zoom(scale * 1.6), '放大图纸');
    const frame = element(drawing, 'div', 'swd-frame');
    frame.style.aspectRatio = `${width} / ${height}`;
    const paper = svg(frame, 'svg', { viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' });
    // The saved PNG is letterboxed around the full sheet.
    function missingImage() {
      hints.textContent = `${description}。`;
      element(drawing, 'div', 'swd-detail', hasObjects ? '本页缺少有效底图，仅显示原件对象坐标框。请对照同编号 PDF 或原件核验。' : '本页预览无法解码，请用同编号 PDF 或 SolidWorks 打开原件。');
    }
    if (png) {
      const image = svg(paper, 'image', { width, height, preserveAspectRatio: 'xMidYMid slice' });
      image.addEventListener('error', () => { image.remove(); missingImage(); }, { once: true });
      image.setAttribute('href', pngUrl(png));
    } else missingImage();
    const tabs = element(index, 'div', 'swd-tabs');
    const detail = element(index, 'div', 'swd-detail');
    detail.setAttribute('aria-live', 'polite');
    const list = element(index, 'div', 'swd-list');
    if (png) hints.append('底图为原件内嵌预览。');
    if (hasObjects) hints.append('标注包含图框文字，仅列出能定位的对象。');
    if (sheet.unplacedViews > 0) hints.append(` 另有 ${sheet.unplacedViews} 个视图无法可靠定位。`);

    const tab = {}, marks = new Map(), rows = new Map();
    let mode, selected, scale = 1;

    function zoom(value, item) {
      let x = (frame.scrollLeft + frame.clientWidth / 2) / (frame.clientWidth * scale || 1);
      let y = (frame.scrollTop + frame.clientHeight / 2) / (frame.clientHeight * scale || 1);
      if (item) {
        const [l, b, r, t] = item.box;
        x = (l + r) / (2 * width); y = 1 - (t + b) / (2 * height);
      }
      scale = Math.max(1, Math.min(8, value));
      paper.style.width = `${scale * 100}%`;
      frame.scrollLeft = frame.clientWidth * (x * scale - 0.5);
      frame.scrollTop = frame.clientHeight * (y * scale - 0.5);
      minus.disabled = scale === 1; plus.disabled = scale === 8;
    }

    function clearSelection() {
      if (selected) {
        marks.get(selected).classList.remove('swd-selected');
        rows.get(selected)?.setAttribute('aria-pressed', 'false');
      }
      selected = null;
      detail.replaceChildren();
      element(detail, 'span', 'swd-hint', hasObjects ? '点图或从列表选择，查看原件内容' : '本页缺少可核验的对象缓存，仅可查看预览。请对照同编号 PDF 或原件核验。');
    }

    function caption(item) {
      if (item.type === 'view') return item.orientation || '视图';
      if (item.arrow) return item.arrow;
      return [item.format ? '图框' : item.view, item.rd, '#' + item.id].filter(Boolean).join(' · ');
    }

    function switchMode(type) {
      clearSelection();
      mode = type; root.dataset.mode = mode;
      for (const key in tab) tab[key].setAttribute('aria-pressed', String(key === type));
      rows.clear(); list.replaceChildren();
      for (const item of groups[type]) {
        const row = button(list, '', () => select(item));
        row.dataset.swId = item.id ?? item.offset;
        row.dataset.swType = type;
        row.setAttribute('aria-pressed', 'false');
        element(row, 'span', '', item.label);
        element(row, 'small', '', caption(item));
        rows.set(item, row);
      }
      list.scrollTop = 0;
    }

    function select(item) {
      if (mode !== item.type) switchMode(item.type);
      else clearSelection();
      selected = item;
      const items = groups[mode], index = items.indexOf(item);
      const row = rows.get(item);
      marks.get(item).classList.add('swd-selected');
      row.setAttribute('aria-pressed', 'true');
      list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
      const [l, b, r, t] = item.box;
      zoom(Math.min(3, 0.8 * width / (r - l), 0.8 * height / (t - b)), item);
      detail.replaceChildren();
      const nav = element(detail, 'div', 'swd-nav');
      element(nav, 'small', '', `${titles[mode]} ${index + 1} / ${items.length}`);
      button(nav, '上一项', () => select(items[index - 1])).disabled = index === 0;
      button(nav, '下一项', () => select(items[index + 1])).disabled = index + 1 === items.length;
      element(detail, 'strong', 'swd-label', item.label);
      element(detail, 'span', 'swd-meta', [caption(item), item.reference].filter(Boolean).join(' · '));
      const evidence = element(detail, 'details', 'swd-source');
      element(evidence, 'summary', '', '查看原件定位');
      if (sheets.length > 1) element(evidence, 'div', '', `第 ${number + 1} 页 · ${sheet.name} · 页 ID ${sheet.id}`);
      element(evidence, 'div', '', `纸面范围（毫米） (${mm(l)}, ${mm(b)}) – (${mm(r)}, ${mm(t)})`);
      element(evidence, 'div', '', `Definition +${item.offset}` + (item.boxOffset ? ` · 边框 +${item.boxOffset}` : ` · DisplayLists +${item.displayOffset}`));
      if (item.raw) element(evidence, 'div', 'swd-raw', item.raw);
    }

    if (hasObjects) for (const [type, items] of Object.entries(groups)) {
      tab[type] = button(tabs, `${titles[type]} ${items.length}`, () => { switchMode(type); zoom(1); });
      tab[type].dataset.swTab = type;
      tab[type].disabled = items.length === 0;
      for (const item of items) {
        const [l, b, r, t] = item.box;
        const pad = type === 'view' ? 0 : type === 'dimension' ? 0.0015 : 0.0004;
        const mark = svg(paper, 'rect', { x: l - pad, y: height - t - pad, width: r - l + 2 * pad, height: t - b + 2 * pad,
          'data-sw-hit': type, 'data-sw-id': item.id ?? item.offset, 'vector-effect': 'non-scaling-stroke' });
        mark.addEventListener('click', () => select(item));
        marks.set(item, mark);
      }
    }
    window.KantuPrefs?.bindPage?.(frame, paper, { active: () => true, getZoom: () => scale, setZoom: zoom });
    container.replaceChildren(root);
    switchMode(dimensions.length ? 'dimension' : views.length ? 'view' : 'annotation');
    zoom(1);
  }

  window.SwDrawing = { parse, mount };
})();
