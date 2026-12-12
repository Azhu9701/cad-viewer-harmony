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
  async function recognize(canvas) {
    if (!canvas?.width || !canvas?.height) throw new Error("图像为空");
    const scale = Math.min(1, 3072 / Math.max(canvas.width,canvas.height), Math.sqrt(6000000/(canvas.width*canvas.height)));
    let image = canvas;
    if (scale < 1) {
      image=document.createElement("canvas"); image.width=Math.floor(canvas.width*scale); image.height=Math.floor(canvas.height*scale);
      image.getContext("2d").drawImage(canvas,0,0,image.width,image.height);
    }
    const png=await new Promise((resolve,reject)=>image.toBlob(blob=>blob?resolve(blob):reject(new Error("无法准备识别图片")),"image/png"));
    if(png.size>16*1024*1024)throw new Error("请裁出需要识别的文字区域");
    const result=await transfer("ocr","",png);
    if(!result)throw new Error("未取得识别结果");
    const lines=JSON.parse(new TextDecoder().decode(result.bytes));
    if(!Array.isArray(lines))throw new Error("识别结果无效");
    return lines.filter(({text,box})=>typeof text==="string"&&text.trim()&&box&&box.width>0&&box.height>0&&box.x>=0&&box.y>=0&&box.x+box.width<=1.000001&&box.y+box.height<=1.000001);
  }
  if (native()) window.KantuRasterOCR = Object.freeze({ recognize });
  const capture = native() ? () => transfer("camera", "") : undefined;
  function requestAudio() { if(native()) invoke(++sequence,"audio",""); }
  // Allow hashing and resumable transfers without retaining the original in JS.
  const pickMany=native()?async (extensions=[],limits={})=>{
    if(busy)throw Error("请等待文件传输结束");busy=true;const id=++sequence;
    const send=(action,value="")=>new Promise((resolve,reject)=>{pending={id,resolve,reject};window.Harmony.studioRequest(id,action,value);});
    const docs=[];let total=0;
    try {
      const ticket=await send("batch",extensions.map(v=>String(v).toLowerCase().replace(/^[.]/,"")).join(","));
      if(!ticket)return null;
      if(!Number.isSafeInteger(ticket.size)||ticket.size<1||ticket.size>Math.min(128,limits.maxFiles??128))throw Error("超过单次文件数量限制");
      for(let j=0;j<ticket.size;j++){
        const file=await send("batch-item");
        if(!file||!Number.isSafeInteger(file.size)||file.size<0||(total+=file.size)>Math.min(maxSize,limits.maxBytes??maxSize))throw Error("超过单次导入总量");
        const data=new Uint8Array(file.size);
        for(let p=0,count=0;p<file.size;count++){
          const chunk=atob(invoke(id,"read",""));if(!chunk.length||p+chunk.length>file.size)throw Error("文件读取不完整");
          for(let k=0;k<chunk.length;k++)data[p++]=chunk.charCodeAt(k);
          if(count%8===7)await yieldUI();
        }
        docs.push({name:file.name,bytes:data});
      }return docs;
    }finally{pending=null;busy=false;window.Harmony.studioChunk(id,"close","");}
  }:undefined;
  function rangeCheck(offset, length, total) {
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 ||
        length > 4 * 1024 * 1024 || offset > total || length > total - offset) throw new RangeError("分块范围超出文件或单块超过 4 MiB");
  }
  async function pickStream(ext = []) {
    const suffixes = ext.map(e => String(e).replace(/^[.]/, "").toLowerCase());
    if (!native()) {
      let file = await new Promise((resolve, reject) => {
        const input = document.createElement("input"); input.type = "file";
        input.accept = suffixes.map(s => "." + s).join(",");
        input.oncancel = () => resolve(null); input.onerror = () => reject(new Error("选择失败"));
        input.onchange = () => resolve(input.files[0] || null); input.click();
      });
      if (!file) return null;
      return { name:file.name, size:file.size, async read(offset, length) {
        if (!file) throw new Error("读取通道已关闭");
        rangeCheck(offset, length, file.size); return asBytes(file.slice(offset, offset + length));
      }, async close() { file=null; } };
    }
    if (busy) throw new Error("当前仍有文件在传输");
    busy = true; const id=++sequence; let opened=true;
    function release() {
      if (!opened) return; opened=false; busy=false;
      if (pending?.id===id) pending=null;
      try { window.Harmony.studioChunk(id,"close",""); } catch {}
    }
    try {
      const file = await new Promise((resolve,reject)=>{
        pending={id,resolve,reject};window.Harmony.studioRequest(id,"stream",suffixes.join(","));
      });
      if (!file) { release(); return null; }
      if (!Number.isSafeInteger(file.size)||file.size<0) throw new Error("无法获取文件大小");
      return {name:file.name,size:file.size,close:async()=>release(),async read(offset,length){
        if(!opened)throw new Error("读取通道已关闭");
        rangeCheck(offset,length,file.size);const bytes=new Uint8Array(length);
        for(let pos=0, count=0;pos<length;count++){
          if(!opened)throw new Error("读取已取消");
          const piece=atob(invoke(id,"range",`${offset+pos},${Math.min(96*1024,length-pos)}`));
          if(!piece.length||piece.length>length-pos)throw new Error("文件已变化，请重新选择");
          for(let i=0;i<piece.length;i++)bytes[pos++]=piece.charCodeAt(i);
          if(count%8===7)await yieldUI();
        }return bytes;
      }};
    } catch(error) { release(); throw error; }
  }
  const saveStream = native() ? async (name,size) => {
    if (busy) throw new Error("请等待上一个文件完成读写");
    if (!Number.isSafeInteger(size) || size < 0 || size > 512*1024*1024) throw new Error("原生分块另存上限为 512 MiB");
    const id = ++sequence; busy = true; let pos = 0, state = "open";
    function abort(){
      if (state === "closed") return; state="closed";
      if (pending?.id===id) pending=null;
      try { window.Harmony.studioChunk(id,"close",""); } finally { busy=false; }
    }
    try { invoke(id,"stream-begin",String(size)); } catch(e){abort();throw e;}
    return {
      async write(offset,bytes) {
        if(state!=="open" || offset!==pos)throw new Error("请按顺序写入文件块");
        if(!(bytes instanceof Uint8Array))throw new TypeError("请传入字节数组");
        rangeCheck(offset, bytes.length, size);state="writing";
        try {
          for(let cursor=0;cursor<bytes.length;cursor+=49152){
            if(state!=="writing")throw new Error("保存已取消");
            const piece=bytes.subarray(cursor,cursor+49152);
            invoke(id,"write",btoa(String.fromCharCode(...piece)));pos+=piece.length;
            if(cursor%786432===0)await yieldUI();
          }
          if(state!=="writing")throw new Error("保存已取消");
          state="open";
        } catch(e){abort();throw e;}
      },
      async close(){
        if(state!=="open")throw new Error("写入通道不可用");
        try {
          if(pos!==size)throw new Error("文件还未写完，已取消保存");
          state="saving";
          const out=await new Promise((resolve,reject)=>{
            pending={id,resolve,reject};window.Harmony.studioRequest(id,"save",safeName(name));
          });
          if(!out)throw new DOMException("已取消保存","AbortError");return true;
        } finally {abort();}
      },
      async abort(){if(state!=="saving")abort();}
    };
  } : undefined;
  const dwg = async (bytes, version="2000") => {
    if (!native()) throw new Error("DWG 写出需要鸿蒙原生转换器");
    const key=String(version).toUpperCase().replace(/^R/,"");
    if (!["2000","13","14"].includes(key)) throw new Error("未验证的 DWG 目标版本");
    const result=await transfer(key==="2000"?"dwg":"dwg-r"+key,"",bytes);
    if(!result)throw new Error("DWG 转换已取消");
    return result.bytes;
  };
  window.KantuFiles = Object.freeze({ pick, pickMany, pickStream, save, saveStream, dxf, dwg, print, share, capture, requestAudio, receive, asBytes, safeName, selected, readCurrent,
    current: () => last, remember: file => { last = file; }, toast });
})();
