// SPDX-License-Identifier: GPL-3.0-or-later
// Offline QR Model 2, version 10-L. Only byte mode is used for the share URL.
(() => {
  "use strict";
  const n = 57;
  function mul(a, b) {
    let product = 0;
    while (b) {
      if (b & 1) product ^= a;
      b >>>= 1;
      a = (a << 1) ^ (a & 128 ? 0x11d : 0);
    }
    return product;
  }
  function correction(data) {
    let g = [1], root = 1;
    for (let i = 0; i < 18; i++) {
      const next = new Array(g.length + 1).fill(0);
      g.forEach((coef, j) => { next[j] ^= coef; next[j+1] ^= mul(coef, root); });
      g = next; root = mul(root, 2);
    }
    const block = [...data, ...new Array(18).fill(0)];
    for (let offset = 0; offset < data.length; offset++) {
      const factor = block[offset];
      g.forEach((coef, i) => { block[offset+i] ^= mul(coef, factor); });
    }
    return block.slice(data.length);
  }
  function words(text) {
    const data = new TextEncoder().encode(text);
    if (!data.length || data.length > 271) throw new Error("二维码需要 1–271 个 UTF-8 字节，请改用复制链接");
    const bytes = new Uint8Array(274);
    // Byte mode (0100), 16-bit length, payload and the four-bit terminator.
    bytes[0] = 0x40 | (data.length >> 12); bytes[1] = data.length >> 4;
    bytes[2] = (data.length & 15) << 4;
    data.forEach((value, i) => { bytes[i+2] |= value >> 4; bytes[i+3] = (value & 15) << 4; });
    for (let i = data.length + 3; i < 274; i++) bytes[i] = (i-data.length) % 2 ? 236 : 17;
    const parts = [bytes.slice(0,68), bytes.slice(68,136), bytes.slice(136,205), bytes.slice(205)];
    const output = [];
    for (const group of [parts, parts.map(correction)]) {
      for (let i = 0; i < group[3].length; i++) {
        for (const part of group) if (i < part.length) output.push(part[i]);
      }
    }
    return output;
  }
  function bch(value, bits, polynomial) {
    const shifted = value << bits;
    let remainder = shifted;
    for (let i = 30; i >= bits; i--) if (remainder >>> i) remainder ^= polynomial << (i-bits);
    return shifted | remainder;
  }
  function matrix(text) {
    const payload = words(text);
    const grid = Array.from({length:n}, () => new Int8Array(n).fill(-1));
    function set(x,y,value) { if (x >= 0 && y >= 0 && x < n && y < n) grid[y][x] = value ? 1 : 0; }
    function square(cx,cy,r,dark) {
      for (let x=-r; x<=r; x++) for (let y=-r; y<=r; y++) {
        set(cx+x,cy+y,dark(Math.max(Math.abs(x),Math.abs(y))));
      }
    }
    for (let i = 0; i < n; i++) { set(6,i,i%2===0); set(i,6,i%2===0); }
    for (const [x,y] of [[3,3],[3,53],[53,3]]) square(x,y,4,d => d < 2 || d === 3);
    for (const x of [6,28,50]) for (const y of [6,28,50]) {
      if ((x === 6 && y !== 28) || (x === 50 && y === 6)) continue;
      square(x,y,2,d => d !== 1);
    }
    const version = bch(10,12,0x1f25);
    for (let i=0; i<18; i++) {
      const x = n-11 + i%3, y = Math.floor(i/3), bit = (version >> i) & 1;
      set(x,y,bit); set(y,x,bit);
    }
    // Error-correction level L and pattern 0. Duplicate the format bits at both edges.
    const format = bch(8,10,0x537) ^ 0x5412;
    for (let i=0; i<15; i++) {
      const bit = (format >> i) & 1;
      if (i < 8) set(8, i < 6 ? i : i+1, bit);
      else set(i === 8 ? 7 : 14-i, 8, bit);
      if (i < 8) set(n-1-i,8,bit); else set(8,n-15+i,bit);
    }
    set(8,n-8,1);
    let offset = 0;
    for (let right = n-1; right > 0; right -= 2) {
      if (right === 6) right--;
      for (let step=0; step<n; step++) {
        const y = (right+1) & 2 ? step : n-1-step;
        for (const x of [right,right-1]) {
          if (grid[y][x] !== -1) continue;
          const bit = (payload[offset >> 3] >> (7-(offset & 7))) & 1;
          set(x,y,bit ^ ((x+y)%2 === 0)); offset++;
        }
      }
    }
    if (offset !== payload.length*8) throw new Error("二维码数据长度校验失败");
    return grid;
  }
  function draw(canvas, text, scale=5) {
    const grid = matrix(text);
    if (!Number.isInteger(scale) || scale < 1 || scale > 32) throw new Error("二维码缩放超出范围");
    canvas.width = canvas.height = (n+8)*scale;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.fillStyle = "#000";
    grid.forEach((row,y) => row.forEach((value,x) => {
      if (value) ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
    }));
    return canvas;
  }
  window.KantuQR = Object.freeze({draw});
})();
