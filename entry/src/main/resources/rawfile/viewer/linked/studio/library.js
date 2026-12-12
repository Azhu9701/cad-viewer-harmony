// SPDX-License-Identifier: GPL-3.0-or-later
// Private IndexedDB copies and an in-memory, bounded archive browser.
(() => {
  "use strict";
  const S=window.KantuStudio, U=window.KantuUI, F=window.KantuFiles;
  const MB=1024*1024;
  const limits=Object.freeze({bytes:128*MB,member:64*MB,expanded:128*MB,entries:1000,depth:4,folders:32,batch:128});
  const supported=["dxf","dwg","step","stp","iges","igs","brep","stl","obj","glb","3mf","kantureview","pdf","png","jpg","jpeg","webp","gif","bmp","zip","rar","7z"];
  const imageTypes={png:"image/png",jpeg:"image/jpeg",jpg:"image/jpeg",webp:"image/webp",gif:"image/gif",bmp:"image/bmp"};
  const ext=name=>String(name).split(".").at(-1).toLowerCase();
  const isPack=name=>["zip","7z","rar"].includes(ext(name));
  const convertHint="请使用项目中的开源工具 tools/local-archive/to_zip.py 在本机转为 ZIP 后导入";
  function guard(ok,msg="归档文件不完整或已损坏") { if(!ok) throw Error(msg); }
  function safePath(value,dir=false) {
    const s=String(value).normalize("NFC");
    guard(!s.includes(String.fromCharCode(92)) && !s.includes(":") && s.length<=1024, "压缩包路径不安全或过长");
    const path=dir && s.endsWith("/") ? s.slice(0,-1) : s, parts=path.split("/");
    guard(parts.length<=limits.folders && parts.every(p=>p && p!=="." && p!==".." && p.length<=255 && !p.endsWith(".") && !p.endsWith(" ") &&
      !Array.from(p).some(c=>c.charCodeAt(0)<32 || c.charCodeAt(0)===127)),"压缩包路径不安全，已拒绝打开");
    return path;
  }
  function decodeName(bytes,utf8) {
    try {return new TextDecoder("utf-8",{fatal:true}).decode(bytes);} catch {
      if (!utf8) try {return new TextDecoder("gb18030",{fatal:true}).decode(bytes);}catch {}
      throw Error("压缩包文件名编码不受支持");
    }
  }
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    let c=n;for(let j=0;j<8;j++)c=(c&1)?(c>>>1)^0xedb88320:c>>>1;return c>>>0;
  });
  function crc32(bytes) {let c=0xffffffff;for(const b of bytes)c=(c>>>8)^crcTable[(c^b)&255];return (~c)>>>0;}
  const equal=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);
  function binary(bytes) {
    const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    function slice(p,n){guard(p>=0 && n>=0 && p+n<=bytes.length);return bytes.subarray(p,p+n);}
    function u16(p){guard(p>=0 && p+2<=bytes.length);return v.getUint16(p,true);}
    function u32(p){guard(p>=0 && p+4<=bytes.length);return v.getUint32(p,true);}
    return {slice,u16,u32};
  }
  function consume(budget,size,count=1) {
    guard(Number.isSafeInteger(size) && size>=0 && size<=limits.member,"单个压缩成员超过 64 MiB");
    budget.bytes+=size; budget.count+=count;
    guard(budget.bytes<=limits.expanded,"嵌套解压合计超过 128 MiB");
    guard(budget.count<=limits.entries,"压缩包条目合计超过 1000 项");
  }
  function zipIndex(bytes,budget) {
    const {slice,u16,u32}=binary(bytes), N=bytes.length;
    let end=N-22;
    for (;end>=Math.max(0,N-65557);end--) if(u32(end)===0x06054b50 && end+22+u16(end+20)===N)break;
    guard(end>=Math.max(0,N-65557),"ZIP 尾部损坏或缺失");
    guard(u16(end+4)===0 && u16(end+6)===0 && u16(end+8)===u16(end+10),"请先合并分卷 ZIP");
    const count=u16(end+10), central=u32(end+16), size=u32(end+12);
    guard(count!==65535 && size!==0xffffffff && central!==0xffffffff,"暂不支持 ZIP64");
    guard(central+size===end,"ZIP 目录损坏");
    guard(count<=limits.entries-budget.count,"压缩包条目合计超过 1000 项");
    let at=central;const entries=[],ranges=[];
    for (let i=0;i<count;i++) {
      guard(at+46<=end && u32(at)===0x02014b50,"ZIP 目录记录损坏");
      const flags=u16(at+8),method=u16(at+10),crc=u32(at+16),packed=u32(at+20),unpacked=u32(at+24);
      const n=u16(at+28),extra=u16(at+30),note=u16(at+32),attrs=u32(at+38),header=u32(at+42);
      guard(!(flags&0x2041) && method!==99,"不支持加密 ZIP，请先在本机解密");
      guard(method===0 || method===8,"ZIP 仅支持存储或 Deflate 压缩");
      guard(u16(at+34)===0 && header+30<=central && u32(header)===0x04034b50,"ZIP 本地文件头损坏");
      guard(u16(header+6)===flags && u16(header+8)===method,"ZIP 压缩标志不一致");
      guard((flags&8) || (u32(header+14)===crc && u32(header+18)===packed && u32(header+22)===unpacked),"ZIP 长度或校验字段不一致");
      const raw=slice(at+46,n), name=decodeName(raw,!!(flags&2048));
      guard(n===u16(header+26) && equal(raw,slice(header+30,n)),"ZIP 文件名不一致");
      const pos=header+30+n+u16(header+28);
      guard(pos+packed<=central && (method!==0 || packed===unpacked),"ZIP 成员范围无效");
      const mode=attrs>>>28,dir=name.endsWith("/");
      guard(!mode || mode===8 && !dir || mode===4 && dir,"压缩包包含链接或特殊文件");
      guard(!dir || unpacked===0,"ZIP 文件夹的大小异常");
      const path=safePath(name,dir);consume(budget,unpacked);
      at+=46+n+extra+note;guard(at<=end);ranges.push([header,pos+packed]);
      entries.push({path,dir,size:unpacked,read(){
        const input=slice(pos,packed);let result;
        if (method===0) result=input;
        else {
          guard(window.fflate?.inflateSync,"当前版本没有加载离线解压组件");
          // The output buffer never grows from a forged deflate stream. One sentinel byte catches overflow.
          try {result=window.fflate.inflateSync(input,{out:new Uint8Array(unpacked+1)});}catch {throw Error("ZIP 解压失败，文件可能损坏");}
        }
        guard(result.length===unpacked && crc32(result)===crc,"ZIP 校验失败，数据已损坏");return result;
      }});
    }
    guard(at===end);ranges.sort((a,b)=>a[0]-b[0]);
    for(let i=1;i<ranges.length;i++)guard(ranges[i-1][1]<=ranges[i][0],"ZIP 成员内容重叠");
    return entries;
  }
  // RAR 1.5–4.x stored members only. No RAR decompression engine or executable code.
  function rarIndex(bytes,budget) {
    const {slice,u16,u32}=binary(bytes);
    guard(equal(slice(0,6),[82,97,114,33,26,7]),"RAR 标识损坏");
    guard(bytes[6]===0,"RAR 5 或其他版本。"+convertHint);
    let pos=7, main=false;const entries=[];
    while (pos<bytes.length) {
      const kind=bytes[pos+2], flags=u16(pos+3), n=u16(pos+5),start=pos+n;
      guard(n>=7 && start<=bytes.length && (crc32(slice(pos+2,n-2))&65535)===u16(pos),"RAR 头部校验失败");
      if (kind===0x73) {
        guard(!main && pos===7 && n>=13);guard(!(flags&0x80),"不支持加密 RAR");
        guard(!(flags&0x01),"不支持 RAR 分卷");main=true;pos=start;continue;
      }
      guard(main);
      if (kind===0x7b) {guard(start===bytes.length);break;}
      guard(kind===0x74 && n>=32 && (flags&0x8000),"不支持这个 RAR 成员。"+convertHint);
      guard(!(flags&4),"不支持加密 RAR");
      guard(!(flags&0x303) && bytes[pos+25]===0x30,"仅支持未压缩的 RAR 4 文件。"+convertHint);
      const packed=u32(pos+7),size=u32(pos+11),crc=u32(pos+16),count=u16(pos+26),dir=(flags&0xe0)===0xe0;
      guard(packed===size && start+size<=bytes.length && 32+count<=n && (!dir||!size));
      if (bytes[pos+15]===3) guard([0,4,8].includes(u32(pos+28)>>>12 & 15),"RAR 包含链接或特殊文件");
      const name=decodeName(slice(pos+32,count),false).replaceAll(String.fromCharCode(92),"/");
      const path=safePath(name,dir);consume(budget,size);
      entries.push({path,dir,size,read(){const data=slice(start,size);guard(crc32(data)===crc,"RAR 校验失败");return data;}});
      pos=start+size;
    }
    guard(main);return entries;
  }

  function readArchive(file) {
    const budget={bytes:0,count:0}, members=[];
    const root={name:file.name,dirs:new Map(),files:[],archive:true};
    function dir(parent,name,archive=false) {
      const key=name.toLowerCase();
      guard(!parent.files.some(f=>f.name.toLowerCase()===key),"压缩包文件夹与文件重名");
      const existing=parent.dirs.get(key);
      if(existing){guard(!existing.archive && !archive && existing.name===name,"压缩包路径重名");return existing;}
      const child={name,dirs:new Map(),files:[],archive};parent.dirs.set(key,child);return child;
    }
    function expand(current,node,depth,prefix) {
      guard(depth<=limits.depth,"压缩包嵌套超过 4 层");
      const bytes=current.bytes;guard(bytes instanceof Uint8Array && bytes.length<=limits.bytes,"归档文件超过 128 MiB 或无法读取");
      const kind=ext(current.name);
      guard(kind!=="7z","当前浏览器不直接解码 7z。"+convertHint);
      guard(kind==="zip"||kind==="rar","请选择 ZIP 或 RAR");
      const index=kind==="zip"?zipIndex(bytes,budget):rarIndex(bytes,budget);
      for(const item of index){
        const parts=item.path.split("/"),name=parts.pop();let here=node;
        for (const part of parts) here=dir(here,part);
        if(item.dir){dir(here,name);continue;}
        const key=name.toLowerCase();
        guard(!here.dirs.has(key) && !here.files.some(f=>f.name.toLowerCase()===key),"压缩包内存在同名文件或目录");
        const file={name,bytes:item.read(),path:prefix+item.path};
        if (isPack(name)) expand(file,dir(here,name,true),depth+1,file.path+"/");
        else {here.files.push(file);members.push(file);}
      }
    }
    expand(file,root,1,"");return {root,members,budget};
  }
  const storeName="kantu-local-library",meta="records",files="payloads";
  let dbReady;
  function db() {
    if (dbReady) return dbReady;
    dbReady=new Promise((ok,fail)=>{
      const request=indexedDB.open(storeName,1);
      request.onupgradeneeded=()=>{
        request.result.createObjectStore(meta,{keyPath:"id"});request.result.createObjectStore(files);
      };
      request.onerror=()=>fail(Error("无法打开本机资料库，请检查应用存储权限"));
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();dbReady=null;};ok(db);};
    }).catch(e=>{dbReady=null;throw e;});return dbReady;
  }
  async function transaction(mode,work) {
    const connection=await db();
    return new Promise((resolve,reject)=>{
      const tx=connection.transaction([meta,files],mode), rows=tx.objectStore(meta), data=tx.objectStore(files);
      let result,error;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(error || Error(tx.error?.name==="QuotaExceededError"?"本机存储空间不足，操作未提交":"本机资料库操作失败，未提交修改"));
      try {work(rows,data,x=>{result=x;},e=>{error=e;tx.abort();});}catch(e){error=e;tx.abort();}
    });
  }
  function fieldString(v,n=128){return String(v||"").trim().slice(0,n);}
  function tags(v){return [...new Set((Array.isArray(v)?v:String(v||"").split(/[，,、 ]+/)).map(x=>fieldString(x,48)).filter(Boolean))].slice(0,16);}
  function label(v){
    const s=fieldString(v,255);guard(s && !s.includes("/") && !s.includes(String.fromCharCode(92)) && s!==".." && s!=="." && !Array.from(s).some(c=>c.charCodeAt(0)<32),"文件名无效");return s;
  }
  function recordId(){return crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join("-");}
  async function addMany(items,options={}) {
    guard(items.length>0 && items.length<=limits.batch,"每批请选 1 到 128 个文件");
    let total=0;const queue=[],now=Date.now();
    for (const item of items) {
      const name=label(item.name);
      const bytes=await F.asBytes(item.bytes);total+=bytes.byteLength;
      guard(bytes.length>0 && total<=limits.bytes,"请检查文件是否为空，单批合计最多 128 MiB");
      if (isPack(name)) readArchive({name,bytes});
      const row={id:recordId(),name,alias:name,source:fieldString(item.source||options.source)||"本机导入",
        tags:tags(item.tags||options.tags),favorite:!!(item.favorite||options.favorite),size:bytes.byteLength,
        member:fieldString(item.member||item.path,4096),created:now,opened:0,trashed:0};
      queue.push({row,bytes});
    }
    const added=await transaction("readwrite",(rows,data,done)=>{
      for (const {row,bytes} of queue){rows.add(row);data.add(bytes.slice().buffer,row.id);}done(queue.map(v=>v.row));
    });
    refreshLists();return added;
  }
  const add=async(file,options={})=>(await addMany([file],options))[0];
  function list() {return transaction("readonly",(rows,data,done)=>{const req=rows.getAll();req.onsuccess=()=>done(req.result);});}
  function getFile(id) {
    return transaction("readonly",(rows,data,done,abort)=>{
      const info=rows.get(id);info.onsuccess=()=>{
        const row=info.result;if(!row || row.trashed) return abort(Error("文件已移除，请先恢复记录"));
        const req=data.get(id);req.onsuccess=()=>{
          if(!req.result) return abort(Error("找不到本机副本"));
          done({name:row.name,bytes:new Uint8Array(req.result),source:row.source,tags:row.tags});
        };
      };
    });
  }
  async function update(ids,action,values={}) {
    guard(ids.length,"请先选择文件");
    guard(["favorite","unstar","trash","restore","remove","open","edit"].includes(action),"未知的资料库操作");
    const change={};
    if(action==="edit") {
      if(values.alias!=null)change.alias=label(values.alias);
      if(values.tags!=null)change.tags=tags(values.tags);
      if(values.source!=null)change.source=fieldString(values.source)||"本机导入";
    }
    const now=Date.now();
    await transaction("readwrite",(rows,data,done,abort)=>{
      for(const id of new Set(ids)){
        const req=rows.get(id);req.onsuccess=()=>{
          const r=req.result;
          if(!r || (!!r.trashed!==["restore","remove"].includes(action))) return abort(Error("资料库已更新，请重新选择"));
          if(action==="remove"){rows.delete(id);data.delete(id);return;}
          if(action==="trash")r.trashed=now;
          if(action==="restore")r.trashed=0;
          if(action==="favorite"||action==="unstar")r.favorite=action==="favorite";
          if(action==="open")r.opened=now;
          if(action==="edit"){Object.assign(r,change);if(values.add?.length)r.tags=tags([...r.tags,...values.add]);}
          rows.put(r);
        };
      }
      done(true);
    });
    refreshLists();
  }
  function filter(rows,{section="all",query="",sort="new",source="",after=0,before=Infinity}={}) {
    const term=query.toLowerCase().trim();
    const result=rows.filter(r=>{
      if((section==="trash")!==!!r.trashed || section==="favorites" && !r.favorite || section==="recent" && !r.opened)return false;
      const t=section==="trash"?r.trashed:section==="recent"?r.opened:r.created;
      return (!source || r.source===source) && t>=after && t<before && (!term || [r.alias,r.name,r.member,r.source,...r.tags].some(s=>s.toLowerCase().includes(term)));
    });
    const cmp=(a,b)=>a.localeCompare(b,"zh-CN",{numeric:true});
    return result.sort((a,b)=>{
      if (sort==="name")return cmp(a.alias,b.alias);
      if (sort==="source")return cmp(a.source,b.source)||cmp(a.alias,b.alias);
      const field=sort==="opened"||section==="recent"?"opened":section==="trash"?"trashed":"created";
      return (sort==="old"?a[field]-b[field]:b[field]-a[field])||cmp(a.alias,b.alias);
    });
  }

  const watchers=new Set();
  function refreshLists(){for (const fn of watchers)fn().catch(U.report);}
  const size=n=>n<1024?`${n} B`:n<MB?`${(n/1024).toFixed(1)} KiB`:`${(n/MB).toFixed(1)} MiB`;
  const date=t=>new Date(t).toLocaleString("zh-CN",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",year:"numeric"});
  const el=(text,cls="kl-note",tag="p")=>U.el(tag,text,cls);
  function choice(container,label,opts,value) {
    const wrap=U.el("label",label),input=U.el("select");input.setAttribute("aria-label",label);
    for(const [k,t] of opts){const op=U.el("option",t);op.value=k;input.append(op);}
    if (value!=null)input.value=value;wrap.append(input);container.append(wrap);return input;
  }
  function fillSource(body,init={}) {
    const box=el("","kl-grid","div");body.append(box);
    const source=U.field(box,"来源",init.source||"本机导入"),input=U.field(box,"标签",(init.tags||[]).join("，"));
    source.maxLength=128;input.placeholder="工地，复核";input.maxLength=760;
    return ()=>({source:source.value.trim(),tags:tags(input.value)});
  }
  const projectFile=file=>/^[^.].*[.](?:dxf|dwg|step|stp)$/i.test(file.name) || S.fileHandlers.some(h=>h.matches(file.name));
  function browseArchive(file,done) {
    const {root,members,budget}=readArchive(file);
    const pane=U.sheet("压缩包目录"),body=pane.body,trail=[root];
    const path=el("","kl-path"),list=el("","kl-tree","div"),actions=U.bar();
    body.append(path,el(`${members.length} 份文件 · 累计展开 ${size(budget.bytes)} · 本机只读`),actions,list);
    function render(){
      const node=trail.at(-1);path.textContent=trail.map(d=>d.name).join(" / ");
      list.replaceChildren();actions.replaceChildren();
      if(trail.length>1)actions.append(U.button("上一级",()=>{trail.pop();render();}));
      const selection=[];
      function gather(dir){selection.push(...dir.files);for(const sub of dir.dirs.values())gather(sub);}gather(node);
      if(selection.length) actions.append(U.button("导入本目录",()=>{
        guard(selection.length<=limits.batch,"本目录超过 128 份，请进入子目录或单独导入");
        reviewImport(selection,"归档 · "+file.name);
      },true));
      for(const folder of node.dirs.values()){
        list.append(U.row(folder.name,folder.archive?"嵌套压缩包 · 进入":"文件夹 · 进入",()=>{trail.push(folder);render();}));
      }
      for(const member of node.files){
        const card=el("","kl-item","section"),buttons=U.bar();
        if(canOpen(member))buttons.append(U.button("打开",async()=>{await display(member);if(done)await done();},true));
        buttons.append(U.button("单独导入",()=>reviewImport([member],"归档 · "+file.name)),
          U.button("另存副本",()=>F.save(member.name,member.bytes)));
        card.append(el(member.name,"kl-title","strong"),el(`${size(member.bytes.byteLength)} · `+(canOpen(member)?"可预览":"仅供另存，应用不执行附件")),buttons);list.append(card);
      }
      if (!node.dirs.size&&!node.files.length)list.append(el("此目录为空。"));
      body.scrollTop=0;
    }
    render();return pane;
  }
  function canOpen(file){return isPack(file.name) || Object.hasOwn(imageTypes,ext(file.name)) || ext(file.name)==="pdf" || projectFile(file);}
  async function showImage(file){
    const img=U.el("img","","kl-image");img.alt=file.name;
    const url=URL.createObjectURL(new Blob([file.bytes],{type:imageTypes[ext(file.name)]}));img.src=url;
    try {await img.decode();}catch {URL.revokeObjectURL(url);throw Error("图片无法解码，请检查文件格式与内容");}
    const panel=U.sheet("图片预览");
    panel.body.append(el(file.name,"kl-title","strong"),el(`${img.naturalWidth} × ${img.naturalHeight} · ${size(file.bytes.length)}`),img,U.bar(U.button("另存副本",()=>F.save(file.name,file.bytes))));
    panel.dialog.addEventListener("close",()=>URL.revokeObjectURL(url),{once:true});
  }
  async function display(file) {
    const kind=ext(file.name);
    if(isPack(file.name)) return browseArchive(file);
    if(Object.hasOwn(imageTypes,kind)) { await showImage(file);return; }
    if(kind==="pdf") {await showPdf(file);return;}
    guard(projectFile(file),"此格式仅可另存，资料库不会执行附件");
    await S.openFile({name:file.name,bytes:file.bytes.slice()});
  }
  async function show(id) {
    const file=await getFile(id);
    if(isPack(file.name))browseArchive(file,()=>update([id],"open"));else await display(file);
    await update([id],"open");
  }
  async function pickMany() {
    if(F.pickMany)return F.pickMany(supported,{maxFiles:limits.batch,maxBytes:limits.bytes});
    return new Promise((resolve,reject)=>{
      const input=U.el("input");input.type="file";input.multiple=true;input.accept=supported.map(s=>"."+s).join(",");
      input.oncancel=()=>resolve(null);
      input.onchange=async()=>{
        try {
          const values=Array.from(input.files||[]);if(!values.length)return resolve(null);
          guard(values.length<=limits.batch&&values.reduce((s,f)=>s+f.size,0)<=limits.bytes,"每次最多 128 份，合计 128 MiB");
          const queue=[];for (const f of values) queue.push({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())});resolve(queue);
        } catch(e){reject(e);}
      };input.click();
    });
  }
  function reviewImport(items,source="本机导入") {
    if(!items?.length)return;
    guard(items.length<=limits.batch,"一次最多 128 份文件");
    const total=items.reduce((sum,f)=>sum+f.bytes.byteLength,0);guard(total<=limits.bytes,"单批文件合计超过 128 MiB");
    const {body,close}=U.sheet("导入本机副本");
    body.append(el(`${items.length} 份 · ${size(total)}`,"kl-title","strong"), el("只复制所选内容。原文件和文件夹不变，本机副本不会自动同步。"));
    const fields=fillSource(body,{source});
    const names=el("","kl-import-list","ul");
    for(const file of items) names.append(el(file.path||file.name,"","li"));
    body.append(names,U.bar(U.button("确认导入",async()=>{
      const added=await addMany(items,fields());close();F.toast(`已导入 ${added.length} 份本机副本`);
    },true)));
  }
  function activeDrawing() {
    const view=document.querySelector('[data-kantu-surface="drawing"]');
    return view?.getClientRects().length ? window.KantuDrawing?.getDocument():null;
  }
  async function importCurrent() {
    const drawing=activeDrawing();
    if(drawing) {
      const name=(S.documentName||"未命名").replace(/[.][^.]+$/,"")+".dxf";
      const bytes=window.KantuDxf.encode({...drawing,warnings:[...(drawing.warnings||[])]});
      const file={name,bytes};reviewImport([file],"二维编辑 · DXF 快照");return;
    }
    const current=await F.readCurrent();guard(current,"当前没有可导入的副本，请先打开文件");
    reviewImport([{name:current.name,bytes:await F.asBytes(current.bytes)}],"当前查看");
  }
  async function chooseArchive(){const file=await F.pick(["zip","rar","7z"]);if(file)browseArchive(file);}

  async function showPdf(file) {
    guard(window.KantuPlot?.openPdf,"请加载离线 PDF 组件");
    const pdf=await window.KantuPlot.openPdf(file.bytes), pane=U.sheet("PDF 预览");
    let cursor=1,busy=false;const label=el(""),canvas=U.el("canvas","","kl-pdf");
    const prev=U.button("上一页",()=>draw(cursor-1)),next=U.button("下一页",()=>draw(cursor+1));
    pane.body.append(el(file.name,"kl-title","strong"),U.bar(prev,label,next),canvas);
    pane.dialog.addEventListener("close",()=>pdf.destroy().catch(()=>{}),{once:true});
    async function draw(i) {
      if (busy || i<1 || i>pdf.numPages)return;busy=true;
      try {
        const page=await pdf.getPage(i),base=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:1600/Math.max(base.width,base.height)});
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        await page.render({canvas,canvasContext:canvas.getContext("2d"),viewport,background:"white"}).promise;
        cursor=i;label.textContent=`${cursor} / ${pdf.numPages}`;
      } finally {busy=false;}
    }
    try {await draw(1);} catch(e){pane.close();throw e;}
  }
  function details(row){
    const {body,close}=U.sheet("副本详情");
    body.append(el("原文件名 · "+row.name),el(`导入于 ${date(row.created)} · ${size(row.size)}`));
    if(row.member)body.append(el("包内路径 · "+row.member));
    if(row.opened)body.append(el("最近打开 · "+date(row.opened)));
    const name=U.field(body,"显示名称",row.alias), fields=fillSource(body,row);name.maxLength=255;
    body.append(U.bar(U.button("保存信息",async()=>{await update([row.id],"edit",{...fields(),alias:name.value});close();},true),
      U.button("另存副本",async()=>{const f=await getFile(row.id);await F.save(f.name,f.bytes);}),
      U.button("移至回收站",async()=>{await update([row.id],"trash");close();})));
  }
  function forget(rows) {
    const pane=U.sheet("从本机资料库移除？");
    pane.body.append(el(`将永久移除 ${rows.length} 份本机副本及其资料库记录。操作无法撤销。设备上的原文件不受影响。`),
      U.bar(U.button("取消",pane.close),U.button("确认移除副本",async()=>{await update(rows,"remove");pane.close();},true)));
  }
  function open() {
    const {body,dialog}=U.sheet("本机资料库");body.classList.add("kl-panel");
    const tabs=el("","kl-tabs","div"), listBox=el("","kl-list","div"),selected=new Set(),options=el("","kl-grid","div");
    const batch=el("","kl-batch","div"),controls=el("","kl-buttons","div"),state={section:"all",rows:[],shown:60};
    controls.append(U.button("批量导入",async()=>reviewImport(await pickMany()),true),U.button("导入当前副本",importCurrent),U.button("浏览压缩包",chooseArchive));
    body.append(controls,el("收藏与回收只影响本机副本，不会删除原件。"),tabs);
    const search=U.field(body,"搜索名称、来源或标签","","search");search.placeholder="输入文件名、微信或项目标签";
    const source=choice(options,"来源筛选",[["","全部来源"]]);
    const sort=choice(options,"排序",[["new","最新时间"],["old","最早时间"],["name","文件名"],["source","来源名称"],["opened","最近打开"]]);
    const dates=el("","kl-grid","div"),dateBox=U.el("details"),after=U.field(dates,"起始日期","","date"),before=U.field(dates,"结束日期","","date");
    const clearDates=U.button("清除日期",()=>{after.value=before.value="";changed();});
    dateBox.append(U.el("summary","按日期筛选"),dates,clearDates);
    body.append(options,dateBox,batch,listBox);
    for(const [key,text] of [["all","全部"],["favorites","收藏"],["recent","最近"],["trash","回收站"]]) {
      const b=U.button(text,()=>{state.section=key;sort.value="new";source.value=search.value=after.value=before.value="";changed();});
      b.dataset.klSection=key;tabs.append(b);
    }
    function localDate(input,next=false) {
      if(!input.value)return next?Infinity:0;
      const [y,m,d]=input.value.split("-").map(Number);return new Date(y,m-1,d+(next?1:0)).getTime();
    }
    function shown(){return filter(state.rows,{section:state.section,source:source.value,query:search.value,sort:sort.value,after:localDate(after),before:localDate(before,true)});}
    function selection(rows) {
      const trash=state.section==="trash",ids=[...selected];
      batch.replaceChildren(el(ids.length?`已选 ${ids.length} / ${rows.length}`:`共 ${rows.length} 份`));
      if(!rows.length)return;
      const bar=U.bar(U.button(ids.length===rows.length?"取消全选":"全选",()=>{
        if(ids.length===rows.length)selected.clear();else rows.forEach(r=>selected.add(r.id));render();
      }));batch.append(bar);
      if(!ids.length)return;
      if(trash)bar.append(U.button("批量恢复",()=>update(ids,"restore")),U.button("移除所选",()=>forget(ids)));
      else {
        const starred=rows.every(r=>!selected.has(r.id)||r.favorite);
        bar.append(U.button(starred?"取消收藏":"批量收藏",()=>update(ids,starred?"unstar":"favorite")),
          U.button("编辑标签",()=>{
            const p=U.sheet("追加来源和标签");
            const input=U.field(p.body,"统一来源（空白不改）"), more=U.field(p.body,"追加标签");
            p.body.append(U.bar(U.button("应用到所选",async()=>{
              const change={add:tags(more.value)};if(input.value.trim())change.source=input.value;
              await update(ids,"edit",change);p.close();
            },true)));
          }),U.button("移至回收站",()=>update(ids,"trash")));
      }
    }
    function render() {
      const results=shown(),trash=state.section==="trash";
      for (const b of tabs.children)b.setAttribute("aria-pressed",String(b.dataset.klSection===state.section));
      selection(results);listBox.replaceChildren();
      if (!results.length) {
        const messages={all:"可批量导入图纸，或只读浏览 ZIP。",favorites:"点文件旁的收藏按钮，可在这里快速找到。",recent:"从资料库打开成功后，会出现在这里。",trash:"回收站为空。"};
        listBox.append(el(search.value||source.value||after.value||before.value?"没有符合筛选条件的副本。":messages[state.section]));
      }
      for(const r of results.slice(0,state.shown)){
        const card=el("","kl-item","section"),line=el("","kl-line","div"),checkbox=U.el("input");checkbox.type="checkbox";
        checkbox.setAttribute("aria-label","选择 "+r.alias);checkbox.checked=selected.has(r.id);
        checkbox.onchange=()=>{if(checkbox.checked)selected.add(r.id);else selected.delete(r.id);selection(results);};
        const data=el("","kl-desc","div"),time=trash?r.trashed:state.section==="recent"||sort.value==="opened"?r.opened:r.created;
        data.append(el(r.alias,"kl-title","strong"),el(`${r.source} · ${size(r.size)} · ${time?date(time):"尚未打开"}`));
        if(r.tags.length)data.append(el(r.tags.map(t=>"#"+t).join("  "),"kl-tags"));
        if(r.member)data.append(el(r.member));
        line.append(checkbox,data);card.append(line);
        if (trash)card.append(U.bar(U.button("恢复",()=>update([r.id],"restore")),U.button("永久移除",()=>forget([r.id]))));
        else {
          const buttons=U.bar();
          if(canOpen(r))buttons.append(U.button(isPack(r.name)?"进入目录":"打开",()=>show(r.id),true));
          buttons.append(U.button(r.favorite?"取消收藏":"收藏",()=>update([r.id],r.favorite?"unstar":"favorite")),U.button("详情",()=>details(r)));
          card.append(buttons);
        }
        listBox.append(card);
      }
      if(results.length>state.shown) listBox.append(U.button(`显示更多（余 ${results.length-state.shown}）`,()=>{state.shown+=60;render();}));
    }
    function changed(){selected.clear();state.shown=60;render();}
    search.oninput=changed;source.onchange=sort.onchange=after.onchange=before.onchange=changed;
    async function refresh(){
      const values=await list();if(!dialog.open)return;state.rows=values;
      const previous=source.value;source.replaceChildren();
      for (const item of ["",...new Set(values.map(r=>r.source).sort())]) {const op=U.el("option",item||"全部来源");op.value=item;source.append(op);}
      if(values.some(r=>r.source===previous))source.value=previous;changed();
    }
    watchers.add(refresh);dialog.addEventListener("close",()=>watchers.delete(refresh),{once:true});refresh().catch(U.report);return dialog;
  }
  window.KantuLibrary=Object.freeze({open,add,addMany,list,show,getFile,openArchive:browseArchive,readArchive,filter,limits});
  if(S){
    S.register("library","本机资料库","常用图纸、最近打开、压缩包目录与回收站",open,"home");
    S.register("library-current","导入当前副本","在本机资料库保存此刻的 DXF 快照，原件不变",importCurrent);
    S.fileHandlers.push({matches:isPack,open:browseArchive});
  }
})();
