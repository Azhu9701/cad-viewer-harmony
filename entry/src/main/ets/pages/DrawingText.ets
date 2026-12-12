// SPDX-License-Identifier: GPL-3.0-or-later
import { textRecognition } from '@kit.CoreVisionKit';
import { image } from '@kit.ImageKit';
import { fileIo } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';

interface TextBox { x: number; y: number; width: number; height: number }
interface PickedLine { text: string; box: TextBox }

// Offline only. The caller creates the path in the private cache, never from the document title.
export async function recognizeDrawing(inputPath: string, outputPath: string): Promise<void> {
  if (fileIo.statSync(inputPath).size > 16 * 1024 * 1024) throw new Error('识别图像超过 16 MiB');
  const source = image.createImageSource(inputPath);
  let pixels: image.PixelMap | null = null;
  let initialized: boolean = false;
  try {
    const info = await source.getImageInfo(0);
    const w = info.size.width;
    const h = info.size.height;
    if (w < 16 || h < 16 || w > 3072 || h > 3072 || w * h > 6000000) {
      throw new Error('请缩放图片或选取需要识别的区域');
    }
    pixels = await source.createPixelMap({ desiredPixelFormat: image.PixelMapFormat.RGBA_8888 });
    initialized = await textRecognition.init();
    if (!initialized) throw new Error('设备文字识别暂不可用');
    const result = await textRecognition.recognizeText({ pixelMap: pixels }, { isDirectionDetectionSupported: false });
    const rows: PickedLine[] = [];
    for (const block of result.blocks) {
      for (const line of block.lines) {
        if (!line.value.trim() || !line.cornerPoints.length) continue;
        let x0 = w, y0 = h, x1 = 0, y1 = 0;
        for (const p of line.cornerPoints) {
          x0 = Math.max(0, Math.min(p.x, x0)); x1 = Math.min(w, Math.max(p.x, x1));
          y0 = Math.max(0, Math.min(p.y, y0)); y1 = Math.min(h, Math.max(p.y, y1));
        }
        if (x0 < x1 && y0 < y1) rows.push({ text: line.value, box: { x: x0 / w, y: y0 / h,
          width: (x1 - x0) / w, height: (y1 - y0) / h } });
      }
    }
    const text = new util.TextEncoder().encodeInto(JSON.stringify(rows));
    const out = fileIo.openSync(outputPath, fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC);
    try {
      const bytes = text.buffer.slice(text.byteOffset, text.byteOffset + text.byteLength) as ArrayBuffer;
      if (fileIo.writeSync(out.fd, bytes) !== text.byteLength) throw new Error('文字识别结果不完整');
    } finally { fileIo.closeSync(out); }
  } finally {
    if (initialized) { try { await textRecognition.release(); } catch (_) {} }
    if (pixels) await pixels.release();
    await source.release();
  }
}
