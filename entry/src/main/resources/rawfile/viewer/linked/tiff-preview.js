(() => {
  const MAX_FILE = 32 * 1024 * 1024;
  const MAX_PIXELS = 16000000;
  const MAX_EDGE = 16384;
  const MAX_PAGES = 128;
  const MAX_SEGMENTS = 16384;
  const TAGS = new Set([254, 256, 257, 258, 259, 262, 266, 273, 274, 277, 278, 279, 284, 317, 320, 322, 323, 324, 325, 338, 339]);
  const SUPPORTED_COMPRESSION = new Set([1, 4, 5, 8, 32946, 32773]);
  const BAD_FILE = "TIFF 文件损坏或不完整";

  function requireValid(condition, message = BAD_FILE) {
    if (!condition) throw new Error(message);
  }

  function readPages(bytes) {
    requireValid(bytes.length >= 8);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    const mark = view.getUint16(0);
    requireValid(mark === 0x4949 || mark === 0x4d4d);
    const littleEndian = mark === 0x4949;
    const short = offset => view.getUint16(offset, littleEndian);
    const long = offset => view.getUint32(offset, littleEndian);
    requireValid(short(2) === 42, "当前仅支持经典 TIFF 格式");
    const pages = [];
    const visited = new Set();
    let totalValues = 0;
    for (let offset = long(4); offset; ) {
      requireValid(visited.size < MAX_PAGES, "TIFF 文件最多支持 128 个图像目录");
      requireValid(offset >= 8 && offset + 2 <= bytes.length && !visited.has(offset));
      visited.add(offset);
      const entries = short(offset);
      const end = offset + 2 + entries * 12;
      requireValid(entries <= 512 && end + 4 <= bytes.length);
      const tags = {};
      for (let entry = offset + 2; entry < end; entry += 12) {
        const tag = short(entry);
        if (!TAGS.has(tag)) continue;
        const type = short(entry + 2);
        const count = long(entry + 4);
        const size = type === 3 ? 2 : 4;
        const length = count * size;
        const start = length <= 4 ? entry + 8 : long(entry + 8);
        const many = [273, 279, 324, 325].includes(tag) ? MAX_SEGMENTS : tag === 320 ? 768 : 5;
        totalValues += count;
        requireValid((type === 3 || type === 4) && count > 0 && count <= many && start + length <= bytes.length && totalValues <= 131072 && !tags[`t${tag}`]);
        tags[`t${tag}`] = Array.from({ length: count }, (_, i) => (type === 3 ? short : long)(start + i * size));
      }
      if (tags.t256 || tags.t257) pages.push(tags);
      offset = long(end);
    }
    requireValid(pages.length > 0, "TIFF 文件中没有图像");
    const fullPages = pages.filter(tags => !(tags.t254?.[0] & 5));
    return { pages: fullPages.length ? fullPages : pages, littleEndian };
  }

  function decodeSegment(input, output, compression, width, rows, fillOrder) {
    if (compression === 1) {
      requireValid(input.length >= output.length);
      output.set(input.subarray(0, output.length));
    } else if (compression === 4) {
      window.UTIF.decode._decodeG4(input, 0, input.length, output, 0, width, fillOrder, rows);
    } else if (compression === 5) {
      window.UTIF.decode._decodeLZW(input, 0, output, 0, input.length, output.length);
    } else if (compression === 32773) {
      let source = 0;
      let dest = 0;
      while (source < input.length && dest < output.length) {
        const control = input[source++];
        if (control === 128) continue;
        const count = control < 128 ? control + 1 : 257 - control;
        requireValid(dest + count <= output.length && source + (control < 128 ? count : 1) <= input.length);
        if (control < 128) {
          output.set(input.subarray(source, source + count), dest);
          source += count;
        } else {
          output.fill(input[source++], dest, dest + count);
        }
        dest += count;
      }
      requireValid(dest === output.length);
    } else {
      const inflate = new window.pako.Inflate();
      let dest = 0;
      inflate.onData = chunk => {
        requireValid(dest + chunk.length <= output.length);
        output.set(chunk, dest);
        dest += chunk.length;
      };
      requireValid(inflate.push(input) && inflate.ended && dest === output.length);
    }
    if (fillOrder === 2 && compression !== 4) {
      for (let i = 0; i < output.length; i++) {
        let value = output[i];
        value = ((value & 0x55) << 1) | ((value >>> 1) & 0x55);
        value = ((value & 0x33) << 2) | ((value >>> 2) & 0x33);
        output[i] = (value << 4) | (value >>> 4);
      }
    }
  }

  function restoreSamples(bytes, rowBytes, depth, samples, predictor, littleEndian) {
    if (depth === 16) {
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      const stride = 2 * samples;
      for (let row = 0; row < bytes.length; row += rowBytes) {
        for (let i = 0; i < rowBytes; i += 2) {
          const offset = row + i;
          const prior = predictor === 2 && i >= stride ? view.getUint16(offset - stride, true) : 0;
          view.setUint16(offset, view.getUint16(offset, littleEndian) + prior, true);
        }
      }
    } else if (predictor === 2) {
      for (let row = 0; row < bytes.length; row += rowBytes) {
        for (let i = samples; i < rowBytes; i++) bytes[row + i] += bytes[row + i - samples];
      }
    }
  }

  function decodePage(bytes, tags, littleEndian) {
    const width = tags.t256?.[0];
    const height = tags.t257?.[0];
    requireValid(width > 0 && height > 0);
    requireValid(width <= MAX_EDGE && height <= MAX_EDGE && width * height <= MAX_PIXELS, "TIFF 单页尺寸超过预览上限（1600 万像素，单边 16384 像素）");
    const compression = tags.t259?.[0] ?? 1;
    requireValid(SUPPORTED_COMPRESSION.has(compression), `当前不支持 TIFF 压缩类型 ${compression}`);
    const samples = tags.t277?.[0] ?? 1;
    const depth = tags.t258?.[0] ?? 1;
    const color = tags.t262?.[0] ?? 1;
    const predictor = tags.t317?.[0] ?? 1;
    const fillOrder = tags.t266?.[0] ?? 1;
    const orientation = tags.t274?.[0] ?? 1;
    const supportedColor = ((color === 0 || color === 1) && samples === 1 && [1, 2, 4, 8, 16].includes(depth)) ||
      (color === 2 && [3, 4].includes(samples) && [8, 16].includes(depth)) ||
      (color === 3 && samples === 1 && [1, 2, 4, 8].includes(depth) && tags.t320?.length === 3 * (1 << depth)) ||
      (color === 5 && [4, 5].includes(samples) && depth === 8);
    requireValid(supportedColor && (tags.t284?.[0] ?? 1) === 1 && (tags.t258 ?? [1]).length === samples &&
      (tags.t258 ?? [1]).every(value => value === depth) && (tags.t339 ?? [1]).every(value => value === 1), "当前不支持此 TIFF 色彩或采样格式");
    requireValid(predictor === 1 || (predictor === 2 && depth >= 8), "当前不支持此 TIFF 预测方式");
    requireValid((fillOrder === 1 || fillOrder === 2) && orientation >= 1 && orientation <= 8);
    requireValid(compression !== 4 || (depth === 1 && (color === 0 || color === 1)));

    const tiled = Boolean(tags.t324);
    const segmentWidth = tiled ? tags.t322?.[0] : width;
    const segmentHeight = tiled ? tags.t323?.[0] : Math.min(height, tags.t278?.[0] ?? height);
    const offsets = tiled ? tags.t324 : tags.t273;
    const sizes = tiled ? tags.t325 : tags.t279;
    requireValid(segmentWidth > 0 && segmentHeight > 0 && segmentWidth <= MAX_EDGE && segmentHeight <= MAX_EDGE);
    const columns = Math.ceil(width / segmentWidth);
    const count = columns * Math.ceil(height / segmentHeight);
    const rowBits = depth * samples;
    const rowBytes = Math.ceil(width * rowBits / 8);
    const segmentRowBytes = Math.ceil(segmentWidth * rowBits / 8);
    requireValid(count === offsets?.length && count === sizes?.length && (!tiled || segmentWidth * rowBits % 8 === 0));
    requireValid(count * segmentWidth * segmentHeight <= 2 * MAX_PIXELS, "TIFF 瓦片或条带尺寸超过预览上限");
    let totalCompressed = 0;
    for (let i = 0; i < count; i++) {
      totalCompressed += sizes[i];
      requireValid(offsets[i] >= 8 && sizes[i] > 0 && offsets[i] + sizes[i] <= bytes.length && totalCompressed <= MAX_FILE);
    }

    const data = new Uint8Array(rowBytes * height);
    for (let i = 0; i < count; i++) {
      const x = (i % columns) * segmentRowBytes;
      const y = Math.floor(i / columns) * segmentHeight;
      const visibleRows = Math.min(segmentHeight, height - y);
      const rows = tiled ? segmentHeight : visibleRows;
      const segmentLength = rows * segmentRowBytes;
      const output = tiled ? new Uint8Array(segmentLength) : data.subarray(y * rowBytes, y * rowBytes + segmentLength);
      const input = bytes.subarray(offsets[i], offsets[i] + sizes[i]);
      decodeSegment(input, output, compression, segmentWidth, rows, fillOrder);
      restoreSamples(output, segmentRowBytes, depth, samples, predictor, littleEndian);
      if (!tiled) continue;
      const copiedBytes = Math.min(segmentRowBytes, rowBytes - x);
      for (let row = 0; row < visibleRows; row++) {
        data.set(output.subarray(row * segmentRowBytes, row * segmentRowBytes + copiedBytes), (y + row) * rowBytes + x);
      }
    }
    let rgba;
    if (color === 0 || color === 1 || color === 3) {
      rgba = new Uint8Array(width * height * 4);
      const max = (1 << depth) - 1;
      const map = color === 3 ? tags.t320 : null;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const bit = x * depth;
          const at = y * rowBytes + (bit >> 3);
          const value = depth === 16 ? data[at] + 256 * data[at + 1] : (data[at] >> (8 - depth - (bit & 7))) & max;
          const pixel = (y * width + x) * 4;
          const gray = Math.round((color === 0 ? max - value : value) * 255 / max);
          rgba[pixel] = map ? map[value] >> 8 : gray;
          rgba[pixel + 1] = map ? map[max + 1 + value] >> 8 : gray;
          rgba[pixel + 2] = map ? map[2 * (max + 1) + value] >> 8 : gray;
          rgba[pixel + 3] = 255;
        }
      }
    } else {
      rgba = window.UTIF.toRGBA8({ ...tags, width, height, data });
      if (color === 5 && samples === 4) {
        for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
      }
      if (color === 2 && samples === 4 && tags.t338?.[0] !== 2) {
        for (let i = 0; i < rgba.length; i += 4) {
          const alpha = rgba[i + 3];
          if (tags.t338?.[0] !== 1) rgba[i + 3] = 255;
          else if (alpha) for (let channel = 0; channel < 3; channel++) rgba[i + channel] = Math.min(255, Math.round(rgba[i + channel] * 255 / alpha));
        }
      }
    }
    return { rgba, width, height, orientation };
  }

  function draw(canvas, { rgba, width, height, orientation }) {
    const swap = orientation >= 5;
    const displayedWidth = swap ? height : width;
    const displayedHeight = swap ? width : height;
    const context = canvas.getContext("2d");
    requireValid(context, "无法创建 TIFF 预览画布");
    const image = context.createImageData(displayedWidth, displayedHeight);
    if (orientation === 1) image.data.set(rgba);
    else {
      const xFlip = [2, 3, 6, 7].includes(orientation);
      const yFlip = [3, 4, 7, 8].includes(orientation);
      const source = new Uint32Array(rgba.buffer, rgba.byteOffset, width * height);
      const dest = new Uint32Array(image.data.buffer);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const dx = swap ? y : x;
          const dy = swap ? x : y;
          dest[(yFlip ? displayedHeight - 1 - dy : dy) * displayedWidth + (xFlip ? displayedWidth - 1 - dx : dx)] = source[y * width + x];
        }
      }
    }
    canvas.width = displayedWidth;
    canvas.height = displayedHeight;
    context.putImageData(image, 0, 0);
  }

  async function render(input, target) {
    requireValid(window.UTIF && window.pako?.Inflate, "TIFF 解码器加载失败");
    requireValid(input instanceof ArrayBuffer || ArrayBuffer.isView(input));
    const bytes = ArrayBuffer.isView(input) ?
      new Uint8Array(input.buffer, input.byteOffset, input.byteLength) : new Uint8Array(input);
    requireValid(bytes.length <= MAX_FILE, "TIFF 文件超过 32 MiB 预览上限");
    const { pages, littleEndian } = readPages(bytes);
    const panel = document.createElement("div");
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "max-width:100%;height:auto;margin:0 auto";
    canvas.setAttribute("role", "img");
    const controls = document.createElement("div");
    controls.style.cssText = "display:flex;align-items:center;justify-content:center;gap:0.75rem;padding:0.5rem";
    const previous = document.createElement("button");
    const next = document.createElement("button");
    const status = document.createElement("span");
    status.setAttribute("aria-live", "polite");
    previous.type = next.type = "button";
    previous.textContent = "上一页";
    next.textContent = "下一页";
    let current = 0;
    function show(index) {
      try {
        draw(canvas, decodePage(bytes, pages[index], littleEndian));
        canvas.hidden = false;
        status.textContent = `第 ${index + 1} / ${pages.length} 页`;
      } catch (error) {
        if (!panel.parentNode) throw error;
        canvas.width = canvas.height = 1;
        canvas.hidden = true;
        const message = /^(Invalid|Truncated|Unexpected TIFF) /.test(error.message) ? BAD_FILE : (error.message || "无法预览");
        status.textContent = `第 ${index + 1} / ${pages.length} 页：${message}`;
      }
      current = index;

      canvas.setAttribute("aria-label", `TIFF 第 ${index + 1} 页`);
      previous.disabled = index === 0;
      next.disabled = index === pages.length - 1;
    }
    previous.addEventListener("click", () => show(current - 1));
    next.addEventListener("click", () => show(current + 1));
    show(0);
    if (pages.length > 1) {
      controls.append(previous, status, next);
      panel.append(controls);
    }
    panel.append(canvas);
    target.replaceChildren(panel);
  }

  window.TiffPreview = { render };
})();
