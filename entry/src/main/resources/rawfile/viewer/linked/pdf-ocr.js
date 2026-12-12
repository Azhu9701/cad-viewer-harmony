// Offline engineering-print reader. Reads the rendered page, never the PDF or its text layer.
(() => {
  'use strict';
  const radians = Math.PI / 180;
  const median = values => values.sort((a, b) => a - b)[values.length >> 1];
  const glyphs = {
    '0': 'M5 0 C-2 0 -2 20 5 20 S12 0 5 0Z',
    '1': 'M0 3L3 0V20',
    '2': 'M0 5C0 -3 10 -2 10 5C10 11 0 13 0 20H10',
    '3': 'M0 0H10L4 8C12 6 12 20 5 20Q0 20 0 16',
    '4': 'M8 20V0L0 14H11',
    '5': 'M10 0H1L0 9C10 2 14 20 5 20Q1 20 0 16',
    '6': 'M10 4C9 -3 0 -2 0 10C0 25 11 21 10 14C10 7 2 7 0 12',
    '7': 'M0 4V0H10Q3 11 3 20',
    '8': 'M5 9C-2 9 -1 0 5 0S12 9 5 9C-2 9 -2 20 5 20S12 9 5 9',
    '9': 'M0 16C1 23 10 22 10 10C10 -5 -1 -1 0 6C0 13 8 13 10 8',
    '+': 'M0 10H16M8 0V20', '×': 'M0 0L10 20M0 20L10 0',
    'R': 'M0 20V0H6C12 0 12 9 6 9H0M5 9C11 9 8 18 11 20',
    'M': 'M0 20V0L6 20L12 0V20',
    '⌀': 'M8 3A7 7 0 1 1 7.99 3M3 20L13 0',
    '↧': 'M0 0H20M10 0V20M1 9L10 20L19 9',
  };

  // Mark visited ink in the same mask that will be used for leader tracing.
  function components(mask, width) {
    const offsets = [-width-1, -width, -width+1, -1, 1, width-1, width, width+1];
    const pieces = [], stack = [];
    for (let i = width; i < mask.length - width; i++) {
      if (mask[i] !== 1) continue;
      const ink = [];
      stack.push(i); mask[i] = 2;
      let x0 = width, y0 = mask.length, x1 = 0, y1 = 0;
      while (stack.length) {
        const pixel = stack.pop();
        if (ink.length <= 2400) {
          const x = pixel % width, y = (pixel / width) | 0;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x);
          y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          ink.push(pixel);
        }
        for (const delta of offsets) {
          const next = pixel + delta;
          if (mask[next] === 1) { stack.push(next); mask[next] = 2; }
        }
      }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, size = Math.max(w, h);
      if (ink.length > 2400 || size > 100 || ink.length < 2) continue;
      if (pieces.length >= 18000) throw Error('图纸噪点过多');
      pieces.push({ id: pieces.length, x: (x0 + x1) / 2, y: (y0 + y1) / 2, size, w, h, ink });
    }
    return pieces;
  }

  // Normalize isolated strokes before comparing shapes. A small blur tolerates antialiasing.
  function descriptor(piece, width, c = 1, s = 0) {
    const pixels = [], features = new Float32Array(12 * 18);
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const i of piece.ink) {
      const x = i % width, y = (i / width) | 0, u = x*c + y*s, v = y*c - x*s;
      left = Math.min(left, u); top = Math.min(top, v);
      right = Math.max(right, u); bottom = Math.max(bottom, v);
      pixels.push(u, v);
    }
    for (let i = 0; i < pixels.length; i += 2) {
      const x = 1 + (pixels[i] - left) * 9 / Math.max(1, right - left);
      const y = 1 + (pixels[i+1] - top) * 15 / Math.max(1, bottom - top);
      for (let a = Math.floor(x)-1; a <= Math.min(11, Math.ceil(x)+1); a++) {
        for (let b = Math.floor(y)-1; b <= Math.min(17, Math.ceil(y)+1); b++) {
          const j = b*12+a;
          features[j] = Math.max(features[j], 1 - ((x-a)**2 + (y-b)**2)/4.5);
        }
      }
    }
    let norm = 0;
    for (const n of features) norm += n*n;
    norm = Math.sqrt(norm);
    for (let i = 0; i < features.length; i++) features[i] /= norm;
    return { features, ratio: (right-left+1)/(bottom-top+1) };
  }

  let templates;
  function alphabet() {
    if (templates) return templates;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const shapes = [];
    for (const [char, path] of Object.entries(glyphs)) {
      for (const font of ['', '36px sans-serif', '36px serif']) {
        ctx.clearRect(0, 0, 48, 48);
        if (font) { ctx.font = font; ctx.fillText(char, 3, 37); }
        else {
          ctx.save(); ctx.translate(3, 3); ctx.scale(2, 2); ctx.lineWidth = 1.4;
          ctx.stroke(new Path2D(path)); ctx.restore();
        }
        const rgba = ctx.getImageData(0, 0, 48, 48).data, ink = [];
        for (let i = 0; i < 48*48; i++) if (rgba[i*4+3] > 70) ink.push(i);
        if (ink.length) shapes.push({ char, ...descriptor({ ink }, 48) });
      }
    }
    return templates = shapes;
  }

  // A solid 8 has two enclosed counters. A 6 or 9 has one, even when the text is rotated.
  function twoCounters(piece, width) {
    if (piece.twoCounters !== undefined) return piece.twoCounters;
    const w = piece.w + 2, h = piece.h + 2, raster = new Uint8Array(w*h);
    const left = piece.x - (piece.w-1)/2, top = piece.y - (piece.h-1)/2;
    for (const p of piece.ink) raster[(((p/width)|0)-top+1)*w + p%width-left+1] = 1;
    const queue = [];
    let holes = 0;
    for (let start = 0; start < raster.length; start++) {
      if (raster[start]) continue;
      raster[start] = 1; queue.push(start);
      let area = 0;
      while (queue.length) {
        const pos = queue.pop(); area++;
        for (const n of [pos-w, pos-1, pos+1, pos+w]) {
          if (raster[n] === 0) { raster[n] = 1; queue.push(n); }
        }
      }
      // Ignore the exterior and tiny pinholes due to uneven ink.
      if (start && area >= Math.max(3, .025*piece.ink.length)) holes++;
    }
    piece.twoCounters = holes === 2;
    return piece.twoCounters;
  }

  function identify(piece, width, c, s) {
    const { features, ratio } = descriptor(piece, width, c, s);
    if (ratio > 2.65) return { char: '−', score: 1 };
    if (ratio <= .27) return { char: '1', score: .77 };
    let score = 0, eight = 0, char = '?';
    for (const model of alphabet()) {
      if (ratio < 0.30 && model.char !== '1' || ratio > 1.55) continue;
      let value = 0;
      for (let i = 0; i < features.length; i++) value += model.features[i]*features[i];
      value -= .07*Math.abs(Math.log(ratio/model.ratio));
      if (model.char === '8') eight = Math.max(eight, value);
      if (value > score) { score = value; char = model.char; }
    }
    if ((char === '6' || char === '9') && twoCounters(piece, width)) {
      if (score - eight > .09) return { char: '?', score: 0 };
      return { char: '8', score: eight };
    }
    // An R has an open bottom, unlike an 8, including on thin oblique lettering.
    if (char === '8' && Math.min(features[16*12+4], features[16*12+5]) < .022) char = 'R';
    return { char: score < .69 ? '?' : char, score };
  }

  // Build local rows in page coordinates, including vertical and oblique callouts. Do not rotate the page.
  function rows(pieces) {
    const letters = pieces.filter(p => p.size >= 10 && p.ink.length >= p.size && p.ink.length < .78*p.w*p.h);
    if (letters.length > 3200) throw Error('标注过密');
    const found = new Map();
    for (const p of letters) {
      const h = p.size;
      const nearby = letters.filter(q => q.size >= .60*h && q.size <= 1.55*h &&
        Math.abs(p.x-q.x) < 14*h && Math.abs(p.y-q.y) < 14*h);
      if (nearby.length > 170) continue;
      const angles = new Set([0, -90]);
      for (const q of nearby) {
        const dx = q.x-p.x, dy = q.y-p.y, distance = Math.hypot(dx, dy);
        if (distance < .9*h || distance > 4.2*h) continue;
        const angle = Math.round(Math.atan2(dy, dx)/radians);
        if (angle > -87 && angle < 87 && Math.abs(angle) > 3) angles.add(angle);
      }
      for (const angle of angles) {
        const c = Math.cos(angle*radians), s = Math.sin(angle*radians);
        const along = q => (q.x-p.x)*c + (q.y-p.y)*s;
        const row = nearby.filter(q => Math.abs((q.y-p.y)*c - (q.x-p.x)*s) < .24*h)
          .sort((a,b) => along(a)-along(b));
        let start = row.indexOf(p), end = start;
        while (start > 0 && along(row[start])-along(row[start-1]) < 1.85*h) start--;
        while (end < row.length-1 && along(row[end+1])-along(row[end]) < 1.85*h) end++;
        if (end-start < (angle === 0 || angle === -90 ? 1 : 2) || end-start > 23) continue;
        const group = row.slice(start, end+1);
        const key = group.map(q => q.id).join(',');
        if (found.has(key)) continue;
        const first = group[0], last = group.at(-1);
        const theta = Math.atan2(last.y-first.y, last.x-first.x);
        if (Math.abs(angle - theta/radians) > 8) continue;
        found.set(key, { group, h: median(group.map(q => q.size)),
          x: (first.x+last.x)/2, y: (first.y+last.y)/2,
          a: angle === 0 || angle === -90 ? angle*radians : theta });
        if (found.size > 2600) throw Error('图形过于复杂');
      }
    }
    return found.values();
  }

  function findRule(row, ink) {
    const { group, x, y, h, a } = row;
    const half = Math.hypot(group[0].x-x, group[0].y-y) + .18*h;
    let best = null;
    // Locate the rule, then follow it beyond the text in both directions.
    for (const adjust of [0, -1, 1, -2.5, 2.5]) {
      const angle = a + adjust*radians, c = Math.cos(angle), s = Math.sin(angle);
      for (let d = Math.round(.51*h); d <= 1.13*h; d++) {
        let hits = 0;
        for (let i = 0; i <= 20; i++) {
          const u = (i/10 - 1)*half;
          if (ink(x+u*c-d*s, y+u*s+d*c)) hits++;
        }
        if (hits >= 16 && (!best || hits > best.hits)) best = { c, s, d, hits, half };
        if (hits === 21) return best;
      }
    }
    return best;
  }

  function readRow(row, rule, pieces, width) {
    const { x, y, h, group, a } = row;
    const c = rule?.c ?? Math.cos(a), s = rule?.s ?? Math.sin(a);
    const along = p => (p.x-x)*c + (p.y-y)*s;
    const across = p => (p.y-y)*c - (p.x-x)*s;
    const left = along(group[0]) - .58*h, right = along(group.at(-1)) + 2.6*h;
    const near = pieces.filter(p => p.size <= 1.65*h && along(p) >= left && along(p) <= right &&
      across(p) >= -2.15*h && across(p) < .68*h);
    const readLine = (text, level) => {
      const min = along(text[0]), max = along(text.at(-1));
      const tokens = text.map(p => ({ ...identify(p, width, c, s), p, u: along(p) }));
      for (const p of near) {
        const u = along(p), v = across(p)-level;
        if (text.includes(p) || u < min-.9*h || u > max) continue;
        // A narrow printed 1 can become a solid component after rasterization.
        // Only restore it inside a run, aligned with a digit at the same cap height.
        if (p.size >= .85*h) {
          if (u <= min || p.size > 1.18*h || Math.abs(v) > .16*h) continue;
          const next = tokens.findIndex(t => t.u > u);
          if (next < 1) continue;
          const prev = tokens[next-1], following = tokens[next];
          const gap = Math.min(u-prev.u, following.u-u);
          if (gap < .3*h) continue;
          const ratio = descriptor(p, width, c, s).ratio;
          const one = ratio >= .065 && ratio <= .24 && /[0-9]/.test(following.char) &&
            u-prev.u <= 1.05*h && following.u-u <= .78*h && p.ink.length >= p.size;
          tokens.splice(next, 0, { p, u, char: one ? '1' : '?', score: one ? .77 : 0 });
          continue;
        }
        if (p.size <= .27*h && v > .25*h && v < .64*h && u > min) {
          tokens.push({ p, u, char: '.', score: 1 });
        } else if (Math.abs(v) < .23*h && p.size > .32*h && identify(p, width, c, s).char === '−') {
          tokens.push({ p, u, char: '−', score: 1 });
        }
      }
      return tokens.sort((a,b) => a.u-b.u);
    };
    const base = readLine(group, 0);
    for (const t of base) {
      if (t.char === '+' && near.some(p => p.size > .35*h && p.size < 1.1*h &&
          Math.abs(along(p)-t.u) < .12*h && across(p) > .28*h && across(p) < .69*h &&
          identify(p, width, c, s).char === '−')) t.char = '±';
    }
    const others = near.filter(p => across(p) < -.86*h && p.size >= .5*h).sort((a,b) => along(a)-along(b));
    const upper = others.length ? readLine(others, median(others.map(across))) : [];
    return { base, upper };
  }

  function dimension({ base, upper }) {
    const text = tokens => tokens.map(t => t.char).join('');
    // Broken strokes can masquerade as two tightly packed digits (for example a split M).
    for (const tokens of [base, upper]) {
      for (let i = 1; i < tokens.length; i++) {
        const a = tokens[i-1], b = tokens[i];
        if (/^[0-9]{2}$/.test(a.char+b.char) && Math.min(a.score,b.score) < .82 &&
            b.u-a.u < .47*Math.min(a.p.size,b.p.size)) return;
      }
    }
    const raw = text(base), high = text(upper);
    let value = raw.split('↧')[0], depth = raw.slice(value.length);
    if (depth && !/^↧[0-9]{1,3}(?:[.][0-9]+)?$/.test(depth)) return;
    if (high) {
      if (!/^(?:[+−][0-9]+(?:[.][0-9]+)?|0)$/.test(high)) return;
      let start = base.findIndex(t => t.char === '+' || t.char === '−');
      if (start < 0) start = base.findIndex(t => t.u >= upper[0].u-.35*rowSize(base));
      if (start <= 0) return;
      const low = value.slice(start);
      if (!/^(?:[+−][0-9]+(?:[.][0-9]+)?|0)$/.test(low)) return;
      value = value.slice(0, start) + ' ' + high + '/' + low;
    }
    if (!/^(?:[1-9][0-9]?×)?[R⌀M]?[0-9]{1,4}(?:[.][0-9]{1,4})?(?:±[0-9]+(?:[.][0-9]+)?| [^ ]+)?$/.test(value)) return;
    return value + (depth ? ' '+depth : '');
  }
  const rowSize = base => median(base.map(token => token.p.size));

  // If a glyph runs into a contour the flood fill drops it. Do not report a truncated number.
  function clipped(row, rule, ink, width) {
    const { x, y, h, group } = row, { c, s } = rule;
    for (const dir of [-1, 1]) {
      let edge = -Infinity;
      for (const i of group.at(dir < 0 ? 0 : -1).ink) {
        edge = Math.max(edge, dir*((i%width-x)*c + (((i/width)|0)-y)*s));
      }
      let count = 0;
      for (let step = 1.5; step < .64*h; step++) {
        const u = dir*(edge+step);
        for (let v = -.36*h; v <= .36*h; v++) {
          if (ink(x+u*c-v*s, y+u*s+v*c)) count++;
        }
      }
      if (count > .047*h*h) return true;
    }
    return false;
  }

  // Follow the thin rule through crossings. Only tapered, filled arrowheads are evidence of a tip.
  function arrows(row, rule, ink, width, height) {
    const { x, y, h } = row, { c, s, d, half } = rule;
    const targets = [];
    for (const dir of [-1, 1]) {
      let drift = 0, offset = d, gap = 0;
      const profile = [], centers = [];
      for (let i = 0; i < 35*h; i++) {
        const u = dir*i, v = offset + drift*i;
        const pixel = j => ink(x+u*c-(v+j)*s, y+u*s+(v+j)*c);
        const span = Math.ceil(h*.52);
        let middle = 0;
        while (!pixel(middle) && Math.abs(middle) < .16*h) middle = middle > 0 ? -middle : 1-middle;
        if (!pixel(middle)) {
          if (++gap > 2) break;
          profile.push(0); centers.push(v); continue;
        }
        gap = 0;
        let lo = middle, hi = middle;
        while (lo > -span && pixel(lo-1)) lo--;
        while (hi < span && pixel(hi+1)) hi++;
        const thick = hi-lo+1, delta = (lo+hi)/2;
        profile.push(thick); centers.push(v);
        if (thick <= Math.max(2.5, .18*h)) {
          offset += .18*delta;
          drift += .2*delta/Math.max(h,i);
        }
      }
      if (profile.length < half+.75*h) continue;
      const normal = median(profile.slice(0, Math.ceil(half)));
      const average = (a, b) => {
        let total = 0, n = 0;
        for (let i = Math.round(a); i <= Math.round(b); i++) {
          total += Math.min(profile[i] || 0, .61*h); n++;
        }
        return total/n;
      };
      const length = 1.46*h;
      let best = null;
      for (let i = Math.floor(half*.80); i < profile.length; i++) {
        if (profile[i] < Math.max(normal+1, .24*h)) continue;
        for (const sign of [1,-1]) {
          const sample = (a,b) => sign > 0 ? average(i+length*a,i+length*b) : average(i-length*b,i-length*a);
          const before = sample(-.21,-.06), base = sample(.02,.23), mid = sample(.35,.53), end = sample(.65,.83);
          if (base > .55*h || mid > .43*h || end > .31*h || before > normal+1 ||
              base < Math.max(.24*h,normal+1.3) || base-before < 1.6 ||
              mid < Math.max(.15*h,normal+.45) || base-mid < .40 || mid-end < .45 || end < .5) continue;
          // Crossing outlines can be dark on average but lack a continuous filled wedge.
          let solid = 0, count = 0;
          for (let j = 1; j <= .52*length; j++) {
            count++;
            if (profile[i+sign*j] > normal) solid++;
          }
          if (solid < .8*count) continue;
          let at = Math.round(i+sign*length);
          if (at < half*.76 || at > profile.length+.25*h) continue;
          for (let j = Math.round(.78*length); j < 1.18*length; j++) {
            if (profile[i+sign*j] > .49*h) { at = i+sign*j; break; }
          }
          const quality = base-before + base-end - .14*Math.abs(base-2*mid+end) - .005*at;
          if (!best || best.quality < quality) best = { at, quality };
        }
      }
      if (best) {
        const u = dir*best.at, v = centers[Math.min(best.at, centers.length-1)];
        const px = (x+u*c-v*s)/width, py = (y+u*s+v*c)/height;
        if (px >= 0 && py >= 0 && px <= 1 && py <= 1) targets.push({ x: px, y: py });
      }
    }
    return targets;
  }

  function recognize(image) {
    const scale = Math.min(1, 3000/Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    const width = canvas.width = Math.round(image.naturalWidth * scale);
    const height = canvas.height = Math.round(image.naturalHeight * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); ctx.drawImage(image, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    canvas.width = canvas.height = 0;
    const mask = new Uint8Array(width*height);
    for (let y = 1; y < height-1; y++) for (let x = 1; x < width-1; x++) {
      const i = y*width+x, j = i*4;
      if (data[j]+2*data[j+1]+data[j+2] < 4*198) mask[i] = 1;
    }
    const ink = (x, y) => x >= 0 && y >= 0 && x < width-1 && y < height-1 && mask[Math.round(y)*width+Math.round(x)];
    const pieces = components(mask, width), candidates = [];
    for (const row of rows(pieces)) {
      const rule = findRule(row, ink);
      if (!rule) continue;
      const letters = readRow(row, rule, pieces, width);
      const text = dimension(letters);
      if (!text || clipped(row, rule, ink, width)) continue;
      const all = [...letters.base, ...letters.upper];
      const score = all.reduce((sum,t) => sum+t.score, 0)/all.length;
      const bounds = (key, size, dir, max) => Math.max(0, Math.min(max, (dir < 0 ? Math.min : Math.max)(
        ...all.map(({p}) => p[key] + dir*(p[size]/2+1)))))/max;
      const x = bounds('x','w',-1,width), y = bounds('y','h',-1,height);
      const box = { x, y, width: bounds('x','w',1,width)-x, height: bounds('y','h',1,height)-y };
      if (score < .85) continue;
      const targets = arrows(row, rule, ink, width, height);
      if (/^[0-9.]+$/.test(text) && targets.length !== 2) continue;
      if (!targets.length && (score < .90 || !/[±/↧]/.test(text))) continue;
      candidates.push({ text, box, targets, score, ids: all.map(t => t.p.id) });
    }
    // Prefer a complete reading to overlapping fragments of the same callout.
    const selected = [], used = new Set();
    candidates.sort((a,b) => b.ids.length-a.ids.length || b.score-a.score);
    for (const candidate of candidates) {
      if (candidate.ids.some(id => used.has(id))) continue;
      for (const id of candidate.ids) used.add(id);
      selected.push(candidate);
    }
    const rank = item => (/[±/]/.test(item.text) ? 4 : 0) + (item.targets.length ? 2 : 0) + item.score;
    return selected.sort((a,b) => rank(b)-rank(a)).slice(0, 40)
      .map(({text, box, targets}) => ({ text, box, targets }));
  }
  window.PdfOcr = { recognize };
})();
