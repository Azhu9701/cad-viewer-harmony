(() => {
  'use strict';

  const clean = value => String(value ?? '').trim();
  const fmt = value => value === '' || value == null ? '空' : value;
  // Preserve identifiers such as 0001. Only normalize plain decimal quantities.
  function quantity(value) {
    const match = /^([+-]?)(\d+)(?:[.](\d+))?$/.exec(value);
    if (!match) return value;
    const whole = match[2].replace(/^0+(?=\d)/, '');
    const part = (match[3] || '').replace(/0+$/, '');
    return (match[1] === '-' && (whole !== '0' || part) ? '-' : '') + whole + (part ? '.' + part : '');
  }

  function parseSheet(sheet, notes) {
    if (!sheet) return null;
    let header;
    for (const [i, row] of sheet.rows.entries()) {
      const {codes:[code],drawings:[drawing],name,qty}=window.LinkedDocs.workbookColumns(row);
      if (code || drawing || (name && qty)) {
        header = { i, code, drawing, name, qty };
        if (qty) break;
      }
    }
    if (!header) { notes.push(`「${sheet.active}」未识别到清单表头，已跳过。`); return null; }
    const { i, code, drawing, name, qty } = header;
    const entries = [];
    let noKey = 0, noQty = 0, byName = 0;
    for (const row of sheet.rows.slice(i + 1)) {
      const cell = col => clean(row.cells.get(col));
      const id = cell(code), draw = cell(drawing), title = cell(name), amount = cell(qty);
      const key = id || draw || title;
      if (!key) { if (amount) noKey++; continue; }
      if (window.LinkedDocs.isHeaderOrTotal(id,draw,title,amount)) continue;
      if (!id && !draw) byName++;
      if (qty && !amount) noQty++;
      entries.push({ key, title, amount, row: row.number, sheet: sheet.active });
    }
    if (!qty) notes.push(`「${sheet.active}」未找到数量列，只核对行增删。`);
    if (noKey) notes.push(`「${sheet.active}」有 ${noKey} 行只填了数量，无法匹配。`);
    if (noQty) notes.push(`「${sheet.active}」有 ${noQty} 行数量为空，未按 0 处理。`);
    if (byName) notes.push(`「${sheet.active}」有 ${byName} 行缺少编号和图号，按名称核对。`);
    return { entries, qty };
  }

  function compareBooks(before, after) {
    if (!before?.length || !after?.length) throw new Error('工作簿没有可读取的工作表。');
    const changes = [], notes = [], counts = { 新增: 0, 移除: 0, 数量变化: 0, 待复核: 0 };
    const record = (kind, a, b) => { counts[kind]++; changes.push({ kind, a, b }); };
    let matchedSheets = 0, rows = 0, quantitySheets = 0;
    const left = new Map(before.map(s => [s.active, s])), right = new Map(after.map(s => [s.active, s]));
    if (left.size === 1 && right.size === 1 && before[0].active !== after[0].active) {
      right.clear(); right.set(before[0].active, after[0]);
      notes.push(`按两份文件的唯一工作表核对「${before[0].active}」和「${after[0].active}」。`);
    }
    for (const sheet of new Set([...left.keys(), ...right.keys()])) {
      const a = parseSheet(left.get(sheet), notes), b = parseSheet(right.get(sheet), notes);
      if ((left.has(sheet) && !a) || (right.has(sheet) && !b)) continue;
      if (!a || !b) notes.push(`「${sheet}」只在${a ? '基准' : '新版'}中存在，工作表改名也会产生增删。`);
      const withQty = a?.qty && b?.qty;
      if (withQty) quantitySheets++;
      const groups = new Map();
      for (const [side, table] of [a, b].entries()) {
        for (const item of table?.entries || []) {
          if (!groups.has(item.key)) groups.set(item.key, [[], []]);
          groups.get(item.key)[side].push(item);
          rows++;
        }
      }
      matchedSheets++;
      for (const [oldRows, newRows] of groups.values()) {
        // Cancel matching occurrences before pairing. Input order is not a row identity.
        const indexed = new Map(), removed = [], added = [];
        const signature = item => withQty ? quantity(item.amount) : '';
        for (const item of newRows) {
          const key = signature(item);
          if (!indexed.has(key)) indexed.set(key, []);
          indexed.get(key).push(item);
        }
        for (const item of oldRows) if (!indexed.get(signature(item))?.pop()) removed.push(item);
        for (const entries of indexed.values()) for (const item of entries) added.push(item);
        if (removed.length === 1 && added.length === 1) record('数量变化', removed[0], added[0]);
        else {
          const ambiguous = removed.length && added.length;
          for (const item of removed) record(ambiguous ? '待复核' : '移除', item, null);
          for (const item of added) record(ambiguous ? '待复核' : '新增', null, item);
        }
      }
    }
    if (!matchedSheets || !rows) throw new Error('未找到可核对的清单行。请检查编号、图号或名称和数量表头。');
    if (counts.待复核) notes.push('同一编号有多行，数量无法逐行配对。请按原始行号核对。');
    return { counts, changes, notes: [...new Set(notes)], matchedSheets, quantitySheets };
  }

  // Same CVM1–4 layout as viewer.openMesh. Ignore material, normals and unused vertices.
  async function readMesh(buffer, checkpoint) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 8) throw new Error('网格文件不完整。');
    const view = new DataView(buffer), magic = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
    if (!/^CVM[1-4]$/.test(magic)) throw new Error('需要三角网格，无法比较线框或其他格式。');
    const count = view.getUint32(4, true), indexed = magic === 'CVM3' || magic === 'CVM4';
    const start = indexed ? (magic === 'CVM4' ? 16 : 12) : 8;
    if (!count || buffer.byteLength < start) throw new Error('网格为空或缺少文件头。');
    const vertices = indexed ? view.getUint32(8, true) : count * 3;
    const bytes = indexed ? start + vertices * 24 + count * 12 : start + vertices * 12;
    if (bytes > buffer.byteLength) throw new Error('网格缺少顶点或三角面数据。');
    const xyz = new Float32Array(buffer, start, vertices * 3);
    const index = indexed ? new Uint32Array(buffer, start + vertices * 24, count * 3) : null;
    const faces = new Uint32Array(count * 3), bounds = emptyBounds();
    let used = 0;
    for (let i = 0; i < count * 3; i += 3) {
      if (!(i % 49152)) await checkpoint();
      const a = 3 * (index ? index[i] : i), b = 3 * (index ? index[i + 1] : i + 1);
      const c = 3 * (index ? index[i + 2] : i + 2);
      if (Math.max(a, b, c) >= xyz.length) throw new Error('网格的顶点索引越界。');
      const ux = xyz[b] - xyz[a], uy = xyz[b+1] - xyz[a+1], uz = xyz[b+2] - xyz[a+2];
      const vx = xyz[c] - xyz[a], vy = xyz[c+1] - xyz[a+1], vz = xyz[c+2] - xyz[a+2];
      if (!Number.isFinite(ux + uy + uz + vx + vy + vz)) throw new Error('网格坐标无效。');
      if (!(uy*vz - uz*vy || uz*vx - ux*vz || ux*vy - uy*vx)) continue;
      faces[used++] = a; faces[used++] = b; faces[used++] = c;
      grow(bounds, xyz, a); grow(bounds, xyz, b); grow(bounds, xyz, c);
    }
    if (!used) throw new Error('没有可比较的有效三角面。');
    return { xyz, faces: faces.subarray(0, used), bounds, changed: new Uint8Array(used / 3), hits: 0, pending: 0 };
  }

  const emptyBounds = () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  function grow(box, xyz, offset) {
    for (let d = 0; d < 3; d++) {
      const v = xyz[offset + d];
      if (v < box[d]) box[d] = v;
      if (v > box[d+3]) box[d+3] = v;
    }
  }
  const span = box => Math.max(box[3] - box[0], box[4] - box[1], box[5] - box[2]);

  // Split triangles by centroid on the widest axis. Only the target needs an index.
  async function surfaceIndex({ xyz, faces }, checkpoint) {
    const order = new Uint32Array(faces.length / 3);
    for (let i = 0; i < order.length; i++) order[i] = 3 * i;
    const root = { start: 0, end: order.length }, stack = [root];
    let work = 0;
    while (stack.length) {
      const node = stack.pop(), { start, end } = node, box = node.box = emptyBounds();
      for (let j = start; j < end; j++) {
        const f = order[j];
        grow(box, xyz, faces[f]); grow(box, xyz, faces[f+1]); grow(box, xyz, faces[f+2]);
      }
      work += end - start;
      if (work > 32768) { work = 0; await checkpoint(); }
      if (end - start <= 10) continue;
      let axis = 0;
      for (let d = 1; d < 3; d++) if (box[d+3] - box[d] > box[axis+3] - box[axis]) axis = d;
      const sum = (box[axis] + box[axis+3]) * 1.5;
      let mid = start;
      for (let j = start; j < end; j++) {
        const f = order[j];
        if (xyz[faces[f]+axis] + xyz[faces[f+1]+axis] + xyz[faces[f+2]+axis] < sum) {
          order[j] = order[mid]; order[mid++] = f;
        }
      }
      if (Math.min(mid - start, end - mid) < (end - start) / 16) mid = (start + end) >>> 1;
      node.left = { start, end: mid }; node.right = { start: mid, end };
      stack.push(node.left, node.right);
    }
    return { root, order };
  }

  function edgeDistance2(x, y, z, u, v, w) {
    const t = Math.max(0, Math.min(1, (x*u + y*v + z*w) / (u*u + v*v + w*w)));
    x -= t*u; y -= t*v; z -= t*w;
    return x*x + y*y + z*z;
  }

  // Point-to-triangle distance, independent of vertex order, winding and retriangulation.
  function onFace(p, a, b, c, x, y, z, limit2) {
    const ux = p[b]-p[a], uy = p[b+1]-p[a+1], uz = p[b+2]-p[a+2];
    const vx = p[c]-p[a], vy = p[c+1]-p[a+1], vz = p[c+2]-p[a+2];
    x -= p[a]; y -= p[a+1]; z -= p[a+2];
    const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
    const distance = x*nx+y*ny+z*nz, norm2 = nx*nx+ny*ny+nz*nz;
    if (distance*distance > limit2*norm2) return false;
    const s = (y*vz-z*vy)*nx + (z*vx-x*vz)*ny + (x*vy-y*vx)*nz;
    const t = (uy*z-uz*y)*nx + (uz*x-ux*z)*ny + (ux*y-uy*x)*nz;
    if (s >= 0 && t >= 0 && s + t <= norm2) return true;
    return edgeDistance2(x, y, z, ux, uy, uz) <= limit2 ||
      edgeDistance2(x, y, z, vx, vy, vz) <= limit2 ||
      edgeDistance2(x-ux, y-uy, z-uz, vx-ux, vy-uy, vz-uz) <= limit2;
  }

  const point = (p, i) => [p[i], p[i+1], p[i+2]];
  const minus = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i]-v)*t);

  // Cut a convex patch along a target edge, so even an off-centre opening can
  // be isolated. If the projection is outside but near an edge, bisect instead.
  function splitPatch(poly, triangle, tolerance) {
    const [a,b,c] = triangle, normal = cross(minus(b,a), minus(c,a));
    let cut, best = tolerance * 1e-5;
    for (let i = 0; i < 3; i++) {
      const origin = triangle[i], axis = cross(normal, minus(triangle[(i+1)%3], origin));
      const distances = poly.map(q => dot(minus(q, origin), axis));
      const balance = Math.min(Math.max(...distances), -Math.min(...distances)) / Math.hypot(...axis);
      if (balance > best) { best = balance; cut = distances; }
    }
    if (!cut) {
      const box = emptyBounds();
      for (const q of poly) grow(box, q, 0);
      const d = [0,1,2].find(i => box[i+3]-box[i] === span(box));
      cut = poly.map(q => q[d] - (box[d]+box[d+3])/2);
    }
    const left = [], right = [];
    for (let i = 0; i < poly.length; i++) {
      const j = (i+1)%poly.length, u = cut[i], v = cut[j];
      if (u <= 0) left.push(poly[i]);
      if (u >= 0) right.push(poly[i]);
      if ((u < 0 && v > 0) || (u > 0 && v < 0)) {
        const q = mix(poly[i], poly[j], u/(u-v));
        left.push(q); right.push(q);
      }
    }
    return [left, right];
  }

  async function markDifferences(source, target, tolerance, focus, checkpoint) {
    const { xyz, faces } = source, { xyz: p, faces: ids } = target;
    const limit2 = tolerance * tolerance;
    // Initial allowance for small parts, then three extra splits per source face.
    let index, work = 0, remaining = 8192 + faces.length;
    const near = (f, q) => onFace(p, ids[f], ids[f+1], ids[f+2], q[0], q[1], q[2], limit2);
    function covering(node, q, poly) {
      const box = node.box;
      for (let d = 0; d < 3; d++) if (q[d] < box[d]-tolerance || q[d] > box[d+3]+tolerance) return -1;
      if (node.left) {
        const f = covering(node.left, q, poly);
        return f >= 0 ? f : covering(node.right, q, poly);
      }
      for (let j = node.start; j < node.end; j++) {
        const f = index.order[j];
        if (near(f, q) && (!poly || poly.every(v => near(f, v)))) return f;
      }
      return -1;
    }
    const same = (u, v) => xyz[u] === p[v] && xyz[u+1] === p[v+1] && xyz[u+2] === p[v+2];
    for (let i = 0; i < faces.length; i += 3) {
      if (!(i % 3072)) await checkpoint();
      const a = faces[i], b = faces[i+1], c = faces[i+2];
      // Skip aligned, unchanged triangles without building a tree or probing the surface.
      if (i < ids.length && same(a, ids[i]) && same(b, ids[i+1]) && same(c, ids[i+2])) continue;
      if (!index) index = await surfaceIndex(target, checkpoint);
      const stack = [[point(xyz,a), point(xyz,b), point(xyz,c)]];
      let splits = 0, witness;
      while (stack.length) {
        if (++work % 256 === 0) await checkpoint();
        const poly = stack.pop();
        const mid = [0,1,2].map(d => poly.reduce((s,q) => s+q[d], 0)/poly.length);
        const f = covering(index.root, mid);
        if (f < 0) { witness = mid; break; }
        // The tolerance neighbourhood of ONE triangle is convex. Covering the
        // corners with different triangles does not prove coverage of the interior.
        if (poly.every(q => near(f,q)) || covering(index.root, mid, poly) >= 0) continue;
        witness = poly.find(q => !near(f,q) && covering(index.root, q) < 0);
        if (!witness && !splits) witness = poly.map((q,k) => mix(q,poly[(k+1)%3],.5))
          .find(q => covering(index.root,q) < 0);
        if (witness) break;
        // Bound fragmentation on dense remeshes. Never certify an unfinished face.
        if (splits >= 512 || !remaining) { source.pending++; break; }
        splits++; remaining--;
        stack.push(...splitPatch(poly, [point(p,ids[f]),point(p,ids[f+1]),point(p,ids[f+2])], tolerance));
      }
      if (witness) {
        source.witness ||= witness;
        source.changed[i/3] = 1; source.hits++;
        grow(focus, xyz, a); grow(focus, xyz, b); grow(focus, xyz, c);
      }
    }
  }

  async function compareMeshes(a, b, checkpoint) {
    const size = Math.max(span(a.bounds), span(b.bounds));
    const magnitude = Math.max(...a.bounds.map(Math.abs), ...b.bounds.map(Math.abs));
    // Distances are in source units. Keep a floor for float32 coordinates far from the origin.
    const tolerance = Math.max(size * 1e-6, magnitude * 2 ** -23);
    const focus = emptyBounds();
    await markDifferences(a, b, tolerance, focus, checkpoint);
    await markDifferences(b, a, tolerance, focus, checkpoint);
    return { a, b, tolerance, focus };
  }

  // Software depth buffer keeps this independent of the main viewer's camera and WebGL context.
  function draw(canvas, { a, b, focus }, view, layer) {
    const w = canvas.width, h = canvas.height, ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前设备无法绘制网格。');
    const image = ctx.createImageData(w, h), depth = new Float32Array(w * h).fill(-Infinity);
    const d = Math.SQRT1_2, r = 1 / Math.sqrt(2.64);
    const [right, up, front] = {
      等轴: [[d,0,-d], [-0.8*d*r,2*d*r,-0.8*d*r], [r,0.8*r,r]],
      正视: [[1,0,0], [0,1,0], [0,0,1]],
      右视: [[0,0,-1], [0,1,0], [1,0,0]],
      俯视: [[1,0,0], [0,0,-1], [0,1,0]],
    }[view];
    const [left, rightBox] = layer === '仅差异' ? [focus, focus] : [a.bounds, b.bounds];
    const low = [0,1,2].map(i => Math.min(left[i], rightBox[i]));
    const size = low.map((v,i) => Math.max(left[i+3], rightBox[i+3]) - v);
    const center = low.map((v,i) => v + size[i]/2);
    const extent = axis => axis.reduce((sum, value, i) => sum + Math.abs(value) * size[i], 0);
    const scale = 0.91 * Math.min(w / extent(right), h / extent(up));
    const points = new Float64Array(9);
    function project(p, i, k) {
      const x = (p[i]-center[0])*scale, y = (p[i+1]-center[1])*scale, z = (p[i+2]-center[2])*scale;
      points[k] = w/2 + x*right[0] + y*right[1] + z*right[2];
      points[k+1] = h/2 - x*up[0] - y*up[1] - z*up[2];
      points[k+2] = x*front[0] + y*front[1] + z*front[2];
    }
    function raster({ xyz, faces, changed }, color, changedOnly) {
      for (let i = 0; i < faces.length; i += 3) {
        const different = changed[i/3];
        if (changedOnly && !different) continue;
        project(xyz, faces[i], 0); project(xyz, faces[i+1], 3); project(xyz, faces[i+2], 6);
        const [ax,ay,az,bx,by,bz,cx,cy,cz] = points;
        const ux = bx-ax, uy = by-ay, uz = bz-az, vx = cx-ax, vy = cy-ay, vz = cz-az;
        const nx = uy*vz-uz*vy, ny = uz*vx-ux*vz, nz = ux*vy-uy*vx;
        if (!nz) continue;
        const shade = 0.56 + 0.44 * Math.abs(0.3*nx + 0.52*ny + 0.8*nz) / Math.hypot(nx,ny,nz);
        const rgb = different ? color : 0xbccada;
        const red = (rgb >> 16) * shade, green = ((rgb >> 8) & 255) * shade, blue = (rgb & 255) * shade;
        const x0 = Math.ceil(Math.min(ax,bx,cx)), x1 = Math.floor(Math.max(ax,bx,cx));
        const y0 = Math.ceil(Math.min(ay,by,cy)), y1 = Math.floor(Math.max(ay,by,cy));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const s = ((x-ax)*vy - (y-ay)*vx)/nz, t = ((y-ay)*ux - (x-ax)*uy)/nz;
          if (s < -1e-8 || t < -1e-8 || s+t > 1.00000001) continue;
          const pixel = y*w + x, z = az + s*uz + t*vz;
          if (z < depth[pixel]) continue;
          depth[pixel] = z;
          const offset = pixel*4;
          image.data[offset] = red; image.data[offset+1] = green;
          image.data[offset+2] = blue; image.data[offset+3] = 255;
        }
      }
    }
    if (layer !== '新版') raster(a, 0xffaa5d, layer !== '基准');
    if (layer !== '基准') raster(b, 0x4ae3cd, layer === '仅差异');
    ctx.putImageData(image, 0, 0);
    // A confirmed deviation may occupy less than one screen pixel or be occluded.
    function mark({ witness }, radius, color) {
      if (!witness) return;
      project(witness, 0, 0);
      ctx.beginPath(); ctx.arc(points[0], points[1], radius, 0, 2*Math.PI);
      ctx.lineWidth = 7; ctx.strokeStyle = '#132027'; ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = color; ctx.stroke();
    }
    if (layer !== '新版') mark(a, 16, '#ffaa5d');
    if (layer !== '基准') mark(b, 8, '#4ae3cd');
    canvas.setAttribute('aria-label', `${view} · ${layer}。橙色为基准差异面，青色为新版差异面。`);
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(title, action) {
    const node = element('button', '', title);
    node.type = 'button'; node.onclick = action;
    return node;
  }
  function choices(name, values, current, action) {
    const group = element('div', 'vd-options');
    group.setAttribute('role', 'group'); group.setAttribute('aria-label', name);
    for (const value of values) {
      const option = button(value, () => {
        if (option.getAttribute('aria-pressed') === 'true') return;
        for (const control of group.children) control.setAttribute('aria-pressed', String(control === option));
        action(value);
      });
      option.setAttribute('aria-pressed', String(current === value)); group.append(option);
    }
    return group;
  }

  function showGeometry(output, result, names) {
    const { a, b, tolerance } = result, changed = a.hits + b.hits;
    let view = '等轴', layer = '叠看';
    const canvas = element('canvas'); canvas.width = 800; canvas.height = 480;
    const redraw = () => draw(canvas, result, view, layer);
    const tools = element('div', 'vd-tools');
    tools.append(choices('显示版本', changed ? ['叠看', '基准', '新版', '仅差异'] : ['叠看', '基准', '新版'], layer,
      value => { layer = value; redraw(); }),
      choices('观察方向', ['等轴', '正视', '右视', '俯视'], view, value => { view = value; redraw(); }));
    const metrics = element('div', 'vd-metrics');
    for (const mesh of [a, b]) {
      const row = element('div', mesh === a ? 'vd-before' : 'vd-after');
      const sizes = [0,1,2].map(d => Number((mesh.bounds[d+3] - mesh.bounds[d]).toPrecision(6)));
      row.append(element('strong', '', `${mesh === a ? '基准' : '新版'} · 差异面 ${mesh.hits} / ${mesh.changed.length}`),
        element('small', 'vd-file', names[mesh === a ? 0 : 1]),
        element('small', '', `外形 ${sizes.join(' × ')}`));
      metrics.append(row);
    }
    const pending = a.pending + b.pending;
    const title = changed ? '检测到几何差异，待复核' : pending ? '部分网格无法判定，请人工复核' : '容差内未发现几何差异';
    output.append(element('h3', '', title),
      element('p', '', `双向核对网格表面 · 容差 ${Number(tolerance.toPrecision(6))}（原网格单位）`));
    if (pending) output.append(element('p', 'vd-pending',
      `达到分区上限，基准 ${a.pending} 面、新版 ${b.pending} 面未判定。请切换版本或打开原件复核。`));
    output.append(metrics, tools, canvas);
    if (changed) output.append(element('p', '', '橙色为基准，青色为新版。圆环标出各版首个超差点，遮挡处也会显示。选「仅差异」放大差异面。'));
    output.append(element('small', '', '请确认两版单位与原点一致。曲面细分变化也会产生差异，网格未保留或容差内的细节无法区分。'));
    redraw();
  }

  function showRows(output, { counts, changes, notes, matchedSheets, quantitySheets }, names) {
    const totals = Object.entries(counts).filter(([label, count]) => count || label !== '待复核');
    const total = ([label, count]) => label === '数量变化' && !quantitySheets ? '数量未核对' : `${label} ${count}`;
    output.append(element('h3', '', totals.map(total).join(' · ')),
      element('p', 'vd-file', names.join(' → ')),
      element('p', '', `核对 ${matchedSheets} 组工作表。按编号、图号或名称匹配，只比较行增删和数量。`));
    if (notes.length) {
      const info = element('details');
      info.append(element('summary', '', `核对提示 ${notes.length} 条`));
      for (const note of notes) info.append(element('p', '', note));
      info.open = true; output.append(info);
    }
    const list = element('ol'), more = button('查看更多差异', append);
    const origin = item => item ? `${item.sheet} · 第 ${item.row} 行` : '—';
    const value = item => item ? fmt(item.amount) : '—';
    let offset = 0;
    function append() {
      for (const { kind, a, b } of changes.slice(offset, offset + 50)) {
        const item = b || a, row = element('li');
        row.dataset.change = kind;
        row.append(element('strong', '', `${kind} · ${item.key}`), element('b', '', `${value(a)} → ${value(b)}`));
        if (item.title && item.title !== item.key) row.append(element('span', '', item.title));
        row.append(element('small', '', `基准 ${origin(a)}　新版 ${origin(b)}`));
        list.append(row); offset++;
      }
      more.hidden = offset >= changes.length;
    }
    append(); output.append(list, more);
  }

  let dialog, previous;
  function close() {
    if (!dialog) return;
    dialog.close(); dialog.remove(); dialog = null;
  }
  function open({ files, workbook, getMesh, key }) {
    close();
    const panel = dialog = element('dialog'); panel.id = 'version-diff';
    const title = element('h2', '', '版本对比'); title.id = 'vd-title';
    panel.setAttribute('aria-labelledby', title.id);
    panel.addEventListener('close', () => { if (dialog === panel) close(); });
    const header = element('header'), body = element('div', 'vd-content');
    const source = element('div', 'vd-selectors'), actions = element('div', 'vd-actions');
    const status = element('p', 'vd-status'), output = element('section');
    status.setAttribute('role', 'status'); output.setAttribute('aria-label', '对比结果');
    const kinds = { 清单: ['xlsx'], 几何: ['sldprt','sldasm','step','stp','stl'] };
    const available = type => files.filter(file => kinds[type].includes(String(file.kind || file.path.split('.').pop()).toLowerCase()));
    const saved = key && previous?.key === key ? previous : null;
    const defaultMode = available('清单').length >= 2 || available('几何').length < 2 ? '清单' : '几何';
    let mode = saved?.mode || defaultMode, candidates = [], generation = 0;
    const selects = ['基准', '新版'].map(label => {
      const wrapper = element('label', '', label), select = element('select');
      select.setAttribute('aria-label', label + '文件');
      select.onchange = reset; wrapper.append(select); source.append(wrapper);
      return select;
    });
    const [first, second] = selects;
    const swap = button('交换两版', () => {
      [first.selectedIndex, second.selectedIndex] = [second.selectedIndex, first.selectedIndex]; reset();
    });
    const start = button('开始比较', run); start.className = 'vd-start';
    const paths = element('details');
    function reset() {
      generation++; output.replaceChildren(); status.removeAttribute('data-error');
      const missing = candidates.length < 2, same = first.value === second.value;
      start.disabled = swap.disabled = missing || same;
      status.textContent = missing ? `本工程需要至少两份${mode === '清单' ? ' XLSX 清单' : '三维模型（SLDPRT、SLDASM、STEP 或 STL）'}。` :
        same ? '请为基准和新版选择不同文件。' : '';
      paths.hidden = missing || !selects.some(select => candidates[select.selectedIndex]?.path.includes('/'));
      paths.replaceChildren(element('summary', '', '核对文件路径'));
      for (const select of selects) {
        const file = candidates[select.selectedIndex];
        if (file) paths.append(element('p', '', `${select.getAttribute('aria-label')} · ${file.path}`));
      }
    }
    function fill(type) {
      mode = type; candidates = available(type);
      selects.forEach((select, side) => {
        select.replaceChildren();
        for (const [i, file] of candidates.entries()) {
          const pieces = file.path.split('/'), name = pieces.pop();
          select.add(new Option(pieces.length ? `${name} · ${pieces.join('/')}` : name, String(i)));
        }
        const index = saved?.mode === type ? candidates.findIndex(f => f.id === saved.ids[side]) : -1;
        select.selectedIndex = index >= 0 ? index : Math.min(side, candidates.length - 1);
        select.disabled = !candidates.length;
      });
      reset();
    }
    async function run() {
      if (start.disabled) return;
      const token = ++generation, current = () => panel.open && generation === token;
      const [left, right] = selects.map(select => candidates[select.selectedIndex]);
      start.disabled = true; output.replaceChildren(); status.removeAttribute('data-error');
      previous = { key, mode, ids: [left.id, right.id] };
      let last = performance.now();
      async function checkpoint() {
        if (performance.now() - last > 18) {
          await new Promise(resolve => setTimeout(resolve, 0)); last = performance.now();
        }
        if (!current()) throw new Error('比较已取消');
      }
      try {
        const sheets = mode === '清单';
        const read = async (file, side) => {
          status.textContent = `正在读取${side}文件…`;
          const data = await (sheets ? workbook : getMesh)(file);
          await checkpoint();
          return sheets ? data : readMesh(data, checkpoint);
        };
        // Native conversions can share a staging file. Finish reading each before starting the next.
        const a = await read(left, '基准');
        if (!current()) return;
        const b = await read(right, '新版');
        if (!current()) return;
        status.textContent = sheets ? '正在核对清单…' : '正在双向核对网格表面…';
        const names = [left, right].map(file => file.path.split('/').pop());
        if (names[0] === names[1]) names.splice(0, 2, left.path, right.path);
        if (sheets) showRows(output, compareBooks(a, b), names);
        else {
          const result = await compareMeshes(a, b, checkpoint);
          if (!current()) return;
          showGeometry(output, result, names);
        }
        status.textContent = '';
        output.scrollIntoView({ block: 'nearest' });
      } catch (error) {
        if (!current()) return;
        output.replaceChildren(); status.dataset.error = 'true';
        status.textContent = '无法比较。' + (error.message || '请检查两份文件后重试。');
      } finally {
        if (current()) start.disabled = false;
      }
    }
    header.append(title, choices('对比类型', Object.keys(kinds), mode, fill), button('关闭', close));
    actions.append(swap, start);
    body.append(source, actions, paths, status, output);
    panel.append(header, body); document.body.append(panel);
    fill(mode); panel.showModal();
  }
  window.VersionDiff = { open, close };
})();
