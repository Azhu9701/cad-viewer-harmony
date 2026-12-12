// SPDX-License-Identifier: GPL-3.0-or-later
// DXF editor I/O. Public contract and round-trip limits: tools/qa/dxf-io.md.
(function (global) {
  "use strict";

  const TAU = 2 * Math.PI, DEG = Math.PI / 180, I = [1, 0, 0, 1, 0, 0];
  const RAW = Symbol("KantuDxf.source");
  const unitNames = ["", "in", "ft", "mi", "mm", "cm", "m", "km", "µin", "mil", "yd", "Å", "nm", "µm", "dm", "dam", "hm", "Gm", "au", "ly", "pc", "us-ft", "us-in", "us-yd", "us-mi"];
  const clean = s => String(s ?? "").trim();
  const unescapeText = s => String(s ?? "").replace(/\\U\+([\da-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const idAt = pos => "dxf-" + pos.toString(36);
  const close = (a, b) => Math.abs(a - b) < 1e-8;
  const samePoint = (p, q) => close(p[0], q[0]) && close(p[1], q[1]);
  const norm = a => (a % TAU + TAU) % TAU;
  const span = (a, b) => norm(b - a) || TAU;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const times = (a, k) => [a[0] * k, a[1] * k];
  const length = v => Math.hypot(v[0], v[1]);
  const angle = v => Math.atan2(v[1], v[0]);
  const dir = a => [Math.cos(a), Math.sin(a)];
  const perpendicular = v => [-v[1], v[0]];
  const vector = (m, p) => [m[0] * p[0] + m[2] * p[1], m[1] * p[0] + m[3] * p[1]];
  const apply = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
  const compose = (a, b) => [...vector(a, b), ...vector(a, b.slice(2)), ...apply(a, b.slice(4))];
  const reflected = m => m[0] * m[3] < m[1] * m[2];
  function uniform(m) {
    return close(m[0] ** 2 + m[1] ** 2, m[2] ** 2 + m[3] ** 2) && close(m[0] * m[2] + m[1] * m[3], 0);
  }

  // ACI 10–249 are 24 hues, each with five value levels and two saturations.
  function hex(rgb) { return "#" + (rgb & 0xffffff).toString(16).padStart(6, "0"); }
  const palette = [0, 0xff0000, 0xffff00, 0x00ff00, 0x00ffff, 0x0000ff, 0xff00ff, 0xffffff, 0x808080, 0xc0c0c0];
  for (let i = 10; i < 250; i++) {
    const h = (Math.floor(i / 10) - 1) / 4, v = [255, 165, 127, 76, 38][Math.floor(i % 10 / 2)];
    const channel = k => Math.floor(v * (1 - (i % 2 ? .5 : 1) * Math.max(0, Math.min((k + h) % 6, 4 - (k + h) % 6, 1))));
    palette.push(channel(5) * 65536 + channel(3) * 256 + channel(1));
  }
  palette.push(0x333333, 0x505050, 0x696969, 0x828282, 0xbebebe, 0xffffff);
  const aci = n => hex(palette[Math.abs(n)] ?? 0xffffff);
  function rgb(css) {
    const value = clean(css);
    if (/^#[a-f\d]{6}$/i.test(value)) return parseInt(value.slice(1), 16);
    if (/^#[a-f\d]{3}$/i.test(value)) return parseInt(value.slice(1).replace(/./g, "$&$&"), 16);
    const match = value.match(/^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i);
    if (match) return (Number(match[1]) << 16 | Number(match[2]) << 8 | Number(match[3])) & 0xffffff;
    return 0xffffff;
  }
  function nearest(color) {
    let best = 7, min = Infinity;
    for (let i = 1; i < palette.length; i++) {
      let d = 0;
      for (let j = 0; j < 24; j += 8) d += ((palette[i] >> j & 255) - (color >> j & 255)) ** 2;
      if (d < min) { best = i; min = d; }
      if (!d) break;
    }
    return best;
  }

  function decode(input, warnings) {
    if (typeof input === "string") return { text: input, encoding: "string" };
    const bytes = ArrayBuffer.isView(input) ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength) :
      input instanceof ArrayBuffer ? new Uint8Array(input) : null;
    if (!bytes) throw new Error("请传入 DXF 文本或文件字节。");
    const bom = bytes[0] === 255 && bytes[1] === 254 ? "utf-16le" : bytes[0] === 254 && bytes[1] === 255 ? "utf-16be" : "";
    const head = new TextDecoder().decode(bytes.subarray(0, 65536));
    const code = (head.match(/\$DWGCODEPAGE\s+3\s+([A-Z0-9_-]+)/i) || [])[1]?.toUpperCase();
    const legacy = ({ANSI_936:"gb18030", GBK:"gb18030", GB2312:"gb18030", ANSI_950:"big5", ANSI_932:"shift_jis", ANSI_949:"euc-kr", ANSI_874:"windows-874"})[code] ||
      (/^ANSI_125[0-8]$/.test(code) ? "windows-" + code.slice(5) : "gb18030");
    const modern = /\$ACADVER\s+1\s+AC10(?:2[1-9]|[3-9]\d)/i.test(head);
    const preferLegacy = code && !modern && !head.startsWith("AutoCAD Binary DXF") && !(bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191);
    const encodings = bom ? [bom] : preferLegacy && legacy !== "windows-1252" ? [legacy, "utf-8"] : ["utf-8", legacy];
    for (const encoding of new Set(encodings)) {
      try { return { text: new TextDecoder(encoding, {fatal:true}).decode(bytes), encoding }; } catch (_) {}
    }
    warnings.push("编码识别不完整，部分文字可能显示为替代字符。请核对原件后另存。");
    return { text: new TextDecoder().decode(bytes), encoding: "utf-8" };
  }

  // Read one record at a time. The full line array of a large drawing would dwarf the source.
  function* records(s, start = 0, stop = s.length) {
    const nl = s.indexOf("\n", start) >= 0 ? "\n" : "\r";
    let pos = start, record = null;
    if (pos === 0 && s.charCodeAt(0) === 0xfeff) ++pos;
    function line() {
      const begin = pos, end = s.indexOf(nl, pos);
      pos = end < 0 || end >= stop ? stop : end + 1;
      const to = end < 0 || end >= stop ? stop : end;
      return s.slice(begin, s.charCodeAt(to - 1) === 13 ? to - 1 : to);
    }
    while (pos < stop) {
      const begin = pos, key = line().trim();
      if (!key) continue;
      if (!/^\d{1,4}$/.test(key) || pos >= stop) throw new Error("DXF 组码或组值不完整，字符位置 " + begin + "。");
      const code = Number(key), value = line();
      if (!code) {
        if (record) { record.end = begin; yield record; }
        record = { type: value.trim().toUpperCase(), begin, end:stop, groups:[] };
      } else if (record) record.groups.push(code, value);
    }
    if (record) yield record;
  }
  function get(rec, code, fallback = "") {
    const g = rec.groups;
    for (let i = 0; i < g.length; i += 2) if (g[i] === code) return g[i + 1];
    return fallback;
  }
  function last(rec, code) {
    const g = rec.groups;
    for (let i = g.length - 2; i >= 0; i -= 2) if (g[i] === code) return clean(g[i + 1]);
    return "";
  }
  function num(rec, code, fallback = 0) {
    const raw = get(rec, code, null);
    if (raw === null || !raw.trim()) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  }
  const nameOf = (rec, code, fallback = "") => unescapeText(clean(get(rec, code))) || fallback;
  const pt = (rec, code = 10) => [num(rec, code), num(rec, code + 10)];
  function* series(stream) {
    // R12 VERTEX and attached ATTRIB are subrecords rather than independent entities.
    let parent = null;
    for (const rec of stream) {
      if (parent) {
        if ((parent.type === "POLYLINE" ? rec.type === "VERTEX" : rec.type === "ATTRIB") || rec.type === "SEQEND") {
          parent.children.push(rec); parent.end = rec.end;
          if (rec.type === "SEQEND") { yield parent; parent = null; }
          continue;
        }
        yield parent; parent = null;
      }
      if (rec.type === "POLYLINE" || rec.type === "INSERT" || rec.type === "MINSERT") {
        parent = rec; parent.children = [];
      } else yield rec;
    }
    if (parent) yield parent;
  }

  function info(text, warnings) {
    if (/^[\s\uFEFF]*(?:AutoCAD Binary DXF|AC10\d\d)/.test(text) || text.includes("\0")) throw new Error("仅支持文本 DXF。请先将二进制 DXF 或 DWG 转为 ASCII DXF。");
    const state = {text, header:null, version:"AC1009", units:0, seed:64, layers:[], blocks:new Map(),
      layouts:new Map(), owners:new Map(), images:new Map(), dictionaries:new Map(), records:new Map(), paper:[]};
    let section = "", table = "", block = null, eof = false;
    for (const rec of records(text)) {
      const type = rec.type;
      if (type === "EOF") { eof = true; state.eof = rec.begin; break; }
      if (type === "SECTION") {
        section = nameOf(rec, 2).toUpperCase();
        if (section === "ENTITIES") { state.begin = rec.end; state.entitiesStart = rec.begin; }
        if (section === "HEADER") {
          state.header = rec;
          for (let i = 0; i + 3 < rec.groups.length; i += 2) {
            if (rec.groups[i] !== 9) continue;
            const value = clean(rec.groups[i + 3]);
            switch (clean(rec.groups[i + 1])) {
              case "$ACADVER": state.version = value; break;
              case "$INSUNITS": state.units = Number(value) || 0; break;
              case "$HANDSEED": state.seed = Math.max(state.seed, parseInt(value, 16) || 0); break;
            }
          }
        }
        continue;
      }
      if (type === "ENDSEC") {
        if (section === "ENTITIES") state.end = rec.begin;
        if (section === "TABLES") state.tablesEnd = rec.begin;
        if (section === "OBJECTS") state.objectsEnd = rec.begin;
        section = ""; continue;
      }
      const handle = clean(get(rec, type === "DIMSTYLE" ? 105 : 5));
      if (handle) state.seed = Math.max(state.seed, (parseInt(handle, 16) || 0) + 1);
      if (section === "TABLES") {
        if (type === "TABLE") { table = nameOf(rec, 2); if (table === "LAYER") state.layerTable = rec; }
        if (type === "ENDTAB") { if (table === "LAYER") state.layerEnd = rec.begin; table = ""; }
        if (type === "LAYER") {
          const flags = num(rec, 70), color = num(rec, 62, 7), tc = num(rec, 420, -1);
          state.layers.push({rec, layer:{name:nameOf(rec, 2, "0"), color:tc < 0 ? aci(color) : hex(tc),
            visible:color >= 0 && !(flags & 1), locked:!!(flags & 4)}});
        }
        if (type === "BLOCK_RECORD" && handle) state.records.set(nameOf(rec, 2).toUpperCase(), handle);
      } else if (section === "BLOCKS") {
        if (type === "BLOCK") {
          const name = nameOf(rec, 2) || nameOf(rec, 3);
          block = {name,base:pt(rec),owner:clean(get(rec,330)),begin:rec.end,records:[],header:rec,
            path:unescapeText(get(rec,1)),flags:num(rec,70)};
          state.blocks.set(name.toUpperCase(), block);
        } else if (type === "ENDBLK") {
          if (block) {
            block.end = rec.begin;
            if (/^[*$](?:PAPER|MODEL)_SPACE/i.test(block.name)) state.paper.push(block);
            else block.records = Array.from(series(block.records));
          }
          block = null;
        } else if (block && !/^[*$](?:PAPER|MODEL)_SPACE/i.test(block.name)) block.records.push(rec);
      } else if (section === "OBJECTS") {
        if (type === "LAYOUT") {
          const layout = unescapeText(last(rec, 1)), owner = last(rec, 330);
          if (layout && owner) { state.layouts.set(owner, layout); state.owners.set(layout, owner); }
        }
        if (type === "IMAGEDEF") state.images.set(handle, unescapeText(get(rec, 1)));
        if (type === "DICTIONARY") {
          if (!state.rootDictionary) state.rootDictionary = rec;
          state.dictionaries.set(handle, rec);
        }
      }
    }
    if (state.begin == null || state.end == null) throw new Error("未找到完整的 DXF ENTITIES 图元段。");
    if (!eof) { state.eof = text.length; warnings.push("文件缺少 EOF 结束标记，已读取完整图元段。"); }
    state.modern = Number(state.version.slice(2)) >= 1015;
    state.trueColor = Number(state.version.slice(2)) >= 1018;
    state.utf8 = Number(state.version.slice(2)) >= 1021;
    for (const [name, handle] of state.records) {
      if (!/^[*$](?:MODEL|PAPER)_SPACE/.test(name) || state.layouts.has(handle)) continue;
      const layout = name.includes("MODEL") ? "Model" : "Layout" + (1 + Number(name.split("SPACE")[1] || 0));
      state.layouts.set(handle, layout); state.owners.set(layout, handle);
    }
    state.ranges = [{begin:state.begin, end:state.end}];
    for (const b of state.paper) {
      if (b.begin >= b.end) continue;
      const owner = b.owner || state.records.get(b.name.toUpperCase());
      state.ranges.push({begin:b.begin, end:b.end, owner, layout:state.layouts.get(owner) || (/model/i.test(b.name) ? "Model" : "Layout1")});
    }
    return state;
  }

  function layoutFor(state, rec, range) {
    return nameOf(rec, 410) || range.layout || state.layouts.get(clean(get(rec, 330))) ||
      (num(rec, 67) === 1 ? state.layouts.get(state.records.get("*PAPER_SPACE")) || "Layout1" : "Model");
  }
  function textOf(rec) {
    let value = "";
    for (let i = 0; i < rec.groups.length; i += 2) {
      const key = rec.groups[i];
      if (key === 1 || key === 3 && rec.type === "MTEXT") value += rec.groups[i + 1];
    }
    if (rec.type === "MTEXT") {
      value = value.replace(/\\([\\{}])|\\([P~])|\\S([^;]*);|\\[AaCcFfHhQqTtWwp][^;]*;|\\[LlOoKk]|[{}]/g,
        (_, literal, line, stack) => literal || (line ? line === "P" ? "\n" : " " : (stack || "").replace(/[\^#]/g, "/")));
    }
    return unescapeText(value).replace(/%%d/gi, "°").replace(/%%p/gi, "±").replace(/%%c/gi, "Ø");
  }
  function vertices(rec, base = 10, bulges) {
    const out = [], g = rec.groups;
    for (let i = 0; i < g.length; i += 2) {
      const k = g[i], n = Number(g[i + 1]);
      if (!Number.isFinite(n)) continue;
      if (k === base) out.push([n, 0]);
      else if (out.length && k === base + 10) out[out.length - 1][1] = n;
      else if (bulges && k === 42) bulges[out.length - 1] = n;
    }
    return out;
  }
  function curvedPolyline(points, bulges, closed) {
    if (!bulges.length || points.length < 2) return points;
    const out = [];
    for (let i = 0; i < points.length; ++i) {
      const a = points[i], b = points[(i+1) % points.length], bulge = bulges[i];
      out.push(a);
      if (!bulge || !closed && i + 1 === points.length || samePoint(a, b)) continue;
      const delta = sub(b, a), mid = times(add(a, b), .5);
      const c = add(mid, times(perpendicular(delta), (1 / bulge - bulge) / 4));
      const first = sub(a, c), t0 = angle(first), sweep = 4 * Math.atan(bulge);
      const r = length(first), steps = Math.ceil(Math.abs(sweep) / (5 * DEG));
      for (let n = 1; n < steps; n++) out.push(add(c, times(dir(t0 + sweep * n / steps), r)));
      if (out.length > 2000000) throw new Error("单条多段线展开后超过 200 万点，请拆分后再编辑。");
    }
    return out;
  }

  // Evaluate nonuniform rational B-splines in homogeneous coordinates (de Boor).
  function spline(rec, warn, steps=20) {
    const control = vertices(rec), knots = [], weights = [], p = num(rec, 71, 3);
    for (let i = 0; i < rec.groups.length; i += 2) {
      if (rec.groups[i] === 40) knots.push(Number(rec.groups[i+1]));
      if (rec.groups[i] === 41) weights.push(Number(rec.groups[i+1]));
    }
    if (!Number.isInteger(p) || p < 1 || p > 25 || control.length <= p || knots.length < control.length + p + 1 ||
        knots.some((k, i) => !Number.isFinite(k) || i && k < knots[i-1]) || control.length > 50000) {
      warn("部分样条缺少可求值的节点或超出采样范围，已用拟合点或控制点连线显示。");
      const fit = vertices(rec, 11); return fit.length > 1 ? fit : control;
    }
    const result = [], count = Math.max(1, Math.min(steps, Math.floor(50000 / control.length)));
    for (let i = p; i < control.length; i++) {
      if (knots[i + 1] <= knots[i]) continue;
      for (let j = result.length ? 1 : 0; j <= count; j++) {
        const t = knots[i] + (knots[i + 1] - knots[i]) * j / count;
        const d = [];
        for (let k = i - p; k <= i; k++) {
          const w = weights[k] ?? 1; d.push([control[k][0] * w, control[k][1] * w, w]);
        }
        for (let r = 1; r <= p; r++) for (let k = p; k >= r; k--) {
          const h = i - p + k, den = knots[h + p + 1 - r] - knots[h];
          const a = den ? (t - knots[h]) / den : 0;
          for (let c = 0; c < 3; c++) d[k][c] = d[k - 1][c] * (1 - a) + d[k][c] * a;
        }
        if (d[p][2]) result.push([d[p][0] / d[p][2], d[p][1] / d[p][2]]);
      }
    }
    return result;
  }

  // Proxy graphics have an 8-byte preamble and little-endian (size, command) packets.
  // Never interpret private entity data (code 93 onwards) as drawable graphics.
  function proxy(rec,m,emit) {
    const g = rec.groups, chunks = [];
    let declared = 0, chars = 0;
    for (let i = 0; i < g.length; i += 2) {
      if (g[i] === 92 || g[i] === 160) declared = Number(g[i+1]);
      else if (g[i] === 310 && declared) {
        const chunk = clean(g[i+1]); chars += chunk.length;
        if (chars > 16777216 || !/^[a-f\d]+$/i.test(chunk)) return null;
        chunks.push(chunk);
      } else if (chunks.length) break;
    }
    if (!chars || chars !== 2 * declared || declared < 16) return null;
    const hex = chunks.join(""), bytes = new Uint8Array(declared);
    for (let k = 0; k < declared; k++) bytes[k] = parseInt(hex.slice(2*k,2*k+2),16);
    const buf = new DataView(bytes.buffer), u32 = i => buf.getUint32(i,true), f64 = i => buf.getFloat64(i,true);
    const xy = i => [f64(i), f64(i+8)];
    let count = 0, partial = false, stack = 0;
    for (let i = 8; i < declared;) {
      if (i + 8 > declared) { partial = true; break; }
      const size = u32(i), command = u32(i+4), p = i+8;
      if (size < 8 || i+size > declared) { partial = true; break; }
      i += size;
      if (command === 29 || command === 30) { stack++; partial = true; continue; }
      if (command === 31) { stack = Math.max(0,stack-1); continue; }
      if (stack) continue;
      if ((command === 6 || command === 7) && size >= 12) {
        const n = u32(p);
        if (!n || n > 250000 || 12 + n*24 > size) { partial = true; continue; }
        const points = [];
        for (let j = 0; j < n; j++) points.push(apply(m,xy(p+4+j*24)));
        const type = n === 1 ? "point" : n === 2 ? "line" : "polyline";
        emit(type,points,{closed:command === 7,proxy:rec.type}); count++;
      } else if ((command === 2 && size >= 64 || command === 4 && size >= 96) && uniform(m)) {
        const r = f64(p+24)*Math.hypot(m[0],m[1]), nz = f64(p+48);
        if (!(r > 0 && Number.isFinite(r)) || !close(Math.abs(nz),1)) { partial = true; continue; }
        const center = apply(m,xy(p));
        if (command === 2) emit("circle",[center],{r,proxy:rec.type});
        else {
          const a = angle(vector(m,xy(p+56))), sweep = f64(p+80) * (reflected(m) ? -nz : nz);
          if (!Number.isFinite(a+sweep)) { partial = true; continue; }
          emit("arc",[center],{r,start:norm(sweep < 0 ? a+sweep : a),end:norm(sweep < 0 ? a : a+sweep),proxy:rec.type});
        }
        count++;
      } else if (command !== 1 && !(command >= 14 && command <= 24)) partial = true;
    }
    return {count,partial};
  }

  // HATCH is read-only. Keep its paths separate from editable entities: many files
  // contain both the hatch and its associative source curves. Never bill both.
  const cross2 = (a,b) => a[0]*b[1] - a[1]*b[0];
  const dot2 = (a,b) => a[0]*b[0] + a[1]*b[1];
  class HatchError extends Error {}
  const hatchAssert = (ok, reason) => { if (!ok) throw new HatchError(reason); };
  function hatchArcLength(u,v,sweep) {
    const a = length(u), b = length(v);
    if (Math.abs(a-b) <= Math.max(a,b)*1e-12 && Math.abs(dot2(u,v)) <= a*b*1e-12) return a*Math.abs(sweep);
    // Non-uniform INSERT scaling turns a circle into an ellipse. Integrate its speed.
    const speed = t => Math.hypot(v[0]*Math.cos(t)-u[0]*Math.sin(t),v[1]*Math.cos(t)-u[1]*Math.sin(t));
    const steps = Math.max(32,2*Math.ceil(Math.abs(sweep)*48)), step = sweep/steps;
    let sum = speed(0)+speed(sweep);
    for (let i=1;i<steps;i++) sum += (i%2 ? 4 : 2)*speed(step*i);
    return sum*Math.abs(step)/3;
  }

  function hatchTopology(loops,style,budget) {
    const edges = [];
    for (const loop of loops) {
      const pts = loop.points;
      for (let i=0;i<pts.length;i++) {
        const a=pts[i], b=pts[(i+1)%pts.length], pad=loop.margins[i]+loop.eps;
        edges.push({loop,i,a,b,pad,left:Math.min(a[0],b[0])-pad,right:Math.max(a[0],b[0])+pad,
          low:Math.min(a[1],b[1])-pad,high:Math.max(a[1],b[1])+pad});
      }
      delete loop.margins;
    }
    const spend = amount => hatchAssert((budget.comparisons-=amount)>=0,"边界关系过于复杂，无法可靠判断孔洞");
    function nearSegment(p,{a,b},limit) {
      const d = sub(b,a), r = sub(p,a), t = Math.max(0,Math.min(1,dot2(d,r)/dot2(d,d)));
      return length(sub(r,times(d,t))) <= limit;
    }
    // Reject ambiguous touching, duplicate and intersecting outlines. The padding
    // includes the maximum chord error of the arc samples used for containment.
    edges.sort((a,b)=>a.left-b.left);
    for (let i=0;i<edges.length;i++) {
      const a=edges[i];
      for (let j=i+1;j<edges.length && edges[j].left<=a.right;j++) {
        spend(1);
        const b=edges[j];
        if (b.high<a.low || b.low>a.high) continue;
        const u=sub(a.b,a.a), v=sub(b.b,b.a);
        const distance = Math.abs(a.i-b.i);
        if (a.loop === b.loop && (distance===1 || distance===a.loop.points.length-1)) {
          hatchAssert(dot2(u,v)>=0 || Math.abs(cross2(u,v))>a.loop.eps*Math.min(length(u),length(v)),"边界折返重叠");
          continue;
        }
        const crosses = cross2(u,sub(b.a,a.a))*cross2(u,sub(b.b,a.a))<0 &&
          cross2(v,sub(a.a,b.a))*cross2(v,sub(a.b,b.a))<0;
        const limit = a.pad+b.pad;
        hatchAssert(!crosses && !nearSegment(a.a,b,limit) && !nearSegment(a.b,b,limit) &&
          !nearSegment(b.a,a,limit) && !nearSegment(b.b,a,limit),"边界相交、重叠或过于接近");
      }
    }
    function inside(p,ring) {
      const [x,y]=p, [x0,y0,x1,y1]=ring.box;
      if (x<x0 || x>x1 || y<y0 || y>y1) return false;
      const pts=ring.points; spend(pts.length);
      let result=false;
      for (let i=0,j=pts.length-1;i<pts.length;j=i++) {
        const a=pts[i],b=pts[j];
        if ((a[1]>y)!==(b[1]>y) && x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])) result=!result;
      }
      return result;
    }
    let area=0, outerPerimeter=0, innerPerimeter=0, holes=0, regions=0;
    const box = [Infinity,Infinity,-Infinity,-Infinity];
    for (const loop of loops) {
      spend(loops.length);
      loop.depth=0;
      for (const other of loops) if (loop!==other && inside(loop.points[0],other)) loop.depth++;
      // 75: normal fills odd/even islands, outer stops at the first hole, ignore fills through holes.
      loop.active = style===0 || (style===1 ? loop.depth<=1 : loop.depth===0);
      loop.hole = !!(loop.depth%2);
      if (!loop.active) continue;
      if (loop.hole) { holes++; innerPerimeter+=loop.perimeter; area-=loop.area; }
      else { regions++; outerPerimeter+=loop.perimeter; area+=loop.area; }
      for (let i=0;i<4;i++) box[i]=(i<2?Math.min:Math.max)(box[i],loop.box[i]);
    }
    hatchAssert(area>0 && Number.isFinite(area+outerPerimeter+innerPerimeter),"填充净面积无效");
    return {loops,box,style,area,outerPerimeter,innerPerimeter,perimeter:outerPerimeter+innerPerimeter,holes,regions};
  }

  function hatchBoundary(rec,m,budget) {
    const g=rec.groups, loops=[];
    let cursor=g.indexOf(91), approximate=false, numericalLength=false;
    hatchAssert(cursor>=0,"缺少边界环数量");
    hatchAssert(!num(rec,210) && !num(rec,220) && Math.abs(num(rec,230,1))===1,"不支持倾斜填充平面");
    const det=m[0]*m[3]-m[1]*m[2];
    hatchAssert(Number.isFinite(det) && det!==0,"块缩放退化");
    function peek() { while (g[cursor]===999) cursor+=2; return g[cursor]; }
    function read(code) {
      hatchAssert(peek()===code,"边界缺少组码 "+code);
      const raw=clean(g[cursor+1]), n=Number(raw); cursor+=2;
      hatchAssert(raw!=="" && Number.isFinite(n),"边界数值无效");
      return n;
    }
    function integer(code,max=100000) {
      const n=read(code);
      hatchAssert(Number.isInteger(n) && n>=0 && n<=max,"边界数量或标志无效");
      return n;
    }
    const pair = (code=10) => [read(code),read(code+10)];
    const world = p => apply(m,p);
    const count = integer(91,4096);
    hatchAssert(count>0,"没有可用边界环");
    for (let index=0;index<count;index++) {
      const flags=integer(92,31), points=[], margins=[], box=[Infinity,Infinity,-Infinity,-Infinity];
      let twiceArea=0, perimeter=0, eps=1e-10;
      function push(p,margin) {
        hatchAssert(--budget.points>=0 && points.length<120000,"填充边界采样点超限");
        hatchAssert(Number.isFinite(p[0]) && Number.isFinite(p[1]),"填充坐标无效");
        eps=Math.max(eps,Math.max(Math.abs(p[0]),Math.abs(p[1]))*Number.EPSILON*32);
        box[0]=Math.min(box[0],p[0]); box[1]=Math.min(box[1],p[1]);
        box[2]=Math.max(box[2],p[0]); box[3]=Math.max(box[3],p[1]);
        if (points.length) margins.push(margin);
        points.push(p);
      }
      function begin(a,b) {
        if (!points.length) push(a,0);
        else hatchAssert(length(sub(a,points[points.length-1]))<=eps,"边界边段不连续");
        twiceArea+=cross2(sub(a,points[0]),sub(b,points[0]));
      }
      function line(a,b) {
        begin(a,b);
        const len=length(sub(b,a));
        hatchAssert(len>eps,"边界含零长度线段");
        perimeter+=len; push(b,0);
      }
      function arc(a,b,u,v,sweep) {
        begin(a,b);
        hatchAssert(length(u)>eps && length(v)>eps && Math.abs(sweep)>1e-14,"圆弧或椭圆弧退化");
        // Green’s theorem: chord plus the signed segment area in the transformed basis.
        const correction=Math.abs(sweep)<1e-3 ? sweep**3*(1/6-sweep**2/120) : sweep-Math.sin(sweep);
        twiceArea+=cross2(u,v)*correction;
        perimeter+=hatchArcLength(u,v,sweep);
        if (Math.abs(length(u)-length(v))>Math.max(length(u),length(v))*1e-12 ||
            Math.abs(dot2(u,v))>length(u)*length(v)*1e-12) numericalLength=true;
        const steps=Math.max(2,Math.ceil(Math.abs(sweep)/DEG)), delta=sweep/steps;
        const margin=Math.hypot(length(u),length(v))*delta*delta/8;
        for(let j=1;j<steps;j++) {
          const t=j*delta;
          push(add(a,add(times(u,-2*Math.sin(t/2)**2),times(v,Math.sin(t)))),margin);
        }
        push(b,margin);
      }
      function bulge(p,q,value) {
        const a=world(p), b=world(q);
        if (!value) { line(a,b); return; }
        const chord=sub(q,p), u=sub(times(chord,-.5),times(perpendicular(chord),(1/value-value)/4));
        arc(a,b,vector(m,u),vector(m,perpendicular(u)),4*Math.atan(value));
      }
      function conic(kind) {
        const center=pair(), axis=kind===2 ? [read(40),0] : pair(11), ratio=kind===2 ? 1 : read(40);
        const first=read(50), last=read(51), sign=integer(73,1) ? 1 : -1;
        hatchAssert((kind!==2 || axis[0]>0) && ratio>0 && ratio<=1 && first!==last && Math.abs(last-first)<=360+1e-8,"圆弧角度、半径或轴比无效");
        // DXF stores clockwise hatch angles in the clockwise coordinate system.
        const parameter = d => Math.atan2(Math.sin(d*DEG),ratio*Math.cos(d*DEG));
        const t0=sign*parameter(first), t1=sign*parameter(last);
        const sweep=sign*(Math.abs(Math.abs(last-first)-360)<1e-8 ? TAU : norm(sign*(t1-t0)));
        const minor=times(perpendicular(axis),ratio);
        const offset = t => add(times(axis,Math.cos(t)),times(minor,Math.sin(t)));
        const a=world(add(center,offset(t0))), b=world(add(center,offset(t1)));
        arc(a,b,vector(m,offset(t0)),vector(m,offset(t0+Math.PI/2)),sweep);
      }
      function splineEdge() {
        const degree=integer(94,12), rational=integer(73,1), periodic=integer(74,1);
        const knots=integer(95,4110), controls=integer(96,4096);
        hatchAssert(!periodic && degree>0 && controls>degree && knots===controls+degree+1,"暂不计量周期样条或无效样条");
        const groups=[71,String(degree)];
        let last=-Infinity,repeat=0;
        for (let j=0;j<knots;j++) {
          const k=read(40);
          repeat=k===last ? repeat+1 : 1;
          hatchAssert(k>=last && repeat<=degree+1 && !(repeat>degree && j>degree && j<controls),"样条节点不连续");
          last=k; groups.push(40,String(k));
        }
        for (let j=0;j<controls;j++) {
          const p=pair(), w=peek()===42 ? read(42) : 1;
          hatchAssert(w>0 && (rational || w===1),"样条权重无效");
          groups.push(10,String(p[0]),20,String(p[1]),41,String(w));
        }
        // Both the optional fit data and the following source handles use group 97.
        if (peek()===97 && [11,12,13,72,97].includes(g[cursor+2])) {
          const fits=integer(97);
          for (let j=0;j<fits;j++) pair(11);
          if (peek()===12) pair(12);
          if (peek()===13) pair(13);
        }
        const pts=spline({groups},message=>hatchAssert(false,message),256);
        hatchAssert(pts.length>=2,"样条缺少有效区间");
        for (let j=1;j<pts.length;j++) line(world(pts[j-1]),world(pts[j]));
        approximate=true;
      }
      if (flags&2) {
        const hasBulge=integer(72,1);
        hatchAssert(integer(73,1)===1,"多段线边界未闭合");
        const n=integer(93), pts=[], bulges=[];
        hatchAssert(n>=2,"多段线顶点不足");
        for (let i=0;i<n;i++) {
          pts.push(pair());
          const b=peek()===42 ? read(42) : 0;
          hatchAssert(hasBulge || !b,"凸度标志与顶点不一致");
          bulges.push(b);
        }
        if (length(sub(pts[0],pts[n-1]))===0 && !bulges[n-1]) pts.pop();
        for (let i=0;i<pts.length;i++) bulge(pts[i],pts[(i+1)%pts.length],bulges[i]);
      } else {
        const n=integer(93);
        hatchAssert(n>0,"没有可用的边界边段");
        for (let i=0;i<n;i++) {
          const kind=integer(72);
          if (kind===1) line(world(pair()),world(pair(11)));
          else if (kind===2 || kind===3) conic(kind);
          else if (kind===4) splineEdge();
          else hatchAssert(false,"未知边界类型 "+kind);
        }
      }
      if (peek()===97) {
        const sources=integer(97);
        for (let i=0;i<sources;i++) {
          hatchAssert(peek()===330 && clean(g[cursor+1]),"缺少关联边界句柄"); cursor+=2;
        }
      }
      hatchAssert(points.length>=4 && length(sub(points[0],points[points.length-1]))<=eps,"边界环未闭合");
      points.pop();
      const area=Math.abs(twiceArea)/2;
      hatchAssert(area>eps*perimeter && Number.isFinite(area+perimeter),"边界退化或面积无法判定");
      loops.push({flags,points,margins,box,eps,perimeter,area});
    }
    hatchAssert(peek()===75,"填充规则缺失或边界数量不匹配");
    const style=integer(75,2);
    return {...hatchTopology(loops,style,budget),approximate,numericalLength};
  }

  function scene(state, doc) {
    const hatchBudget={points:2000000,comparisons:12000000};
    const layers = new Map(doc.layers.map(layer => [layer.name, layer]));
    const alerts = new Set(doc.warnings), seen = new Set();
    const warn = message => alerts.add(message);
    let budget = 0, pointCount = 0, visits = 0;
    function unsupported(rec) {
      if (seen.has(rec.begin)) return;
      seen.add(rec.begin);
      doc.unsupported[rec.type] = (doc.unsupported[rec.type] || 0) + 1;
    }
    function unpack(root, range) {
      const baseId = idAt(root.begin), layout = layoutFor(state, root, range), out = [];
      const path = new Set();
      function draw(rec, parent, inherited, depth) {
        if (++visits > 2500000) throw new Error("嵌套的块或阵列太多，请拆分图纸后编辑。");
        const type = rec.type, ownLayer = nameOf(rec, 8, "0");
        const layer = ownLayer === "0" && inherited.layer ? inherited.layer : ownLayer;
        if (!layers.has(layer)) {
          const item = {name:layer, color:aci(7), visible:true, locked:false};
          layers.set(layer, item); doc.layers.push(item);
        }
        const index = num(rec, 62, 256), tc = num(rec, 420, -1);
        const color = tc >= 0 ? hex(tc) : !index ? inherited.color : Math.abs(index) === 256 ? undefined : aci(index);
        const hidden = inherited.hidden || !!num(rec, 60) || index < 0;
        const common = {layer, layout};
        if (color) common.color = color;
        if (hidden) common.hidden = true;
        if (inherited.blockId) {
          common.block = inherited.block; common.blockId = inherited.blockId; common.attributes = inherited.attributes;
        }
        if (inherited.measurementId) common.measurementId = inherited.measurementId;
        function emit(kind, points, extra) {
          if (!points.length || points.some(p => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) { unsupported(rec); return; }
          if (++budget > 750000 || (pointCount += points.length) > 4000000) throw new Error("展开图元超过 75 万个或 400 万坐标点，请拆分图纸后编辑。");
          const id = out.length ? baseId + "." + out.length : baseId;
          out.push({id, type:kind, ...common, points, ...extra});
        }
        let m = parent;
        if (/^(LWPOLYLINE|POLYLINE|CIRCLE|ARC|INSERT|MINSERT|TEXT|ATTDEF|ATTRIB|SOLID|TRACE|HATCH)$/.test(type)) {
          const x = num(rec, 210), y = num(rec, 220), z = num(rec, 230, 1);
          if (x || y) {
            warn("非平面对象按 XY 投影显示，编辑几何后可能失去原始三维方向。");
            const n = Math.hypot(x,y,z), ax = Math.abs(x / n) < 1/64 && Math.abs(y / n) < 1/64 ? [z,0,-x] : [-y,x,0];
            const s = Math.hypot(...ax) || 1, e = num(rec, type === "LWPOLYLINE" ? 38 : 30);
            m = compose(parent,[ax[0]/s, ax[1]/s, (y*ax[2]-z*ax[1])/(s*n), (z*ax[0]-x*ax[2])/(s*n), x*e/n, y*e/n]);
          } else if (z < 0) m = compose(parent, [-1,0,0,1,0,0]);
        }
        const at = code => apply(m, pt(rec, code));
        if (type === "LINE") emit("line", [at(10), at(11)]);
        else if (type === "POINT") emit("point", [at(10)]);
        else if (type === "LWPOLYLINE" || type === "POLYLINE") {
          const flags = num(rec, 70), closed = !!(flags & 1), bulges = [];
          if (type === "POLYLINE" && flags & (16 | 64)) { unsupported(rec); return; }
          const pts = type === "LWPOLYLINE" ? vertices(rec, 10, bulges) : rec.children.filter(c => c.type === "VERTEX").map(c => {
            bulges.push(num(c, 42)); return pt(c);
          });
          emit("polyline", curvedPolyline(pts, bulges, closed).map(p => apply(m, p)), {closed});
        } else if (type === "SPLINE" || type === "LEADER") {
          const pts = type === "SPLINE" ? spline(rec, warn) : vertices(rec);
          emit("polyline", pts.map(p => apply(m, p)), {closed:type === "SPLINE" && !!(num(rec, 70) & 3)});
        } else if (["SOLID", "TRACE", "3DFACE"].includes(type)) {
          const pts = (type === "3DFACE" ? [10,11,12,13] : [10,11,13,12]).filter(c => get(rec, c) !== "").map(at);
          if (type !== "3DFACE" && pts.length === 4 && samePoint(pts[2],pts[3])) pts.pop();
          emit("polyline", pts, {closed:true, filled:type !== "3DFACE"});
        } else if (type === "ARC" || type === "CIRCLE" || type === "ELLIPSE") {
          const ellipse = type === "ELLIPSE", center = at(10), mirror = reflected(m) !== (ellipse && num(rec, 230, 1) < 0);
          const axis = ellipse ? pt(rec, 11) : [num(rec, 40), 0], ratio = ellipse ? num(rec, 40, 1) : 1;
          const major = vector(m, axis), radius = length(major);
          const a = ellipse ? num(rec, 41) : num(rec, 50)*DEG, b = ellipse ? num(rec, 42, TAU) : num(rec, 51, 360)*DEG;
          const sweep = span(a,b);
          if (!radius || !(ratio > 0)) { unsupported(rec); return; }
          if (!uniform(m)) {
            const minor = vector(m, times(perpendicular(axis), ratio * (ellipse && num(rec,230,1) < 0 ? -1 : 1)));
            const pts = [], closed = close(sweep, TAU), count = Math.max(2, Math.ceil(sweep / (4*DEG)));
            for (let j = 0; j <= count - Number(closed); j++) {
              const t = a + sweep*j/count; pts.push(add(center, add(times(major, Math.cos(t)), times(minor, Math.sin(t)))));
            }
            emit("polyline", pts, {closed});
          } else if (type === "CIRCLE") emit("circle", [center], {r:radius});
          else {
            const start = norm((ellipse ? 0 : angle(major)) + (mirror ? -b : a));
            const end = close(sweep, TAU) ? start + TAU : norm(start + sweep);
            if (ellipse) emit("ellipse", [center, add(center, major)], {ratio, start, end});
            else emit("arc", [center], {r:radius, start, end});
          }
        } else if (["TEXT", "MTEXT", "ATTRIB", "ATTDEF"].includes(type)) {
          if (type === "ATTDEF" && depth && !(num(rec, 70) & 2)) return;
          if ((type === "ATTRIB" || type === "ATTDEF") && num(rec, 70) & 1) common.hidden = true;
          const multi = type === "MTEXT", text = textOf(rec);
          const rotation = multi && get(rec, 11) !== "" ? angle(pt(rec, 11)) : num(rec, 50)*DEG;
          const x = dir(rotation), axis = vector(m, x), up = vector(m, perpendicular(x));
          const height = Math.abs(num(rec,40,2.5)) * length(up), a = angle(axis);
          const h = multi ? (num(rec,71,1)-1)%3 : num(rec,72), v = multi ? 3-Math.floor((num(rec,71,1)-1)/3) : num(rec,type === "TEXT" ? 73 : 74);
          let pos = !multi && (h || v) && get(rec,11) !== "" ? at(11) : at(10);
          if (h || v) {
            const lines = text.split("\n"), width = lines.reduce((max, line) => Math.max(max, line.replace(/[^\x00-\x7f]/g,"xx").length),0) * height * .6;
            const lift = v === 3 ? height : v === 2 ? height / 2 : 0;
            pos = sub(pos, add(times(dir(a), h === 1 || h === 4 ? width/2 : h === 2 ? width : 0), times(perpendicular(dir(a)), lift)));
          }
          const extra = {text, height, rotation:a};
          if (type === "ATTRIB" || type === "ATTDEF") extra.tag = nameOf(rec, 2);
          emit("text", [pos], extra);
        } else if (type === "IMAGE") {
          const pos = at(10), width = num(rec,13,1), height = num(rec,23,1);
          const path = state.images.get(clean(get(rec, 340))) || "";
          emit("image", [pos, add(pos, times(vector(m,pt(rec,11)),width)), add(pos,times(vector(m,pt(rec,12)),height))], {path,width,height});
          warn("图片只保留 DXF 外链和边界，未读取外部图片文件。");
        } else if (type === "INSERT" || type === "MINSERT" || type === "DIMENSION") {
          const name = nameOf(rec, 2), key = name.toUpperCase(), block = state.blocks.get(key);
          const dim = type === "DIMENSION";
          if (dim) common.measurementId = baseId;
          if (path.has(key) || depth >= 24) { warn("检测到循环或过深的块引用，已跳过该分支并保留原记录。"); return; }
          if (dim && (!block || !block.records.length)) {
            dimension(rec, m, emit, warn); return;
          }
          if (!block) { unsupported(rec); warn("部分块缺少定义，已保留原引用。"); }
          const position = dim ? [0,0] : pt(rec), rotation = dim ? 0 : num(rec,50)*DEG;
          const sx = dim ? 1 : num(rec,41,1), sy = dim ? 1 : num(rec,42,1);
          const col = dir(rotation), row = perpendicular(col), basis = [...times(col,sx), ...times(row,sy),0,0];
          const cols = dim ? 1 : Math.max(1, Math.floor(num(rec,70,1))), rows = dim ? 1 : Math.max(1,Math.floor(num(rec,71,1)));
          if (cols*rows > 100000) throw new Error("单个块阵列超过 10 万个引用，请先拆分图纸。");
          const attrs = (rec.children || []).filter(child => child.type === "ATTRIB");
          const attributes = Object.create(null);
          for (const c of block?.records || []) if (c.type === "ATTDEF" && (num(c,70) & 2)) attributes[nameOf(c,2)] = textOf(c);
          for (const c of attrs) attributes[nameOf(c,2)] = textOf(c);
          path.add(key);
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
            if (++visits > 2500000) throw new Error("阵列展开数量过大，请拆分后编辑。");
            const offset = add(times(col, c*num(rec,44)), times(row, r*num(rec,45)));
            const origin = sub(add(position, offset), vector(basis, block?.base || [0,0]));
            const next = compose(m,[basis[0], basis[1], basis[2], basis[3], ...origin]);
            const context = {...common, color:color || layers.get(layer).color};
            if (inherited.oblique || num(rec,210) || num(rec,220)) context.oblique = true;
            if (!dim) {
              const blockId = inherited.blockId || baseId + (rows*cols === 1 ? "" : "@" + r + "." + c);
              if (!inherited.blockId) Object.assign(context,{block:name,blockId,attributes});
              doc.inserts.push({name,blockId,layout,layer,attributes,nested:!!inherited.blockId});
            }
            if (block) for (const child of block.records) draw(child,next,context,depth+1);
            // Attached attributes are already positioned in the owner coordinate system.
            for (const attr of attrs) draw(attr, compose(parent,[1,0,0,1,...offset]),context,depth+1);
          }
          path.delete(key);
        } else if (type === "HATCH") {
          if (!doc[RAW]) return; // The save pass reuses the original record without recomputing its loops.
          const hatch = {...common,id:baseId+"-h"+doc.hatches.length,handle:nameOf(rec,5),pattern:nameOf(rec,2),solid:num(rec,70)===1};
          try {
            hatchAssert(!inherited.oblique,"不支持倾斜块内的填充");
            Object.assign(hatch,hatchBoundary(rec,m,hatchBudget),{valid:true});
          } catch (e) {
            if (!(e instanceof HatchError)) throw e;
            hatch.valid=false; hatch.reason=e.message; unsupported(rec);
          }
          doc.hatches.push(hatch);
        } else if (type === "VIEWPORT") {
          doc.viewports.push({layout,center:pt(rec),width:num(rec,40),height:num(rec,41),viewHeight:num(rec,45),
            viewCenter:pt(rec,12),target:pt(rec,17),twist:num(rec,51)*DEG,id:num(rec,69),status:num(rec,68,1),
            flags:num(rec,90),oblique:!!(num(rec,16)||num(rec,26)||num(rec,36,1)<0)});
        } else if (type === "ACAD_PROXY_ENTITY" || rec.groups.includes(310)) {
          const result = proxy(rec,m,emit);
          doc.proxies.push({type,layout,layer,count:result?.count || 0,partial:!result || result.partial});
          if (!result?.count || result.partial) unsupported(rec);
          warn("代理对象仅提取可读的基础图形，未还原天正等专有对象的参数、样式或语义。");
        } else if (type !== "SEQEND") unsupported(rec);
      }
      draw(root, I, {}, 0);
      return out;
    }
    return {unpack, alerts};
  }

  function dimension(rec, matrix, emit, warn) {
    const kind = num(rec,70) & 15, pos = pt(rec), a = pt(rec,13), b = pt(rec,14);
    const line = (p, q) => emit("line", [apply(matrix,p), apply(matrix,q)]);
    let start, end, number;
    if (kind === 0 || kind === 1) {
      const axis = dir(kind === 1 ? angle(sub(b,a)) : num(rec,50)*DEG);
      const project = p => { const d = sub(p,pos); return add(pos,times(axis,axis[0]*d[0] + axis[1]*d[1])); };
      start = project(a); end = project(b);
      line(a,start); line(b,end); line(start,end);
    } else if (kind === 3 || kind === 4) {
      start = pos; end = pt(rec,15); line(start,end);
    } else if (kind === 2 || kind === 5) {
      const vertex = kind === 5 ? pt(rec,15) : a;
      const first = kind === 5 ? a : b, second = kind === 5 ? b : pt(rec,16);
      start = vertex; end = second; line(vertex,first); line(vertex,second);
      const delta = norm(angle(sub(second,vertex))-angle(sub(first,vertex)));
      number = Math.min(delta, TAU-delta)/DEG;
      warn("部分角度标注缺少匿名块，按定义点近似显示。");
    } else {
      start = a; end = b; line(a,b);
      warn("部分标注缺少匿名块，按定义点近似显示。");
    }
    const measured = num(rec,42,-1);
    const n = measured >= 0 ? measured / (kind === 2 || kind === 5 ? DEG : 1) : number ?? length(sub(end,start));
    const fmt = (kind === 3 ? "Ø" : kind === 4 ? "R" : "") + Number(n.toFixed(4)) + (kind === 2 || kind === 5 ? "°" : "");
    const text = (textOf(rec) || "<>").replace(/<>/g,fmt);
    const center = get(rec,11) === "" ? times(add(start,end),.5) : pt(rec,11);
    const axis = vector(matrix,dir(num(rec,53, angle(sub(end,start))/DEG)*DEG));
    if (text.trim()) emit("text",[apply(matrix,center)],{text, height:2.5*length(axis), rotation:angle(axis)});
  }

  function emptyDoc(state, encoding, warnings) {
    const layers = state.layers.map(({layer}) => ({...layer}));
    if (!layers.some(l => l.name === "0")) layers.unshift({name:"0",color:aci(7),visible:true,locked:false});
    return {entities:[], layers, unit:unitNames[state.units] || "", version:state.version, encoding,
      layouts:[], blocks:Object.create(null), inserts:[], hatches:[], viewports:[], xrefs:[], proxies:[], warnings, unsupported:Object.create(null)};
  }
  function parse(input) {
    const warnings = [], {text, encoding} = decode(input, warnings), state = info(text, warnings);
    const doc = emptyDoc(state, encoding, warnings);
    // A symbol survives a shallow object spread, stays out of JSON and editor undo snapshots.
    doc[RAW] = state;
    if (typeof input !== "string") {
      const bytes = ArrayBuffer.isView(input) ? new Uint8Array(input.buffer,input.byteOffset,input.byteLength) : new Uint8Array(input);
      if (encoding !== "utf-8" && /[^\x00-\x7f]/.test(text) || bytes[0] === 239 || bytes[0] === 255 || bytes[0] === 254) state.originalBytes = bytes.slice();
    }
    const {unpack,alerts} = scene(state, doc);
    const layouts = new Map([["Model",0]]);
    for (const name of state.owners.keys()) layouts.set(name,0);
    for (const b of state.blocks.values()) {
      if (/^[*$](?:PAPER|MODEL)_SPACE/i.test(b.name)) continue;
      const attributes = b.records.filter(r => r.type === "ATTDEF").map(r => nameOf(r,2));
      doc.blocks[b.name] = {name:b.name,base:b.base.slice(),count:0,attributes};
      if (b.flags & 12 || b.path) doc.xrefs.push({name:b.name,path:b.path,overlay:!!(b.flags & 8),cached:!!b.records.length});
    }
    for (const range of state.ranges) for (const rec of series(records(text,range.begin,range.end))) {
      const items = unpack(rec,range), layout = layoutFor(state,rec,range);
      layouts.set(layout, (layouts.get(layout) || 0) + items.length);
      for (const item of items) doc.entities.push(item);
    }
    for (const item of doc.inserts) {
      const block = state.blocks.get(item.name.toUpperCase());
      if (block && doc.blocks[block.name]) doc.blocks[block.name].count++;
    }
    doc.layouts = Array.from(layouts, ([name,count]) => ({name,count}));
    const skipped = Object.entries(doc.unsupported);
    if (skipped.length) alerts.add("以下记录未展开显示，另存时保留原文：" + skipped.map(([kind,n]) => kind + " × " + n).join("、"));
    state.implicitLayers = new Map(doc.layers.map(l => [l.name,JSON.stringify(l)]));
    doc.warnings = Array.from(alerts);
    return doc;
  }

  function layoutSet(options = {}) {
    if (typeof options === "string") options = {layout:options};
    return options.layouts ? new Set(options.layouts) : options.layout ? new Set([options.layout]) : null;
  }
  function textRows(doc, options) {
    const layouts = layoutSet(options), rows = [];
    for (const e of doc.entities) {
      const layout = e.layout || "Model";
      if (e.type !== "text" || layouts && !layouts.has(layout)) continue;
      rows.push({id:e.id, text:e.text, x:e.points[0][0], y:e.points[0][1], height:e.height, rotation:e.rotation || 0,
        layer:e.layer || "0", layout, block:e.block || "", blockId:e.blockId || "", tag:e.tag || "", hidden:!!e.hidden});
    }
    return rows;
  }
  function stats(doc) {
    const types = Object.create(null), attributes = [], values = new Map();
    const layers = new Map((doc.layers || []).map(l => [l.name,{...l,count:0}]));
    const layouts = new Map((doc.layouts || []).map(l => [l.name,{...l,count:0}]));
    const blocks = new Map(Object.values(doc.blocks || {}).map(b => [b.name.toUpperCase(), {...b,count:0}]));
    for (const e of doc.entities) {
      types[e.type] = (types[e.type] || 0) + 1;
      for (const [map,name] of [[layers,e.layer || "0"],[layouts,e.layout || "Model"]]) {
        if (!map.has(name)) map.set(name,{name,count:0});
        map.get(name).count++;
      }
      if (e.tag && e.blockId) values.set(e.blockId + "\0" + e.tag, e.text);
    }
    for (const ref of doc.inserts || []) {
      const key = ref.name.toUpperCase();
      if (!blocks.has(key)) blocks.set(key,{name:ref.name,count:0,attributes:[]});
      blocks.get(key).count++;
      for (const [tag,text] of Object.entries(ref.attributes)) {
        const value = values.get(ref.blockId + "\0" + tag) ?? text;
        attributes.push({block:ref.name,blockId:ref.blockId,layout:ref.layout,layer:ref.layer,tag,value});
      }
    }
    return {entities:doc.entities.length, types, layers:Array.from(layers.values()), layouts:Array.from(layouts.values()),
      blocks:Array.from(blocks.values()), attributes, unsupported:{...doc.unsupported}};
  }

  // Every value must fit one group line. Reject invalid coordinates and injected records.
  function printable(value) {
    if (value == null || typeof value === "number" && !Number.isFinite(value) || /[\r\n\0]/.test(value)) throw new Error("DXF 的图层名、坐标或组值无效，请检查后再保存。");
    return String(value);
  }
  function pairs(...items) {
    let s = "";
    for (let i = 0; i < items.length; i += 2) s += items[i] + "\r\n" + printable(items[i+1]) + "\r\n";
    return s;
  }
  const pairAt = (code, p) => pairs(code,p[0],code+10,p[1]);
  function modify(rec, changes, extra = "", transform) {
    const g = rec.groups, pending = new Map(changes), output = [0,rec.type];
    let rest = "", inserted = false;
    function insert() {
      if (inserted) return;
      for (const [code,value] of pending) if (value != null) output.push(code,value);
      inserted = true;
    }
    for (let i = 0; i < g.length; i += 2) {
      const code = g[i], value = g[i+1];
      if (!inserted && (code >= 1000 || code === 100 && !["AcDbEntity","AcDbSymbolTableRecord","AcDbLayerTableRecord"].includes(clean(value)))) {
        for (const key of [8,60,62,420,67,410]) {
          if (!pending.has(key) || g.includes(key)) continue;
          if (pending.get(key) != null) output.push(key,pending.get(key));
          pending.delete(key);
        }
        if (code >= 1000) insert();
      }
      if (code >= 1000 || inserted) { rest += pairs(code,value); continue; }
      if (pending.has(code)) {
        if (pending.get(code) != null) output.push(code,pending.get(code));
        pending.delete(code);
      } else output.push(code, transform ? transform(code,value,i) : value);
    }
    insert();
    let s = "";
    for (let i = 0; i < output.length; i += 2) s += pairs(output[i],output[i+1]);
    return s + extra + rest;
  }
  function stylePatch(old, e, state) {
    const edit = new Map();
    if (old.layer !== (e.layer || "0")) edit.set(8,e.layer || "0");
    if (!!old.hidden !== !!e.hidden) edit.set(60,e.hidden ? 1 : 0);
    if (old.color !== e.color) {
      const color = rgb(e.color);
      edit.set(62,e.color ? nearest(color) : null);
      edit.set(420,e.color && state.trueColor ? color : null);
    }
    return edit;
  }
  function moveRecord(rec, dx, dy, changes = new Map()) {
    const codes = ({LINE:[10,11], TEXT:[10,11], ATTRIB:[10,11], ATTDEF:[10,11], SPLINE:[10,11], SOLID:[10,11,12,13],
      TRACE:[10,11,12,13], "3DFACE":[10,11,12,13], POLYLINE:[], SEQEND:[]})[rec.type] || [10];
    if (num(rec,230,1) < 0 && !["LINE","SPLINE","ELLIPSE","POINT","MTEXT"].includes(rec.type)) dx = -dx;
    return modify(rec,changes,"",(code,value) => {
      if (codes.includes(code)) return Number(value) + dx;
      if (codes.includes(code - 10)) return Number(value) + dy;
      return value;
    });
  }
  const shape = ["type","r","ratio","start","end","closed","filled","height","width","rotation","path"];
  function modifyOriginal(state, rec, old, now) {
    if (!now.length) return "";
    if (old.length !== now.length) return false;
    const dx = now[0].points[0][0] - old[0].points[0][0], dy = now[0].points[0][1] - old[0].points[0][1];
    const moved = !!(dx || dy);
    let sameShape = true, sameStyle = true;
    const attrEdits = new Map();
    for (let i = 0; i < old.length; i++) {
      const a = old[i], b = now[i];
      if (a.type !== b.type || a.layout !== (b.layout || "Model")) return false;
      if (a.color !== b.color || a.layer !== (b.layer || "0") || !!a.hidden !== !!b.hidden) sameStyle = false;
      if (a.text !== b.text) {
        if (a.tag && rec.type === "INSERT") attrEdits.set(a.tag,b.text);
        else sameShape = false;
      }
      if (shape.some(k => a[k] !== b[k]) || a.points.length !== b.points.length ||
        a.points.some((p,j) => !close(p[0]+dx,b.points[j][0]) || !close(p[1]+dy,b.points[j][1]))) sameShape = false;
    }
    if (sameShape && sameStyle && !moved && !attrEdits.size) return null;
    if (num(rec,210) || num(rec,220) || old[0].proxy) return false;
    if (rec.type === "INSERT" || rec.type === "MINSERT") {
      if (!sameShape || !sameStyle) return false;
      const edits = new Map(attrEdits);
      let s = moveRecord(rec,dx,dy);
      for (const child of rec.children) {
        const changes = new Map(), tag = nameOf(child,2);
        if (child.type === "ATTRIB" && edits.has(tag)) { changes.set(1,edits.get(tag)); edits.delete(tag); }
        s += moveRecord(child,dx,dy,changes);
      }
      return edits.size ? false : s;
    }
    if (rec.type === "DIMENSION" || old.length !== 1) return false;
    const a = old[0], b = now[0], changes = stylePatch(a,b,state);
    if (sameShape) {
      let s = moveRecord(rec,dx,dy,changes);
      for (const child of rec.children || []) s += moveRecord(child,dx,dy);
      return s;
    }
    if (num(rec,230,1) < 0) return false;
    function setPoint(code,p) { changes.set(code,p[0]); changes.set(code+10,p[1]); }
    if (rec.type === "LINE") { setPoint(10,b.points[0]); setPoint(11,b.points[1]); }
    else if (["CIRCLE","ARC"].includes(rec.type) && ["circle","arc"].includes(b.type)) {
      setPoint(10,b.points[0]); changes.set(40,b.r);
      if (rec.type === "ARC") { changes.set(50,b.start/DEG); changes.set(51,b.end/DEG); }
    } else if (rec.type === "ELLIPSE" && b.type === "ellipse") {
      setPoint(10,b.points[0]); setPoint(11,sub(b.points[1],b.points[0]));
      changes.set(40,b.ratio); changes.set(41,b.start ?? 0); changes.set(42,b.end ?? TAU);
    } else if (["TEXT","ATTDEF","ATTRIB"].includes(rec.type) && !/[\r\n]/.test(b.text)) {
      if (a.text !== b.text) changes.set(1,b.text);
      if (a.height !== b.height) changes.set(40,b.height);
      if (a.rotation !== b.rotation) changes.set(50,(b.rotation || 0)/DEG);
      return moveRecord(rec,dx,dy,changes);
    } else if (rec.type === "IMAGE" && a.path === b.path) {
      setPoint(10,b.points[0]); setPoint(11,times(sub(b.points[1],b.points[0]),1/a.width));
      setPoint(12,times(sub(b.points[2],b.points[0]),1/a.height));
    } else return false;
    return modify(rec,changes);
  }

  function mtext(value) {
    const s = String(value).replace(/[\\{}]/g,"\\$&").replace(/\r\n?|\n/g,"\\P");
    let out = "", chunk = "";
    for (const char of s) {
      if (chunk.length + char.length > 240) { out += pairs(3,chunk); chunk = ""; }
      chunk += char;
    }
    return out + pairs(1,chunk);
  }
  function validate(e) {
    const required = ({line:2, polyline:1, arc:1,circle:1,text:1,ellipse:2,point:1,image:3})[e.type];
    if (!required || !Array.isArray(e.points) || e.points.length < required || e.points.some(p => !p || !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) {
      throw new Error("图元类型或坐标无效，无法保存：" + clean(e.id || e.type));
    }
    if ((e.type === "arc" || e.type === "circle") && !(e.r > 0 && Number.isFinite(e.r))) throw new Error("圆或圆弧半径必须是正数。");
  }

  function writer(state, warn) {
    let seed = state.seed, objects = "", imageEntries = "", dictionary, root, blockOwner = "";
    function handle() {
      if (!Number.isSafeInteger(seed)) throw new Error("原图句柄超出安全范围，无法分配新句柄。");
      return (seed++).toString(16).toUpperCase();
    }
    const subclass = name => state.modern ? pairs(100,"AcDb"+name) : "";
    const owner = id => state.modern && id ? pairs(330,id) : "";
    function header(e,type,id,ownerId) {
      const layout = e.layout || "Model", s = state.modern ? pairs(5,id || handle()) + owner(blockOwner || ownerId || state.owners.get(layout)) + subclass("Entity") : "";
      const paper = layout !== "Model" ? pairs(67,1) + (state.modern ? pairs(410,layout) : "") : "";
      const rgbValue = rgb(e.color);
      const style = e.color ? pairs(62,nearest(rgbValue)) + (state.trueColor ? pairs(420,rgbValue) : "") : "";
      return pairs(0,type) + s + paper + pairs(8,e.layer || "0") + style + (e.hidden ? pairs(60,1) : "");
    }
    function image(e) {
      if (!state.modern || !e.path || /^data:|^blob:/i.test(e.path)) throw new Error("图像外链要求 2000 或更新版 DXF 和有效的文件路径。");
      if (!dictionary) {
        root = state.rootDictionary ? get(state.rootDictionary,5) : handle();
        const g = state.rootDictionary?.groups || [], ix = g.indexOf("ACAD_IMAGE_DICT");
        dictionary = ix >= 0 ? clean(g[ix+2]) : handle();
      }
      const id = handle(), def = handle(), reactor = handle();
      const [p,u,v] = e.points, w = e.width || 1, h = e.height || 1;
      imageEntries += pairs(3,"KANTU_"+def,350,def);
      objects += pairs(0,"IMAGEDEF",5,def,102,"{ACAD_REACTORS",330,dictionary,330,reactor,102,"}",330,dictionary,100,"AcDbRasterImageDef",
        90,0,1,e.path,10,w,20,h,11,length(sub(u,p))/w,21,length(sub(v,p))/h,280,1,281,0,
        0,"IMAGEDEF_REACTOR",5,reactor,330,id,100,"AcDbRasterImageDefReactor",90,2,330,id);
      return header(e,"IMAGE",id) + subclass("RasterImage") + pairs(90,0) + pairAt(10,p) + pairs(30,0) +
        pairAt(11,times(sub(u,p),1/w)) + pairs(31,0) + pairAt(12,times(sub(v,p),1/h)) + pairs(32,0,13,w,23,h,340,def,
          70,3,280,0,281,50,282,50,283,0,360,reactor,71,1,91,2,14,-.5,24,-.5,14,w-.5,24,h-.5);
    }
    function entity(e) {
      validate(e);
      const p = e.points, a = p[0], point = pairAt(10,a);
      if (e.type === "line") return header(e,"LINE") + subclass("Line") + point + pairAt(11,p[1]);
      if (e.type === "point") return header(e,"POINT") + subclass("Point") + point;
      if (e.type === "circle" || e.type === "arc") {
        const base = header(e,e.type.toUpperCase()) + subclass("Circle") + point + pairs(40,e.r);
        return e.type === "arc" ? base + subclass("Arc") + pairs(50,e.start/DEG,51,e.end/DEG) : base;
      }
      if (e.type === "ellipse") {
        const major = sub(p[1],a), ratio = e.ratio ?? 1, start = e.start ?? 0, end = e.end ?? TAU;
        if (state.modern) return header(e,"ELLIPSE") + subclass("Ellipse") + point + pairAt(11,major) + pairs(40,ratio,41,start,42,end);
        warn("旧版 DXF 不支持新椭圆，已将其采样为多段线。");
        const sweep = span(start,end), closed = close(sweep,TAU), points = [];
        for (let j = 0; j <= 120 - Number(closed); j++) {
          const t = start+sweep*j/120; points.push(add(a,add(times(major,Math.cos(t)),times(perpendicular(major),ratio*Math.sin(t)))));
        }
        return entity({...e,type:"polyline",points,closed});
      }
      if (e.type === "polyline") {
        if (e.filled && e.closed && (p.length === 3 || p.length === 4)) {
          return header(e,"SOLID") + subclass("Trace") + point + pairAt(11,p[1]) + pairAt(12,p[3] || p[2]) + pairAt(13,p[2]);
        }
        if (e.filled) warn("复杂填充图形仅按边界线导出。");
        if (state.modern) {
          let out = header(e,"LWPOLYLINE") + subclass("Polyline") + pairs(90,p.length,70,e.closed ? 1 : 0);
          for (const pt of p) out += pairAt(10,pt);
          return out;
        }
        let out = header(e,"POLYLINE") + pairs(66,1,10,0,20,0,30,0,70,e.closed ? 1 : 0);
        for (const pt of p) out += header(e,"VERTEX") + pairAt(10,pt) + pairs(30,0,70,0);
        return out + header(e,"SEQEND");
      }
      if (e.type === "text") {
        const height = e.height || 2.5, degrees = (e.rotation || 0)/DEG, value = String(e.text ?? "");
        if (/[\r\n]/.test(value) || value.length > 240) {
          if (state.modern) return header(e,"MTEXT") + subclass("MText") + point + pairs(40,height,71,7) + mtext(value) + pairs(50,degrees);
          if (/[\r\n]/.test(value)) {
            const axis = perpendicular(dir(e.rotation || 0));
            return value.split(/\r\n?|\n/).map((text,j) => entity({...e,text,points:[sub(a,times(axis,j*height*1.3))]})).join("");
          }
        }
        return header(e,"TEXT") + subclass("Text") + point + pairs(40,height,1,value,50,degrees) + subclass("Text");
      }
      if (e.type === "image") return image(e);
      throw new Error("未识别的新增图元类型：" + e.type);
    }
    function layers(doc, patch) {
      const defined = new Map(state.layers.map(ref => [ref.layer.name,ref]));
      const wanted = new Map((doc.layers || []).map(layer => [layer.name,layer]));
      for (const e of doc.entities) if (e.layer && !wanted.has(e.layer)) wanted.set(e.layer,{name:e.layer,color:aci(7)});
      let added = "", count = 0;
      const table = state.layerTable;
      let tableId = table ? get(table,5) : "";
      for (const [name,layer] of wanted) {
        const old = defined.get(name), visible = layer.visible !== false, locked = !!layer.locked;
        if (old && old.layer.visible === visible && old.layer.locked === locked && old.layer.color === layer.color) continue;
        const color = rgb(layer.color), index = nearest(color) * (visible ? 1 : -1);
        if (old) {
          const {rec} = old, edit = new Map();
          let flags = num(rec,70);
          if (visible) flags &= ~1;
          if (locked) flags |= 4; else flags &= ~4;
          edit.set(70,flags);
          if (layer.color !== old.layer.color) { edit.set(62,index); if (state.trueColor) edit.set(420,color); }
          else edit.set(62,Math.abs(num(rec,62,7)) * (visible ? 1 : -1));
          patch(rec.begin,rec.end,modify(rec,edit));
        } else {
          if (state.text && state.implicitLayers?.has(name) && state.implicitLayers.get(name) === JSON.stringify(layer)) continue;
          if (state.modern && !tableId) tableId = handle();
          added += pairs(0,"LAYER") + (state.modern ? pairs(5,handle()) + owner(tableId) + subclass("SymbolTableRecord") + subclass("LayerTableRecord") : "") +
            pairs(2,name,70,locked ? 4 : 0,62,index) + (state.trueColor ? pairs(420,color) : "") + pairs(6,"CONTINUOUS");
          count++;
        }
      }
      if (!count) return;
      if (table && state.layerEnd != null) {
        patch(table.begin,table.end,modify(table,new Map([[70,state.layers.length+count]])));
        patch(state.layerEnd,state.layerEnd,added);
      } else {
        const section = pairs(0,"TABLE",2,"LAYER") + (state.modern ? pairs(5,tableId,330,"0") + subclass("SymbolTable") : "") + pairs(70,count) + added + pairs(0,"ENDTAB");
        if (state.tablesEnd != null) patch(state.tablesEnd,state.tablesEnd,section);
        else patch(state.entitiesStart,state.entitiesStart,pairs(0,"SECTION",2,"TABLES")+section+pairs(0,"ENDSEC"));
      }
    }
    function finish(doc, patch, ref) {
      if (ref) {
        const b = state.blocks.get(ref.name.toUpperCase());
        if (!b || !(b.flags & 12 || b.path)) throw new Error("无法找到原始外部参照。");
        const edits = new Map();
        if (typeof ref.source === "string") {
          if (!ref.source.trim()) throw new Error("请填写外部参照路径。");
          edits.set(1,ref.source.trim());
        } else {
          const items = ref.source.entities.filter(e => (e.layout || "Model") === "Model");
          if (!items.length) throw new Error("所选参照没有可绑定的模型空间图元。");
          edits.set(1,""); edits.set(70,b.flags & ~124);
          blockOwner = b.owner || state.records.get(b.name.toUpperCase()) || "";
          const content = items.map(e => entity(e)).join("");
          blockOwner = "";
          patch(b.begin,b.end,content);
          const names = new Set(doc.layers.map(l => l.name));
          doc = {...doc,layers:doc.layers.concat(ref.source.layers.filter(l => !names.has(l.name)))};
        }
        patch(b.header.begin,b.header.end,modify(b.header,edits));
      }
      layers(doc,patch);
      if (objects) {
        const dict = state.dictionaries.get(dictionary);
        const rootEntry = pairs(3,"ACAD_IMAGE_DICT",350,dictionary);
        let out = "";
        if (dict) patch(dict.end,dict.end,imageEntries);
        else {
          if (state.rootDictionary) patch(state.rootDictionary.end,state.rootDictionary.end,rootEntry);
          else out += pairs(0,"DICTIONARY",5,root,330,"0",100,"AcDbDictionary",281,1) + rootEntry;
          out += pairs(0,"DICTIONARY",5,dictionary,330,root,100,"AcDbDictionary",281,1) + imageEntries;
        }
        if (state.objectsEnd != null) patch(state.objectsEnd,state.objectsEnd,out+objects);
        else patch(state.eof,state.eof,pairs(0,"SECTION",2,"OBJECTS") + out + objects + pairs(0,"ENDSEC"));
      }
      const units = unitNames.indexOf(doc.unit);
      if (state.header && (state.seed !== seed || (units >= 0 && units !== state.units))) {
        const g = state.header.groups;
        let s = pairs(0,"SECTION"), haveUnits = false;
        for (let i = 0; i < g.length; i += 2) {
          const name = i >= 2 && g[i-2] === 9 ? clean(g[i-1]) : "";
          if (name === "$INSUNITS") haveUnits = true;
          s += pairs(g[i], name === "$HANDSEED" ? seed.toString(16).toUpperCase() : name === "$INSUNITS" && units >= 0 ? units : g[i+1]);
        }
        if (!haveUnits && units > 0) s += pairs(9,"$INSUNITS",70,units);
        patch(state.header.begin,state.header.end,s);
      }
    }
    return {entity,finish};
  }

  function template() {
    const section = name => pairs(0,"SECTION",2,name);
    const end = pairs(0,"ENDSEC"), endtab = pairs(0,"ENDTAB");
    const table = (name,id,n) => pairs(0,"TABLE",2,name,5,id,330,"0",100,"AcDbSymbolTable",70,n);
    const row = (type,id,owner,cls,name) => pairs(0,type,5,id,330,owner,100,"AcDbSymbolTableRecord",100,"AcDb" + cls + "TableRecord",2,name);
    let s = section("HEADER") + pairs(9,"$ACADVER",1,"AC1021",9,"$DWGCODEPAGE",3,"ANSI_1252",9,"$HANDSEED",5,"40",9,"$INSUNITS",70,4) + end;
    s += section("TABLES") + table("LTYPE","1",1) + row("LTYPE","2","1","Linetype","CONTINUOUS") + pairs(70,0,3,"Solid line",72,65,73,0,40,0) + endtab;
    s += table("LAYER","3",1) + row("LAYER","4","3","Layer","0") + pairs(70,0,62,7,6,"CONTINUOUS") + endtab;
    s += table("STYLE","5",1) + row("STYLE","6","5","TextStyle","STANDARD") + pairs(70,0,40,0,41,1,50,0,71,0,42,2.5,3,"txt",4,"") + endtab;
    const spaces = [["*Model_Space","8","9","A"],["*Paper_Space","B","C","D"]];
    s += table("BLOCK_RECORD","7",2);
    for (const [name,id] of spaces) s += row("BLOCK_RECORD",id,"7","Block",name) + pairs(70,0,280,1,281,0);
    s += endtab + end + section("BLOCKS");
    for (const [name,id,begin,finish] of spaces) {
      s += pairs(0,"BLOCK",5,begin,330,id,100,"AcDbEntity",8,"0",100,"AcDbBlockBegin",2,name,70,0,10,0,20,0,30,0,3,name,1,"",
        0,"ENDBLK",5,finish,330,id,100,"AcDbEntity",8,"0",100,"AcDbBlockEnd");
    }
    return s + end + section("ENTITIES") + end + pairs(0,"EOF");
  }
  function create() { return parse(template()); }

  function sample(e, step = Math.PI / 36) {
    const p = e.points;
    if (e.type === "image") return [p[0],p[1],add(p[1],sub(p[2],p[0])),p[2],p[0]];
    if (!["arc","circle","ellipse"].includes(e.type)) return e.closed && p.length && !samePoint(p[0],p[p.length-1]) ? [...p,p[0]] : p.slice();
    const t = e.start ?? 0, sweep = span(t,e.end ?? TAU);
    const n = Math.min(8192,Math.max(2,Math.ceil(sweep / (step > 0 ? step : Math.PI/36))));
    const a = e.type === "ellipse" ? sub(p[1],p[0]) : [e.r,0], b = times(perpendicular(a),e.ratio ?? 1);
    const out = [];
    for (let i = 0; i <= n; i++) {
      const theta = t + sweep*i/n; out.push(add(p[0],add(times(a,Math.cos(theta)),times(b,Math.sin(theta)))));
    }
    if (close(sweep,TAU)) out[n] = out[0];
    return out;
  }

  const versions = Object.freeze({R12:"AC1009", 2000:"AC1015", 2004:"AC1018", 2007:"AC1021", 2010:"AC1024", 2013:"AC1027", 2018:"AC1032"});
  function compatible(doc, options) {
    const version = versions[options.version] || options.version;
    if (!Object.values(versions).includes(version)) throw new Error("不支持该 DXF 版本。");
    const legacy = version === "AC1009", selected = layoutSet(options);
    const blank = legacy ? pairs(0,"SECTION",2,"HEADER",9,"$ACADVER",1,version,9,"$DWGCODEPAGE",3,"ANSI_1252",0,"ENDSEC",
      0,"SECTION",2,"ENTITIES",0,"ENDSEC",0,"EOF") : template().replace("AC1021",version);
    const copy = parse(blank); copy.unit = doc.unit; copy.layers = doc.layers.map(l => ({...l}));
    copy.warnings.push("兼容版按可编辑图元重建，块和标注拆分，未解析对象及扩展数据不随副本导出。");
    if (doc.hatches?.length) copy.warnings.push("兼容副本不保留 HATCH 原始填充，请用 DXF 原格式保存。");
    if (legacy) copy.warnings.push("R12 不保留多布局名称，椭圆和图片改用边界线，颜色使用索引色。");
    for (const e of doc.entities) {
      if (selected && !selected.has(e.layout || "Model")) continue;
      if (legacy && e.type === "image") copy.entities.push({...e,type:"polyline",closed:true,points:sample(e).slice(0,-1)});
      else copy.entities.push(e);
    }
    const result = write(copy);
    for (const msg of copy.warnings) if (doc.warnings && !Object.isFrozen(doc.warnings) && !doc.warnings.includes(msg)) doc.warnings.push(msg);
    return result;
  }

  function write(doc, options, binary = false) {
    if (!doc || !Array.isArray(doc.entities)) throw new Error("无法保存空的 DXF 文档。");
    if (options?.version && options.version !== "original") return compatible(doc,options);
    const state = doc[RAW] || info(template(),[]), selected = layoutSet(options);
    const list = doc.entities, changes = [], used = new Set(), byId = new Map(), alerts = new Set(doc.warnings || []);
    const patch = (begin,end,value) => changes.push({begin,end,value});
    const warn = s => alerts.add(s), {entity,finish} = writer(state,warn);
    for (const e of list) {
      if (selected && !selected.has(e.layout || "Model")) continue;
      validate(e);
      if (e.id && !byId.has(e.id)) byId.set(e.id,e);
    }
    const baseline = emptyDoc(state,"string",[]), {unpack} = scene(state,baseline);
    for (const range of state.ranges) for (const rec of series(records(state.text, range.begin,range.end))) {
      if (selected && !selected.has(layoutFor(state,rec,range))) { patch(rec.begin,rec.end,""); continue; }
      const old = unpack(rec,range);
      if (!old.length) continue; // unsupported records are never inferred to be deletions
      const now = [];
      for (const original of old) {
        const found = byId.get(original.id);
        if (found) { used.add(found); now.push(found); }
      }
      const result = modifyOriginal(state,rec,old,now);
      if (result === null) continue;
      if (result !== false) patch(rec.begin,rec.end,result);
      else {
        let replacement = "";
        for (const item of now) replacement += entity(item);
        patch(rec.begin,rec.end,replacement);
        warn("部分修改过的 " + rec.type + " 已改用基础图元保存，原块定义仍保留。请核对样式及关联关系。");
      }
    }
    const additions = new Map();
    for (const e of list) {
      const layout = e.layout || "Model";
      if (used.has(e) || selected && !selected.has(layout)) continue;
      const at = state.ranges.find(range => range.layout === layout)?.end ?? state.end;
      additions.set(at,(additions.get(at) || "") + entity(e));
    }
    for (const [pos,value] of additions) patch(pos,pos,value);
    finish(doc,patch,options?.reference);
    let result = state.text;
    if (changes.length) {
      changes.sort((a,b) => a.begin - b.begin || a.end - b.end);
      const chunks = [];
      let last = 0;
      for (const {begin,end,value} of changes) {
        if (last > begin) throw new Error("图元改动范围重叠，未写出文件。");
        chunks.push(state.text.slice(last,begin),value); last = end;
      }
      chunks.push(state.text.slice(last)); result = chunks.join("");
    }
    if (binary && !changes.length && doc[RAW]) return state.originalBytes?.slice() || new TextEncoder().encode(result);
    // TextEncoder only emits UTF-8. Older DXFs require ASCII Unicode escapes to avoid mojibake.
    if (!state.utf8 && /[^\x00-\x7f]/.test(result)) result = result.replace(/[^\x00-\x7f]/g, c => "\\U+" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4,"0"));
    if (doc.warnings && !Object.isFrozen(doc.warnings)) for (const alert of alerts) if (!doc.warnings.includes(alert)) doc.warnings.push(alert);
    return result;
  }
  function reference(doc,name,source) {
    // First commit any edits to cached geometry, then replace the external definition atomically.
    const current = parse(write({...doc,warnings:[]}));
    return parse(write(current,{reference:{name,source}}));
  }
  function encode(doc, options) {
    const result = write(doc,options,true);
    return typeof result === "string" ? new TextEncoder().encode(result) : result;
  }
  global.KantuDxf = Object.freeze({parse,create,write,encode,stats,textRows,sample,versions,reference});
})(window);
