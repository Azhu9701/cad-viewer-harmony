// SPDX-License-Identifier: GPL-3.0-or-later
// One native transfer at a time. No file path crosses the ArkWeb boundary.
(() => {
  "use strict";
  let last = null, busy = false, pending, sequence = 0, timer;
  const maxSize = 128 * 1024 * 1024;
  const native = () => window.Harmony?.studioRequest && window.Harmony?.studioChunk;
  function toast(message) {
    let node = document.getElementById("kt-feedback");
    if (!node) {
      node = document.createElement("div"); node.id = "kt-feedback";
      node.setAttribute("role", "status");
    }
    const dialogs = [...document.querySelectorAll("dialog[open]")];
    (dialogs.at(-1) || document.body).append(node);
    node.textContent = String(message || "操作未完成");
    clearTimeout(timer); timer = setTimeout(() => node.remove(), 3800);
  }
  const asBytes = async data => {
    if (typeof data === "string") return new TextEncoder().encode(data);
    if (data instanceof Blob) return new Uint8Array(await data.arrayBuffer());
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    throw new TypeError("没有可保存的数据");
  };
  function invoke(id, action, value) {
    const out = window.Harmony.studioChunk(id, action, value);
    if (out === "!size") throw new Error("单次文件传输最多 128 MiB");
    if (typeof out !== "string" || out.startsWith("!")) throw new Error("文件传输未完成，请重试");
    return out;
  }
  function receive(id, name, size, error) {
    if (pending?.id !== id) return;
    const { resolve, reject } = pending; pending = null;
    if (error) reject(new Error(error));
    else resolve(name ? { name, size } : null);
  }
  const yieldUI = () => new Promise(resolve => setTimeout(resolve, 0));
  async function transfer(action, value, data) {
    if (busy) throw new Error("请等待上一个文件完成读写");
    const id = ++sequence; busy = true;
    try {
      if (data != null) {
        const bytes = await asBytes(data);
        if (bytes.length > maxSize) throw new Error("文件超过 128 MiB");
        invoke(id, "begin", String(bytes.length));
        const size = 48 * 1024;
        for (let start = 0; start < bytes.length; start += size) {
          const part = bytes.subarray(start, start + size);
          invoke(id, "write", btoa(String.fromCharCode(...part)));
          if (start % (size * 16) === 0) await yieldUI();
        }
      }
      const file = await new Promise((resolve, reject) => {
        pending = { id, resolve, reject };
        window.Harmony.studioRequest(id, action, value);
      });
      if (!file || action === "save" || action === "print" || action === "share") return file;
      if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > maxSize) throw new Error("不支持的文件长度");
      const buf = new Uint8Array(file.size);
      for (let offset = 0, count = 0; offset < buf.length; count++) {
        const str = atob(invoke(id, "read", ""));
        if (!str.length || str.length > buf.length - offset) throw new Error("文件读取不完整");
        for (let k = 0; k < str.length; k++) buf[offset++] = str.charCodeAt(k);
        if (count % 8 === 0) await yieldUI();
      }
      return { name: file.name, bytes: buf };
    } finally {
      pending = null; busy = false;
      try { window.Harmony.studioChunk(id, "close", ""); } catch { /* Already closed by the picker. */ }
    }
  }
  function pick(ext = []) {
    const allowed = ext.map(e => String(e).toLowerCase().replace(/^[.]/, ""));
    if (native()) return transfer("pick", allowed.join(","));
    return new Promise((resolve, reject) => {
      const input = document.createElement("input"); input.type = "file";
      input.accept = allowed.map(v => "." + v).join(",");
      input.oncancel = () => resolve(null);
      input.onchange = async () => {
        try {
          const file = input.files[0];
          if (!file) { resolve(null); return; }
          if (file.size > maxSize) throw new Error("文件超过 128 MiB");
          resolve({ name: file.name, bytes: await asBytes(file) });
        } catch (e) { reject(e); }
      };
      input.click();
    });
  }
  function safeName(name) {
    return String(name).replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").trim().slice(-160) || "图纸.dxf";
  }
  async function save(name, data) {
    name = safeName(name);
    if (native()) {
      const written = await transfer("save", name, data);
      if (!written) throw new DOMException("已取消保存", "AbortError");
      return true;
    }
    const a = document.createElement("a");
    a.download = name; a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
  }
  async function dxf(file) {
    if (!file || /[.]dxf$/i.test(file.name)) return file;
    if (!/[.]dwg$/i.test(file.name)) throw new Error("请选择 DWG 或 DXF");
    if (!native()) throw new Error("DWG 解析需要鸿蒙端的本地转换器，请在此浏览器使用 DXF");
    const copy = await transfer("dxf", "", file.bytes);
    if (!copy) throw new Error("未能导出 DXF 副本");
    return { name: file.name.replace(/[.]dwg$/i, ".dxf"), bytes: copy.bytes };
  }
  function selected(name) { last = { name, native: true }; }
  async function readCurrent() {
    if (last?.native) return transfer("source", "");
    return last;
  }
  const print = native() ? async (name, bytes) => {
    const data = await asBytes(bytes);
    if (String.fromCharCode(...data.slice(0,5)) !== "%PDF-") throw new Error("打印需要 PDF");
    return transfer("print", safeName(name), data);
  } : undefined;
  const share = native() ? (name, bytes) => transfer("share", safeName(name), bytes) : undefined;
  const capture = native() ? () => transfer("camera", "") : undefined;
  function requestAudio() { if(native()) invoke(++sequence,"audio",""); }
  const dwg = async bytes => {
    if (!native()) throw new Error("DWG 写出需要鸿蒙原生转换器");
    return (await transfer("dwg", "", bytes)).bytes;
  };
  window.KantuFiles = Object.freeze({ pick, save, dxf, dwg, print, share, capture, requestAudio, receive, asBytes, safeName, selected, readCurrent,
    current: () => last, remember: file => { last = file; }, toast });
})();
