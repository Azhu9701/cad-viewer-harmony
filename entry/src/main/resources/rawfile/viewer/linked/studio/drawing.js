/* 手机二维编辑器。图纸坐标向右、向上，角度为弧度，scale 为每单位对应的 CSS 像素。
 * KantuDrawing.open(doc,name) 打开文档，close() 直接关闭，back() 逐级返回并保护未保存改动。
 * getDocument() 返回 DXF 原文档，getSelection() 返回当前图元数组。请将两者视为只读。
 * replaceDocument(doc) 和 addEntities(array) 作为单次可撤销编辑。保留原文档的 DXF 记录。
 * fit() 适配可见图元，focus(id | entity | array) 定位，getView()/setView({center,scale,layout}) 读写视图。
 * getMeasurements() 返回本次打开期间的测量记录副本，含 label/type/value/unit/points/layout。
 */
(function (global) {
  "use strict";

  const TAU = 2 * Math.PI, EPS = 1e-9;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const norm = a => Math.hypot(a[0], a[1]);
  const dist = (a, b) => norm(sub(a, b));
  const left = a => [-a[1], a[0]];
  const mid = (a, b) => mul(add(a, b), .5);
  const direction = t => [Math.cos(t), Math.sin(t)];
  const angle = p => Math.atan2(p[1], p[0]);
  const wrap = t => (t % TAU + TAU) % TAU;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const valid = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const ccw = (a, b) => wrap(b - a) || TAU;
  const inSweep = (e, t) => wrap(t - e.start) <= ccw(e.start, e.end) + EPS || wrap(e.start - t) < EPS;
  const roundEdge = e => e.type === "circle" || e.type === "arc";
  const at = (e, t) => add(e.points[0], mul(direction(t), e.r));
  const segment = (a, b) => ({type: "line", points: [a, b]});
  const layoutOf = e => e.layout || "Model";
  const unit = v => {
    const n = norm(v);
    if (n < EPS) throw Error("两点过近，请重选");
    return mul(v, 1 / n);
  };
  function positive(n, label = "数值") {
    if (!Number.isFinite(n) || n < EPS) throw Error(label + "须为正数");
    return n;
  }
  function fmt(n) {
    if (!Number.isFinite(n)) return "—";
    if (n && Math.abs(n) < .0001) return Number(n.toPrecision(4)).toString();
    return Number(n.toFixed(4)).toString();
  }
  function project(p, a, b, finite = true) {
    const v = sub(b, a), n = dot(v, v);
    if (n < EPS * EPS) return a;
    const t = dot(sub(p, a), v) / n;
    return add(a, mul(v, finite ? clamp(t, 0, 1) : t));
  }
  function arcThrough(a, b, c) {
    const u = sub(b, a), v = sub(c, a), d = 2 * cross(u, v);
    if (Math.abs(d) <= EPS * norm(u) * norm(v)) throw Error("圆弧需要三个不共线的点");
    const center = add(a, mul(sub(mul(left(u), dot(v, v)), mul(left(v), dot(u, u))), 1 / d));
    const start = angle(sub(d > 0 ? a : c, center)), end = angle(sub(d > 0 ? c : a, center));
    return {type: "arc", points: [center], r: positive(dist(center, a)), start: wrap(start), end: wrap(end)};
  }
  function ellipsePoints(e) {
    const [c, end] = e.points, major = sub(end, c), minor = mul(left(major), e.ratio || 1);
    const a = e.start || 0, sweep = ccw(a, e.end ?? TAU), n = Math.max(12, Math.ceil(128 * sweep / TAU));
    return Array.from({length: n + 1}, (_, i) => {
      const t = a + sweep * i / n;
      return add(c, add(mul(major, Math.cos(t)), mul(minor, Math.sin(t))));
    });
  }
  function outline(e) {
    const p = e.points;
    if (e.type === "ellipse") return ellipsePoints(e);
    if (e.type === "image") return [p[0], p[1], add(p[1], sub(p[2], p[0])), p[2], p[0]];
    if (e.type === "text") {
      const text = String(e.text || "").split("\n"), h = e.height || 2.5;
      const w = text.reduce((n, s) => Math.max(n, s.replace(/[^\x00-\x7F]/g, "xx").length), 1) * .63 * h;
      const dir = direction(e.rotation || 0), x = mul(dir, w), y = mul(left(dir), h);
      const base = sub(p[0], mul(y, 1.25 * (text.length - 1)));
      return [base, add(base, x), add(add(p[0], x), y), add(p[0], y), base];
    }
    if (e.closed && p.length > 2 && dist(p[0], p[p.length - 1]) > EPS) return [...p, p[0]];
    return p;
  }
  function bounds(points) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of points) {
      x0 = Math.min(x, x0); y0 = Math.min(y, y0); x1 = Math.max(x, x1); y1 = Math.max(y, y1);
    }
    return [x0, y0, x1, y1];
  }
  const overlaps = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
  function drawable(e) {
    const p = e.points;
    if (e.supported === false || !p?.length || !p.every(valid)) return false;
    if (roundEdge(e)) return Number.isFinite(e.r) && e.r > 0 && (e.type === "circle" ||
      (Number.isFinite(e.start) && Number.isFinite(e.end)));
    if (e.type === "image") return p.length >= 3;
    return e.type === "text" || e.type === "point" || p.length >= 2;
  }
  function shape(e) {
    if (roundEdge(e)) {
      const marks = [0, Math.PI / 2, Math.PI, Math.PI * 1.5]
        .filter(t => e.type === "circle" || inSweep(e, t)).map(t => at(e, t));
      if (e.type === "arc") marks.push(at(e, e.start), at(e, e.end), at(e, e.start + ccw(e.start, e.end) / 2));
      return {e, marks, box: bounds(marks)};
    }
    const path = outline(e);
    return {e, path, box: bounds(path)};
  }
  function nearPath(p, item) {
    const {e, path} = item;
    if (roundEdge(e)) {
      const t = angle(sub(p, e.points[0]));
      if (e.type === "circle" || inSweep(e, t)) return {p: at(e, t), i: 0};
      const a = at(e, e.start), b = at(e, e.end);
      return {p: dist(a, p) < dist(b, p) ? a : b, i: 0};
    }
    if (e.type === "text" || e.type === "image") {
      const u = sub(path[1], path[0]), v = sub(path[3], path[0]), w = sub(p, path[0]);
      if (dot(w, u) >= 0 && dot(w, u) <= dot(u, u) && dot(w, v) >= 0 && dot(w, v) <= dot(v, v)) return {p, i: 0};
    }
    let best = path[0], index = 0, d = dist(best, p);
    for (let i = 1; i < path.length; i++) {
      const q = project(p, path[i - 1], path[i]), n = dist(q, p);
      if (n < d) { best = q; index = i - 1; d = n; }
    }
    return {p: best, i: index};
  }

  // 直线和圆的解析交点。按参数决定是否将第一个图元沿所在直线或整圆延长。
  function intersections(a, b, extendA = false) {
    const [A, B] = a.points, [C, D] = b.points;
    let out;
    if (!roundEdge(a) && !roundEdge(b)) {
      const u = sub(B, A), v = sub(D, C), det = cross(u, v);
      if (Math.abs(det) <= EPS * norm(u) * norm(v)) return [];
      out = [add(A, mul(u, cross(sub(C, A), v) / det))];
    } else if (roundEdge(a) && roundEdge(b)) {
      const d = dist(A, C);
      if (d < EPS || d > a.r + b.r + EPS || d < Math.abs(a.r - b.r) - EPS) return [];
      const x = (a.r * a.r - b.r * b.r + d * d) / (2 * d), u = unit(sub(C, A));
      const m = add(A, mul(u, x)), v = mul(left(u), Math.sqrt(Math.max(0, a.r * a.r - x * x)));
      out = [add(m, v), sub(m, v)];
    } else {
      const [c, l] = roundEdge(a) ? [a, b] : [b, a];
      const [x, y] = l.points, m = project(c.points[0], x, y, false), d = dist(m, c.points[0]);
      if (d > c.r + EPS || dist(x, y) < EPS) return [];
      const v = mul(unit(sub(y, x)), Math.sqrt(Math.max(0, c.r * c.r - d * d)));
      out = [add(m, v), sub(m, v)];
    }
    function contains(edge, p) {
      if (roundEdge(edge)) return edge.type === "circle" || inSweep(edge, angle(sub(p, edge.points[0])));
      const [x, y] = edge.points;
      return dist(project(p, x, y), p) <= EPS * Math.max(1, dist(x, y));
    }
    return out.filter((p, i) => (!i || dist(p, out[0]) > EPS) && (extendA || contains(a, p)) && contains(b, p));
  }
  function edges(e) {
    if (roundEdge(e) || e.type === "line") return [e];
    if (e.type !== "polyline") throw Error("请选择直线、多段线、圆或圆弧作为边界");
    const path = outline(e);
    return path.slice(1).map((p, i) => segment(path[i], p));
  }
  function snapPoint(p, items, radius, pending = []) {
    let best = null, distance = radius, edge = null, edgeDist = radius * .62;
    const near = [], box = [p[0] - radius, p[1] - radius, p[0] + radius, p[1] + radius];
    function check(q, label) {
      const d = dist(q, p);
      if (d <= distance) { best = {p: q, label}; distance = d; }
    }
    for (const q of pending) check(q, "端点");
    for (const item of items) {
      const {e, path, marks} = item;
      if (roundEdge(e) || e.type === "ellipse") check(e.points[0], "圆心");
      if (!overlaps(item.box, box)) continue;
      if (marks) {
        for (const q of marks) check(q, "特征点");
        if (near.length < 24) near.push(e);
      } else if (e.type === "line" || e.type === "polyline") {
        check(path[0], "端点");
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1], b = path[i];
          check(b, "端点"); check(mid(a, b), "中点");
          if (near.length < 24 && dist(project(p, a, b), p) <= radius) near.push(segment(a, b));
        }
      } else { check(e.points[0], "定位点"); continue; }
      const q = nearPath(p, item).p, d = dist(q, p);
      if (d < edgeDist) { edge = {p: q, label: "边上"}; edgeDist = d; }
    }
    for (let i = 0; i < near.length; i++) for (let j = 0; j < i; j++) {
      for (const q of intersections(near[i], near[j])) check(q, "交点");
    }
    return best || edge || {p, label: ""};
  }

  function transform(e, op, base, value) {
    const mirror = op === "mirror", factor = op === "scale" ? positive(value, "倍率") : 1;
    const axis = mirror ? unit(sub(value, base)) : null;
    const theta = op === "rotate" ? value : 0;
    const turn = t => mirror ? 2 * angle(axis) - t : t + theta;
    const apply = p => {
      if (op === "move" || op === "copy") return add(p, sub(value, base));
      const v = sub(p, base);
      if (mirror) return add(base, sub(mul(axis, 2 * dot(v, axis)), v));
      return add(base, mul(add(mul(v, Math.cos(theta)), mul(left(v), Math.sin(theta))), factor));
    };
    const out = {...e, points: e.points.map(apply)};
    if (roundEdge(e)) out.r = factor * e.r;
    if (e.type === "arc") {
      out.start = wrap(turn(mirror ? e.end : e.start));
      out.end = wrap(turn(mirror ? e.start : e.end));
    }
    if (e.type === "ellipse" && mirror) {
      out.start = -(e.end ?? TAU); out.end = -(e.start || 0);
    }
    if (e.type === "text") {
      out.height = (e.height || 2.5) * factor; out.rotation = turn(e.rotation || 0);
      // 镜像时文字仍保持可读，沿镜像后的基线重新定位。
      if (mirror) out.points[0] = sub(out.points[0], mul(left(direction(out.rotation)), out.height));
    }
    return out;
  }

  function offset(e, amount, side) {
    positive(amount, "偏移距离");
    if (roundEdge(e)) {
      const outside = dist(side, e.points[0]) - e.r;
      if (Math.abs(outside) < EPS) throw Error("请在圆内或圆外点选");
      const r = e.r + Math.sign(outside) * amount;
      if (r < EPS) throw Error("向内偏移距离须小于原半径");
      return {...e, r};
    }
    if (e.type !== "line" && e.type !== "polyline") throw Error("请选择直线、多段线、圆或圆弧");
    const path = outline(e), i = nearPath(side, shape(e)).i;
    const sign = Math.sign(cross(sub(path[i + 1], path[i]), sub(side, path[i])));
    if (!sign) throw Error("请在线的一侧点选");
    const lines = edges(e).map(({points: [a, b]}) => {
      const v = mul(left(unit(sub(b, a))), sign * amount);
      return [add(a, v), add(b, v)];
    });
    const points = [];
    if (!e.closed) points.push(lines[0][0]);
    for (let j = e.closed ? 0 : 1; j < lines.length; j++) {
      const [a, b] = lines[(j + lines.length - 1) % lines.length], [c, d] = lines[j];
      const u = sub(b, a), v = sub(d, c), det = cross(u, v);
      if (Math.abs(det) <= EPS * norm(u) * norm(v)) {
        if (dot(u, v) < 0) throw Error("折返线不能整体偏移");
        points.push(mid(b, c));
      } else points.push(add(a, mul(u, cross(sub(c, a), v) / det)));
    }
    if (!e.closed) points.push(lines[lines.length - 1][1]);
    if (lines.some(([a, b], j) => dot(sub(b, a), sub(points[(j + 1) % points.length], points[j])) <= 0)) {
      throw Error("偏移导致边消失，请减小距离");
    }
    return {...e, points};
  }

  // 按累计线长（圆弧按圆心角）确定点选位置，保留切点两侧的剩余部分。
  function cut(e, boundary, pick, extend = false) {
    const limit = edges(boundary), closed = e.type === "circle" || !!e.closed;
    if (extend && closed) throw Error("封闭图形没有可延伸的端点");
    const hits = [], path = outline(e), circular = roundEdge(e), start = e.start || 0;
    let length, cursor, piece;
    if (circular) {
      length = closed ? TAU : ccw(start, e.end);
      cursor = wrap(angle(sub(nearPath(pick, shape(e)).p, e.points[0])) - start);
      piece = (a, b) => ({...e, type: "arc", start: wrap(start + a), end: wrap(start + b)});
      for (const l of limit) for (const p of intersections(e, l, extend)) {
        const t = wrap(angle(sub(p, e.points[0])) - start);
        if (extend && t > length + EPS) hits.push(t, t - TAU);
        else if (!extend) hits.push(t);
      }
    } else {
      if (e.type !== "line" && e.type !== "polyline") throw Error("请选择直线、多段线、圆或圆弧");
      const lengths = [0], trace = edges(e), near = nearPath(pick, shape(e));
      trace.forEach((l, i) => {
        const [a, b] = l.points, u = unit(sub(b, a));
        lengths.push(lengths[i] + dist(a, b));
        if (extend && i && i !== trace.length - 1) return;
        for (const edge of limit) for (const p of intersections(l, edge, extend)) {
          const t = lengths[i] + dot(sub(p, a), u);
          if (!extend || (!i && t < -EPS) || (i === trace.length - 1 && t > lengths[i + 1] + EPS)) hits.push(t);
        }
      });
      length = lengths[lengths.length - 1];
      cursor = lengths[near.i] + dist(path[near.i], near.p);
      const along = t => {
        let i = 1;
        while (i < lengths.length - 1 && lengths[i] < t) i++;
        return add(path[i - 1], mul(unit(sub(path[i], path[i - 1])), t - lengths[i - 1]));
      };
      piece = (a, b) => {
        const points = [along(a)];
        for (let i = 1; i < lengths.length; i++) {
          if (lengths[i] > a + EPS && lengths[i] < b - EPS && (closed || i < lengths.length - 1)) points.push(path[i]);
        }
        if (b > length && closed) for (let i = 1; i < lengths.length && lengths[i] < b - length - EPS; i++) points.push(path[i]);
        points.push(along(closed && b > length ? b - length : b));
        return {...e, closed: false, points};
      };
    }
    hits.sort((a, b) => a - b);
    if (extend) {
      const front = cursor < length / 2, ends = hits.filter(t => front ? t < -EPS : t > length + EPS);
      if (!ends.length) throw Error("所选端延长后未碰到边界，请重选端点或边界");
      return [front ? piece(ends[ends.length - 1], length) : piece(0, ends[0])];
    }
    const cuts = hits.filter((t, i) => (!i || t - hits[i - 1] > EPS) && t < length - EPS && (closed || t > EPS));
    if (cuts.length < (closed ? 2 : 1)) throw Error(closed ? "封闭图形至少要有两个不同交点" : "两图形没有可修剪的交点");
    const next = cuts.find(t => t > cursor + EPS), prev = cuts.filter(t => t <= cursor + EPS).pop();
    if (closed) {
      const a = next ?? cuts[0], b = prev ?? cuts[cuts.length - 1];
      return [piece(a, b < a ? b + length : b)];
    }
    const out = [];
    if (prev != null) out.push(piece(0, prev));
    if (next != null) out.push(piece(next, length));
    return out;
  }

  function corner(a, b, pickA, pickB, amount, fillet) {
    if (a.type !== "line" || b.type !== "line") throw Error("请选择两条直线");
    positive(amount, fillet ? "圆角半径" : "倒角距离");
    const [A, B] = a.points, [C, D] = b.points, v = sub(B, A), w = sub(D, C), det = cross(v, w);
    if (Math.abs(det) <= EPS * norm(v) * norm(w)) throw Error("平行或重合直线无法相交");
    const origin = add(A, mul(v, cross(sub(C, A), w) / det));
    function ray(e, p) {
      const [x, y] = e.points, dir = unit(sub(y, x));
      let side = Math.sign(dot(sub(p, origin), dir));
      if (!side) side = dist(x, origin) > dist(y, origin) ? -1 : 1;
      const u = mul(dir, side), far = side === 1 ? y : x;
      return {u, available: dot(sub(far, origin), u), replace: q => ({...e, points: side === 1 ? [q, far] : [far, q]})};
    }
    const r = ray(a, pickA), s = ray(b, pickB), half = Math.acos(clamp(dot(r.u, s.u), -1, 1)) / 2;
    const d = fillet ? amount / Math.tan(half) : amount;
    if (d + EPS >= Math.min(r.available, s.available)) throw Error("线段太短，请减小数值或点选保留的一端");
    const p = add(origin, mul(r.u, d)), q = add(origin, mul(s.u, d));
    let join = segment(p, q);
    if (fillet) {
      const center = add(origin, mul(unit(add(r.u, s.u)), amount / Math.sin(half)));
      const x = sub(p, center), y = sub(q, center), forward = cross(x, y) > 0;
      join = {type: "arc", points: [center], r: amount, start: wrap(angle(forward ? x : y)), end: wrap(angle(forward ? y : x))};
    }
    return [r.replace(p), s.replace(q), {...join, layer: a.layer, color: a.color, layout: layoutOf(a)}];
  }

  function measure(kind, p) {
    if (kind === "distance" || kind === "radius" || kind === "diameter") return positive(dist(p[0], p[1]), "长度");
    if (kind === "angle") {
      const u = unit(sub(p[0], p[1])), v = unit(sub(p[2], p[1]));
      return Math.atan2(Math.abs(cross(u, v)), dot(u, v)) * 180 / Math.PI;
    }
    if (p.length < 3) throw Error("请至少指定三个顶点");
    let sum = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      for (let j = i + 2; j < p.length; j++) {
        if (!i && j === p.length - 1) continue;
        if (intersections(segment(a, b), segment(p[j], p[(j + 1) % p.length])).length) throw Error("轮廓自交，请按边界顺序选点");
      }
      sum += cross(sub(a, p[0]), sub(b, p[0]));
    }
    return positive(Math.abs(sum) / 2, "面积");
  }
  function dimension(a, b, position, height) {
    const x = unit(sub(b, a)), y = left(x), d = dot(y, sub(position, a));
    const A = add(a, mul(y, d)), B = add(b, mul(y, d));
    const size = Math.min(height * .42, dist(a, b) / 5), tick = mul(add(x, y), size);
    const t = wrap(angle(x)), flip = t > Math.PI / 2 && t <= 1.5 * Math.PI;
    const text = fmt(dist(a, b)), dir = flip ? -1 : 1;
    const label = add(mid(A, B), mul(sub(mul(y, .4), mul(x, .29 * text.length)), dir * height));
    const parts = [segment(A, B), segment(sub(A, tick), add(A, tick)), segment(sub(B, tick), add(B, tick)),
      {type: "text", points: [label], text, height, rotation: flip ? t + Math.PI : t}];
    if (Math.abs(d) > EPS) parts.push(segment(a, A), segment(b, B));
    return parts;
  }

  const tools = {
    select: "选择", box: "框选", all: "全选", clear: "取消选择", props: "属性", delete: "删除",
    point: "点", line: "直线", rect: "矩形", circle: "圆", polyline: "多段线", arc: "圆弧", text: "文字", dim: "尺寸标注",
    copy: "复制", move: "移动", mirror: "镜像", rotate: "旋转", scale: "缩放", trim: "修剪", extend: "延伸",
    offset: "偏移", chamfer: "倒角", fillet: "圆角", distance: "距离", area: "面积", angle: "角度",
    radius: "半径", diameter: "直径", records: "记录", length: "连续长度", arcLength: "弧长", sideArea: "立面面积",
    settings: "比例与精度", annotate: "标注结果", pointLine: "点到直线", fixed: "定距", contour: "轮廓面积",
    virtual: "虚拟鼠标", shortcuts: "快捷键"
  };
  const groups = {
    pick: ["select", "box", "all", "clear", "props", "delete", "virtual", "shortcuts"],
    draw: ["line", "polyline", "circle", "rect", "arc", "point", "text", "dim"],
    edit: ["move", "copy", "mirror", "rotate", "scale", "offset", "trim", "extend", "chamfer", "fillet", "delete"],
    measure: ["distance", "area", "angle", "length", "radius", "diameter", "arcLength", "sideArea", "pointLine", "fixed", "contour", "dim", "records", "settings"]
  };
  const steps = {
    pointLine: ["点选测量点", "点选目标直线或多段线边"], fixed: ["点选起点", "点选方向后输入实际长度"], contour: ["点选封闭多段线或圆"],
    box: ["点选范围的一个角", "点对角，选中框内图元"],
    line: ["点选起点", "点选终点"], rect: ["点选第一个角", "点选对角"], circle: ["点选圆心", "点圆周或输入半径"],
    arc: ["点选起点", "点选经过点", "点选终点"], polyline: ["点选起点", "继续点选顶点，或完成"],
    point: ["点选位置"], text: ["点选文字左下角"], dim: ["点选第一端", "点选第二端", "点选尺寸线位置"],
    move: ["点选基点", "点选目标位置"], copy: ["点选基点", "点选副本位置"], mirror: ["点镜像轴起点", "点镜像轴终点"],
    rotate: ["点选旋转中心"], scale: ["点选缩放中心"], offset: ["点选要偏移的图元", "点选偏移哪一侧"],
    trim: ["点选剪切边界", "点选要剪掉的部分"], extend: ["点选延伸边界", "点选靠近要延伸的一端"],
    chamfer: ["点直线要保留的一侧", "点第二条直线要保留的一侧"], fillet: ["点直线要保留的一侧", "点第二条直线要保留的一侧"],
    distance: ["点选起点", "点选终点"], area: ["点选第一个顶点", "依次点选边界，完成计算"],
    angle: ["点选第一条边上的点", "点选角的顶点", "点选第二条边上的点"],
    radius: ["点选圆或圆弧"], diameter: ["点选圆或圆弧"], arcLength: ["点选圆或圆弧"],
    length: ["点选起点", "继续点选或完成"], sideArea: ["点选立面起点", "点选立面边界，完成后输入高度"]
  };
  const changes = ["copy", "move", "mirror", "rotate", "scale"];
  const byEntity = ["trim", "extend", "fillet", "chamfer", "offset", "radius", "diameter", "arcLength"];
  const continuous = ["polyline", "area", "length", "sideArea"];
  const precisionText = m => m.value.toFixed(m.precision) + (m.unit === "°" ? "" : " ") + m.unit;
  const sizeLabel = {rotate: "角度（逆时针为正，度）", scale: "缩放倍率", fillet: "圆角半径", chamfer: "等距倒角距离", offset: "偏移距离", circle: "半径"};
  const emptyLayer = name => ({name, visible: true, locked: false});
  let s = null, uid = 0;
  const fresh = () => "kd-" + Date.now().toString(36) + "-" + (++uid).toString(36);
  const $ = selector => s.root.querySelector(selector);
  const layerOf = e => s.layers.get(e.layer);
  const shown = name => s.isolate ? s.isolate === name : s.layers.get(name)?.visible !== false;
  const editable = name => shown(name) && !s.layers.get(name)?.locked;
  const currentLayer = () => {
    if (!editable(s.layer)) throw Error("请在图层中选择可见且未锁定的当前层");
    return s.layer;
  };
  function prepare(doc) {
    if (!doc || !Array.isArray(doc.entities)) throw Error("缺少图元列表");
    const layers = new Map((doc.layers || []).map(l => [String(l.name), l])), ids = new Set();
    if (!layers.has("0")) layers.set("0", emptyLayer("0"));
    const entities = doc.entities.map(e => {
      const id = e.id != null && !ids.has(String(e.id)) ? String(e.id) : fresh();
      const layer = String(e.layer ?? "0");
      if (!layers.has(layer)) layers.set(layer, emptyLayer(layer));
      ids.add(id);
      return id === e.id && e.layer === layer ? e : {...e, id, layer};
    });
    doc.layers = [...layers.values()]; doc.entities = entities;
    return doc;
  }
  function refresh() {
    s.layers = new Map(s.doc.layers.map(l => [l.name, l]));
    if (!s.layers.has(s.isolate)) s.isolate = null;
    if (!s.layers.has(s.layer) || !editable(s.layer)) s.layer = [...s.layers.keys()].find(editable) || "0";
    s.layouts = new Set(["Model", ...(s.doc.layouts || []).map(l => l.name || l)]);
    for (const e of s.doc.entities) s.layouts.add(layoutOf(e));
    if (!s.layouts.has(s.layout)) s.layout = "Model";
    s.items = []; s.byId = new Map();
    for (const e of s.doc.entities) {
      if (e.hidden || layoutOf(e) !== s.layout || !shown(e.layer) || !drawable(e)) continue;
      let item = s.cache.get(e);
      if (!item) { item = shape(e); s.cache.set(e, item); }
      s.items.push(item); s.byId.set(e.id, item);
    }
    s.selected = new Set([...s.selected].filter(id => {
      const item = s.byId.get(id); return item && editable(item.e.layer);
    }));
  }
  const getSelection = () => s ? [...s.selected].map(id => s.byId.get(id)?.e).filter(Boolean) : [];
  const getDocument = () => s?.doc ?? null;
  const getMeasurements = () => s ? s.records.map(m => ({...m, points: m.points.map(p => p.slice())})) : [];
  function snapshot() {
    const {doc, revision, layer, layout, selected, isolate} = s;
    return {doc, revision, entities: doc.entities, layers: doc.layers, layer, layout, selected: new Set(selected), isolate};
  }
  function commit({doc = s.doc, entities = doc.entities, layers = doc.layers, selected = s.selected, layer = s.layer, isolate = s.isolate}) {
    s.undo.push(snapshot());
    if (s.undo.length > Math.min(80, Math.max(5, Math.floor(2500000 / (entities.length || 1))))) s.undo.shift();
    s.redo.length = 0; s.revision = ++s.serial;
    if (layer !== s.layer) s.previous = s.layer;
    s.doc = doc; doc.entities = entities; doc.layers = layers; s.selected = new Set(selected); s.layer = layer; s.isolate = isolate;
    refresh(); resetCommand();
  }
  function history(undo) {
    const list = undo ? s.undo : s.redo;
    if (!list.length) return;
    (undo ? s.redo : s.undo).push(snapshot());
    const {doc, entities, layers, ...rest} = list.pop();
    doc.entities = entities; doc.layers = layers; s.doc = doc; Object.assign(s, rest);
    refresh(); resetCommand();
  }
  function replaceDocument(doc) {
    if (!s) throw Error("请先打开图纸");
    commit({doc: prepare(doc), selected: [], isolate: null});
    return s.doc;
  }
  function addEntities(array) {
    if (!s) throw Error("请先打开图纸");
    if (!Array.isArray(array) || !array.length) return [];
    const layers = new Map(s.layers);
    const list = array.map(e => {
      const layer = String(e.layer ?? currentLayer());
      if (s.layers.has(layer) && !editable(layer)) throw Error("目标图层隐藏或已锁定");
      if (!layers.has(layer)) layers.set(layer, emptyLayer(layer));
      const entity = {...e, id: fresh(), layer, layout: e.layout || s.layout};
      if (!drawable(entity)) throw Error("图元缺少有效坐标或尺寸");
      return entity;
    });
    commit({entities: s.doc.entities.concat(list), layers: [...layers.values()], selected: list.map(e => e.id)});
    return list;
  }
  function revise(changed, extra = [], selected) {
    const entities = [];
    for (const e of s.doc.entities) {
      if (!changed.has(e.id)) entities.push(e);
      else {
        if (!editable(e.layer)) throw Error("该图层隐藏或已锁定");
        const next = changed.get(e.id);
        if (next) {
          if (!drawable(next)) throw Error("编辑后图元无效");
          entities.push(next);
        }
      }
    }
    const copies = extra.map(e => ({...e, id: fresh()}));
    if (copies.some(e => !drawable(e))) throw Error("编辑后图元无效");
    commit({entities: entities.concat(copies), selected: selected || [...changed.keys(), ...copies.map(e => e.id)]});
  }
  function applyTransform(op, base, value) {
    const list = getSelection();
    if (!list.length) throw Error("请先选择要编辑的图元");
    if ((op === "move" || op === "copy") && dist(base, value) < EPS) throw Error("目标位置与基点重合");
    const result = list.map(e => transform(e, op, base, value));
    if (op === "copy") {
      const labels = new Map();
      for (const e of result) {
        if (e.measurementId) {
          if (!labels.has(e.measurementId)) labels.set(e.measurementId, fresh());
          e.measurementId = labels.get(e.measurementId);
        }
        delete e.blockId; delete e.block;
      }
      addEntities(result);
    } else revise(new Map(result.map(e => [e.id, e])));
  }

  const getView = () => s && ({center: [...s.center], scale: s.scale, layout: s.layout});
  const X = p => (p[0] - s.center[0]) * s.scale + s.w / 2;
  const Y = p => (s.center[1] - p[1]) * s.scale + s.h / 2;
  const screen = p => [X(p), Y(p)];
  const world = p => [s.center[0] + (p[0] - s.w / 2) / s.scale, s.center[1] - (p[1] - s.h / 2) / s.scale];
  const zoom = n => clamp(n, 1e-8, 1e7);
  function setView(view) {
    if (!s || !view) return false;
    if (view.layout != null && view.layout !== s.layout) {
      if (!s.layouts.has(view.layout)) return false;
      s.layout = view.layout; s.selected.clear(); refresh(); resetCommand(); fit();
    }
    if (valid(view.center)) s.center = [...view.center];
    if (Number.isFinite(view.scale) && view.scale > 0) s.scale = zoom(view.scale);
    render(); return true;
  }
  function frame(list, fraction) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const {box} of list) {
      x0 = Math.min(x0, box[0]); y0 = Math.min(y0, box[1]); x1 = Math.max(x1, box[2]); y1 = Math.max(y1, box[3]);
    }
    s.center = list.length ? [(x0 + x1) / 2, (y0 + y1) / 2] : [0, 0];
    s.scale = x1 > x0 || y1 > y0 ? zoom(fraction * Math.min(s.w / (x1 - x0), s.h / (y1 - y0))) : Math.min(s.w, s.h) / 120;
    render();
  }
  function fit() { if (s) frame(s.items.concat(global.KantuHatch?.bounds(s.doc,s.layout,shown) || []), .8); }
  function focus(input) {
    if (!s) return false;
    const ids = new Set((Array.isArray(input) ? input : [input]).map(e => String(e?.id ?? e)));
    const list = s.doc.entities.filter(e => ids.has(e.id) && !e.hidden && drawable(e));
    if (!list.length) return false;
    const first = list[0];
    if (s.isolate && s.isolate !== first.layer) s.isolate = null;
    if (!shown(first.layer)) { notify("目标图层已隐藏，请先在图层面板显示"); return false; }
    s.layout = layoutOf(first); refresh();
    const items = list.map(e => s.byId.get(e.id)).filter(Boolean);
    s.selected = new Set(items.filter(i => editable(i.e.layer)).map(i => i.e.id));
    resetCommand(); frame(items, .6);
    if (!s.selected.size) notify("已定位，目标图层已锁定");
    return true;
  }

  function colors() {
    const style = getComputedStyle(s.root), val = key => style.getPropertyValue(key).trim();
    return {text: val("--text") || "#192640", primary: val("--primary") || "#2054ed", line: val("--line") || "#d6dfef",
      muted: val("--muted") || "#63718a", accent: val("--accent") || "#2054ed", panel: val("--panel") || "#ffffff"};
  }
  function strokePath(ctx, points, close = false) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(X(p), Y(p));
    if (close) ctx.closePath();
    ctx.stroke();
  }
  function paint(item, color) {
    const ctx = s.ctx, {e, path} = item, p = e.points[0], x = X(p), y = Y(p);
    ctx.strokeStyle = ctx.fillStyle = color;
    if (roundEdge(e)) {
      ctx.beginPath();
      const a = e.type === "arc" ? e.start : 0, span = e.type === "arc" ? ccw(a, e.end) : TAU;
      ctx.arc(x, y, e.r * s.scale, -a, -a - span, true); ctx.stroke();
    } else if (e.type === "text") {
      const h = (e.height || 2.5) * s.scale;
      if (h < 1) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-(e.rotation || 0)); ctx.scale(h / 32, h / 32);
      ctx.font = "32px sans-serif"; ctx.textBaseline = "bottom";
      String(e.text || "").split("\n").forEach((line, i) => ctx.fillText(line, 0, i * 40)); ctx.restore();
    } else if (e.type === "point") {
      ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
    } else {
      strokePath(ctx, path);
      if (e.filled) ctx.fill();
      if (e.type === "image") {
        strokePath(ctx, [path[0], path[2]]); strokePath(ctx, [path[1], path[3]]);
        ctx.font = "12px sans-serif"; ctx.fillText("外链图片", x + 4, y - 4);
      }
    }
  }
  function marker(p, color, size = 4) {
    const ctx = s.ctx;
    ctx.fillStyle = color; ctx.fillRect(X(p) - size, Y(p) - size, size * 2, size * 2);
  }
  function created(op, p) {
    const [a, b, c] = p;
    if (op === "point") return [{type: "point", points: [a]}];
    if (op === "line") { positive(dist(a, b), "线长"); return [segment(a, b)]; }
    if (op === "circle") return [{type: "circle", points: [a], r: positive(dist(a, b), "半径")}];
    if (op === "arc") return [arcThrough(a, b, c)];
    if (op === "rect" || op === "box") {
      positive(Math.abs(a[0] - b[0]), "宽度"); positive(Math.abs(a[1] - b[1]), "高度");
      return [{type: "polyline", points: [a, [b[0], a[1]], b, [a[0], b[1]]], closed: true}];
    }
    if (op === "dim") return dimension(a, b, c, 14 / s.scale);
    return [];
  }
  function plotMeasurement(m, theme) {
    const p = m.points, ctx = s.ctx;
    ctx.strokeStyle = ctx.fillStyle = theme.primary; ctx.lineWidth = 2;
    strokePath(ctx, p, m.type === "area" || m.type === "contour");
    if (m.type === "area" || m.type === "contour") { ctx.globalAlpha = .1; ctx.fill(); ctx.globalAlpha = 1; }
    for (const q of p) marker(q, theme.primary, 3);
    const label = m.label + " " + precisionText(m);
    ctx.font = "bold 13px sans-serif";
    const w = ctx.measureText(label).width + 16, last = screen(p[p.length - 1]);
    const x = clamp(last[0] - w / 2, 5, s.w - w - 5), y = clamp(last[1] - 42, 6, s.h - 34);
    ctx.fillStyle = theme.panel; ctx.fillRect(x, y, w, 28); ctx.strokeRect(x, y, w, 28);
    ctx.fillStyle = theme.text; ctx.fillText(label, x + 8, y + 19);
  }
  function preview(theme) {
    const {ctx, op, points, hover} = s, p = hover?.p, guide = p ? [...points, p] : points;
    ctx.strokeStyle = theme.primary; ctx.lineWidth = 1.8; ctx.setLineDash([6, 4]);
    if (guide.length > 1) strokePath(ctx, guide, op === "area");
    if (p && points.length) {
      try {
        let ghost = [];
        if (["rect", "circle", "box"].includes(op) || (points.length === 2 && ["arc", "dim"].includes(op))) ghost = created(op, guide);
        if (["move", "copy", "mirror"].includes(op)) ghost = getSelection().slice(0, 500).map(e => transform(e, op, points[0], p));
        for (const e of ghost) paint(shape(e), theme.primary);
      } catch { /* 点选完成时再提示重合或退化。 */ }
    }
    ctx.setLineDash([]);
    for (const q of points) marker(q, theme.primary);
    if (!p) return;
    const [x, y] = screen(p);
    ctx.strokeStyle = theme.primary; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x + 26, y); ctx.moveTo(x, y - 26); ctx.lineTo(x, y + 26); ctx.stroke();
    if (hover.label) ctx.strokeRect(x - 6, y - 6, 12, 12);
    const length = points.length ? "  L " + fmt(dist(p, points[points.length - 1])) : "";
    const label = (hover.label ? hover.label + "  " : "") + fmt(p[0]) + ", " + fmt(p[1]) + length;
    ctx.font = "12px monospace";
    const width = ctx.measureText(label).width + 14, left = clamp(x - width / 2, 3, s.w - width - 3), top = y > 70 ? y - 65 : y + 28;
    ctx.fillStyle = theme.panel; ctx.fillRect(left, top, width, 24);
    ctx.fillStyle = theme.text; ctx.fillText(label, left + 7, top + 16);
  }
  function redraw() {
    if (!s) return;
    s.frame = 0;
    const {ctx, w, h, scale} = s, theme = colors();
    const [x0, y0] = world([0, h]), [x1, y1] = world([w, 0]);
    ctx.clearRect(0, 0, w, h); ctx.lineCap = "round"; ctx.lineJoin = "round";
    const tick = 10 ** Math.floor(Math.log10(80 / scale));
    const spacing = tick * scale < 18 ? tick * 5 : tick * scale < 36 ? tick * 2 : tick;
    const grid = spacing * scale, ox = X([0, 0]), oy = Y([0, 0]);
    ctx.lineWidth = 1; ctx.strokeStyle = theme.line; ctx.globalAlpha = .58; ctx.beginPath();
    for (let x = ox % grid; x < w; x += grid) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = oy % grid; y < h; y += grid) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke(); ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.muted; ctx.globalAlpha = .4; ctx.beginPath();
    ctx.moveTo(0, oy); ctx.lineTo(w, oy); ctx.moveTo(ox, 0); ctx.lineTo(ox, h); ctx.stroke(); ctx.globalAlpha = 1;
    const view = [x0, y0, x1, y1];
    global.KantuHatch?.paint(ctx, s.doc, s.layout, screen, shown, theme.accent, view);
    for (const item of s.items) {
      if (!overlaps(item.box, view)) continue;
      const e = item.e, layer = layerOf(e), selected = s.selected.has(e.id) || e.id === s.reference?.id;
      const color = e.color || layer?.color;
      const ink = !color || /^(#(?:000(?:000)?|fff(?:fff)?)|white|black)$/i.test(color) ? theme.text : color;
      ctx.globalAlpha = layer?.locked ? .64 : 1; ctx.lineWidth = selected ? 2.7 : 1.45;
      paint(item, selected ? theme.primary : ink);
      if (selected && s.selected.size < 32) {
        if (e.type === "text") strokePath(ctx, item.path);
        for (const p of (item.marks || e.points).slice(0, 36)) marker(p, theme.primary, 2.8);
      }
    }
    ctx.globalAlpha = 1;
    if (s.measurement) plotMeasurement(s.measurement, theme);
    preview(theme);
    const label = $(".kd-scale"); label.textContent = fmt(spacing) + " " + (s.doc.unit || "单位"); label.style.setProperty("--kd-spacing", grid + "px");
    if (s.virtual) label.textContent += " · 鼠标";
  }
  function render() { if (s && !s.frame) s.frame = requestAnimationFrame(redraw); }
  function resize() {
    if (!s) return;
    const {canvas, ctx} = s, dpr = Math.min(2.5, global.devicePixelRatio || 1);
    s.w = Math.max(1, canvas.clientWidth); s.h = Math.max(1, canvas.clientHeight);
    canvas.width = Math.round(s.w * dpr); canvas.height = Math.round(s.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); render();
  }
  function pickObject(p, allowLocked = false, exceptId) {
    let d = 15 / s.scale, best = null, box = [p[0] - d, p[1] - d, p[0] + d, p[1] + d];
    for (const item of s.items) {
      if (!overlaps(item.box, box) || item.e.id === exceptId || (!allowLocked && layerOf(item.e)?.locked)) continue;
      const gap = dist(nearPath(p, item).p, p);
      if (gap <= d) { d = gap; best = item.e; }
    }
    return best;
  }
  function candidate(q) {
    const p = world(q);
    if (byEntity.includes(s.op) || (s.op === "pointLine" && s.points.length) || ["contour", "select", "box"].includes(s.op)) return {p};
    const v = s.snap ? snapPoint(p, s.items, 14 / s.scale, s.points) : {p};
    if (s.ortho && s.points.length && ["line", "polyline", "move", "copy", "mirror", "distance"].includes(s.op)) {
      const a = s.points[s.points.length - 1], [dx, dy] = sub(v.p, a);
      return {p: Math.abs(dx) > Math.abs(dy) ? [v.p[0], a[1]] : [a[0], v.p[1]], label: "正交"};
    }
    return v;
  }
  function local(event) {
    const rect = s.canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }
  function zoomAt(q, factor, anchor = world(q)) {
    s.scale = zoom(s.scale * factor); s.center = add(s.center, sub(anchor, world(q))); render();
  }
  function gestures(canvas) {
    const fingers = new Map();
    const target = q => s.virtual ? [q[0], Math.max(0, q[1] - 52)] : q;
    let start, center, pinch, moved, multiple;
    function pinchState() {
      const [a, b] = [...fingers.values()];
      return {at: world(mid(a, b)), distance: Math.max(1, dist(a, b)), scale: s.scale};
    }
    canvas.addEventListener("pointerdown", ev => {
      if (ev.button !== 0 && ev.button !== 1) return;
      const q = local(ev);
      canvas.setPointerCapture(ev.pointerId); fingers.set(ev.pointerId, q);
      if (fingers.size === 1) {
        start = q; center = s.center; moved = multiple = false;
        if (s.op !== "select" || s.virtual) s.hover = candidate(target(q));
      } else { multiple = true; s.hover = null; pinch = pinchState(); }
      render();
    });
    canvas.addEventListener("pointermove", ev => {
      const q = local(ev);
      if (!fingers.has(ev.pointerId)) {
        if (!fingers.size && ev.pointerType === "mouse" && s.op !== "select") { s.hover = candidate(q); render(); }
        return;
      }
      fingers.set(ev.pointerId, q);
      if (fingers.size >= 2) {
        const [a, b] = [...fingers.values()];
        zoomAt(mid(a, b), pinch.scale / s.scale * Math.max(1, dist(a, b)) / pinch.distance, pinch.at);
      } else if (!multiple) {
        if (dist(q, start) > 5) moved = true;
        if (s.op === "select" && !s.virtual) {
          if (moved) s.center = add(center, [(start[0] - q[0]) / s.scale, (q[1] - start[1]) / s.scale]);
        } else s.hover = candidate(target(q));
        render();
      }
    });
    const end = ev => {
      if (!fingers.delete(ev.pointerId)) return;
      if (fingers.size >= 2) pinch = pinchState();
      s.hover = null; render();
      if (ev.type !== "pointerup" || multiple || (moved && s.op === "select" && !s.virtual)) return;
      act(() => place(candidate(target(local(ev))).p));
    };
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(event, end);
    canvas.addEventListener("pointerleave", () => { if (!fingers.size) { s.hover = null; render(); } });
    canvas.addEventListener("wheel", ev => {
      ev.preventDefault(); zoomAt(local(ev), Math.exp(-clamp(ev.deltaY, -250, 250) * .002));
    }, {passive: false});
    canvas.addEventListener("contextmenu", ev => ev.preventDefault());
  }

  const icons = {
    back: "M15 5l-7 7 7 7", undo: "M9 5L3 11l6 6M3 11h11c5 0 7 3 7 8", redo: "M15 5l6 6-6 6m6-6H10c-5 0-7 3-7 8",
    more: "M5 12h.1M12 12h.1M19 12h.1", fit: "M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M8 8h8v8H8z",
    pick: "M5 3l15 9-7 1 4 7-3 1-4-7-5 5z", draw: "M4 20l1-5L17 3l4 4L9 19zm10-14 4 4",
    edit: "M3 4h5v5H3zM16 15h5v5h-5zM8 6h10v9M3 14l7 7M4 20l6-6",
    measure: "M3 15L15 3l6 6L9 21zM7 11l3 3m0-6 2 2m1-5 3 3",
    layers: "M12 3l10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
    close: "M6 6l12 12M6 18L18 6", snap: "M6 4v10a6 6 0 0012 0V4h-4v10a2 2 0 01-4 0V4zM6 9h4m4 0h4",
    ortho: "M5 4v15h15M5 12h7v7", coord: "M3 12h18M12 3v18M8 8h8v8H8z"
  };
  const esc = v => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${name === "more" ? 4 : 1.8}" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[name]}"/></svg>`;
  function button(id, title, content = esc(title), attrs = "") {
    return `<button type="button" data-kd="${id}" aria-label="${esc(title)}" title="${esc(title)}" ${attrs}>${content}</button>`;
  }
  const toggle = flag => `aria-pressed="${!!flag}"`;
  const primary = `class="kd-primary"`;
  const input = (name, label, value, numeric = true) => `<label><span>${esc(label)}</span><input name="${name}" ${numeric ? `type="number" step="any"` : `type="text" maxlength="1024"`} value="${esc(value)}" autocomplete="off" required></label>`;
  function markup() {
    return `<header class="kd-top">
      ${button("back", "返回", icon("back"))}<div class="kd-file"><strong></strong><small></small></div>
      ${button("undo", "撤销", icon("undo"))}${button("redo", "重做", icon("redo"))}
      ${button("save", "另存 DXF", "另存 DXF", primary)}${button("more", "更多", icon("more"))}
    </header>
    <div class="kd-board">
      <canvas aria-label="二维绘图画布" tabindex="0"></canvas>
      <div class="kd-float">${button("fit", "适合屏幕", icon("fit"))}${button("snap", "捕捉", icon("snap") + "捕捉")}${button("ortho", "正交", icon("ortho") + "正交")}</div>
      <div class="kd-scale"></div><div class="kd-step" aria-live="polite"></div>
    </div>
    <div class="kd-strip"></div>
    <nav class="kd-tabs" aria-label="绘图工具">
      ${Object.entries({pick: "选择", draw: "绘图", edit: "编辑", measure: "测量", layers: "图层"}).map(([k, t]) => button(k, t, icon(k) + t)).join("")}
    </nav>
    <div class="kd-shade" hidden><section class="kd-sheet" role="dialog" aria-modal="true" aria-labelledby="kd-title">
      <div class="kd-sheet-head"><h2 id="kd-title"></h2>${button("dismiss", "关闭面板", icon("close"))}</div>
      <form><div class="kd-content"></div><div class="kd-actions"></div></form>
    </section></div>
    <div class="kd-notice" role="status" hidden></div>`;
  }
  function notify(text) {
    if (!s) return;
    const el = $(".kd-notice"); el.textContent = text; el.hidden = false;
    clearTimeout(s.noticeTimer); s.noticeTimer = setTimeout(() => { el.hidden = true; }, 3000);
  }
  function act(fn) {
    try { fn(); } catch (err) { notify(err.message || "未完成，请重试"); }
  }
  function update() {
    if (!s) return;
    const {op, points, selected, tab} = s, n = selected.size;
    $(".kd-file strong").textContent = (s.revision !== s.saved ? "• " : "") + s.name;
    $(".kd-file small").textContent = (s.layout === "Model" ? "模型" : s.layout) + " / " + s.layer;
    $('[data-kd="undo"]').disabled = !s.undo.length; $('[data-kd="redo"]').disabled = !s.redo.length;
    $('[data-kd="save"]').disabled = !!s.saving;
    for (const key of ["snap", "ortho"]) $(`[data-kd="${key}"]`).setAttribute("aria-pressed", String(s[key]));
    for (const el of s.root.querySelectorAll(".kd-tabs button")) el.setAttribute("aria-pressed", String(el.dataset.kd === tab));
    let buttons, prompt;
    if (op === "select") {
      prompt = s.measurement ? s.measurement.label + " " + precisionText(s.measurement) :
        n ? `已选 ${n} 个 · 再点可多选，点空白取消` : s.items.length ? "点选图元 · 拖动平移 · 双指缩放" :
          s.doc.entities.length ? "当前无可见图元，请检查布局或图层" : "空白图纸 · 从绘图工具开始";
      const strip = s.measurement ? ["annotate", "records", "clear", ...groups[tab].filter(k => k !== "records" && k !== "clear")] : groups[tab];
      buttons = strip.map(k => button(k, tools[k], undefined, k === "select" ? toggle(true) : k === "annotate" ? primary : "")).join("");
    } else {
      const index = s.reference ? 1 : Math.min(points.length, steps[op].length - 1);
      const waiting = changes.includes(op) && !n;
      prompt = tools[op] + " · " + (waiting ? "请点选要编辑的图元" : steps[op][index]);
      buttons = button("cancel", "取消") + (points.length || s.reference ? button("removePoint", "退一步") : "");
      if (!waiting && !byEntity.includes(op)) buttons += button("coord", "坐标", icon("coord") + "坐标");
      if (op === "circle" && points.length) buttons += button("enterRadius", "输入半径");
      if (continuous.includes(op)) {
        if (op === "polyline" && points.length >= 3) buttons += button("closePath", "闭合");
        buttons += button("finish", "完成", "完成", primary);
      }
    }
    $(".kd-step").textContent = prompt;
    const row = $(".kd-strip");
    if (s.buttons !== buttons) { row.innerHTML = buttons; row.scrollLeft = 0; s.buttons = buttons; }
    render();
  }
  function resetCommand(op = "select") {
    s.op = op; s.points = []; s.reference = s.referencePoint = s.hover = s.measurement = null;
    update();
  }
  function sheet(title, content, action, submit = "确定", extra = "") {
    $("#kd-title").textContent = title; $(".kd-content").innerHTML = content;
    $(".kd-actions").innerHTML = extra + (action ? `<button class="kd-primary" type="submit">${esc(submit)}</button>` : "");
    $(".kd-shade").hidden = false; s.submit = action;
    const first = $(".kd-content input");
    if (first) { first.focus(); first.select(); }
    else $('[data-kd="dismiss"]').focus({preventScroll: true});
  }
  function dismiss() {
    $(".kd-shade").hidden = true; s.submit = null;
    $(".kd-content").replaceChildren(); $(".kd-actions").replaceChildren();
    s.canvas.focus({preventScroll: true});
  }
  function enterNumber(op, fn) {
    const value = s.last[op] ?? (op === "rotate" ? 90 : op === "scale" ? 2 : 5);
    sheet(tools[op], input("amount", sizeLabel[op], value), data => {
      const n = Number(data.get("amount"));
      if (op !== "rotate") positive(n, sizeLabel[op]);
      else if (!Number.isFinite(n)) throw Error("请输入有效的角度");
      fn(n); s.last[op] = n;
    });
  }
  function coordinates() {
    const last = s.points[s.points.length - 1];
    const relative = last ? `<label class="kd-check"><input type="checkbox" name="relative">相对上一点的增量</label>` : "";
    sheet(tools[s.op] + " · 输入坐标", `<div class="kd-pair">${input("x", "X", "")}${input("y", "Y", "")}</div>` + relative, data => {
      const p = [Number(data.get("x")), Number(data.get("y"))];
      if (!valid(p)) throw Error("请输入有效的图纸坐标");
      const target = data.has("relative") ? add(last, p) : p;
      place(target);
    }, "落点");
  }
  function properties() {
    const list = getSelection();
    if (!list.length) throw Error("请先点选图元");
    const item = list[0], text = list.length === 1 && item.type === "text";
    const options = [...s.layers.keys()].filter(editable).map(name => `<option ${name === item.layer ? "selected" : ""}>${esc(name)}</option>`).join("");
    const mixed = list.some(e => e.layer !== item.layer);
    const form = `<label>图层<select name="layer">${mixed ? '<option value="" selected>保留原图层</option>' : ""}${options}</select></label>` +
      (text ? input("text", "文字内容", item.text, false) + input("height", "字高", item.height || 2.5) + input("rotation", "角度（度）", fmt((item.rotation || 0) * 180 / Math.PI)) : "") +
      (list.length === 1 && roundEdge(item) ? input("radius", "半径", item.r) : "");
    sheet(`图元属性 · ${list.length} 个`, form, data => {
      const updates = new Map();
      for (const e of list) {
        const next = {...e, layer: data.get("layer") || e.layer};
        if (text) {
          next.text = data.get("text"); next.height = positive(Number(data.get("height")), "字高");
          next.rotation = Number(data.get("rotation")) * Math.PI / 180;
        }
        if (data.has("radius")) next.r = positive(Number(data.get("radius")), "半径");
        updates.set(e.id, next);
      }
      revise(updates);
    }, "应用");
  }
  function layers() {
    const counts = new Map();
    for (const e of s.doc.entities) counts.set(e.layer, (counts.get(e.layer) || 0) + 1);
    const layouts = [...s.layouts].map((l, i) => `<option value="${i}" ${l === s.layout ? "selected" : ""}>${esc(l === "Model" ? "模型空间" : l)}</option>`).join("");
    const items = s.doc.layers.map((l, index) => {
      const name = l.name, isolated = s.isolate === name, visible = shown(name);
      const btn = (key, title, content, attrs = "") => button(key, title + " " + name, content, `data-index="${index}" ${attrs}`);
      return `<div class="kd-layer">
        ${btn("layer", "设为当前层", `<b>${esc(name)}</b><small>${counts.get(name) || 0} 个</small>`, toggle(s.layer === name))}
        ${btn("visible", visible ? "隐藏图层" : "显示图层", visible ? "显示" : "隐藏", toggle(visible))}
        ${btn("lock", l.locked ? "解锁" : "锁定", l.locked ? "已锁" : "锁定", toggle(l.locked))}
        ${btn("isolate", isolated ? "退出隔离" : "隔离", isolated ? "恢复" : "隔离", toggle(isolated))}
        ${btn("drop", "删除图层", "删除", (name === "0" || counts.get(name)) ? "disabled" : "")}
      </div>`;
    }).join("");
    sheet("图层与布局", `<label>布局<select data-layout>${layouts}</select></label>
      <p>点名称设为当前层。仅可删除空图层，默认层 0 保留。</p>${items}`, null, "",
      button("previousLayer", "上一图层", "上一图层", s.previous && editable(s.previous) && s.layers.has(s.previous) ? "" : "disabled") +
      button("objectLayer", "选中图元所在层设为当前层", "取对象层", s.selected.size ? "" : "disabled") + button("newLayer", "新建图层", "新建图层", primary));
  }
  function layerAction(key, i) {
    const list = s.doc.layers.slice(), l = list[i];
    if (key === "isolate") {
      s.isolate = s.isolate === l.name ? null : l.name; refresh(); resetCommand();
    } else if (key === "layer") {
      if (!editable(l.name)) throw Error("请先显示并解锁该图层");
      if (s.layer !== l.name) s.previous = s.layer;
      s.layer = l.name; update(); dismiss(); return;
    } else {
      if (key === "drop") {
        if (l.name === "0" || s.doc.entities.some(e => e.layer === l.name)) throw Error("仅能删除非默认空图层");
        list.splice(i, 1);
      } else if (key === "visible") list[i] = {...l, visible: !shown(l.name)};
      else if (key === "lock") list[i] = {...l, locked: !l.locked};
      commit({layers: list, isolate: key === "visible" ? null : s.isolate});
    }
    const el = $(".kd-content"), top = el.scrollTop; layers(); el.scrollTop = top;
  }
  function newLayer() {
    sheet("新建图层", input("name", "图层名", "", false) + `<label>图层颜色<input type="color" name="color" value="#2054ed"></label>`, data => {
      const name = data.get("name").trim();
      if (!name || name.length > 255 || /[<>/\\":;?*|=,`\x00-\x1f]/.test(name)) throw Error("请输入有效的 DXF 图层名");
      if ([...s.layers.keys()].some(n => n.toLowerCase() === name.toLowerCase())) throw Error("图层名已存在");
      commit({layers: [...s.doc.layers, {...emptyLayer(name), color: data.get("color")}], layer: name, isolate: null});
    }, "新建并设为当前层");
  }

  function measurementSettings() {
    const options = Array.from({length: 9}, (_, i) => `<option value="${i}" ${s.precision === i ? "selected" : ""}>${i} 位</option>`).join("");
    sheet("比例与精度", input("ratio", "1 图纸单位对应的实际长度", s.ratio) +
      `<label>显示小数位<select name="precision">${options}</select></label><p>仅影响新测量和标注。面积按比例的平方计算。</p>`, data => {
      s.ratio = positive(Number(data.get("ratio")), "比例"); s.precision = Number(data.get("precision"));
      notify("新测量比例 1 ∶ " + fmt(s.ratio) + "，保留 " + s.precision + " 位小数");
    }, "应用");
  }
  function record(type, p, raw = measure(type, p), height) {
    const {ratio, precision, layout} = s, angle = type === "angle", area = type === "area" || type === "contour", side = type === "sideArea";
    const unit = angle ? "°" : (s.doc.unit || "单位") + (area || side ? "²" : "");
    const value = angle ? raw : raw * ratio * (area ? ratio : side ? height : 1);
    if (!Number.isFinite(value)) throw Error("数值超出测量范围，请检查比例");
    const m = {type, label: tools[type], points: p, layout, ratio, precision, value, drawingValue: raw, unit};
    if (side) m.height = height;
    s.records.push(m); resetCommand(); s.measurement = m; update();
  }
  function records() {
    const list = s.records.map((m, i) => button("recall", m.label + " " + precisionText(m),
      `<b>${i + 1} · ${m.label}　${esc(precisionText(m))}</b><small>${esc(m.layout === "Model" ? "模型" : m.layout)} · 1 ∶ ${fmt(m.ratio)}${m.height ? " · 高 " + fmt(m.height) : ""}</small>`,
      `class="kd-record" data-record="${i}"`)).reverse();
    sheet("测量记录", list.join("") || "<p>还没有记录。完成测量后可在此查看和定位。</p>", null, "", button("settings", "比例与精度"));
  }
  function recall(i) {
    const m = s.records[i];
    if (!setView({layout: m.layout})) throw Error("当前图纸没有该记录对应的布局");
    dismiss(); resetCommand(); s.measurement = m; s.tab = "measure";
    frame([{box: bounds(m.points)}], .57); update();
  }
  function annotate() {
    const m = s.measurement;
    if (!m) throw Error("请先完成测量或打开记录");
    const [a, b] = m.points, h = 15 / s.scale, measurementId = fresh();
    let parts;
    if (["distance", "fixed", "pointLine"].includes(m.type)) {
      parts = dimension(a, b, add(b, mul(left(unit(sub(b, a))), 2 * h)), h);
      parts.find(e => e.type === "text").text = precisionText(m);
    } else {
      const p = m.points[m.points.length - 1], q = add(p, [1.5 * h, h]);
      parts = [segment(p, q), {type: "text", text: m.label + " " + precisionText(m), points: [q], height: h}];
    }
    addEntities(parts.map(e => ({...e, measurementId})));
  }
  function finish(closed) {
    const {points: p, op} = s;
    if (p.length < 2) throw Error("请再选一个点");
    if (op === "polyline") {
      if (closed && p.length < 3) throw Error("闭合需要至少三个顶点");
      addEntities([{type: op, points: p, closed}]);
    } else if (op === "area") record(op, p);
    else {
      const length = p.slice(1).reduce((v, q, i) => v + dist(q, p[i]), 0);
      if (op === "length") record(op, p, length);
      else sheet("立面面积", `<p>实际长度 ${fmt(length * s.ratio)} ${esc(s.doc.unit)}，输入实际高度计算侧面积。</p>` + input("height", "实际高度", ""),
        data => record(op, p, length, positive(Number(data.get("height")), "高度")), "计算");
    }
  }
  function objectStep(p) {
    const {op, reference: first, referencePoint} = s;
    if (op === "offset" && first) {
      enterNumber(op, n => {
        const copy = offset(first, n, p); delete copy.block; delete copy.blockId; delete copy.measurementId;
        addEntities([copy]);
      }); return;
    }
    const measuring = ["radius", "diameter", "arcLength"].includes(op);
    const cutting = op === "trim" || op === "extend";
    const e = pickObject(p, measuring || (!first && cutting), first?.id);
    if (!e) throw Error("未选中，请靠近目标图元或检查图层锁定状态");
    if (measuring) {
      if (!roundEdge(e)) throw Error("请点选圆或圆弧");
      const c = e.points[0], q = nearPath(p, shape(e)).p;
      if (op === "arcLength") {
        const t = e.start || 0, span = e.type === "arc" ? ccw(t, e.end) : TAU;
        record(op, Array.from({length: 81}, (_, i) => at(e, t + i * span / 80)), span * e.r);
      } else record(op, [op === "radius" ? c : sub(mul(c, 2), q), q]);
      return;
    }
    if (!first) {
      if (cutting || op === "offset") edges(e);
      else if (e.type !== "line") throw Error("请选择直线");
      s.reference = e; s.referencePoint = p; update(); return;
    }
    if (cutting) {
      const [kept, ...extra] = cut(e, first, p, op === "extend");
      revise(new Map([[e.id, kept]]), extra);
    } else {
      if (e.type !== "line") throw Error("请选择第二条直线");
      enterNumber(op, n => {
        const [a, b, join] = corner(first, e, referencePoint, p, n, op === "fillet");
        revise(new Map([[a.id, a], [b.id, b]]), [join]);
      });
    }
  }
  function selectAt(p) {
    const e = pickObject(p);
    if (!e) {
      s.selected.clear();
      if (pickObject(p, true)) notify("该图层已锁定，可在图层面板解锁");
    } else {
      const remove = s.selected.has(e.id);
      for (const item of e.measurementId ? s.items : [s.byId.get(e.id)]) {
        if (item.e.measurementId !== e.measurementId || !editable(item.e.layer)) continue;
        if (remove) s.selected.delete(item.e.id); else s.selected.add(item.e.id);
      }
    }
    s.measurement = null; update();
  }
  function place(p) {
    const {op, points} = s;
    if (op === "select" || (changes.includes(op) && !s.selected.size)) { selectAt(p); return; }
    if (op === "contour") {
      const e = pickObject(p, true);
      if (e?.type === "circle") {
        record(op, Array.from({length: 81}, (_, i) => at(e, TAU * i / 80)), Math.PI * e.r * e.r);
      } else if (e?.type === "polyline" && (e.closed || dist(e.points[0], e.points[e.points.length - 1]) < EPS)) {
        const path = outline(e).slice(0, -1);
        record(op, path, measure("area", path));
      } else throw Error("请点选圆或闭合多段线");
      return;
    }
    if (op === "pointLine" && points.length) {
      const e = pickObject(p, true);
      if (!e || !["line", "polyline"].includes(e.type)) throw Error("请点选直线或多段线的一条边");
      const path = outline(e), i = nearPath(p, shape(e)).i;
      const foot = project(points[0], path[i], path[i + 1], false);
      record(op, [points[0], foot], dist(points[0], foot)); return;
    }
    if (op === "fixed" && points.length) {
      const dir = unit(sub(p, points[0]));
      sheet("定距", input("length", "实际长度", ""), data => {
        const n = positive(Number(data.get("length")), "长度") / s.ratio;
        record(op, [points[0], add(points[0], mul(dir, n))], n);
      }, "定位"); return;
    }
    if (byEntity.includes(op)) { objectStep(p); return; }
    if (op === "text") {
      sheet("添加文字", input("text", "文字内容", "", false) + input("height", "字高", fmt(16 / s.scale)) + input("rotation", "角度（度）", 0), data => {
        const text = data.get("text").trim();
        if (!text) throw Error("请输入文字内容");
        addEntities([{type: "text", points: [p], text, height: positive(Number(data.get("height")), "字高"), rotation: Number(data.get("rotation")) * Math.PI / 180}]);
      }, "添加"); return;
    }
    if (op === "rotate" || op === "scale") {
      enterNumber(op, n => applyTransform(op, p, op === "rotate" ? n * Math.PI / 180 : n)); return;
    }
    if (points.length >= 3 && (op === "area" || op === "polyline") && dist(p, points[0]) < EPS) { finish(true); return; }
    if (points.length && dist(points[points.length - 1], p) < EPS && op !== "dim") throw Error("与上一点重合，请重选");
    if (op === "dim" && points.length === 1 && dist(points[0], p) < EPS) throw Error("尺寸两端不能重合");
    if (continuous.includes(op) || points.length + 1 < steps[op].length) { points.push(p); update(); return; }
    const all = [...points, p];
    if (op === "box") {
      const b = bounds(all);
      s.selected = new Set(s.items.filter(({box: q, e}) => editable(e.layer) && q[0] >= b[0] && q[1] >= b[1] && q[2] <= b[2] && q[3] <= b[3]).map(i => i.e.id));
      resetCommand(); return;
    }
    if (changes.includes(op)) { applyTransform(op, points[0], p); return; }
    if (op === "distance" || op === "angle") { record(op, all); return; }
    const list = created(op, all);
    if (op === "dim") {
      const id = fresh();
      for (const e of list) {
        e.measurementId = id;
        if (e.type === "text") e.text = (dist(points[0], points[1]) * s.ratio).toFixed(s.precision);
      }
    }
    addEntities(list);
  }
  function choose(key) {
    if (key === "all") {
      s.selected = new Set(s.items.filter(i => editable(i.e.layer)).map(i => i.e.id)); resetCommand();
    } else if (key === "clear") { s.selected.clear(); resetCommand(); }
    else if (key === "props") properties();
    else if (key === "delete") {
      if (!s.selected.size) throw Error("请先选择要删除的图元");
      revise(new Map([...s.selected].map(id => [id, null])));
    } else if (key === "virtual") {
      s.virtual = !s.virtual; update(); notify(s.virtual ? "十字在指尖上方，拖动对准后松手落点，双指平移缩放" : "已恢复直接点选");
    } else if (key === "shortcuts") configureKeys();
    else if (key === "records") records();
    else if (key === "settings") measurementSettings();
    else if (key === "annotate") annotate();
    else {
      if (groups.draw.includes(key)) currentLayer();
      if (!changes.includes(key) && key !== "select") s.selected.clear();
      resetCommand(key);
    }
  }

  async function save(andClose = false) {
    const host = s, revision = s.revision;
    if (s.saving) return;
    try {
      if (!global.KantuFiles?.save || !global.KantuDxf?.write) throw Error("当前环境未提供 DXF 另存接口");
      const name = s.name.replace(/\.[^.]*$/, "") + ".dxf";
      host.saving = true; update();
      const ok = await global.KantuFiles.save(name, global.KantuDxf.write(host.doc));
      if (s !== host || ok === false || ok === null) return;
      s.saved = revision;
      if (andClose && s.revision === revision) close();
      else notify("已另存 " + name);
    } catch (err) {
      if (s === host) notify(err.message || "另存失败，请重试");
    } finally {
      host.saving = false; if (s === host) update();
    }
  }
  function back() {
    if (!s) return false;
    if (!$(".kd-shade").hidden) dismiss();
    else if (s.op !== "select" || s.measurement) resetCommand();
    else if (s.revision !== s.saved) {
      sheet("有未保存的修改", "<p>另存为 DXF 后退出，或关闭面板继续编辑。</p>", () => save(true), "另存并退出", button("discard", "放弃修改"));
    } else close();
    return true;
  }
  function command(el) {
    const key = el.dataset.kd;
    if (key in groups) { s.tab = key; resetCommand(); }
    else if (key in tools) choose(key);
    else if (key === "back") back();
    else if (key === "dismiss") dismiss();
    else if (key === "discard") close();
    else if (key === "save") save();
    else if (key === "more") {
      if (!global.KantuStudio?.more2d) throw Error("未加载扩展工具");
      global.KantuStudio.more2d();
    } else if (key === "undo" || key === "redo") history(key === "undo");
    else if (key === "layers") layers();
    else if (key === "newLayer") newLayer();
    else if (key === "previousLayer" || key === "objectLayer") {
      const name = key === "previousLayer" ? s.previous : getSelection()[0]?.layer;
      if (!s.layers.has(name) || !editable(name)) throw Error("该层不可用，请检查显示与锁定状态");
      layerAction("layer", s.doc.layers.findIndex(l => l.name === name));
    } else if (el.dataset.index != null) layerAction(key, Number(el.dataset.index));
    else if (key === "recall") recall(Number(el.dataset.record));
    else if (key === "coord") coordinates();
    else if (key === "enterRadius") enterNumber("circle", r => addEntities([{type: "circle", points: [s.points[0]], r}]));
    else if (key === "finish" || key === "closePath") finish(key === "closePath");
    else if (key === "cancel") resetCommand();
    else if (key === "removePoint") { s.points.pop(); s.reference = s.referencePoint = s.hover = null; update(); }
    else if (key === "snap" || key === "ortho") { s[key] = !s[key]; update(); }
    else if (key === "fit") fit();
  }
  let bindings = {l: "line", c: "circle", p: "polyline", m: "move", d: "distance"};
  const keyStore = "kantu.drawing.keys.v1";
  try {
    const saved = global.document && JSON.parse(global.localStorage?.getItem(keyStore) || "null");
    if (saved && typeof saved === "object") bindings = saved;
  } catch { /* 某些离线页面没有本地存储。 */ }
  function configureKeys() {
    const names = ["line", "rect", "circle", "arc", "polyline", "text", "dim", "move", "copy", "mirror", "rotate", "scale", "trim", "extend", "distance", "area", "virtual"];
    const fields = names.map(op => {
      const key = Object.keys(bindings).find(k => bindings[k] === op);
      return `<label>${tools[op]}<input name="${op}" maxlength="1" value="${esc(key)}"></label>`;
    });
    sheet("自定义快捷键", `<p>按单个字母或数字启动工具。留空即可取消。</p><div class="kd-pair">${fields.join("")}</div>`, data => {
      const next = {};
      for (const [op, value] of data) {
        if (!value) continue;
        const key = value.toLowerCase();
        if (!/^[a-z0-9]$/.test(key) || next[key]) throw Error("请使用互不重复的字母或数字");
        next[key] = op;
      }
      bindings = next;
      try { global.localStorage.setItem(keyStore, JSON.stringify(next)); }
      catch { notify("当前环境仅在本次会话中保留快捷键"); }
    }, "应用");
  }
  function keyboard(ev) {
    if (!s || document.querySelector("dialog[open]")) return;
    if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); back(); return; }
    if (!$(".kd-shade").hidden) return;
    const ctrl = ev.metaKey || ev.ctrlKey, key = ev.key.toLowerCase();
    if (!ctrl && !ev.altKey && !ev.repeat && !ev.isComposing && Object.hasOwn(bindings, key) && Object.hasOwn(tools, bindings[key])) {
      act(() => choose(bindings[key]));
    } else if (ctrl && key === "s") save();
    else if (ctrl && (key === "z" || key === "y")) history(key === "z" && !ev.shiftKey);
    else if (ctrl && key === "a") choose("all");
    else if (key === "delete") act(() => choose("delete"));
    else return;
    ev.preventDefault(); ev.stopPropagation();
  }
  function close() {
    if (!s) return false;
    cancelAnimationFrame(s.frame); clearTimeout(s.noticeTimer);
    s.observer?.disconnect(); s.themeObserver?.disconnect();
    global.removeEventListener("resize", resize); document.removeEventListener("keydown", keyboard, true);
    const prev = s.previousFocus; s.root.remove(); s = null;
    prev?.focus?.({preventScroll: true}); return true;
  }
  function open(doc, name = "未命名.dxf") {
    const model = prepare(doc);
    if (s) close();
    const root = document.createElement("section");
    root.className = "kd-editor"; root.setAttribute("data-kantu-surface", "drawing");
    root.setAttribute("aria-label", "二维绘图编辑器"); root.innerHTML = markup();
    const canvas = root.querySelector("canvas"), first = model.entities.find(drawable);
    const layout = first && !model.entities.some(e => layoutOf(e) === "Model" && drawable(e)) ? layoutOf(first) : "Model";
    s = {root, canvas, ctx: canvas.getContext("2d"), doc: model, name: String(name || "未命名.dxf"),
      layer: "0", layout, isolate: null, previousFocus: document.activeElement, cache: new WeakMap(),
      selected: new Set(), op: "select", tab: "draw", points: [], snap: true, ortho: false,
      center: [0, 0], scale: 1, serial: 0, revision: 0, saved: 0, undo: [], redo: [], frame: 0,
      records: [], ratio: 1, precision: 2, last: {}};
    document.body.append(root); refresh(); update(); resize(); fit(); gestures(canvas);
    root.addEventListener("click", ev => {
      const el = ev.target.closest("button[data-kd]");
      if (el) act(() => command(el));
    });
    root.addEventListener("pointerdown", ev => {
      if (ev.target === $(".kd-shade")) dismiss();
    });
    root.addEventListener("change", ev => {
      if (ev.target.hasAttribute("data-layout")) setView({layout: [...s.layouts][Number(ev.target.value)]});
    });
    root.addEventListener("submit", ev => {
      ev.preventDefault();
      const action = s.submit;
      if (action) act(() => {
        action(new FormData(ev.target));
        if (s && s.submit === action) dismiss();
      });
    });
    if (global.ResizeObserver) { s.observer = new ResizeObserver(resize); s.observer.observe(canvas); }
    if (global.MutationObserver) {
      s.themeObserver = new MutationObserver(render);
      for (const target of [document.documentElement, document.body]) s.themeObserver.observe(target, {attributes: true});
    }
    global.addEventListener("resize", resize); document.addEventListener("keydown", keyboard, true);
    canvas.focus({preventScroll: true});
    if (model.warnings?.length) notify(String(model.warnings[0]));
    return model;
  }
  function measurementOptions(options) {
    if (!s) throw Error("请先打开二维图纸");
    if (options !== undefined) {
      const {ratio, precision} = options;
      if (!Number.isFinite(ratio) || ratio<=0 || ratio>1e12 || !Number.isInteger(precision) || precision<0 || precision>8) throw Error("测量比例或精度不合法");
      s.ratio=ratio; s.precision=precision;
    }
    return {ratio:s.ratio, precision:s.precision, unit:s.doc.unit || ""};
  }
  global.KantuDrawing = {open, back, close, measurementOptions, getDocument, getSelection, replaceDocument, addEntities, fit, focus, getView, setView, getMeasurements};
  // 非浏览器环境可独立验证计算，不创建 DOM。
  if (!global.document) global.KantuDrawing.geometry = {
    arcThrough, at, ccw, inSweep, shape, nearPath, snapPoint, intersections, transform, offset, cut, corner, measure, dimension, created
  };
})(window);
