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
      layouts:new Map(), owners:new Map(), images:new Map(), imageDefs:new Map(), classes:[], dictionaries:new Map(), records:new Map(), paper:[],
      lineTypes:[],lineTypeScale:1,styles:[]};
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
              case "$LTSCALE": if(Number(value)>0 && Number.isFinite(Number(value)))state.lineTypeScale=Number(value);break;
              case "$HANDSEED": state.seed = Math.max(state.seed, parseInt(value, 16) || 0); break;
            }
          }
        }
        continue;
      }
      if (type === "ENDSEC") {
        if (section === "ENTITIES") state.end = rec.begin;
        if (section === "TABLES") state.tablesEnd = rec.begin;
        if (section === "BLOCKS") state.blocksEnd = rec.begin;
        if (section === "OBJECTS") state.objectsEnd = rec.begin;
        section = ""; continue;
      }
      const handle = clean(get(rec, type === "DIMSTYLE" ? 105 : 5));
      if (handle) state.seed = Math.max(state.seed, (parseInt(handle, 16) || 0) + 1);
      if (section==="CLASSES" && type==="CLASS") state.classes.push({name:nameOf(rec,1),cpp:nameOf(rec,2),application:nameOf(rec,3)});
      if (section === "TABLES") {
        if (type === "TABLE") {
          table = nameOf(rec,2);
          if (table==="LAYER") state.layerTable=rec;
          if (table==="LTYPE") state.lineTypeTable=rec;
          if (table==="STYLE") state.styleTable=rec;
          if (table==="APPID") state.appTable=rec;
          if (table==="BLOCK_RECORD") state.blockTable=rec;
        }
        if (type==="ENDTAB" && table==="APPID") state.appEnd=rec.begin;
        if (type==="ENDTAB" && table==="LTYPE") state.lineTypeEnd=rec.begin;
        if (type==="ENDTAB" && table==="STYLE") state.styleEnd=rec.begin;
        if (type==="STYLE") state.styles.push({rec,name:nameOf(rec,2,"STANDARD"),font:nameOf(rec,3),bigFont:nameOf(rec,4)});
        if (type==="LTYPE") {
          const pattern=[]; let complex=false;
          for(let i=0;i<rec.groups.length;i+=2) {
            const key=rec.groups[i],n=Number(rec.groups[i+1]);
            if(key===49)pattern.push(n);
            if(key===74 && n!==0)complex=true;
          }
          const invalid=pattern.length!==num(rec,73,pattern.length) || pattern.length>512 || pattern.some(n=>!Number.isFinite(n));
          state.lineTypes.push({name:nameOf(rec,2),description:nameOf(rec,3),pattern:invalid?[]:pattern,complex,invalid});
        }
        if (type==="ENDTAB" && table==="BLOCK_RECORD") state.blockTableEnd=rec.begin;
        if (type==="APPID" && nameOf(rec,2).toUpperCase()===DIM_APP) state.dimApp=true;
        if (type === "ENDTAB") { if (table === "LAYER") state.layerEnd = rec.begin; table = ""; }
        if (type === "LAYER") {
          const flags = num(rec, 70), color = num(rec, 62, 7), tc = num(rec, 420, -1);
          state.layers.push({rec, layer:{name:nameOf(rec, 2, "0"), color:tc < 0 ? aci(color) : hex(tc),
            visible:color >= 0, locked:!!(flags & 4),...(flags&1?{frozen:true}:{})}});
          const lineType=nameOf(rec,6);
          if(lineType && lineType.toUpperCase()!=="CONTINUOUS") state.layers[state.layers.length-1].layer.lineType=lineType;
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
        if (type === "IMAGEDEF") {state.images.set(handle, unescapeText(get(rec,1)));state.imageDefs.set(handle,rec);}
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
  function spline(rec, warn, steps=20, meta, transform=I) {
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
    if (meta && knots.length===control.length+p+1 && (!weights.length || weights.length===control.length) &&
        weights.every(w=>Number.isFinite(w) && w>0)) {
      meta.spline={degree:p,controlPoints:control.map(c=>apply(transform,c)),knots,
        weights:weights.length?weights:Array(control.length).fill(1),closed:!!(num(rec,70)&1),periodic:!!(num(rec,70)&2)};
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
  // Command 33 stores a length-prefixed, MSB-first bit stream with little-endian scalars.
  function proxyPath(bytes,start,end,m) {
    if(start+4>=end || !uniform(m))return null;
    const length=new DataView(bytes.buffer,bytes.byteOffset+start,4).getUint32(0,true);
    if(!length || start+4+length>end)return null;
    let cursor=(start+4)*8;
    const limit=cursor+length*8, word=new DataView(new ArrayBuffer(8));
    const bits=n=>{
      if(cursor+n>limit)throw new RangeError("Truncated proxy path");
      let result=0;
      while(n--) {result=result*2+((bytes[cursor>>3]>>(7-(cursor&7)))&1);cursor++;}
      return result;
    };
    const integer=width=>{
      const type=bits(2);
      if(type)return type===1?bits(8):type===2?0:256;
      for(let j=0;j<width;j++)word.setUint8(j,bits(8));
      return width===2?word.getUint16(0,true):word.getUint32(0,true);
    };
    function coordinate(prev) {
      const code=prev===undefined?3:bits(2);
      if(!code)return prev;
      if(code!==3)word.setFloat64(0,prev,true);
      if(code===2){word.setUint8(4,bits(8));word.setUint8(5,bits(8));}
      for(let j=0;j<(code===3?8:4);j++)word.setUint8(j,bits(8));
      return word.getFloat64(0,true);
    }
    const compressed=()=>{ const c=bits(2);return c===0?coordinate():c===1?1:c===2?0:NaN; };
    try {
      const flag=integer(2), constantWidth=(flag&4)?compressed():0;
      if((flag&~1599) || !Number.isFinite(constantWidth) || constantWidth<0)return null;
      if((flag&8) && compressed()!==0 || (flag&2) && compressed()!==0)return null;
      if((flag&1) && (compressed()!==0 || compressed()!==0 || compressed()!==1))return null;
      const n=integer(4), nb=flag&16?integer(4):0, ids=flag&1024?integer(4):0, widths=flag&32?integer(4):0;
      if(n<2 || n>50000 || Math.max(nb,ids,widths)>n || n>length*2)return null;
      const verts=[];let x,y;
      for(let j=0;j<n;j++) {
        x=coordinate(x);y=coordinate(y);if(!Number.isFinite(x+y))return null;
        verts.push(apply(m,[x,y]));
      }
      const bulges=Array(n).fill(0),scale=Math.hypot(m[0],m[1]);
      for(let j=0;j<nb;j++){const b=compressed();if(!Number.isFinite(b))return null;bulges[j]=reflected(m)?-b:b;}
      for(let j=0;j<ids;j++)integer(4);
      const extra={vertices:verts,bulges,closed:!!(flag&512),constantWidth:constantWidth*scale};
      if(widths) {
        extra.startWidths=[];extra.endWidths=[];
        for(let j=0;j<widths;j++){
          const a=compressed(),b=compressed();if(!Number.isFinite(a+b) || a<0 || b<0)return null;
          extra.startWidths.push(a*scale);extra.endWidths.push(b*scale);
        }
      }
      return {points:curvedPolyline(verts,bulges,extra.closed),extra};
    }catch(error){if(error instanceof RangeError)return null;throw error;}
  }

  function proxy(rec,parent,emit,codepage) {
    const g=rec.groups, chunks=[];
    let declared=0, chars=0;
    for(let i=0;i<g.length;i+=2) {
      if(g[i]===93 && (declared || rec.type==="ACAD_PROXY_ENTITY")) break;
      if(g[i]===92 || g[i]===160) declared=Number(g[i+1]);
      else if(g[i]===310 && declared) {
        const chunk=clean(g[i+1]); chars+=chunk.length;
        if(chars>16777216 || !/^[a-f\d]+$/i.test(chunk))return null;
        chunks.push(chunk);
      } else if(chunks.length)break;
    }
    if(!chars || chars!==2*declared || declared<16)return null;
    const stream=chunks.join(""), bytes=new Uint8Array(declared);
    for(let i=0;i<declared;i++) bytes[i]=parseInt(stream.slice(i*2,i*2+2),16);
    const buf=new DataView(bytes.buffer), u32=i=>buf.getUint32(i,true), f64=i=>buf.getFloat64(i,true), xy=i=>[f64(i),f64(i+8)];
    const stack=[], skipped=Object.create(null), styles=Object.create(null);
    let m=parent,count=0,color,fill=false,clip=0;
    const skip=cmd=>{skipped[cmd]=(skipped[cmd] || 0)+1;};
    const draw=(type,points,extra={})=>{
      if(!points.length || points.some(p=>!Number.isFinite(p[0]+p[1]))) return false;
      emit(type,points,{proxy:rec.type,...(color?{color}:{}),...extra}); count++; return true;
    };
    function decodedText(start,end,wide) {
      let pos=start; const stride=wide?2:1;
      while(pos+stride<=end && (bytes[pos] || wide && bytes[pos+1]))pos+=stride;
      if(pos+stride>end || pos===start)return null;
      const raw=bytes.subarray(start,pos);
      const enc=wide?["utf-16le"]:["utf-8",codepage,"gb18030"];
      for(const key of enc) {
        if(!key)continue;
        try {
          const text=new TextDecoder(key,{fatal:true}).decode(raw);
          return {text:unescapeText(text),next:start+Math.ceil((pos+stride-start)/4)*4};
        } catch (_) {}
      }
      return null;
    }
    for(let i=8;i<declared;) {
      if(i+8>declared) { skip("truncated");break; }
      const size=u32(i),cmd=u32(i+4),p=i+8;
      if(size<8 || i+size>declared) {skip(cmd);break;}
      i+=size;
      if(cmd===1) continue;
      if(cmd===27) {clip++; skip(cmd);continue;}
      if(cmd===28) {if(clip)clip--;else skip(cmd);continue;}
      if(cmd===29 || cmd===30) {
        stack.push(m); m=null;
        if(size===136 && stack.length<=64) {
          const t=Array.from({length:16},(_,j)=>f64(p+8*j));
          if(t.every(Number.isFinite) && [2,6,8,9,12,13,14].every(j=>close(t[j],0)) && close(t[15],1)) {
            m=compose(parent,[t[0],t[4],t[1],t[5],t[3],t[7]]);
          }
        }
        if(!m)skip(cmd); continue;
      }
      if(cmd===31){if(stack.length)m=stack.pop();else skip(cmd);continue;}
      if(clip || !m) {skip(cmd);continue;}
      if((cmd===14 || cmd===22) && size>=12) {
        const raw=u32(p),n=raw&65535;
        color=cmd===22 && raw>>>24===194 ? hex(raw) : n>0 && n<256 ? aci(n) : undefined;
        continue;
      }
      if(cmd===20 && size>=12) {fill=!!u32(p);continue;}
      if(cmd>=14 && cmd<=26 || cmd===34) {styles[cmd]=(styles[cmd]||0)+1;continue;}
      if((cmd===6 || cmd===7 || cmd===32) && size>=12) {
        const n=u32(p);
        if(!n || n>250000 || 12+(n+Number(cmd===32))*24>size) {skip(cmd);continue;}
        const points=Array.from({length:n},(_,j)=>apply(m,xy(p+4+j*24)));
        if(!draw(n===1?"point":n===2?"line":"polyline",points,{closed:cmd===7,filled:cmd===7&&fill}))skip(cmd);
      } else if((cmd===2 && size>=64 || cmd===4 && size>=96) && uniform(m)) {
        const r=f64(p+24)*Math.hypot(m[0],m[1]), nz=f64(p+48);
        if(!(r>0 && Number.isFinite(r)) || !close(Math.abs(nz),1)) {skip(cmd);continue;}
        const c=apply(m,xy(p));
        if(cmd===2){if(!draw("circle",[c],{r}))skip(cmd);}
        else {
          const a=angle(vector(m,xy(p+56))), sweep=f64(p+80)*(reflected(m)?-nz:nz);
          if(!Number.isFinite(a+sweep) || !draw("arc",[c],{r,start:norm(sweep<0?a+sweep:a),end:norm(sweep<0?a:a+sweep)}))skip(cmd);
        }
      } else if((cmd===3 || cmd===5) && size>=80 && uniform(m)) {
        const a=apply(m,xy(p)),b=apply(m,xy(p+24)),c=apply(m,xy(p+48));
        const u=sub(b,a),v=sub(c,a),den=2*cross2(u,v);
        if(!close(f64(p+16),f64(p+40)) || !close(f64(p+16),f64(p+64)) || !Number.isFinite(den) || Math.abs(den)<1e-14) {skip(cmd);continue;}
        const center=add(a,times(sub(times(perpendicular(u),dot2(v,v)),times(perpendicular(v),dot2(u,u))),1/den));
        const r=length(sub(a,center));
        if(!Number.isFinite(r) || r<=0) {skip(cmd);continue;}
        if(cmd===3)draw("circle",[center],{r});
        else draw("arc",[center],{r,start:norm(angle(sub(den>0?a:c,center))),end:norm(angle(sub(den>0?c:a,center)))});
      } else if(cmd===44 && size>=96 && uniform(m) && close(f64(p+40),1)) {
        const major=f64(p+48), minor=f64(p+56), first=f64(p+64),last=f64(p+72),axis=f64(p+80);
        if(!(major>=minor && minor>0 && Number.isFinite(major+minor+first+last+axis))) {skip(cmd);continue;}
        const c=apply(m,xy(p)),start=reflected(m)?-last:first;
        if(!draw("ellipse",[c,add(c,vector(m,times(dir(axis),major)))],{ratio:minor/major,start,end:start+span(first,last)}))skip(cmd);
      } else if([10,11,36,38].includes(cmd) && size>=100) {
        const second=cmd===11 || cmd===38, txt=decodedText(p+(second?72:96),i,cmd===36 || cmd===38);
        if(!txt || second && txt.next+40>i || !close(f64(p+40),1)) {skip(cmd);continue;}
        const h=f64(second?txt.next+8:p+72), axis=vector(m,xy(p+48)), height=h*Math.hypot(m[2],m[3]);
        if(!(height>0 && length(axis)>0 && Number.isFinite(height+length(axis))) ||
           !draw("text",[apply(m,xy(p))],{text:txt.text,height,rotation:angle(axis)}))skip(cmd);
      } else if(cmd===33) {
        const data=proxyPath(bytes,p,i,m);
        if(!data || !draw("polyline",data.points,data.extra))skip(cmd);
      } else if(cmd===9 && size>=16) {
        const n=u32(p),faces=p+4+n*24;
        if(n<3 || n>100000 || faces+4>i){skip(cmd);continue;}
        const len=u32(faces),start=faces+4,end=start+len*4;
        if(!len || len>300000 || end>i){skip(cmd);continue;}
        const vertices=Array.from({length:n},(_,j)=>apply(m,xy(p+4+j*24))),paths=[];
        let k=start;
        while(k<end) {
          const count=buf.getInt32(k,true);k+=4;
          if(count<3 || count>n || k+count*4>end){k=-1;break;}
          const path=Array.from({length:count},(_,j)=>vertices[u32(k+j*4)]);
          if(path.some(v=>!v || !Number.isFinite(v[0]+v[1]))){k=-1;break;}
          paths.push(path);k+=count*4;
        }
        if(k!==end){skip(cmd);continue;}
        for(const path of paths)draw("polyline",path,{closed:true,approximate:true});
        styles[9]=(styles[9]||0)+1;
      } else if(cmd===8 && size>=16) {
        const rows=u32(p),cols=u32(p+4),n=rows*cols;
        if(rows<2 || cols<2 || n>100000 || n*24+16>size){skip(cmd);continue;}
        const pts=Array.from({length:n},(_,j)=>apply(m,xy(p+8+j*24)));
        if(pts.some(pt=>!Number.isFinite(pt[0]+pt[1]))){skip(cmd);continue;}
        for(let j=0;j<rows;j++)draw("polyline",pts.slice(j*cols,(j+1)*cols),{closed:false,approximate:true});
        for(let k=0;k<cols;k++)draw("polyline",Array.from({length:rows},(_,j)=>pts[j*cols+k]),{closed:false,approximate:true});
        styles[8]=(styles[8]||0)+1;
      } else skip(cmd);
    }
    if(stack.length || clip)skip("unbalanced");
    return {count,partial:Object.keys(skipped).length>0,skipped,styles};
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

  // Keep original widths and signed bulges independently of the tessellated display path.
  function polylineData(rec, m) {
    const classic=rec.type==="POLYLINE", closed=!!(num(rec,70)&1), pts=[], bs=[], starts=[], ends=[];
    const scale=Math.hypot(m[0],m[1]), sign=reflected(m)?-1:1;
    let width=num(rec,43);
    if (classic) {
      const first=num(rec,40), last=num(rec,41,first);
      if (first===last) width=first;
      for (const v of rec.children) if (v.type==="VERTEX") {
        pts.push(pt(v)); bs.push(num(v,42)); starts.push(num(v,40,first)); ends.push(num(v,41,last));
      }
    } else {
      const g=rec.groups;
      for(let j=0;j<g.length;j+=2) {
        const k=g[j], n=Number(g[j+1]), at=pts.length-1;
        if(!Number.isFinite(n)) continue;
        if(k===10) { pts.push([n,0]); bs.push(0); starts.push(0); ends.push(0); }
        else if(at>=0) {
          if(k===20) pts[at][1]=n;
          else if(k===42) bs[at]=n;
          else if(k===40) starts[at]=n;
          else if(k===41) ends[at]=n;
        }
      }
    }
    const curved=bs.some(Boolean), same=uniform(m);
    const points=(curved?curvedPolyline(pts,bs,closed):pts).map(p=>apply(m,p));
    const extra={closed};
    if (same || !curved) {
      extra.vertices=pts.map(p=>apply(m,p)); extra.bulges=bs.map(v=>v?sign*v:0);
    } else extra.approximate=true;
    if (same) {
      extra.constantWidth=width*scale;
      if(starts.some(n=>n!==(classic?width:0)) || ends.some(n=>n!==(classic?width:0))) {
        extra.startWidths=starts.map(v=>v*scale); extra.endWidths=ends.map(v=>v*scale);
      }
    } else if(width || starts.some(Boolean) || ends.some(Boolean)) extra.widthLost=true;
    return {points,extra};
  }

  function curveVertices(e) {
    const verts=e.vertices || e.points;
    if (!e.vertices || verts===e.points || (verts.length===e.points.length && verts.every((v,i)=>samePoint(v,e.points[i])))) return verts;
    if (!e.bulges?.some(Boolean)) return e.points;
    const shown=curvedPolyline(verts,e.bulges,!!e.closed);
    return shown.length===e.points.length && shown.every((p,i)=>samePoint(p,e.points[i])) ? verts : e.points;
  }
  function curveData(e) {
    const p=curveVertices(e), original=!e.vertices || p===e.vertices;
    const width=Number(e.constantWidth || 0);
    if(!Number.isFinite(width) || width<0) throw new Error("多段线宽度必须为非负数。");
    const starts=original && e.startWidths, ends=original && e.endWidths, bulges=original && e.bulges;
    const variable=!!((starts?.length || ends?.length) && !width);
    function fields(i,legacy) {
      let result="";
      if (variable || legacy && width) {
        const start=width || starts?.[i] || 0,end=width || ends?.[i] || 0;
        if(start<0 || end<0 || !Number.isFinite(start+end)) throw new Error("多段线顶点宽度无效。");
        result+=pairs(40,start,41,end);
      }
      if (bulges?.[i]) result+=pairs(42,bulges[i]);
      return result;
    }
    return {p,width,fields};
  }

  const HATCH_RECORD=Symbol("KantuDxf.hatchRecord"), OUTPUT_HATCHES=Symbol("KantuDxf.outputHatches");
  function hatchPayload(h) {
    const g=h[HATCH_RECORD];
    if(!g)return null;
    const start=g.indexOf("AcDbHatch");
    if(start<1 || g[start-1]!==100 || g.includes(450))return null;
    const body=g.slice(start+1);
    if(body.includes(330) || body.includes(360))return null;
    return body;
  }

  function scene(state, doc) {
    const hatchBudget={points:2000000,comparisons:12000000};
    const rasterBudget={bytes:64*1024*1024,pixels:32000000};
    const layers = new Map(doc.layers.map(layer => [layer.name, layer]));
    const alerts = new Set(doc.warnings), seen = new Set();
    const warn = message => alerts.add(message);
    let budget = 0, pointCount = 0, visits = 0;
    function unsupported(rec,context) {
      if (seen.has(rec.begin)) return;
      seen.add(rec.begin);
      if(doc[RAW])doc.unread.push({id:idAt(rec.begin),type:rec.type,handle:clean(get(rec,5)),layer:context?.layer || nameOf(rec,8,"0"),layout:context?.layout || "Model"});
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
        const common = {layer, layout,sourceType:type};
        if (inherited.layer) {
          const parents=Array.from(new Set([...(inherited.parentLayers || []),inherited.layer])).filter(n=>n!==layer);
          if(parents.length)common.parentLayers=parents;
        }
        const lineType=nameOf(rec,6), ltScale=num(rec,48,1);
        if(lineType && lineType.toUpperCase()!=="BYLAYER") common.lineType=lineType.toUpperCase()==="BYBLOCK" ? inherited.lineType || "BYLAYER" : lineType;
        if(ltScale!==1 || inherited.lineTypeScale) common.lineTypeScale=ltScale*(inherited.lineTypeScale || 1);
        if(rec.groups.includes(1001) && rec.groups.some((v,i)=>v===1001 && clean(rec.groups[i+1]).toUpperCase()!==DIM_APP)) common.hasExternalData=true;
        if(num(rec,30) || num(rec,31) || num(rec,38) || num(rec,210) || num(rec,220)) common.projected=true;
        const sourceHandle=clean(get(rec,5)); if (sourceHandle) common.sourceHandle=sourceHandle;
        if (color) common.color = color;
        if (hidden) common.hidden = true;
        if (inherited.blockId) {
          common.block = inherited.block; common.blockId = inherited.blockId; common.attributes = inherited.attributes;
        }
        if (inherited.measurementId) common.measurementId = inherited.measurementId;
        function emit(kind, points, extra) {
          if (!points.length || points.some(p => !Number.isFinite(p[0]) || !Number.isFinite(p[1]))) { unsupported(rec,common); return; }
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
          const flags = num(rec, 70);
          if (type === "POLYLINE" && flags & (16 | 64)) { unsupported(rec,common); return; }
          const {points,extra}=polylineData(rec,m);
          emit("polyline",points,extra);
        } else if (type === "SPLINE" || type === "LEADER") {
          const extra={closed:type === "SPLINE" && !!(num(rec,70)&3)};
          const pts = type === "SPLINE" ? spline(rec,warn,20,extra,m) : vertices(rec);
          if (type === "SPLINE" && !extra.spline) extra.approximate=true;
          emit("polyline",pts.map(p=>apply(m,p)),extra);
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
          if (!radius || !(ratio > 0)) { unsupported(rec,common); return; }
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
          const extra = {text, height, rotation:a, textStyle:nameOf(rec,7,"STANDARD")};
          if (type==="TEXT" || multi) {
            const dim=dimensionValue(rec); if (dim) extra.kantuDim=dim;
          }
          if (type === "ATTRIB" || type === "ATTDEF") extra.tag = nameOf(rec, 2);
          emit("text", [pos], extra);
        } else if (type === "IMAGE") {
          const pos = at(10), width = num(rec,13,1), height = num(rec,23,1);
          const path = state.images.get(clean(get(rec, 340))) || "";
          emit("image", [pos, add(pos, times(vector(m,pt(rec,11)),width)), add(pos,times(vector(m,pt(rec,12)),height))], {path,width,height,imageDef:clean(get(rec,340))});
          warn("图片只保留 DXF 外链和边界，未读取外部图片文件。");
        } else if (type === "INSERT" || type === "MINSERT" || type === "DIMENSION") {
          const name = nameOf(rec, 2), key = name.toUpperCase(), block = state.blocks.get(key);
          const dim = type === "DIMENSION";
          if (dim) common.measurementId = baseId;
          if (path.has(key) || depth >= 24) { warn("检测到循环或过深的块引用，已跳过该分支并保留原记录。"); return; }
          if (dim && (!block || !block.records.length)) {
            dimension(rec, m, emit, warn); return;
          }
          if (!block) { unsupported(rec,common); warn("部分块缺少定义，已保留原引用。"); }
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
        } else if (type==="OLE2FRAME" || type==="OLEFRAME") {
          if(!doc[RAW])return;
          const preview=global.KantuEmbedded?.extract(rec.groups,m,rasterBudget) || {reason:"未加载嵌入图片预览模块"};
          doc.embedded.push({...common,id:baseId+"-ole"+doc.embedded.length,...preview});
          if(preview.reason)unsupported(rec,common);
        } else if (type === "HATCH") {
          if (!doc[RAW]) return; // The save pass reuses the original record without recomputing its loops.
          const hatch = {...common,id:baseId+"-h"+doc.hatches.length,handle:nameOf(rec,5),pattern:nameOf(rec,2),solid:num(rec,70)===1};
          try {
            hatchAssert(!inherited.oblique,"不支持倾斜块内的填充");
            Object.assign(hatch,hatchBoundary(rec,m,hatchBudget),{valid:true});
          } catch (e) {
            if (!(e instanceof HatchError)) throw e;
            hatch.valid=false; hatch.reason=e.message; unsupported(rec,common);
          }
          if (!depth && hatch.valid && !num(rec,71)) hatch[HATCH_RECORD]=rec.groups;
          hatch.associative=!!num(rec,71);
          if(!hatch.solid && !depth && num(rec,230,1)===1) {
            hatch.patternLines=global.KantuResources?.patternLines(rec.groups) || [];
            hatch.patternScale=num(rec,41,1);hatch.patternAngle=num(rec,52);
          }
          doc.hatches.push(hatch);
        } else if (type === "VIEWPORT") {
          doc.viewports.push({layout,center:pt(rec),width:num(rec,40),height:num(rec,41),viewHeight:num(rec,45),
            viewCenter:pt(rec,12),target:pt(rec,17),twist:num(rec,51)*DEG,id:num(rec,69),status:num(rec,68,1),
            flags:num(rec,90),oblique:!!(num(rec,16)||num(rec,26)||num(rec,36,1)<0)});
        } else if (type === "ACAD_PROXY_ENTITY" || rec.groups.includes(310)) {
          const klass=state.classes[num(rec,91,-1)-500];
          const source=[type,klass?.name,klass?.cpp,klass?.application].filter(Boolean).join(" ");
          const result=proxy(rec,m,emit,doc.encoding);
          doc.proxies.push({id:baseId,handle:sourceHandle,type,layout,layer,className:klass?.name || type,
            tianzheng:/(?:TCH[_A-Z]|TARCH|TANGENT|天正)/i.test(source),count:result?.count || 0,
            partial:!result || result.partial,skipped:result?.skipped || {invalid:1},styles:result?.styles || {}});
          if (!result?.count || result.partial) unsupported(rec,common);
          warn("代理对象仅提取可读的基础图形，未还原天正等专有对象的参数、样式或语义。");
        } else if (type !== "SEQEND") unsupported(rec,common);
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
      textStyles:state.styles.map(({rec,...style})=>style),
      lineTypes:state.lineTypes.map(t=>({...t,pattern:t.pattern.slice()})),lineTypeScale:state.lineTypeScale,embedded:[],
      layouts:[], blocks:Object.create(null), inserts:[], hatches:[], viewports:[], xrefs:[], proxies:[], unread:[], warnings, unsupported:Object.create(null)};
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
        for (const key of [8,6,48,60,62,420,67,410]) {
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
  // Preserve other applications’ XDATA and replace only the KANTU_DIM group.
  const DIM_APP="KANTU_DIM";
  function dimData(value) {
    if(!value) return [];
    if(typeof value!=="string" || value.length>4096 || /[^\x20-\x7e]/.test(value)) throw new Error("关联标注数据须为 4096 字节以内的可打印 ASCII 文本。");
    const data=[1001,DIM_APP];
    for(let i=0;i<value.length;i+=240) data.push(1000,value.slice(i,i+240));
    return data;
  }
  function dimensionValue(rec) {
    const g=rec.groups;
    for(let i=0;i<g.length;i+=2) if(g[i]===1001 && clean(g[i+1]).toUpperCase()===DIM_APP) {
      let result="";
      for(let k=i+2;k<g.length && g[k]===1000;k+=2) {
        result+=g[k+1]; if(result.length>4096) return "";
      }
      return result;
    }
    return "";
  }
  function withDimension(rec,value) {
    let skip=false;
    const groups=[];
    for(let i=0;i<rec.groups.length;i+=2) {
      const k=rec.groups[i],v=rec.groups[i+1];
      if(k===1001) skip=clean(v).toUpperCase()===DIM_APP;
      if(k<1000) skip=false;
      if(!skip)groups.push(k,v);
    }
    groups.push(...dimData(value));
    return {...rec,groups};
  }

  function stylePatch(old, e, state) {
    const edit = new Map();
    if (old.layer !== (e.layer || "0")) edit.set(8,e.layer || "0");
    if (!!old.hidden !== !!e.hidden) edit.set(60,e.hidden ? 1 : 0);
    if(old.lineType!==e.lineType)edit.set(6,e.lineType || "BYLAYER");
    if(old.textStyle!==e.textStyle)edit.set(7,e.textStyle || "STANDARD");
    if(old.lineTypeScale!==e.lineTypeScale)edit.set(48,e.lineTypeScale || 1);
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
      if (a.color !== b.color || a.layer !== (b.layer || "0") || !!a.hidden !== !!b.hidden ||
          a.lineType!==b.lineType || a.lineTypeScale!==b.lineTypeScale || a.textStyle!==b.textStyle) sameStyle = false;
      if (a.text !== b.text) {
        if (a.tag && rec.type === "INSERT") attrEdits.set(a.tag,b.text);
        else sameShape = false;
      }
      if (shape.some(k => a[k] !== b[k]) || a.points.length !== b.points.length ||
        a.points.some((p,j) => !close(p[0]+dx,b.points[j][0]) || !close(p[1]+dy,b.points[j][1]))) sameShape = false;
    }
    const dimChanged=old.some((a,i)=>(a.kantuDim || "")!==(now[i].kantuDim || ""));
    if (dimChanged && state.modern) {
      if (rec.type!=="TEXT" && rec.type!=="MTEXT") return false;
      rec=withDimension(rec,now[0].kantuDim);
    }
    const widthChanged=old.some((a,i)=>(a.constantWidth || 0)!==(now[i].constantWidth || 0));
    if (widthChanged && (rec.type!=="POLYLINE" && rec.type!=="LWPOLYLINE")) return false;
    if (sameShape && sameStyle && !moved && !attrEdits.size && !dimChanged && !widthChanged) return null;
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
    if (widthChanged) {
      const width=curveData(b).width;
      if (rec.type==="POLYLINE") { changes.set(40,width); changes.set(41,width); }
      else {
        const groups=[];
        for(let i=0;i<rec.groups.length;i+=2) {
          const k=rec.groups[i];
          if(k===40 || k===41 || k===43)continue;
          groups.push(k,rec.groups[i+1]);
          if(k===90)groups.push(43,String(width));
        }
        rec={...rec,groups};
      }
    }
    if (sameShape) {
      let s = moveRecord(rec,dx,dy,changes);
      for (const child of rec.children || []) {
        const widths=widthChanged && child.type==="VERTEX" ? new Map([[40,b.constantWidth || 0],[41,b.constantWidth || 0]]) : undefined;
        s+=moveRecord(child,dx,dy,widths);
      }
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
      const line=e.lineType ? pairs(6,e.lineType) : "";
      return pairs(0,type) + s + paper + pairs(8,e.layer || "0") + style + line +
        (e.lineTypeScale && e.lineTypeScale!==1?pairs(48,e.lineTypeScale):"") + (e.hidden ? pairs(60,1) : "");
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
        if(state.modern && e.spline && !e.approximate) {
          const c=e.spline, pts=c.controlPoints;
          const rational=c.weights.some(w=>w!==1);
          const flags=(c.closed?1:0)|(c.periodic?2:0)|(rational?4:0)|8;
          let s=header(e,"SPLINE")+subclass("Spline")+pairs(210,0,220,0,230,1,70,flags,71,c.degree,72,c.knots.length,73,pts.length,74,0);
          for(const k of c.knots) s+=pairs(40,k);
          if(rational) for(const w of c.weights) s+=pairs(41,w);
          for(const v of pts) s+=pairAt(10,v)+pairs(30,0);
          return s;
        }
        const data=curveData(e);
        if (state.modern) {
          let out=header(e,"LWPOLYLINE")+subclass("Polyline")+pairs(90,data.p.length,70,e.closed?1:0);
          if(data.width) out+=pairs(43,data.width);
          data.p.forEach((v,i)=>{out+=pairAt(10,v)+data.fields(i,false);});
          return out;
        }
        let out=header(e,"POLYLINE")+pairs(66,1,10,0,20,0,30,0,70,e.closed?1:0);
        if(data.width) out+=pairs(40,data.width,41,data.width);
        data.p.forEach((v,i)=>{out+=header(e,"VERTEX")+pairAt(10,v)+pairs(30,0,70,0)+data.fields(i,true);});
        return out + header(e,"SEQEND");
      }
      if (e.type === "text") {
        const xdata=state.modern ? pairs(...dimData(e.kantuDim)) : "";
        const textStyle=e.textStyle ? pairs(7,e.textStyle) : "";
        const height = e.height || 2.5, degrees = (e.rotation || 0)/DEG, value = String(e.text ?? "");
        if (/[\r\n]/.test(value) || value.length > 240) {
          if (state.modern) return header(e,"MTEXT") + subclass("MText") + point + pairs(40,height,71,7) + mtext(value) + textStyle + pairs(50,degrees) + xdata;
          if (/[\r\n]/.test(value)) {
            const axis = perpendicular(dir(e.rotation || 0));
            return value.split(/\r\n?|\n/).map((text,j) => entity({...e,text,points:[sub(a,times(axis,j*height*1.3))]})).join("");
          }
        }
        return header(e,"TEXT") + subclass("Text") + point + pairs(40,height,1,value,50,degrees) + textStyle + subclass("Text") + xdata;
      }
      if (e.type === "image") return image(e);
      throw new Error("未识别的新增图元类型：" + e.type);
    }
    function textStyles(doc,patch) {
      const known=new Map(state.styles.map(item=>[item.name.toUpperCase(),item]));
      const table=state.styleTable, missing=[];
      for (const item of doc.textStyles || []) {
        const other=known.get(item.name.toUpperCase());
        if (!other) {missing.push(item);continue;}
        if (item.font!==other.font || item.bigFont!==other.bigFont) {
          const rec=other.rec;
          patch(rec.begin,rec.end,modify(rec,new Map([[3,item.font || ""],[4,item.bigFont || ""]])));
        }
      }
      if(!missing.length)return;
      const id=table?get(table,5):state.modern?handle():"";
      let rows="";
      for (const item of missing) {
        rows+=pairs(0,"STYLE")+(state.modern?pairs(5,handle())+owner(id)+subclass("SymbolTableRecord")+subclass("TextStyleTableRecord"):"");
        rows+=pairs(2,item.name,70,0,40,0,41,1,50,0,71,0,42,2.5,3,item.font || "",4,item.bigFont || "");
      }
      if(table && state.styleEnd!=null) {
        patch(table.begin,table.end,modify(table,new Map([[70,state.styles.length+missing.length]])));
        patch(state.styleEnd,state.styleEnd,rows);
      } else {
        const data=pairs(0,"TABLE",2,"STYLE")+(state.modern?pairs(5,id,330,"0")+subclass("SymbolTable"):"")+pairs(70,missing.length)+rows+pairs(0,"ENDTAB");
        if(state.tablesEnd!=null)patch(state.tablesEnd,state.tablesEnd,data);
        else patch(state.entitiesStart,state.entitiesStart,pairs(0,"SECTION",2,"TABLES")+data+pairs(0,"ENDSEC"));
      }
    }
    function lineTypes(doc,patch) {
      const known=new Set(state.lineTypes.map(t=>t.name.toUpperCase()));
      const missing=(doc.lineTypes || []).filter(t=>!known.has(t.name.toUpperCase()) && !t.complex && !t.invalid && t.pattern.length<=512);
      if (!missing.length)return;
      const table=state.lineTypeTable,id=table?get(table,5):state.modern?handle():"";
      let body="";
      for(const t of missing) {
        body+=pairs(0,"LTYPE")+(state.modern?pairs(5,handle())+owner(id)+subclass("SymbolTableRecord")+subclass("LinetypeTableRecord"):"");
        body+=pairs(2,t.name,70,0,3,t.description || "",72,65,73,t.pattern.length,40,t.pattern.reduce((s,n)=>s+Math.abs(n),0));
        for(const n of t.pattern)body+=pairs(49,n)+(state.modern?pairs(74,0):"");
      }
      if(table && state.lineTypeEnd!=null) {
        patch(table.begin,table.end,modify(table,new Map([[70,state.lineTypes.length+missing.length]])));
        patch(state.lineTypeEnd,state.lineTypeEnd,body);
      } else {
        const data=pairs(0,"TABLE",2,"LTYPE")+(state.modern?pairs(5,id,330,"0")+subclass("SymbolTable"):"")+pairs(70,missing.length)+body+pairs(0,"ENDTAB");
        if(state.tablesEnd!=null)patch(state.tablesEnd,state.tablesEnd,data);
        else patch(state.entitiesStart,state.entitiesStart,pairs(0,"SECTION",2,"TABLES")+data+pairs(0,"ENDSEC"));
      }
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
        const lineType=layer.lineType || "CONTINUOUS",frozen=!!layer.frozen;
        if (old && old.layer.visible === visible && old.layer.locked === locked && old.layer.color === layer.color &&
            (old.layer.lineType || "CONTINUOUS")===lineType && !!old.layer.frozen===frozen) continue;
        const color = rgb(layer.color), index = nearest(color) * (visible ? 1 : -1);
        if (old) {
          const {rec} = old, edit = new Map();
          let flags = num(rec,70);
          if (frozen) flags |= 1; else flags &= ~1;
          if (locked) flags |= 4; else flags &= ~4;
          edit.set(70,flags);
          if ((old.layer.lineType || "CONTINUOUS")!==lineType) edit.set(6,lineType);
          if (layer.color !== old.layer.color) { edit.set(62,index); if (state.trueColor) edit.set(420,color); }
          else edit.set(62,Math.abs(num(rec,62,7)) * (visible ? 1 : -1));
          patch(rec.begin,rec.end,modify(rec,edit));
        } else {
          if (state.text && state.implicitLayers?.has(name) && state.implicitLayers.get(name) === JSON.stringify(layer)) continue;
          if (state.modern && !tableId) tableId = handle();
          added += pairs(0,"LAYER") + (state.modern ? pairs(5,handle()) + owner(tableId) + subclass("SymbolTableRecord") + subclass("LayerTableRecord") : "") +
            pairs(2,name,70,(locked ? 4 : 0) | (frozen ? 1 : 0),62,index) + (state.trueColor ? pairs(420,color) : "") + pairs(6,lineType);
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
    function addBlock(doc,patch,{definition,placement}) {
      const {name,base,entities}=definition, key=name.toUpperCase(), existing=state.blocks.get(key);
      const {point,scale,rotation,layer,layout}=placement;
      if(existing && !placement.reuse) throw new Error("已有同名块，请改名或明确复用现有定义。");
      if(!existing) {
        if(!entities.length) throw new Error("块定义没有基础图元。");
        const zero={layer:"0",layout:"Model"};
        if(state.modern) {
          const table=state.blockTable, control=table?get(table,5):handle();
          blockOwner=handle();
          const record=pairs(0,"BLOCK_RECORD",5,blockOwner)+owner(control)+subclass("SymbolTableRecord")+subclass("BlockTableRecord")+pairs(2,name,70,0,280,1,281,0);
          if(table && state.blockTableEnd!=null) {
            patch(table.begin,table.end,modify(table,new Map([[70,state.records.size+1]])));
            patch(state.blockTableEnd,state.blockTableEnd,record);
          } else {
            const data=pairs(0,"TABLE",2,"BLOCK_RECORD",5,control,330,"0",100,"AcDbSymbolTable",70,1)+record+pairs(0,"ENDTAB");
            if(state.tablesEnd!=null)patch(state.tablesEnd,state.tablesEnd,data);
            else patch(state.entitiesStart,state.entitiesStart,pairs(0,"SECTION",2,"TABLES")+data+pairs(0,"ENDSEC"));
          }
        }
        let body=header(zero,"BLOCK")+subclass("BlockBegin")+pairs(2,name,70,0)+pairAt(10,base)+pairs(30,0,3,name,1,"");
        for(const e of entities)body+=entity({...e,layout:"Model"});
        body+=header(zero,"ENDBLK")+subclass("BlockEnd");
        blockOwner="";
        if(state.blocksEnd!=null)patch(state.blocksEnd,state.blocksEnd,body);
        else patch(state.entitiesStart,state.entitiesStart,pairs(0,"SECTION",2,"BLOCKS")+body+pairs(0,"ENDSEC"));
      }
      const location=state.ranges.find(range=>range.layout===layout)?.end ?? state.end;
      const insert=header({layer,layout},"INSERT")+subclass("BlockReference")+pairs(2,existing?.name || name)+pairAt(10,point)+pairs(30,0,41,scale,42,scale,43,scale,50,rotation/DEG);
      patch(location,location,insert);
    }

    function finish(doc, patch, ref, block) {
      if (block) addBlock(doc,patch,block);
      if (ref?.imageDef) {
        const def=state.imageDefs.get(ref.imageDef);
        if(!def)throw new Error("找不到原图片定义。");
        patch(def.begin,def.end,modify(def,new Map([[1,ref.path]])));
      } else if (ref?.bindCached) {
        for(const b of state.blocks.values()) if((b.flags&12 || b.path) && b.records.length) {
          patch(b.header.begin,b.header.end,modify(b.header,new Map([[1,""],[70,b.flags&~124]])));
        }
      } else if (ref) {
        const b = state.blocks.get(ref.name.toUpperCase());
        if (!b || !(b.flags & 12 || b.path)) throw new Error("无法找到原始外部参照。");
        const edits = new Map();
        if (typeof ref.source === "string") {
          if (!ref.source.trim()) throw new Error("请填写外部参照路径。");
          edits.set(1,ref.source.trim());
        } else {
          const items = ref.source.entities.filter(e => (e.layout || "Model") === "Model");
          if (!items.length) throw new Error("所选参照没有可绑定的模型空间图元。");
          edits.set(1,ref.path || ""); edits.set(70,ref.path ? b.flags|4|32 : b.flags & ~124);
          blockOwner = b.owner || state.records.get(b.name.toUpperCase()) || "";
          const content = items.map(e => entity(e)).join("");
          blockOwner = "";
          patch(b.begin,b.end,content);
          const names = new Set(doc.layers.map(l => l.name));
          doc = {...doc,layers:doc.layers.concat(ref.source.layers.filter(l => !names.has(l.name)))};
        }
        patch(b.header.begin,b.header.end,modify(b.header,edits));
      }
      if(doc[OUTPUT_HATCHES]?.length) {
        let data="";
        for(const h of doc[OUTPUT_HATCHES]) {
          data+=header(h,"HATCH")+subclass("Hatch");
          const raw=hatchPayload(h);
          if(raw) {
            for(let j=0;j<raw.length && raw[j]<1000;j+=2) data+=pairs(raw[j],raw[j+1]);
            continue;
          }
          data+=pairs(10,0,20,0,30,0,210,0,220,0,230,1,2,"SOLID",70,1,71,0,91,h.loops.length);
          for(const loop of h.loops) {
            data+=pairs(92,loop.depth===0?3:loop.depth===1?18:2,72,0,73,1,93,loop.points.length);
            for(const p of loop.points) data+=pairAt(10,p);
            data+=pairs(97,0);
          }
          data+=pairs(75,h.style,76,1,98,0);
        }
        patch(state.end,state.end,data);
      }
      textStyles(doc,patch);
      lineTypes(doc,patch);
      layers(doc,patch);
      if (state.modern && !state.dimApp && doc.entities.some(e=>e.type==="text" && e.kantuDim)) {
        const t=state.appTable,id=t ? get(t,5) : handle();
        const row=pairs(0,"APPID",5,handle())+owner(id)+subclass("SymbolTableRecord")+subclass("RegAppTableRecord")+pairs(2,DIM_APP,70,0);
        if(t && state.appEnd!=null) {
          patch(t.begin,t.end,modify(t,new Map([[70,num(t,70)+1]])));
          patch(state.appEnd,state.appEnd,row);
        } else {
          const full=pairs(0,"TABLE",2,"APPID",5,id,330,"0",100,"AcDbSymbolTable",70,1)+row+pairs(0,"ENDTAB");
          if(state.tablesEnd!=null) patch(state.tablesEnd,state.tablesEnd,full);
          else patch(state.entitiesStart,state.entitiesStart,pairs(0,"SECTION",2,"TABLES")+full+pairs(0,"ENDSEC"));
        }
      }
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
      const ltScale=doc.lineTypeScale || 1;
      if (state.header && (state.seed !== seed || (units >= 0 && units !== state.units) || ltScale!==state.lineTypeScale)) {
        const g = state.header.groups;
        let s = pairs(0,"SECTION"), haveUnits = false,haveScale=false;
        for (let i = 0; i < g.length; i += 2) {
          const name = i >= 2 && g[i-2] === 9 ? clean(g[i-1]) : "";
          if (name === "$INSUNITS") haveUnits = true;
          if(name==="$LTSCALE") {haveScale=true;s+=pairs(g[i],ltScale);continue;}
          s += pairs(g[i], name === "$HANDSEED" ? seed.toString(16).toUpperCase() : name === "$INSUNITS" && units >= 0 ? units : g[i+1]);
        }
        if (!haveUnits && units > 0) s += pairs(9,"$INSUNITS",70,units);
        if(!haveScale && ltScale!==1)s+=pairs(9,"$LTSCALE",40,ltScale);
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
    copy.textStyles=doc.textStyles || [];
    copy.lineTypeScale=doc.lineTypeScale || 1;
    const invalidLines=new Set((doc.lineTypes || []).filter(t=>t.invalid || t.complex).map(t=>t.name.toUpperCase()));
    copy.lineTypes=(doc.lineTypes || []).filter(t=>!invalidLines.has(t.name.toUpperCase()));
    for(const l of copy.layers)if(l.lineType && invalidLines.has(l.lineType.toUpperCase()))l.lineType="CONTINUOUS";
    copy.warnings.push("兼容版按可编辑图元重建，块和标注拆分，未解析对象及扩展数据不随副本导出。");
    if (!legacy && options.keepHatches) copy[OUTPUT_HATCHES]=(doc.hatches||[]).filter(h=>h.valid && (!selected || selected.has(h.layout)));
    else if (doc.hatches?.length) copy.warnings.push("兼容副本不保留 HATCH 原始填充，请用 DXF 原格式保存。");
    if (legacy) copy.warnings.push("R12 不保留多布局名称，椭圆和图片改用边界线，颜色使用索引色。");
    for (const e of doc.entities) {
      if (selected && !selected.has(e.layout || "Model")) continue;
      if (legacy && e.type === "image") copy.entities.push({...e,type:"polyline",closed:true,points:sample(e).slice(0,-1)});
      else if(e.lineType && invalidLines.has(e.lineType.toUpperCase()))copy.entities.push({...e,lineType:"CONTINUOUS"});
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
      if(options?.replaceHatch && rec.type==="HATCH" && idAt(rec.begin)===options.replaceHatch){patch(rec.begin,rec.end,"");continue;}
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
        options?.onLoss?.({id:idAt(rec.begin),type:rec.type,handle:nameOf(rec,5),layer:old[0].layer,layout:old[0].layout},"拆分","编辑改变原对象结构，改由基础图元写出");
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
    finish(doc,patch,options?.reference,options?.block);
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
  // Resource tools create a standard non-associative HATCH. Keep all other source records in place.
  function applyPattern(doc,target,definition) {
    const state=doc[RAW];
    if(!state?.modern)throw new Error("旧版图纸请先另存为 DXF 2000 或更新版本并重新打开。");
    const g=[100,"AcDbHatch",10,0,20,0,30,0,210,0,220,0,230,1,2,definition.name,70,0,71,0];
    const original=target[HATCH_RECORD];
    let replaceHatch="", style=0;
    if(target.loops) {
      if(!original || target.associative || target.blockId || !target.valid || target.hasExternalData || original.includes(450))
        throw new Error("关联、块内、渐变或含扩展数据的填充不能直接替换。");
      const start=original.indexOf(91),end=original.indexOf(75,start);
      if(start<0 || end<0 || num({groups:original},230,1)!==1 || num({groups:original},30)!==0)throw new Error("仅支持 XY 平面完整填充。");
      g.push(91,original[start+1]);
      for(let i=start+2;i<end;i++)g.push(original[i]);
      replaceHatch=target.id.split("-h")[0];style=target.style;
    } else if(target.type==="circle") {
      g.push(91,1,92,1,93,1,72,2,10,target.points[0][0],20,target.points[0][1],40,target.r,50,0,51,360,73,1,97,0);
    } else if(target.type==="polyline" && target.closed) {
      const vertices=curveVertices(target), bulges=vertices===target.vertices || !target.vertices?target.bulges:undefined;
      g.push(91,1,92,3,72,bulges?.some(Boolean)?1:0,73,1,93,vertices.length);
      for(let i=0;i<vertices.length;i++) {
        g.push(10,vertices[i][0],20,vertices[i][1]);if(bulges?.[i])g.push(42,bulges[i]);
      }
      g.push(97,0);
    } else throw new Error("请选择闭合多段线、圆或独立填充。");
    g.push(75,style,76,2,52,definition.angle,41,definition.scale,77,0,78,definition.lines.length);
    for(const line of definition.lines) {
      g.push(53,line.angle,43,line.origin[0],44,line.origin[1],45,line.offset[0],46,line.offset[1],79,line.dash.length);
      for(const value of line.dash)g.push(49,value);
    }
    g.push(98,0);
    const groups=g.map((value,i)=>i%2?printable(value):value);
    const shape=hatchBoundary({groups},I,{points:2000000,comparisons:12000000});
    const fill={layer:target.layer || "0",layout:target.layout || "Model",color:target.color,[HATCH_RECORD]:groups};
    const changed=parse(write({...doc,[OUTPUT_HATCHES]:[fill],warnings:[]},{replaceHatch}));
    const added=changed.hatches.find(h=>h.valid && h.pattern===definition.name && h.layer===fill.layer && h.layout===fill.layout &&
      h.patternLines?.length===definition.lines.length && Math.abs(h.area-shape.area)<=Math.max(1,shape.area)*1e-8);
    if(!added || changed.hatches.length!==doc.hatches.length+(replaceHatch?0:1))throw new Error("填充写入后校验未通过，原图未修改。");
    return changed;
  }

  function renameLayer(doc,oldName,newName) {
    const before=clean(oldName), after=clean(newName), key=before.toUpperCase();
    if(!before || !after || after.length>255 || /[\\/:;*?"<>|`,=\x00-\x1f]/.test(after))throw new Error("图层名称无效。");
    if(!doc.layers.some(l=>l.name.toUpperCase()===key))throw new Error("未找到需要改名的图层。");
    if(key==="0" || key==="DEFPOINTS")throw new Error("保留图层不能改名。");
    if(doc.layers.some(l=>l.name.toUpperCase()===after.toUpperCase() && l.name.toUpperCase()!==key))throw new Error("已有同名图层。");
    if(before===after)return doc;
    const current=parse(write({...doc,warnings:[]})),state=current[RAW], chunks=[];
    const name=state.utf8?after:after.replace(/[^\x00-\x7f]/g,c=>"\\U+"+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,"0"));
    let prev=0;
    for(const rec of records(state.text)) {
      const g=rec.groups; let changed=false;
      for(let i=0;i<g.length;i+=2) {
        if(g[i]!==8 && g[i]!==1003 && !(rec.type==="LAYER" && g[i]===2))continue;
        if(unescapeText(clean(g[i+1])).toUpperCase()===key) {g[i+1]=name; changed=true;}
      }
      if(!changed)continue;
      chunks.push(state.text.slice(prev,rec.begin),pairs(0,rec.type));
      for(let i=0;i<g.length;i+=2)chunks.push(pairs(g[i],g[i+1]));
      prev=rec.end;
    }
    chunks.push(state.text.slice(prev));
    const next=parse(chunks.join(""));
    if(!next.layers.some(l=>l.name===after))throw new Error("图层改名后读回校验失败。");
    return next;
  }

  function blockDefinition(doc,name) {
    const state=doc[RAW], b=state?.blocks.get(clean(name).toUpperCase());
    if(!b || /^[*$](?:MODEL|PAPER)_SPACE/i.test(b.name)) throw new Error("找不到块定义。");
    const temp=emptyDoc(state,doc.encoding,[]), reader=scene(state,temp);
    const reference={type:"INSERT",begin:0,children:[],groups:[2,b.name,10,String(b.base[0]),20,String(b.base[1])]};
    const entities=reader.unpack(reference,{layout:"Model"}).map(e=>{
      const {id,block,blockId,attributes,sourceHandle,...geometry}=e; return geometry;
    });
    return {name:b.name,base:b.base.slice(),entities,layers:temp.layers.map(l=>({...l})),unsupported:{...temp.unsupported}};
  }
  function insertBlock(doc,definition,placement={}) {
    const name=clean(definition?.name), base=definition?.base || [0,0], point=placement.point || [0,0];
    const scale=placement.scale ?? 1, rotation=placement.rotation ?? 0;
    if(!name || name.length>255 || /[\\/:;*?"<>|`,=\x00-\x1f]/.test(name))throw new Error("块名不能为空或包含特殊符号。");
    if(![...base,...point,scale,rotation].every(Number.isFinite) || base.length!==2 || point.length!==2 || scale<=0)throw new Error("块插入坐标或比例无效。");
    const remove=new Set(placement.removeIds || []),entities=doc.entities.filter(e=>!remove.has(e.id));
    const original=parse(write({...doc,entities,warnings:[]})), layers=new Map(original.layers.map(l=>[l.name,l]));
    const layer=placement.layer || "0", layout=placement.layout || "Model";
    const items=definition.entities || [];
    const sourceLayers=new Map((definition.layers || []).map(l=>[l.name,l]));
    const ensure=n=>{if(!layers.has(n))layers.set(n,{name:n,color:aci(7),visible:true,locked:false,...sourceLayers.get(n)});};
    ensure(layer); if(!placement.reuse || !original.blocks[name]) for(const e of items)ensure(e.layer || "0");
    original.layers=Array.from(layers.values());
    const inserted=parse(write(original,{block:{definition:{name,base,entities:items},placement:{...placement,point,layer,layout,scale,rotation}}}));
    if(!inserted.inserts.some(r=>r.name.toUpperCase()===name.toUpperCase()))throw new Error("块插入后读回失败。");
    return inserted;
  }

  function reconnect(doc,name,source,path) {
    if(!source?.entities || !clean(path))throw new Error("重连需要可读取的图纸和参照路径。");
    const current=parse(write({...doc,warnings:[]}));
    return parse(write(current,{reference:{name,source,path:clean(path)}}));
  }
  function imagePath(doc,handle,path) {
    if(!clean(path) || /^(?:data|blob|javascript):/i.test(clean(path)))throw new Error("请填写有效的外链文件路径。");
    const base=parse(write({...doc,warnings:[]}));
    return parse(write(base,{reference:{imageDef:handle,path:clean(path)}}));
  }
  function bindCached(doc) {
    const current=parse(write({...doc,warnings:[]}));
    if(!current.xrefs.some(x=>x.cached))throw new Error("没有已加载的参照，请先选择文件重连。");
    return parse(write(current,{reference:{bindCached:true}}));
  }

  // Each row refers to a record, not a sampled line segment. Do not include text or file paths.
  function exportPlan(doc,options={}) {
    const dwg=options.format==="dwg", version=String(options.version || (dwg?"2000":"original"));
    const layout=options.layout || "", target=versions[version] || version;
    const original=!dwg && (version==="original" || !options.flatten && target===doc.version && !!doc[RAW]);
    const legacy=!dwg && version==="R12", indexed=dwg || legacy || version==="2000";
    const report={format:dwg?"DWG":"DXF",version:original?doc.version:version,layout:layout || "全部空间",
      input:doc.entities.length,output:0,counts:Object.create(null),items:[]};
    const filtered=e=>!layout || (e.layout || "Model")===layout;
    const addLoss=(e,action,reason)=>{
      const item={id:e.id || e.blockId || "",handle:e.sourceHandle || e.handle || "",type:e.sourceType || e.type || "",
        layout:e.layout || "Model",layer:e.layer || "0",action,reason};
      report.items.push(item); report.counts[action]=(report.counts[action]||0)+1;
    };
    if(original) {
      const source={...doc,warnings:[]};
      const opts={layout};
      // The original-record writer is authoritative about replacements after editing.
      write(source,{...opts,onLoss:addLoss});
      report.output=doc.entities.filter(filtered).length;
      return {drawing:source,options:opts,report};
    }
    const entities=[], dimensions=new Set(), opaque=(doc.unread || []).filter(filtered);
    const supported=new Set(["line","polyline","circle","arc","ellipse","text","point","image"]);
    for(const [index,item] of doc.entities.entries()) {
      if(!filtered(item))continue;
      let e=item;
      const src=item.id ? item : {...item,id:"new-"+index};
      if(!supported.has(e.type) || e.type==="polyline" && e.points.length<2 || dwg && e.type==="image") {
        addLoss(src,"省略",e.type==="image"?"DWG 兼容写出不包含外链图片":"不支持的图元或点数不足"); continue;
      }
      if(e.measurementId && !dimensions.has(e.measurementId)) {
        dimensions.add(e.measurementId);addLoss({...src,sourceType:"DIMENSION",id:e.measurementId},"拆分","尺寸标注转为基础图元");
      }
      if(e.tag)addLoss(src,"拆分","块属性转为文字");
      if(e.kantuDim && (dwg || legacy)) { addLoss(src,"静态化","关联标注仅保留可见文字"); e={...e,kantuDim:undefined}; }
      if(e.hasExternalData)addLoss(src,"省略","其他应用的扩展数据不写入重建副本");
      if(e.projected)addLoss(src,"投影","三维方向或高程只保留二维投影");
      if(indexed && e.color && palette[nearest(rgb(e.color))]!==rgb(e.color))addLoss(src,"替色","真彩色按最接近的索引色保存");
      if(legacy && e.type==="image")addLoss(src,"轮廓","外链图片仅保存范围框");
      if(legacy && e.type==="ellipse")addLoss(src,"近似","椭圆转为多段线");
      if(legacy && e.type==="text" && /[\r\n]/.test(e.text))addLoss(src,"拆分","多行文字分成单行文字");
      if(e.spline && (dwg || legacy)) {e={...e,spline:undefined};addLoss(src,"近似","样条按可见采样点转为多段线");}
      else if(e.approximate || e.type==="polyline" && ["CIRCLE","ELLIPSE","ARC"].includes(e.sourceType))addLoss(src,"近似","曲线或网格采用二维采样轮廓");
      if(e.widthLost)addLoss(src,"省略","非等比变换无法保留原线宽");
      if(e.type==="polyline" && e.vertices && e.bulges?.some(Boolean) && curveVertices(e)!==e.vertices)addLoss(src,"近似","原凸度与修改后的路径不再匹配");
      if(e.filled && ![3,4].includes(e.points.length))addLoss(src,"轮廓","复杂实心面只保留轮廓");
      entities.push(e);
    }
    for(const layer of doc.layers || []) if(indexed && layer.color && palette[nearest(rgb(layer.color))]!==rgb(layer.color)) {
      addLoss({type:"LAYER",layer:layer.name,id:layer.name},"替色","图层真彩色按索引色保存");
    }
    for(const x of doc.xrefs || [])addLoss({id:x.name,type:"XREF"},x.cached?"拆分":"省略",x.cached?"仅写入已加载的外参图元，引用断开":"外参未加载，请先重连");
    for(const item of doc.inserts || []) if(filtered(item))addLoss({...item,type:"INSERT"},"拆分","块引用展开为基础图元");
    for(const item of doc.viewports || []) if(filtered(item))addLoss({...item,type:"VIEWPORT"},"省略","重建副本不保留原视口");
    for(const item of doc.proxies || []) if(filtered(item)) {
      const missed=Object.entries(item.skipped || {}).map(([k,n])=>k+"×"+n).join("、");
      const styles=Object.keys(item.styles || {}).join("、");
      addLoss(item,item.count?"拆分":"省略",`提取 ${item.count} 个可见基础图元，专有语义不保留`+(missed?"，未读命令 "+missed:"")+(styles?"，简化样式 "+styles:""));
    }
    for(const x of opaque) if(x.type!=="HATCH" && !(doc.proxies||[]).some(p=>p.id===x.id || x.handle && p.handle===x.handle))addLoss(x,"省略","未支持的原始图元");
    for(const e of doc.embedded || []) if(filtered(e) && !e.reason)addLoss(e,"省略","兼容副本不复制 OLE 原始数据或嵌入预览");
    for(const t of doc.lineTypes || []) if(t.complex || t.invalid)addLoss({type:"LTYPE",id:t.name},"替换","复杂或无效线型在重建副本中改用实线");
    for(const h of doc.hatches || []) if(filtered(h)) {
      const item={...h,type:"HATCH"};
      if(!h.valid){addLoss(item,"省略",h.reason);continue;}
      if(dwg || legacy) {
        if(!h.associative) for(const ring of h.loops) if(ring.active) entities.push({type:"polyline",points:ring.points,closed:true,layer:h.layer,color:h.color,layout:h.layout,hidden:h.hidden});
        addLoss(item,h.associative?"省略":"轮廓",h.associative?"为避免重复边界，仅保留图中的关联源图元":"填充转为闭合轮廓，曲线按采样点保存");
      } else if(!hatchPayload(h)) addLoss(item,"近似","以独立实心填充重建可见边界，不保留关联和图案");
    }
    report.output=entities.length;
    return {drawing:{...doc,entities,warnings:[]},options:{version:dwg?"2000":version,layout,keepHatches:!dwg&&!legacy},report};
  }

  function encode(doc, options) {
    const result = write(doc,options,true);
    return typeof result === "string" ? new TextEncoder().encode(result) : result;
  }
  global.KantuDxf = Object.freeze({parse,create,write,encode,stats,textRows,sample,versions,reference,reconnect,imagePath,bindCached,exportPlan,insertBlock,blockDefinition,renameLayer,applyPattern});
})(window);
