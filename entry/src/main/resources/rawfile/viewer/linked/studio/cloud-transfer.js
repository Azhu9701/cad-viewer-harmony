// SPDX-License-Identifier: GPL-3.0-or-later
// Byte ranges and checksums only. The host owns the session and validates every request.
(() => {
  "use strict";
  const block = 1024 * 1024, maxFile = 512 * block;
  const failed = message => { throw new TransferError(message); };
  class TransferError extends Error {}
  function requireValue(ok, message) { if (!ok) failed(message); }
  function active(signal) {
    if (signal?.aborted) throw new DOMException("传输已暂停", "AbortError");
  }
  function tick(delay, signal) {
    active(signal);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, delay);
      function stop() { clearTimeout(timer); reject(new DOMException("传输已暂停", "AbortError")); }
      signal?.addEventListener("abort", stop, {once:true});
    });
  }

  // SHA-256, FIPS 180-4 §6.2. The browser digest API needs the whole file in one buffer.
  const constants = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);
  const rotr = (x,n) => x >>> n | x << (32-n);
  class Sha256 {
    constructor() {
      this.h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
      this.words = new Uint32Array(64); this.tail = new Uint8Array(64); this.length = 0;
    }
    compress(bytes, pos) {
      const w = this.words, h = this.h;
      for (let i=0; i<16; ++i, pos+=4) w[i] = bytes[pos]<<24 | bytes[pos+1]<<16 | bytes[pos+2]<<8 | bytes[pos+3];
      for (let i=16; i<64; ++i) {
        const x=w[i-15], y=w[i-2];
        w[i] = w[i-16] + (rotr(x,7)^rotr(x,18)^x>>>3) + w[i-7] + (rotr(y,17)^rotr(y,19)^y>>>10);
      }
      let a=h[0], b=h[1], c=h[2], d=h[3], e=h[4], f=h[5], g=h[6], last=h[7];
      for (let i=0; i<64; ++i) {
        const t = last + (rotr(e,6)^rotr(e,11)^rotr(e,25)) + ((e&f)^(~e&g)) + constants[i] + w[i];
        const u = (rotr(a,2)^rotr(a,13)^rotr(a,22)) + ((a&b)^(b&c)^(c&a));
        last=g; g=f; f=e; e=d+t|0; d=c; c=b; b=a; a=t+u|0;
      }
      h[0]+=a; h[1]+=b; h[2]+=c; h[3]+=d; h[4]+=e; h[5]+=f; h[6]+=g; h[7]+=last;
    }
    update(bytes) {
      const used=this.length%64; this.length += bytes.length;
      let pos=0;
      if (used) {
        pos=Math.min(64-used,bytes.length); this.tail.set(bytes.subarray(0,pos),used);
        if (pos+used!==64) return this;
        this.compress(this.tail,0);
      }
      while (pos+64<=bytes.length) { this.compress(bytes,pos); pos+=64; }
      if (pos<bytes.length) this.tail.set(bytes.subarray(pos));
      return this;
    }
    hex() {
      const used=this.length%64, end=new Uint8Array(used<56 ? 64 : 128);
      end.set(this.tail.subarray(0,used)); end[used]=128;
      const view=new DataView(end.buffer), bits=this.length*8;
      view.setUint32(end.length-8,Math.floor(bits/4294967296)); view.setUint32(end.length-4,bits>>>0);
      for (let p=0;p<end.length;p+=64) this.compress(end,p);
      return Array.from(this.h,x=>x.toString(16).padStart(8,"0")).join("");
    }
  }
  const hash = bytes => new Sha256().update(bytes).hex();
  function verifySize(size) {
    requireValue(Number.isSafeInteger(size) && size>0 && size<=maxFile,"请选择 1 字节至 512 MiB 的文件，服务端还可能限制更小的文件");
  }
  async function read(source, offset, length, signal) {
    active(signal);
    const bytes = await source.read(offset,length);
    active(signal);
    requireValue(bytes instanceof Uint8Array && bytes.length===length,"原件读取不完整，请重新选择文件");
    return bytes;
  }
  async function digest(source, signal, progress) {
    verifySize(source.size);
    const state=new Sha256();
    for (let offset=0;offset<source.size;offset+=block) {
      const bytes=await read(source,offset,Math.min(block,source.size-offset),signal);
      state.update(bytes); progress("核对原件",offset+bytes.length);
      await tick(0,signal);
    }
    return state.hex();
  }

  // Each retry is an idempotent request with the same body, target and key.
  async function retry(work, signal, progress) {
    for (let n=0;;n++) {
      active(signal);
      try { const result=await work(); active(signal); return result; }
      catch (e) {
        if (!e.retryable || n>=2) throw e;
        progress("连接中断，正在重试（"+(n+1)+" / 2）");
        await tick(450*(n+1),signal);
      }
    }
  }
  function checkJob(job,target,size,sha256) {
    const n=job.chunkSize, count=job.chunkCount;
    requireValue(job.size===size && job.sha256===sha256,"原件与待传记录的大小或 SHA-256 不同，请选择原文件");
    requireValue(job.workspaceId===target.workspaceId && job.fileId===(target.fileId || "") &&
      (target.fileId ? job.baseVersion===target.baseVersion : job.name===target.name && job.folderId===target.folderId),
      "服务返回了不同的传输目标，已停止");
    requireValue(Number.isInteger(n) && n>0 && n<=4*block && count===Math.ceil(size/n) && count<=4096 &&
      Array.isArray(job.received) && job.received.every(i=>Number.isInteger(i) && i>=0 && i<count) &&
      ["open","completed"].includes(job.status),"服务没有返回有效的分块信息");
  }
  async function send({source, job, target, sha256, signal, progress, chunk, finish}) {
    checkJob(job,target,source.size,sha256);
    const received=new Set(job.received);
    let done=0;
    for (let i=0;i<job.chunkCount;i++) if (received.has(i)) done+=Math.min(job.chunkSize,source.size-i*job.chunkSize);
    requireValue(done===job.receivedBytes,"上传进度不一致，请重新连接确认");
    progress("已上传",done);
    for (let index=0;index<job.chunkCount;index++) {
      if (received.has(index)) continue;
      const offset=index*job.chunkSize;
      const bytes=await read(source,offset,Math.min(job.chunkSize,source.size-offset),signal);
      const sha=hash(bytes);
      const response=await retry(()=>chunk(index,sha,bytes),signal,progress);
      requireValue(response.index===index && response.sha256===sha,"服务返回的块号或摘要不匹配");
      done+=bytes.length; progress("已上传",done);
    }
    progress("核对线上版本",done);
    const result=job.status==="completed" ? job.result : await retry(finish,signal,progress);
    requireValue(result?.workspaceId===target.workspaceId && result.size===source.size && result.sha256===sha256 &&
      (target.fileId ? result.id===target.fileId && result.version===target.baseVersion+1 : result.name===target.name && result.version===1),
      "服务未确认完整版本，请从断点传输中核对");
    return result;
  }

  // IndexedDB holds resumable metadata and verified download pieces, never credentials.
  function storage(mode, work) {
    return new Promise((resolve,reject) => {
      const fail=()=>reject(new TransferError("本机断点记录不可用，请检查存储空间或清理未完成的传输"));
      const open=indexedDB.open("kantu-progress",1);
      open.onerror=open.onblocked=fail;
      open.onupgradeneeded=()=>{
        open.result.createObjectStore("jobs",{keyPath:"key"}).createIndex("scope","scope");
        open.result.createObjectStore("pieces");
      };
      open.onsuccess=()=>{
        const db=open.result, tx=db.transaction(["jobs","pieces"],mode);
        let req;
        tx.oncomplete=()=>{ db.close();resolve(req?.result); };
        tx.onabort=()=>{ db.close();fail(); };
        try { req=work(tx.objectStore("jobs"),tx.objectStore("pieces")); }
        catch { tx.abort(); }
      };
    });
  }
  const list=scope=>storage("readonly",jobs=>jobs.index("scope").getAll(scope));
  const remember=job=>storage("readwrite",jobs=>jobs.put(job));
  const forget=key=>storage("readwrite",(jobs,pieces)=>{
    pieces.delete(IDBKeyRange.bound([key,0],[key,4095])); jobs.delete(key);
  });
  function keyFor(scope, file) {
    return JSON.stringify([scope,file.workspaceId,file.id,file.version,file.sha256]);
  }
  async function receive({file, scope, range, signal, progress, files}) {
    const {size,version,sha256,name}=file, key=keyFor(scope,file);
    verifySize(size);
    requireValue(Number.isSafeInteger(version) && version>0 && /^[a-f0-9]{64}$/.test(sha256),"缺少可信版本或校验摘要");
    const job={...file,key,scope,kind:"download",receivedBytes:0};
    const parts=[], state=new Sha256();
    let writer;
    try {
      active(signal);
      if (files.saveStream) writer=await files.saveStream(name,size);
      for (let start=0,i=0;start<size;start+=block,++i) {
        const end=Math.min(size,start+block)-1;
        let cached=await storage("readonly",(_,pieces)=>pieces.get([key,i]));
        active(signal);
        if (!cached || cached.bytes?.length!==end-start+1 || hash(cached.bytes)!==cached.sha256) {
          const part=await retry(()=>range(start,end),signal,progress);
          requireValue(part.status===206 && part.range===`bytes ${start}-${end}/${size}` &&
            part.version===String(version) && part.fileHash===sha256 && part.bytes.length===end-start+1,
            "分段范围、版本或文件摘要不一致，已停止下载");
          requireValue(hash(part.bytes)===part.digest,"下载块摘要不符，已拒绝写入，请重试");
          cached={bytes:part.bytes,sha256:part.digest};
          job.receivedBytes=end+1;
          await storage("readwrite",(jobs,pieces)=>{ pieces.put(cached,[key,i]); jobs.put(job); });
          progress("已下载",end+1);
        } else progress("恢复已校验部分",end+1);
        active(signal); state.update(cached.bytes);
        if (writer) await writer.write(start,cached.bytes);
        else parts.push(new Blob([cached.bytes]));
        await tick(0,signal);
      }
      if (state.hex()!==sha256) { await forget(key); failed("完整文件与版本摘要不符，已丢弃错误缓存"); }
      active(signal); progress("校验通过，正在另存",size);
      if (writer) { await writer.close(); writer=null; }
      else await files.save(name,new Blob(parts,{type:"application/octet-stream"}));
      await forget(key);
    } finally { if (writer) await writer.abort(); }
  }
  async function saveZip(response,files,name,signal) {
    const size=Number(response.headers.get("Content-Length"));
    requireValue(response.headers.get("Content-Type")?.split(";")[0]==="application/zip" &&
      Number.isSafeInteger(size) && size>0 && size<=256*block,"导出包的类型或大小不正确");
    if (!files.saveStream) {
      const blob=await response.blob(); active(signal);
      requireValue(blob.size===size,"文件包接收不完整"); return files.save(name,blob);
    }
    const reader=response.body.getReader(); let writer, offset=0;
    try {
      writer=await files.saveStream(name,size);
      for (;;) {
        const {done,value}=await reader.read(); active(signal); if (done) break;
        for (let i=0;i<value.length;i+=block) {
          const part=value.subarray(i,i+block);
          await writer.write(offset,part); offset+=part.length;
        }
      }
      requireValue(offset===size,"文件包接收不完整");
      await writer.close(); writer=null;
    } finally { if (writer) await writer.abort(); await reader.cancel().catch(()=>{}); }
  }
  const api={Sha256, hash, verifySize, digest, retry, send, receive, saveZip, list, remember, forget, TransferError};
  if (typeof module!=="undefined" && module.exports) module.exports=api;
  else window.KantuCloudTransfer=Object.freeze(api);
})();
