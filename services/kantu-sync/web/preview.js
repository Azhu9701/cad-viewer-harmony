// SPDX-License-Identifier: GPL-3.0-or-later
// Render authorized bytes to a canvas. Upload contents never become markup or script URLs.
(() => {
  "use strict";
  const el = name => document.getElementById("ksp-" + name);
  const canvas = el("canvas"), context = canvas.getContext("2d");
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const scripts = new Map(), pointers = new Map();
  const limits = {dxf:64, kantureview:96, pdf:64, png:32, jpg:32, jpeg:32, webp:32, gif:32, bmp:32};
  const kinds = new Map(Object.entries({text:"文字", number:"编号", arrow:"箭头", leader:"引线",
    cloud:"云线", rect:"矩形", ellipse:"椭圆", pen:"画笔", photo:"照片", audio:"音频", video:"视频"}));
  let documentState, current, scene, zoom = 1, dx = 0, dy = 0, frame = 0;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const point = p => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(x => Number.isFinite(x) && Math.abs(x) < 1e15);
  const valid = (test, message = "图纸内容无效或超出预览限制") => { if (!test) throw new Error(message); };

  function load(path) {
    if (!scripts.has(path)) scripts.set(path, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = path;
      script.onload = resolve;
      script.onerror = () => {
        scripts.delete(path);
        reject(new Error("未安装所需预览组件，请联系部署者或下载原件查看"));
      };
      document.head.append(script);
    }));
    return scripts.get(path);
  }

  function readReview(bytes) {
    let bundle;
    try { bundle = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(bytes)); }
    catch { throw new Error("审阅包不是有效的 UTF-8 JSON"); }
    valid(bundle?.format === "org.kantu.review" && bundle.version === 1 &&
      typeof bundle.dxf === "string" && /\bSECTION\b/i.test(bundle.dxf), "缺少内嵌 DXF 或审阅包版本不受支持");
    const state = bundle.review, marks = new Map();
    valid(Array.isArray(state?.events) && Number.isInteger(state.cursor) && state.cursor >= 0 &&
      state.cursor <= state.events.length && state.cursor <= 100000, "审阅记录无效");
    for (let index = 0; index < state.cursor; index++) {
      const event = state.events[index];
      valid(Array.isArray(event?.drop) && Array.isArray(event.put));
      for (const id of event.drop) marks.delete(id);
      for (const m of event.put) {
        valid(typeof m?.id === "string" && kinds.has(m.kind) && Array.isArray(m.points) &&
          m.points.length > 0 && m.points.length <= 65536 && m.points.every(point));
        marks.set(m.id, m);
      }
      valid(marks.size <= 10000, "审阅批注数量过多，请下载原件查看");
    }
    // The attachment table is deliberately ignored, including embedded media and remote paths.
    return {source:bundle.dxf, preferred:bundle.layout, marks:[...marks.values()].filter(m =>
      !m.hidden && m.visible !== false && !m.asset && !["photo","audio","video"].includes(m.kind))};
  }

  function drawing(bytes, review) {
    const {source, preferred, marks} = review ? readReview(bytes) : {source:bytes, marks:[]};
    const doc = window.KantuDxf.parse(source);
    const layers = new Map(doc.layers.map(layer => [layer.name, layer]));
    const off = new Set(doc.layers.filter(l => l.frozen || l.hidden || l.visible === false)
      .map(l => String(l.name).toUpperCase()));
    const unreleased = new Set(doc.layers.filter(l => l.ktReview || /^KT-审阅(?:-[0-9]+)?$/i.test(l.name))
      .map(l => String(l.name).toUpperCase()));
    const excluded = (item, set) => set.has(String(item.layer || "0").toUpperCase()) ||
      (Array.isArray(item.parentLayers) && item.parentLayers.some(name => set.has(String(name).toUpperCase())));
    const hidden = item => item.hidden || item.visible === false || item.frozen || excluded(item,off);
    // Only the outer insert applies to the whole block. Nested siblings use their own parentLayers.
    const roots = (doc.inserts || []).filter(i => i.blockId && !i.nested);
    const blocked = new Set(roots.filter(hidden).map(i => i.blockId));
    const restricted = new Set(roots.filter(i => excluded(i,unreleased)).map(i => i.blockId));
    const types = new Set(["point", "line", "polyline", "arc", "circle", "ellipse", "text"]);
    const groups = new Map();
    let count = 0;
    function add(shape, annotation) {
      const layout = String(shape.layout || "Model");
      if (!groups.has(layout)) groups.set(layout, {entities:[], marks:[], bounds:[Infinity, Infinity, -Infinity, -Infinity]});
      const group = groups.get(layout);
      const points = annotation ? shape.points : window.KantuDxf.sample(shape);
      if (!points.length || !points.every(point)) return;
      count += points.length;
      valid(count <= 1500000, "图纸过于复杂，请下载原件查看");
      const box = group.bounds;
      for (const [x,y] of points) {
        box[0] = Math.min(box[0],x); box[1] = Math.min(box[1],y);
        box[2] = Math.max(box[2],x); box[3] = Math.max(box[3],y);
      }
      if (annotation) group.marks.push(shape);
      else group.entities.push({type:shape.type, points, color:shape.color || layers.get(shape.layer)?.color,
        text:shape.text, height:shape.height, rotation:shape.rotation,
        shareable:!shape.ktReviewId && !excluded(shape,unreleased) && !restricted.has(shape.blockId)});
    }
    valid(doc.entities.length <= 150000, "图元数量过多，请下载原件查看");
    for (const e of doc.entities) {
      if (hidden(e) || blocked.has(e.blockId) || !types.has(e.type) || e.asset || e.media || e.attachment ||
          ["IMAGE","OLE2FRAME","OLEFRAME"].includes(e.sourceType)) continue;
      if (e.points?.length && e.points.every(point)) add(e, false);
    }
    for (const mark of marks) if (!hidden(mark) && !blocked.has(mark.blockId)) add(mark, true);
    const layouts = [...groups.keys()].filter(name => groups.get(name).entities.length || groups.get(name).marks.length);
    valid(layouts.length, "图纸没有可显示的图元");
    const select = el("layout");
    select.replaceChildren(...layouts.map(name => new Option(name === "Model" ? "模型空间" : name, name)));
    select.value = layouts.includes(preferred) ? preferred : layouts.includes("Model") ? "Model" : layouts[0];
    select.hidden = layouts.length < 2;
    select.onchange = () => {
      const group = groups.get(select.value);
      const notes = el("notes");
      notes.replaceChildren(...group.marks.map(mark => {
        const row = document.createElement("p");
        row.textContent = `${kinds.get(mark.kind)} · ${String(mark.note || "无文字说明").slice(0,4096)}`;
        return row;
      }));
      notes.hidden = !group.marks.length;
      const info = [review ? "审阅包" : "DXF", `${group.entities.length} 个图元`];
      if (review) info.push(`${group.marks.length} 条可见批注`, "媒体已隐藏");
      if (doc.warnings?.length) info.push("部分图元可能简化");
      showScene(group, info.join(" · "));
    };
    select.onchange();
  }

  function drawVectors(ctx, group, x, y, scale) {
    const theme = getComputedStyle(canvas), ink = theme.getPropertyValue("--ksp-ink").trim();
    const noteInk = theme.getPropertyValue("--ksp-note").trim();
    const pixel = p => [x + p[0]*scale, y - p[1]*scale];
    function paint(color, fallback) {
      if (!/^#[a-f0-9]{6}$/i.test(color)) return fallback;
      const rgb = parseInt(color.slice(1), 16);
      const light = (rgb >> 16)*.21 + (rgb >> 8 & 255)*.72 + (rgb & 255)*.07;
      return (dark.matches ? light < 95 : light > 190) ? fallback : color;
    }
    function path(points) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(...pixel(p));
      ctx.stroke();
    }
    function label(text, px, py, height, rotation = 0) {
      ctx.save(); ctx.translate(px, py); ctx.rotate(-rotation);
      ctx.font = `${clamp(height || 13, 5, 200)}px system-ui, sans-serif`;
      String(text || "").slice(0,4096).split("\n").forEach((line, i) => ctx.fillText(line, 0, i * height * 1.25));
      ctx.restore();
    }
    ctx.lineWidth = 1.35;
    for (const e of group.entities) {
      ctx.fillStyle = ctx.strokeStyle = paint(e.color, ink);
      const [px,py] = pixel(e.points[0]);
      if (e.type === "text") label(e.text, px, py, (e.height || 1)*scale, e.rotation);
      else if (e.points.length === 1) ctx.fillRect(px-2, py-2, 4, 4);
      else path(e.points);
    }
    for (const m of group.marks) {
      ctx.fillStyle = ctx.strokeStyle = paint(m.color, noteInk);
      ctx.lineWidth = clamp(Number(m.width) || 2, 1.5, 8);
      const [ax,ay] = pixel(m.points[0]), [bx,by] = pixel(m.points[1] || m.points[0]);
      const h = clamp((Number(m.size) || 1)*scale, 12, 48);
      const note = String(m.note || "");
      if (m.kind === "pen") path(m.points);
      else if (m.kind === "rect" || m.kind === "cloud") {
        if (m.kind === "cloud") ctx.setLineDash([4,3]);
        ctx.strokeRect(ax,ay,bx-ax,by-ay); ctx.setLineDash([]);
      } else if (m.kind === "ellipse") {
        ctx.beginPath(); ctx.ellipse((ax+bx)/2,(ay+by)/2,Math.abs(ax-bx)/2,Math.abs(ay-by)/2,0,0,2*Math.PI); ctx.stroke();
      } else if (m.kind === "arrow" || m.kind === "leader") {
        const t = Math.atan2(by-ay,bx-ax);
        path(m.points); ctx.beginPath();
        for (const a of [t-.43,t+.43]) { ctx.moveTo(ax,ay); ctx.lineTo(ax+h*Math.cos(a),ay+h*Math.sin(a)); }
        ctx.stroke(); if (note) label(note,bx+4,by,h);
      } else if (m.kind === "text") label(note,ax,ay,h);
      else {
        ctx.beginPath(); ctx.arc(ax,ay,h*.8,0,2*Math.PI); ctx.stroke();
        label(m.kind === "number" ? note : kinds.get(m.kind), ax-h*.35,ay+h*.33,h);
      }
    }
  }

  class LocalFonts {
    async fetch({kind, filename}) {
      const encoded = kind === "cMapUrl" && window.KantuPlotCMaps?.[filename];
      valid(typeof encoded === "string", "未安装此 PDF 字体映射");
      return Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    }
  }

  async function pdfPreview(bytes, state) {
    valid(String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-", "文件内容与 PDF 格式不符");
    for (const file of ["cmaps.js", "pdf.worker.js", "pdf.js"]) {
      await load("/studio/plot-vendor/" + file);
      if (current !== state) return;
    }
    const lib = window.pdfjsLib;
    valid(lib?.version === "6.5.438" && window.pdfjsWorker, "本机 PDF 组件版本不兼容");
    state.pdf = lib.getDocument({data:bytes, BinaryDataFactory:LocalFonts, disableWorkerRendering:true,
      useWorkerFetch:false, useWasm:false, isEvalSupported:false, disableFontFace:true, enableXfa:false,
      verbosity:0, maxImageSize:25000000, stopAtErrors:true});
    state.pdf.onPassword = () => {
      if (current === state) {
        state.locked = true;
        state.pdf.destroy().catch(() => {});
        el("status").textContent = "加密 PDF 需要在本地解锁后查看";
      }
    };
    const pdf = await state.pdf.promise;
    if (current !== state) return;
    valid(pdf.numPages <= 5000, "PDF 页数过多，请下载原件查看");
    const pageBox = el("page");
    pageBox.replaceChildren(...Array.from({length:pdf.numPages}, (_, i) => new Option(`第 ${i+1} / ${pdf.numPages} 页`, i+1)));
    pageBox.hidden = pdf.numPages < 2;
    pageBox.onchange = async () => {
      const number = Number(pageBox.value), ticket = ++state.ticket;
      state.render?.cancel();
      el("status").textContent = `正在绘制第 ${number} 页…`;
      el("screen").hidden = true;
      let page;
      try {
        page = await pdf.getPage(number);
        if (state !== current || ticket !== state.ticket) return;
        const unit = page.getViewport({scale:1});
        valid(unit.width > 0 && unit.height > 0 && Number.isFinite(unit.width + unit.height));
        const scale = Math.min(3, 3072 / Math.max(unit.width, unit.height));
        const viewport = page.getViewport({scale});
        const image = document.createElement("canvas");
        image.width = Math.ceil(viewport.width); image.height = Math.ceil(viewport.height);
        state.render = page.render({canvasContext:image.getContext("2d"), viewport, annotationMode:lib.AnnotationMode.DISABLE});
        await state.render.promise;
        if (state === current && ticket === state.ticket) {
          showScene({image}, `PDF · 第 ${number} / ${pdf.numPages} 页`);
        }
      } catch {
        if (state === current && ticket === state.ticket) el("status").textContent = "此 PDF 页无法绘制，请下载原件查看";
      } finally { page?.cleanup(); }
    };
    await pageBox.onchange();
  }

  // Bound allocation before asking the browser to decode compressed images.
  function bitmapSize(bytes, type) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = offset => view.getUint16(offset, true);
    valid(bytes.length >= 24, "位图头不完整");
    if (type === "png") return [view.getUint32(16), view.getUint32(20)];
    if (type === "gif") return [u16(6), u16(8)];
    if (type === "bmp") {
      if (view.getUint32(14, true) === 12) return [u16(18), u16(20)];
      valid(bytes.length >= 26);
      return [view.getInt32(18, true), Math.abs(view.getInt32(22, true))];
    }
    if (type === "webp") {
      const tag = String.fromCharCode(...bytes.subarray(12,16));
      valid(bytes.length >= 30);
      if (tag === "VP8X") return [u16(24) + bytes[26]*65536 + 1, u16(27) + bytes[29]*65536 + 1];
      if (tag === "VP8 ") return [u16(26) & 16383, u16(28) & 16383];
      if (tag === "VP8L" && bytes[20] === 47) {
        const packed = view.getUint32(21, true);
        return [(packed & 16383) + 1, ((packed >>> 14) & 16383) + 1];
      }
    }
    if (type === "jpeg") {
      let offset = 2;
      while (offset + 9 < bytes.length && bytes[offset] === 255) {
        while (bytes[offset] === 255) offset++;
        if (offset + 8 >= bytes.length) break;
        const marker = bytes[offset++];
        if (marker === 218 || marker === 217) break;
        if (marker === 1 || (marker >= 208 && marker <= 216)) continue;
        const length = view.getUint16(offset);
        if (length < 2 || offset + length > bytes.length) break;
        if (marker >= 192 && marker <= 207 && ![196, 200, 204].includes(marker)) {
          valid(length >= 8);
          return [view.getUint16(offset+5), view.getUint16(offset+3)];
        }
        offset += length;
      }
    }
    throw new Error("无法确认位图尺寸");
  }

  async function bitmapPreview(bytes, ext, state) {
    const header = String.fromCharCode(...bytes.subarray(0, 12));
    const type = ext === "jpg" ? "jpeg" : ext;
    const recognized = {
      png:header.startsWith("\x89PNG\r\n\x1a\n"), jpeg:header.startsWith("\xff\xd8\xff"),
      webp:header.startsWith("RIFF") && header.endsWith("WEBP"), gif:/^GIF8[79]a/.test(header), bmp:header.startsWith("BM")
    };
    valid(recognized[type], "文件内容与位图格式不符");
    const [width,height] = bitmapSize(bytes,type);
    valid(width > 0 && height > 0 && width*height <= 25000000, "图片尺寸无效或超过 2500 万像素");
    const image = await createImageBitmap(new Blob([bytes], {type:"image/" + type}));
    if (state !== current) { image.close(); return; }
    if (image.width * image.height > 25000000) { image.close(); throw new Error("图片超过 2500 万像素，无法预览"); }
    state.bitmap = image;
    showScene({image}, `${type.toUpperCase()} · ${image.width} × ${image.height}`);
  }

  // Keep view exchange and painting on exactly the same fitted drawing bounds.
  function fitBounds(w, h) {
    const width = scene.image ? scene.image.width : scene.bounds[2] - scene.bounds[0] || 1;
    const height = scene.image ? scene.image.height : scene.bounds[3] - scene.bounds[1] || 1;
    const pad = scene.image ? 16 : 48;
    const scale = Math.min(Math.max(1,w-pad)/width, Math.max(1,h-pad)/height);
    return {scale, frame:[clamp(scale*width/w, 1e-8, 1), clamp(scale*height/h, 1e-8, 1)]};
  }
  function draw() {
    frame = 0;
    if (!scene || !canvas.clientWidth || !canvas.clientHeight) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(w*ratio), height = Math.round(h*ratio);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const ctx = context;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w/2 + dx, cy = h/2 + dy, scale = fitBounds(w,h).scale * zoom;
    if (scene.image) {
      const img = scene.image, s = scale;
      ctx.drawImage(img, cx-img.width*s/2, cy-img.height*s/2, img.width*s, img.height*s);
    } else {
      const [left, bottom, right, top] = scene.bounds;
      drawVectors(ctx, scene, cx-(left+right)*scale/2, cy+(bottom+top)*scale/2, scale);
    }
  }
  function repaint() { if (!frame) frame = requestAnimationFrame(draw); }
  function fit() { zoom = 1; dx = dy = 0; repaint(); }
  function showScene(next, label) {
    scene = next;
    el("screen").hidden = el("zoom").hidden = false;
    el("status").textContent = `${label} · 拖动平移，双指或滚轮缩放`;
    fit();
  }
  function magnify(factor, px = 0, py = 0) {
    const next = clamp(zoom*factor, .2, 40);
    dx = px - (px-dx)*next/zoom; dy = py - (py-dy)*next/zoom;
    zoom = next; repaint();
  }
  function offset(event) {
    const box = canvas.getBoundingClientRect();
    return [event.clientX-box.left-box.width/2, event.clientY-box.top-box.height/2];
  }
  canvas.addEventListener("wheel", event => {
    event.preventDefault(); magnify(event.deltaY < 0 ? 1.2 : 1/1.2, ...offset(event));
  }, {passive:false});
  canvas.onpointerdown = event => {
    canvas.setPointerCapture(event.pointerId); pointers.set(event.pointerId, offset(event));
  };
  canvas.onpointermove = event => {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const [x,y] = offset(event);
    if (pointers.size === 2) {
      const [ox,oy] = [...pointers.values()].find(p => p !== before);
      const old = Math.hypot(before[0]-ox, before[1]-oy);
      if (old > 2) magnify(Math.hypot(x-ox, y-oy)/old, ox, oy);
    } else { dx += x-before[0]; dy += y-before[1]; repaint(); }
    pointers.set(event.pointerId, [x,y]);
  };
  canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = event => pointers.delete(event.pointerId);
  el("in").onclick = () => magnify(1.4);
  el("out").onclick = () => magnify(1/1.4);
  el("fit").onclick = canvas.ondblclick = fit;
  canvas.onkeydown = event => {
    if (event.key === "+" || event.key === "=") magnify(1.4);
    else if (event.key === "-") magnify(1/1.4);
    else if (event.key === "0") fit();
    else return;
    event.preventDefault();
  };
  new ResizeObserver(repaint).observe(canvas);
  dark.addEventListener("change", repaint);

  function dispose() {
    const old = current;
    current = scene = null;
    old?.abort.abort(); old?.bitmap?.close(); old?.render?.cancel();
    old?.pdf?.destroy().catch(() => {});
    pointers.clear();
    canvas.width = canvas.height = 1;
    for (const id of ["screen", "zoom", "notes", "page", "layout", "history"]) el(id).hidden = true;
    for (const id of ["page", "layout", "notes", "status"]) { el(id).replaceChildren(); el(id).onchange = null; }
  }
  function clear() {
    dispose(); documentState = null;
    el("version").replaceChildren();
  }
  async function select(version) {
    if (!documentState) return;
    const {file, versions, request} = documentState;
    const selected = versions.find(v => v.version === Number(version));
    if (!selected) return;
    dispose();
    window.dispatchEvent(new Event("kantu-preview-changing"));
    const state = current = {abort:new AbortController(), ticket:0};
    el("version").value = String(selected.version);
    el("history").hidden = selected.version === file.version;
    const ext = file.name.split(".").pop().toLowerCase();
    try {
      valid(Object.hasOwn(limits, ext), "此格式仅支持附件下载，不执行或嵌入上传内容");
      valid(selected.size <= limits[ext]*1048576, `文件超过 ${limits[ext]} MiB 预览上限，可下载原件`);
      el("status").textContent = `正在读取 V${selected.version}…`;
      const path = `/v1/files/${file.id}/download?version=${selected.version}`;
      const blob = await request(path, "GET", undefined, undefined, state.abort.signal);
      valid(blob.size === selected.size, "文件传输不完整");
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (state !== current) return;
      if (window.crypto?.subtle && selected.sha256) {
        const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
        if (state !== current) return;
        const hash = Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
        valid(hash === selected.sha256, "文件摘要与所选版本不一致，请刷新重试");
      }
      if (ext === "dxf" || ext === "kantureview") {
        await load("/studio/dxf.js");
        if (state === current) drawing(bytes, ext === "kantureview");
      } else if (ext === "pdf") await pdfPreview(bytes, state);
      else await bitmapPreview(bytes, ext, state);
    } catch (error) {
      if (current !== state || state.locked) return;
      el("status").textContent = `无法预览 V${selected.version}。${String(error.message || "请下载原件查看").slice(0, 140)}`;
    }
  }
  function mount(file, versions, request) {
    if (file.id === documentState?.file.id && file.version === documentState.file.version &&
        file.name === documentState.file.name) return;
    clear();
    documentState = {file, versions, request};
    el("version").replaceChildren(...versions.map(v => new Option(`预览 V${v.version}${v.version === file.version ? " · 最新" : " · 历史"}`, v.version)));
    el("version").onchange = () => select(el("version").value);
    select(file.version);
  }
  function snapshot(id, version) {
    valid(documentState?.file.id === id && Number(el("version").value) === version &&
      scene && !el("screen").hidden, "请先预览最新版本，再选择画面分享");
    draw();
    const scale = Math.min(1, 1200 / canvas.width, 1200 / canvas.height);
    const image = document.createElement("canvas");
    image.width = Math.max(1, Math.round(canvas.width * scale));
    image.height = Math.max(1, Math.round(canvas.height * scale));
    const ctx = image.getContext("2d");
    ctx.fillStyle = getComputedStyle(canvas).getPropertyValue("--ksp-paper").trim() || "#ffffff";
    ctx.fillRect(0,0,image.width,image.height);
    if (scene.image) {
      ctx.drawImage(canvas, 0, 0, image.width, image.height);
    } else {
      // Re-render the selected viewport. Never serialize the member markup/media overlay.
      const entities = scene.entities.filter(e => e.shareable);
      valid(entities.length, "当前视图没有可公开的底图图元");
      const w = canvas.clientWidth, h = canvas.clientHeight, scale = fitBounds(w,h).scale * zoom;
      const [left,bottom,right,top] = scene.bounds;
      ctx.scale(image.width/w, image.height/h);
      drawVectors(ctx, {entities, marks:[]}, w/2+dx-(left+right)*scale/2, h/2+dy+(bottom+top)*scale/2, scale);
    }
    const rgba = ctx.getImageData(0, 0, image.width, image.height).data;
    return {width:image.width, height:image.height, blob:new Blob([rgba])};
  }
  function view() {
    if (!scene || el("screen").hidden || !canvas.clientWidth || !canvas.clientHeight) return null;
    return {x:clamp(dx/canvas.clientWidth, -100, 100), y:clamp(dy/canvas.clientHeight, -100, 100),
      zoom, frame:fitBounds(canvas.clientWidth,canvas.clientHeight).frame,
      page:Number(el("page").value) || 1, layout:el("layout").value || ""};
  }
  function proportions(target) {
    const local = view();
    if (!target.frame || !local) return [1,1];
    return local.frame.map((size,i) => size / target.frame[i]);
  }
  function laser(coords, target) {
    if (!coords) return null;
    const ratios = proportions(target);
    return coords.map((value,i) => (value - 0.5)*ratios[i] + 0.5);
  }
  async function follow(target) {
    if (!view()) return;
    const ticket = current;
    for (const [id,value] of [["page", target.page], ["layout", target.layout]]) {
      const select = el(id);
      if (value && select.value !== String(value) && [...select.options].some(o => o.value === String(value))) {
        select.value = String(value);
        await select.onchange();
        if (current !== ticket) return;
      }
    }
    const [rx,ry] = proportions(target);
    dx = target.x * canvas.clientWidth * rx; dy = target.y * canvas.clientHeight * ry;
    zoom = target.zoom; repaint();
  }
  window.KantuPreview = Object.freeze({mount, select, clear, snapshot, view, follow, laser});
})();
