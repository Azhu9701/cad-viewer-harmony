// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit transfers only. A server session lives in this closure, never in storage.
(() => {
  "use strict";
  const UI = window.KantuUI, F = window.KantuFiles, studio = window.KantuStudio;
  const { el, field, bar } = UI, transfer = window.KantuCloudTransfer;
  const views = [], limit = 128 * 1024 * 1024;
  const roles = { owner: "所有者", editor: "编辑", commenter: "评论", viewer: "查看" };
  const writable = w => w.role === "owner" || w.role === "editor";
  const talk = w => writable(w) || w.role === "commenter";
  const stamp = t => new Date(t * 1000).toLocaleString("zh-CN", { hour12: false });
  const size = n => n >= 1048576 ? (n / 1048576).toFixed(1) + " MiB" : n >= 1024 ? (n / 1024).toFixed(1) + " KiB" : n + " B";
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, "0")).join("");
  let account = null, selected = null, opened = null;
  class Problem extends Error {
    constructor(message, code, current) { super(message); this.code = code; this.current = current; }
  }
  const id = value => {
    if (!/^[a-f0-9]{32}$/.test(value)) throw new Problem("服务返回的标识不正确");
    return value;
  };
  const W = w => "/v1/workspaces/" + id(w.id);
  const filePath = fid => "/v1/files/" + id(fid);
  function origin(value) {
    let url;
    try { url = new URL(value.trim()); } catch { throw new Problem("请输入完整的团队服务地址"); }
    const loopback = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/.test(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
      throw new Problem("请输入 HTTPS 地址。仅本机回环地址允许 HTTP");
    }
    if (url.username || url.password || url.hash || url.search || /[?#\\]/.test(value) || !/^[/a-zA-Z0-9_.~-]*$/.test(url.pathname)) {
      throw new Problem("请填写服务根地址，去掉账号、密码、参数和片段");
    }
    return url.origin + url.pathname.replace(/\/+$/, "");
  }
  function check(s) {
    if (account !== s) throw new DOMException("会话已切换", "AbortError");
  }
  function clearSession() {
    if (opened && F.current() === opened.file) F.remember(null);
    const old = account; account = null; selected = null; opened = null;
    if (old) { old.token = ""; old.pending.forEach(c => c.abort()); }
    for (const v of [...views].reverse()) v.dismiss();
  }
  const errors = {
    chunk_checksum:"文件块校验未通过，请重新选择原件", file_checksum:"整份文件校验失败，请取消会话并重新选择原件",
    chunk_conflict:"该块与已接收内容不同，未覆盖原块", upload_expired:"上传会话已过期，请重新上传",
    incomplete:"传输仍有缺块，请继续上传", upload_limit:"待传任务已达上限，请先完成或取消其他上传",
    project_conflict:"项目设置已改变，请重新读取后再编辑", preview_missing:"请选择该版本的预览画面",
    restore_conflict:"原目录有同名项，请先移动或重命名冲突项，整批尚未恢复",
    parent_trashed:"请先恢复上级目录，再恢复本批次", upload_completed:"此文件已提交，请刷新核对版本",
    zip_limit:"请选择不超过 1000 项且 ZIP 合计不超过 256 MiB 的内容",
    zip_name:"打包路径过长或名称冲突，请检查目录层级和同名文件",
    live_duplicate:"此账号已在另一台设备加入", live_capacity:"在线会话已满，请稍后再试",
    live_missing:"请先由项目所有者或编辑者发起审图", live_version:"房间已固定到另一版本，请从版本记录进入",
    invalid_credentials: "账号或密码不正确", invalid_request: "请检查名称、账号、期限和提交内容",
    forbidden: "没有操作权限。请刷新项目或联系所有者", not_found: "项目、成员或文件不存在，或已无访问权限",
    origin_denied: "服务未允许当前应用来源，请检查服务器配置", name_taken: "同名文件或目录已存在，请另取名称",
    project_limit: "项目数量已达上限", space_limit: "项目空间不足", version_conflict: "线上已有更新，未覆盖任何版本",
    file_archived: "文件已归档，请先到项目的已归档文件中取消归档",
    archived: "讨论已经归档，请先重新打开", already_decided: "审批已经结束，请刷新",
    unavailable: "发放已过期或已被收回", not_claimed: "请先领取图纸", busy: "服务繁忙，请稍后再试"
  };
  async function request(s, path, method = "GET", data, key, binary = false, options = {}) {
    const login = path === "/v1/login";
    if (!login) check(s);
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), binary || data instanceof Uint8Array ? 120000 : 30000);
    s.pending.add(ctrl);
    const cancel = () => ctrl.abort();
    options.signal?.addEventListener("abort",cancel,{once:true});
    if (options.signal?.aborted) cancel();
    const headers = {};
    if (options.range) headers.Range=options.range;
    if (!login) headers.Authorization = "Bearer " + s.token;
    if (key) headers["Idempotency-Key"] = key;
    let body;
    if (data instanceof Uint8Array) { headers["Content-Type"] = "application/octet-stream"; body = data; }
    else if (data !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(data); }
    try {
      const response = await fetch(s.base + path, { method, headers, body, signal: ctrl.signal,
        redirect: "error", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
      if (!login) check(s);
      if (!response.ok) {
        const info = await response.json().catch(() => ({})), code = info?.error?.code;
        if (!login && response.status === 401 && account === s) {
          clearSession(); F.toast("登录已过期，请重新连接。已保存的草稿仍在本机");
          throw new DOMException("会话过期", "AbortError");
        }
        const message = Object.hasOwn(errors, code) ? errors[code] : response.status === 413 ? "文件超过服务限制" : "请求未完成（" + response.status + "）";
        const error = new Problem(message, code, info?.currentVersion);
        error.status=response.status;
        error.retryable=[408,429,502,503,504].includes(response.status);
        throw error;
      }
      if (binary === "zip") return await transfer.saveZip(response,F,options.name,ctrl.signal);
      if (binary) {
        const expected = Number(response.headers.get("Content-Length"));
        if (options.range && (response.status!==206 || expected!==options.length)) throw new Problem("服务未正确响应分段下载，已停止接收");
        if (expected > limit) throw new Problem("文件超过打开上限，请用断点下载另存文件");
        if (!Number.isSafeInteger(expected) || expected < 1) throw new Problem("服务没有提供有效文件大小");
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.byteLength !== expected) throw new Problem("文件接收不完整，请重新下载");
        const digest = response.headers.get("X-Content-Sha256");
        if (options.range) {
          check(s);
          return {bytes, status:response.status, range:response.headers.get("Content-Range"),
            version:response.headers.get("X-File-Version"), fileHash:digest, digest:response.headers.get("X-Chunk-Sha256")};
        }
        if (digest && crypto.subtle) {
          const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
          if (Array.from(hash, b => b.toString(16).padStart(2, "0")).join("") !== digest) throw new Problem("文件校验失败，请重新下载");
        }
        if (digest && !crypto.subtle && transfer.hash(bytes)!==digest) throw new Problem("文件校验失败，请重新下载");
        check(s); return bytes;
      }
      const result = await response.json();
      if (!login) check(s);
      return result;
    } catch (e) {
      if (options.signal?.aborted || (!login && account !== s)) throw new DOMException("操作已中止","AbortError");
      if (e instanceof Problem || e instanceof transfer.TransferError || e?.name==="AbortError" && !ctrl.signal.aborted) throw e;
      const error = new Problem(ctrl.signal.aborted ? "连接超时，请检查网络后重试" : "无法连接团队服务，请检查地址、网络和服务器跨域设置");
      error.retryable=true; throw error;
    } finally { clearTimeout(timer); s.pending.delete(ctrl); options.signal?.removeEventListener("abort",cancel); }
  }
  const post = (s, path, body, key = newId()) => request(s, path, "POST", body, key);
  async function list(s, path) {
    const data = await request(s, path);
    if (!Array.isArray(data.items)) throw new Problem("服务返回的列表格式不正确");
    return data.items;
  }

  // Store bytes separately so opening an archive list never loads every drawing.
  function transaction(mode, work) {
    return new Promise((resolve, reject) => {
      const failed = () => reject(new Problem("本机存储不可用或空间不足，请检查权限或先另存文件"));
      const open = indexedDB.open("kantu-projects", 1);
      open.onerror = open.onblocked = failed;
      open.onupgradeneeded = () => {
        open.result.createObjectStore("index", { keyPath: "id" }).createIndex("scope", "scope");
        open.result.createObjectStore("contents");
      };
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction(["index", "contents"], mode);
        let result;
        tx.oncomplete = () => { db.close(); resolve(result?.result); };
        tx.onabort = () => { db.close(); failed(); };
        try { result = work(tx.objectStore("index"), tx.objectStore("contents")); }
        catch { tx.abort(); }
      };
    }).catch(() => { throw new Problem("本机存储不可用或空间不足，请检查权限或先另存文件"); });
  }
  function scope(s) { return s ? JSON.stringify([s.base, s.user.id]) : "local"; }
  async function store(s, file, target = null) {
    if (s) check(s);
    const bytes = await F.asBytes(file.bytes);
    if (!bytes.length || bytes.byteLength > limit) throw new Problem("请选取非空且不超过 128 MiB 的图纸");
    const meta = { id: newId(), scope: scope(s), name: file.name, size: bytes.length, at: Date.now() / 1000, target };
    await transaction("readwrite", (index, contents) => { index.add(meta); contents.add(bytes, meta.id); });
    return meta;
  }
  async function readCopy(s, meta) {
    if (s) check(s);
    if (scope(s) !== meta.scope) throw new Problem("请使用存档对应的账号");
    const bytes = await transaction("readonly", (_, contents) => contents.get(meta.id));
    if (!bytes) throw new Problem("存档已被删除，请刷新列表");
    if (s) check(s);
    return { name: meta.name, bytes };
  }
  function removeCopy(meta) {
    return transaction("readwrite", (index, contents) => { index.delete(meta.id); contents.delete(meta.id); });
  }
  function panel(title, render) {
    const v = UI.sheet(title); views.push(v);
    v.dialog.classList.add("kc-panel");
    const lifetime = new AbortController(); v.signal = lifetime.signal;
    v.dialog.addEventListener("close",() => lifetime.abort(),{once:true});
    // The host back dispatcher calls dialog.close() directly. Guard only this instance.
    const close = v.dialog.close.bind(v.dialog);
    v.dismiss = () => { lifetime.abort(); close(); };
    v.dialog.close = () => {
      const dirty = [...v.body.querySelectorAll("[data-kc-draft]")].some(input => input.value.trim());
      if (dirty && v.dialog.open && views.filter(p => p.dialog.open).at(-1) === v) {
        confirm("放弃未发送的文字", "返回后，尚未提交的内容将被清除。", "放弃并返回", v.dismiss);
      } else v.dismiss();
    };
    v.dialog.addEventListener("cancel", e => { e.preventDefault(); v.dialog.close(); });
    if (views.some(other => other !== v && other.dialog.open)) v.head.querySelector("button").textContent = "返回";
    v.dialog.addEventListener("close", () => {
      views.splice(views.indexOf(v), 1);
      if (!views.some(item => item.dialog.open)) selected = null;
    }, { once: true });
    const notice = el("div", "", "kc-notice"); notice.setAttribute("role", "status");
    v.head.after(notice);
    v.say = (text, bad = false) => { notice.textContent = text; notice.classList.toggle("kc-bad", bad); };
    v.run = async action => {
      if (!v.dialog.open || v.busy) return;
      v.busy = true; v.say(""); v.body.setAttribute("aria-busy", "true");
      try { await action(); } catch (e) {
        if (e?.name !== "AbortError") {
          const message = e instanceof Problem || e instanceof transfer.TransferError ? e.message : "操作未完成，请检查文件和服务配置后重试";
          if (v.dialog.open) v.say(message, true); else F.toast(message);
        }
      } finally { v.busy = false; v.body.removeAttribute("aria-busy"); }
    };
    v.btn = (label, action, primary = false) => UI.button(label, () => v.run(action), primary);
    v.row = (label, note, action) => UI.row(label, note, () => v.run(action));
    v.draw = async () => { if (v.dialog.open) { v.body.replaceChildren(); await render(v); } };
    v.reload = () => v.run(v.draw);
    v.reload(); return v;
  }
  const note = t => el("p", t);
  function draftField(box, label, type = "text") {
    const input = field(box,label,"",type); input.dataset.kcDraft = ""; return input;
  }
  const heading = t => el("h3", t);
  function block(box, name, detail = "") {
    const item = el("section", "", "kc-item"); item.append(el("strong", name));
    if (detail) item.append(note(detail)); box.append(item); return item;
  }
  function value(input) {
    const v = input.value.trim(); if (!v) { input.focus(); throw new Problem("请先填写" + input.parentElement.firstChild.textContent); } return v;
  }
  function combo(box, label, entries) {
    const wrap = el("label", label), select = el("select");
    for (const [key, text] of entries) select.add(new Option(text, key));
    wrap.append(select); box.append(wrap); return select;
  }
  const ttl = box => combo(box, "有效期", [[3600, "1 小时"], [86400, "1 天"], [604800, "7 天"], [2592000, "30 天"]]);
  function confirm(title, detail, label, action) {
    panel(title, v => v.body.append(note(detail), bar(v.btn(label, async () => { await action(); v.close(); }, true), v.btn("取消", v.close))));
  }
  function openInStudio(file, source = null) {
    const start = async () => {
      await studio.openFile(file);
      if (F.current() === file) opened = source ? { ...source, file } : null;
    };
    const drawing = document.querySelector('[data-kantu-surface="drawing"]');
    if (drawing?.getClientRects().length) {
      confirm("打开另一份图纸", "将替换当前编辑内容。如有未保存的修改，请先取消并保存。", "继续打开", start);
    } else return start();
  }
  function choose(title, use, allowCurrent = true) {
    return panel(title, v => {
      const select = async file => { if (file && v.dialog.open) { await use(file); v.close(); } };
      if (allowCurrent && selected) v.body.append(v.row("使用当前内容", selected.name + " · " + size(selected.bytes.byteLength), () => select(selected)));
      else if (allowCurrent && F.current() && !opened) v.body.append(v.row("使用已打开文件", F.current().name, async () => select(await F.readCurrent())));
      v.body.append(v.row("选择本机文件", "从文件管理器读取图纸或审阅包", async () => select(await F.pick(["dwg","dxf","stp","step","pdf","kantureview"]))),
        v.row("选择离线档", "从本机档案中选择", () => archive(null, select)));
    });
  }
  function archive(s, select = null) {
    panel(s ? "团队草稿" : "本机离线档", async v => {
      if (s) check(s);
      const refresh = () => v.draw();
      if (!s && !select) v.body.append(v.btn("存入本机", () => choose("存入本机", async file => {
        await store(null, file); await refresh(); v.say("已存入本机，无需联网即可打开");
      }), true));
      v.body.append(note(s ? "仅此账号可在应用内查看。提交失败后，草稿仍在本机。" : "仅保存在这台设备，清除应用数据也会删除存档。重要文件请另存。"));
      const saved = await transaction("readonly", index => index.index("scope").getAll(scope(s)));
      if (s) check(s);
      if (!saved.length) v.body.append(note(s ? "没有待同步的草稿" : "暂无本机存档"));
      for (const meta of saved.sort((a, b) => b.at - a.at)) {
        const detail = size(meta.size) + " · " + stamp(meta.at);
        const read = () => readCopy(s, meta);
        if (select) {
          v.body.append(v.row(meta.name, detail, async () => { await select(await read()); v.close(); })); continue;
        }
        const item = block(v.body, meta.name, detail), t = meta.target;
        const actions = bar(v.btn("打开图纸", async () => openInStudio(await read(), t ? { scope: meta.scope, ...t } : null)),
          v.btn("另存", async () => F.save(meta.name, (await read()).bytes)));
        if (t) {
          item.append(note(t.project + " · " + (t.fid ? "基于 V" + t.base : "新文件")));
          actions.prepend(v.btn("重新同步", async () => sendDraft(v, s, meta, await read(), refresh), true));
        } else actions.append(v.btn("上传到项目", async () => {
          selected = await read(); v.close(); connectOrBrowse();
        }));
        actions.append(v.btn("删除", () => confirm("删除本机存档", meta.name + " 将从本机移除，无法撤销。", "确认删除", async () => { await removeCopy(meta); await refresh(); })));
        item.append(actions);
      }
    });
  }

  function connectOrBrowse() {
    if (account) return projects(account);
    panel("连接团队服务", v => {
      v.body.append(note("只连接你指定的服务器。登录后仍需手动选择要上传的图纸。"));
      const host = field(v.body, "服务地址", "", "url"), user = field(v.body, "账号"), pass = field(v.body, "密码", "", "password");
      host.placeholder = "https://cad.example.org"; host.autocapitalize = "off"; user.autocapitalize = "off";
      pass.autocomplete = "off"; user.autocomplete = "off";
      const pending = new Set();
      v.dialog.addEventListener("close", () => { pass.value = ""; if (account?.pending !== pending) pending.forEach(c => c.abort()); });
      v.body.append(v.btn("连接并登录", async () => {
        const base = origin(value(host)), username = value(user);
        if (!pass.value) throw new Problem("请填写密码");
        const next = { base, pending }, body = { username, password: pass.value };
        pass.value = "";
        const info = await request(next, "/v1/login", "POST", body);
        if (!v.dialog.open) return;
        if (!info.user || typeof info.user.username !== "string" || !info.token || typeof info.token !== "string") throw new Problem("服务返回的账号信息不完整");
        id(info.user.id); account = Object.assign(next, { user: info.user, token: info.token });
        v.close();
        const home = views.find(view => view.dialog.open);
        if (home) await home.draw();
        projects(account);
      }, true), note("令牌只保留在内存中。使用公共设备后请退出登录。"));
    });
  }
  async function logout(s) {
    try { await request(s, "/v1/logout", "POST"); }
    catch { F.toast("本机已退出，服务器会话未确认注销"); }
    finally { if (account === s) { clearSession(); open(); } }
  }
  function open(file) {
    selected = file?.bytes ? file : null;
    panel("项目协作", v => {
      const s = account;
      const hero = block(v.body, selected ? "当前图纸" : "本机文件", selected ? selected.name + " · " + size(selected.bytes.byteLength) : "无需账号，离线保存并重新打开图纸");
      hero.classList.add("kc-hero");
      if (selected) hero.append(v.btn("保存当前图纸到本机", async () => { await store(null, selected); v.say("已存入本机离线档"); }, true));
      v.body.append(v.row("本机离线档", "存入、打开、另存或删除", () => archive(null)),
        v.row(s ? "团队项目" : "连接团队服务", s ? s.user.username + " · " + s.base : "手动连接自部署服务，未连接时不传输文件", connectOrBrowse));
      if (s) v.body.append(v.row("团队草稿", "离线查看或手动重新同步", () => archive(s)), v.btn("退出登录", () => logout(s)));
    });
  }
  function contacts(s,chooseUser) {
    panel("常用联系人",async v=>{
      const path="/v1/contacts";
      const name=field(v.body,"联系人账号"), remark=field(v.body,"联系人备注");
      v.body.append(note("仅可添加与你同项目的其他成员，备注只对自己可见。"),v.btn("保存联系人",async()=>{
        await post(s,path,{username:value(name),remark:remark.value.trim()}); await v.draw();
      },true));
      for (const person of await list(s,path)) {
        const item=block(v.body,person.username,person.remark), buttons=bar();
        if (chooseUser) buttons.append(v.btn("选用账号",()=>{chooseUser(person.username);v.dismiss();},true));
        buttons.append(v.btn("编辑备注",()=>{name.value=person.username;remark.value=person.remark;remark.focus();}),
          v.btn("删除联系人",()=>confirm("删除联系人",person.username+" 的联系人记录将被移除，不改变项目权限。","确认移除",async()=>{
            await request(s,path+"/"+id(person.id),"DELETE",undefined,newId()); await v.draw();
          })));
        item.append(buttons);
      }
    });
  }
  const contactButton=(v,s,target)=>v.btn("从联系人选择",()=>contacts(s,name=>{target.value=name;}));
  function savedFiles(s,favorites) {
    panel(favorites ? "我的收藏" : "最近打开",async v=>{
      const [files,projects]=await Promise.all([list(s,favorites ? "/v1/favorites" : "/v1/recent"),list(s,"/v1/workspaces")]);
      const work=new Map(projects.map(w=>[w.id,w]));
      if (!files.length) v.body.append(note(favorites ? "尚未收藏项目文件" : "还没有打开过项目文件"));
      for (const f of files) {
        const w=work.get(f.workspaceId); if (!w) continue;
        v.body.append(v.row(f.name,w.name+" · V"+f.version+(f.lastOpenedAt ? " · "+stamp(f.lastOpenedAt) : ""),()=>documentView(v,s,w,f)));
      }
    });
  }
  function editTalk(v,s,w,item,model,isReply=false) {
    const mine=model.author===s.user.username; if(!talk(w) || !mine && !writable(w)) return;
    const route=(isReply ? "/v1/replies/" : "/v1/comments/")+id(model.id), label=isReply ? "回复" : "评论";
    const actions=bar();
    if (mine) actions.append(v.btn("修改"+label,()=>panel("修改"+label,child=>{
      const body=field(child.body,"修改内容",model.text,"textarea");
      const location=isReply ? null : field(child.body,"位置或图号",model.anchor?.location || "");
      child.body.append(child.btn("保存修改",async()=>{
        const patch={text:value(body)};
        if (location) patch.anchor={...model.anchor,location:location.value.trim()};
        await request(s,route,"PATCH",patch,newId()); child.dismiss(); await v.draw();
      },true));
    })));
    actions.append(v.btn("删除"+label,()=>confirm("删除"+label,isReply ? "删除后不可恢复。" : "会同时删除所有回复，无法撤销。","确认删除"+label,async()=>{
      await request(s,route,"DELETE",undefined,newId()); await v.draw();
    })));
    item.append(actions);
  }
  function allComments(s,w) {
    panel("全部批注",async v=>{
      const author=field(v.body,"作者账号（可选）"), status=combo(v.body,"批注状态",[["all","全部"],["0","未归档"],["1","已归档"]]);
      const result=el("div");
      async function filter() {
        const key=author.value.trim(), params="?archived="+status.value+(key ? "&author="+encodeURIComponent(key) : "");
        const rows=await list(s,W(w)+"/comments"+params); result.replaceChildren();
        if (!rows.length) result.append(note("没有匹配的批注"));
        for (const c of rows) {
          const file={id:c.fileId,name:c.name,workspaceId:w.id};
          const item=block(result,c.name+" · V"+c.version+" · "+c.author+(c.archived ? " · 已归档" : ""),c.text);
          item.append(bar(v.btn("查看讨论",()=>comments(s,w,file,c.version)),v.btn("打开对应版",()=>openVersion(s,file,c.version))));
        }
      }
      v.body.append(v.btn("查找批注",filter,true),result); await filter();
    });
  }

  function projects(s) {
    panel("团队项目", async v => {
      check(s);
      v.body.append(note(s.user.username + " · " + s.base),bar(v.btn("刷新", v.draw), v.btn("团队草稿", () => archive(s)),
        v.btn("收件箱", () => deliveries(s)), v.btn("退出登录", () => logout(s))));
      v.body.append(bar(v.btn("最近打开",()=>savedFiles(s,false)),v.btn("我的收藏",()=>savedFiles(s,true)),v.btn("常用联系人",()=>contacts(s))));
      const create = field(v.body, "项目名称");
      v.body.append(v.btn("创建项目", async () => { await post(s, "/v1/workspaces", {name:value(create)}); await v.draw(); },true));
      const [items, quota] = await Promise.all([list(s, "/v1/workspaces"),request(s, "/v1/usage")]);
      v.body.append(note("已创建 " + quota.projectCount + (quota.projectLimit ? " / " + quota.projectLimit : "") + " 个项目 · 已用 " + size(quota.spaceUsed) + (quota.spaceLimit ? " / " + size(quota.spaceLimit) : "")));
      if (!items.length) v.body.append(note("还没有项目。可创建项目，或请所有者将你加入团队。"));
      for (const w of items) v.body.append(v.row(w.name,roles[w.role] || "无权限", () => project(s,w)));
    });
  }
  const stages={active:"进行中",paused:"暂停",completed:"已完成",archived:"归档标记"};
  function folderNames(folders) {
    const byId=new Map(folders.map(item=>[item.id,item]));
    return key=>{
      const names=[], seen=new Set();
      while(byId.has(key) && !seen.has(key)) {
        const d=byId.get(key); seen.add(key); names.unshift(d.name); key=d.parentId;
      }
      return ["根目录",...names].join(" / ");
    };
  }
  function projectInfo(parent,s,w) {
    panel("项目设置",async v=>{
      const route=W(w)+"/project", item=await request(s,route);
      if (w.role!=="owner") {
        block(v.body,item.name,stages[item.status]).append(note(item.description || "未填写项目说明"));return;
      }
      const name=field(v.body,"项目名称",item.name), desc=field(v.body,"项目说明",item.description,"textarea");
      const stage=combo(v.body,"项目状态",Object.entries(stages)); stage.value=item.status;
      name.maxLength=120; desc.maxLength=4096;
      v.body.append(note("状态用于项目分类，暂停和归档标记不会更改成员权限。"),bar(v.btn("保存项目设置",async()=>{
        const changed=await request(s,route,"PATCH",{name:value(name),description:desc.value,status:stage.value,expectedRevision:item.revision},newId());
        w.name=changed.name; v.dismiss(); await parent.reload(); parent.say("已保存项目设置");
      },true), v.btn("重新读取",()=>confirm("丢弃本次修改","重新读取将替换当前输入。","确认读取",v.draw))));
    });
  }
  function moveFile(v,parent,s,w,f) {
    panel("移动或重命名",async child=>{
      const folders=await list(s,W(w)+"/folders"), names=folderNames(folders);
      const name=field(child.body,"文件名称",f.name), baseVersion=f.version;
      const to=combo(child.body,"目标目录",[["","根目录"],...folders.map(x=>[x.id,names(x.id)])]); to.value=f.folderId;
      child.body.append(child.btn("保存位置和名称",async()=>{
        const title=value(name);
        if (extension(title)!==extension(f.name)) throw new Problem("请保留文件原有的扩展名");
        const moved=await request(s,filePath(f.id),"PATCH",{name:title,folderId:to.value,baseVersion},newId());
        if (moved.id!==f.id) throw new Problem("未能确认文件位置，请刷新核对");
        Object.assign(f,moved); child.dismiss(); v.dismiss(); await parent.reload(); parent.say("已保存 · "+names(moved.folderId)+" / "+moved.name);
      },true));
    });
  }
  function batchFiles(parent,s,w,folders,files) {
    panel("批量管理",v=>{
      const rows=[];
      const all=toggle(v.body,"全选当前目录",false);
      all.onchange=()=>rows.forEach(r=>{r.input.checked=all.checked;});
      for (const [kind,items,prefix] of [["folderIds",folders,"目录 · "],["fileIds",files,""]]) {
        for (const item of items) {
          const input=toggle(v.body,prefix+item.name,false); rows.push({kind,id:item.id,input});
          input.onchange=()=>{all.checked=rows.every(r=>r.input.checked);all.indeterminate=!all.checked && rows.some(r=>r.input.checked);};
        }
      }
      function selection() {
        const data={fileIds:[],folderIds:[]};
        for (const r of rows) if (r.input.checked) data[r.kind].push(id(r.id));
        if (!data.fileIds.length && !data.folderIds.length) throw new Problem("请勾选文件或目录");
        return data;
      }
      const actions=bar(v.btn("打包下载 ZIP",async()=>{
        await request(s,W(w)+"/export","POST",selection(),undefined,"zip",{name:w.name+".zip",signal:v.signal});
        v.say("已请求另存 ZIP 文件");
      },true));
      if(writable(w)) actions.append(v.btn("移入回收站",()=>{
        const data=selection();
        confirm("移入回收站",`已选 ${data.fileIds.length} 个文件和 ${data.folderIds.length} 个目录。包括下层文件。已有分享和发放将永久撤销，恢复后也不会重新生效。`,"确认移入",async()=>{
          await post(s,W(w)+"/trash",data); v.dismiss(); await parent.reload(); parent.say("已移入项目回收站");
        });
      }));
      v.body.append(note("选择目录会包含子目录和已归档图纸。打包最多 1000 项、256 MiB。"),actions);
    });
  }
  function trash(parent,s,w) {
    panel("项目回收站",async v=>{
      const route=W(w)+"/trash", items=await list(s,route);
      if (!items.length) v.body.append(note("回收站为空"));
      for (const r of items) {
        const node=block(v.body,r.actor+" · "+stamp(r.createdAt),r.files.length+" 个文件 · "+r.folders.length+" 个目录");
        node.append(note([...r.folders,...r.files].map(e=>e.name).join("、")),v.btn("整批恢复",()=>confirm("恢复到原目录",
          "原有分享、发放保持撤销。如有同名文件，请先改名或移动。","确认整批恢复",async()=>{
            await post(s,route+"/"+id(r.id)+"/restore",{}); await v.draw(); await parent.reload(); v.say("已恢复整批文件");
          })));
      }
    });
  }
  function project(s,w) {
    let folder="", cursor=0, timer, generation=0, keyword="", sort="updated", times=0;
    const path=W(w);
    const v=panel(w.name,async view=>{
      clearTimeout(timer); const run=++generation;
      const state=el("div","正在读取项目…","kc-online"); state.setAttribute("role","status");
      view.body.append(state,bar(view.btn("刷新",view.draw),view.btn("断点传输",()=>transfers(s,w)),
        view.btn("项目设置",()=>projectInfo(view,s,w))));
      const actions=bar(view.btn("项目消息",()=>messages(s,w)),view.btn("审批记录",()=>approvals(s,w)),
        view.btn("项目动态",()=>activity(s,w)),view.btn("全部批注",()=>allComments(s,w)),
        view.btn("已归档文件",()=>archivedFiles(view,s,w)));
      const place=el("div","","kc-folder"), directory=el("div"), tools=el("div");
      view.body.append(place,tools);
      const filters=el("div","","kc-fields");
      const query=field(filters,"查找项目文件",keyword,"search"), order=combo(filters,"排序",[["updated","最近更新"],["name","名称"],["size","大小"]]);
      order.value=sort; view.body.append(filters,directory,actions);
      let folders=[],files=[];
      const render=()=>{
        const here=folders.find(d=>d.id===folder);
        if (folder && !here) folder="";
        const children=folders.filter(d=>d.parentId===folder);
        const names=folderNames(folders), key=keyword.trim().toLowerCase();
        const visible=files.filter(f=>key ? f.name.toLowerCase().includes(key) : f.folderId===folder);
        visible.sort((a,b)=>sort==="size" ? b.size-a.size : sort==="name" ? a.name.localeCompare(b.name,"zh") : b.updatedAt-a.updatedAt);
        directory.replaceChildren(); place.replaceChildren(heading(names(folder)));
        const visit=key=>{keyword=""; folder=key; return view.draw();};
        if (here) place.append(view.btn("上级目录",()=>visit(here.parentId)));
        if (!key && (children.length || visible.length)) place.append(view.btn("批量管理",()=>batchFiles(view,s,w,children,visible)));
        if (!key) for (const d of children) directory.append(view.row(d.name,"文件夹",()=>visit(id(d.id))));
        for (const f of visible) directory.append(view.row(f.name,(key ? names(f.folderId)+" · " : "")+"V"+f.version+" · "+size(f.size)+" · "+f.author,
          ()=>documentView(view,s,w,f)));
        if (!visible.length && (key || !children.length)) directory.append(note(key ? "未找到匹配的文件" : "此目录还没有文件"));
      };
      query.oninput=()=>{keyword=query.value;render();}; order.onchange=()=>{sort=order.value;render();};
      let previousRole="";
      function permissions(role) {
        if (previousRole===role) return; previousRole=role; w.role=role;
        for (const b of actions.querySelectorAll("[data-owner]")) b.remove();
        if (role==="owner") { const b=view.btn("管理成员",()=>members(s,w)); b.dataset.owner=""; actions.append(b); }
        tools.replaceChildren();
        if (writable(w)) {
          const recycle=view.btn("项目回收站",()=>trash(view,s,w)); recycle.dataset.owner="";actions.append(recycle);
          tools.append(bar(
          view.btn("上传新文件",()=>choose("上传新文件",file=>upload(view,s,w,folder,file)),true),
          view.btn("分块上传",()=>uploadStream(view,s,w,folder)),
          view.btn("新建文件夹",()=>panel("新建文件夹",child=>{
            const name=field(child.body,"文件夹名称");
            child.body.append(child.btn("创建",async()=>{
              await post(s,path+"/folders",{name:value(name),parentId:folder}); child.close(); await view.draw();
            },true));
          }))));
        }
      }
      const current=()=>view.dialog.open && generation===run && account===s;
      async function sync() {
        if (!current()) return;
        try {
          const batch=await request(s,path+"/sync?after="+cursor,"GET",undefined,null,false,{signal:view.signal});
          if (!current()) return;
          if (!Object.hasOwn(roles,batch.role) || !Array.isArray(batch.items) || !Number.isSafeInteger(batch.cursor) || batch.cursor<cursor)
            throw new Problem("服务未返回有效的同步进度");
          permissions(batch.role);
          if (!directory.childElementCount || batch.items.some(e=>e.kind==="folder" || e.kind==="file")) {
            const result=await Promise.all([list(s,path+"/folders"),list(s,path+"/files")]);
            if (!current()) return;
            [folders,files]=result; render();
          }
          w.name=batch.project.name; view.head.querySelector("h2").textContent=w.name; view.dialog.setAttribute("aria-label",w.name);
          const d=batch.dashboard;
          state.classList.remove("kc-offline");
          state.textContent=`已连接 · 我的权限 · ${roles[w.role]} · ${stages[batch.project.status]} · ${d.fileCount} 个文件 · ${d.openComments} 条未归档评论 · ${d.pendingApprovals} 项待审批`;
          cursor=batch.cursor; times=0; timer=setTimeout(sync,batch.hasMore ? 50 : 3500);
        } catch(e) {
          if (!current() || e.name==="AbortError") return;
          if (e.status===403 || e.status===404) {
            state.textContent="项目不可访问，已停止同步"; state.classList.add("kc-offline");
            tools.remove();directory.remove();place.remove();actions.remove();filters.remove();return;
          }
          if (!e.retryable) {state.textContent="同步失败，请检查服务版本后刷新";return;}
          const delay=Math.min(30,2**Math.min(5,times++));
          state.textContent=`连接中断 · ${delay} 秒后重连，已显示的内容可能不是最新版本`; state.classList.add("kc-offline");
          timer=setTimeout(sync,delay*1000);
        }
      }
      await sync();
    });
    v.signal.addEventListener("abort",()=>{generation++;clearTimeout(timer);},{once:true});
  }

  const uploadRoute = uid => "/v1/uploads/" + id(uid);
  function meter(v,s,total) {
    const controller=new AbortController(), signal=controller.signal;
    const pause=()=>controller.abort(); s.pending.add(controller);
    v.signal.addEventListener("abort",pause,{once:true});
    const line=el("div","","kc-meter"), text=el("p"), progress=el("progress");
    progress.max=total; progress.value=0; progress.setAttribute("aria-label","传输进度");
    const stop=UI.button("暂停传输",pause); stop.classList.add("kc-stop");
    line.append(text,progress,stop); v.body.append(line); line.scrollIntoView({block:"nearest"});
    return {signal,progress(label,done) {
      if (done!==undefined) progress.value=done;
      text.textContent=label+" · "+Math.floor(progress.value/total*100)+"% · "+size(progress.value)+" / "+size(total);
      if (label.includes("正在另存")) stop.hidden=true;
    }, dispose() {
      v.signal.removeEventListener("abort",pause); s.pending.delete(controller); line.remove();
      if (signal.aborted && v.dialog.open) v.say("已暂停。可以在项目的断点传输中继续已确认的进度");
    }};
  }
  function uploadStream(parent,s,w,folder,existing=null,prior=null) {
    const target=prior || (existing ? {workspaceId:w.id,fileId:existing.id,name:existing.name,baseVersion:existing.version} : {workspaceId:w.id,folderId:folder});
    const route=W(w)+"/uploads";
    panel(prior ? "继续分块上传" : existing ? "分块提交新版本" : "分块上传本机文件",v=>{
      v.body.append(note(s.base+" · "+w.name),note(target.fileId ? target.name+" · 基于 V"+target.baseVersion : prior ? prior.name : "新文件将保存在所选目录"));
      const title=prior || existing ? null : field(v.body,"项目文件名（留空沿用原名）");
      v.body.append(note("仅在你确认后传输。单文件最多 512 MiB，服务可能另有限制。本机只记录进度和摘要，恢复时需重新选择原件。"));
      const sourceLabel=note("尚未选择文件"); let source=null;
      async function release() { const old=source; source=null; if(old) await old.close(); }
      v.signal.addEventListener("abort",()=>release().catch(()=>{}),{once:true});
      const pick=v.btn("选择原件",async()=>{
        check(s); await release(); start.hidden=true; sourceLabel.textContent="尚未选择文件";
        const selected=await F.pickStream(); if(!selected) return;
        try {
          check(s); if (!v.dialog.open) return;
          transfer.verifySize(selected.size);
          if (target.fileId && extension(selected.name)!==extension(target.name)) throw new Problem("新版与线上文件格式不同");
          if (prior && selected.size!==prior.size) throw new Problem("所选文件大小与待传记录不同");
          source=selected; start.hidden=false;
          sourceLabel.textContent=selected.name+" · "+size(selected.size);
        } finally { if (source!==selected) await selected.close(); }
      });
      const start=v.btn(prior ? "确认续传" : "确认分块上传",async()=>{
        if (!source) throw new Problem("请重新选择原件");
        const original=source, {progress,signal,dispose}=meter(v,s,original.size);
        let local=null;
        try {
          check(s);
          const name=target.name || title.value.trim() || original.name;
          if (extension(name)!==extension(original.name)) throw new Problem("改名时请保留原扩展名");
          const sha256=await transfer.digest(original,signal,progress);
          if (prior && prior.sha256!==sha256) throw new Problem("文件摘要不同，请选择原件。已上传的块不受影响");
          const fileTarget=target.fileId ? {fileId:id(target.fileId),baseVersion:target.baseVersion} : {name,folderId:target.folderId || ""};
          const spec={...fileTarget,size:original.size,sha256};
          const who=scope(s), records=await transfer.list(who); check(s);
          const same=records.find(r=>r.kind==="upload" && r.workspaceId===w.id && r.sha256===sha256 &&
            (!prior?.id || !r.uid || r.uid===prior.id) &&
            (target.fileId ? r.fileId===target.fileId && r.baseVersion===target.baseVersion : !r.fileId && r.name===name && r.folderId===spec.folderId));
          local=same || {...spec,name,scope:who,key:newId(),kind:"upload",workspaceId:w.id,uid:prior?.id || ""};
          if (prior?.id) local.uid=prior.id;
          await transfer.remember(local);
          const invoke=(path,method="GET",body,key)=>request(s,path,method,body,key,false,{signal});
          const job=await transfer.retry(()=>local.uid ? invoke(uploadRoute(local.uid)) : invoke(route,"POST",spec,local.key),signal,progress);
          const path=uploadRoute(job.id); local.uid=job.id; await transfer.remember(local);
          const updated=await transfer.send({source:original,job,sha256,signal,progress,target:{...fileTarget,workspaceId:w.id},
            chunk:(n,h,data)=>invoke(path+"/chunks?index="+n+"&sha256="+h,"POST",data),
            finish:()=>invoke(path+"/complete","POST",{})});
          check(s); await transfer.forget(local.key);
          if (existing) Object.assign(existing,updated);
          v.dismiss(); await parent.reload(); parent.say("已核验并提交 "+updated.name+" · V"+updated.version);
        } catch (e) {
          if (local && (e.status===410 || e.status===404 || (!local.uid && e.status>=400 && e.status<500))) await transfer.forget(local.key);
          if (e.code==="version_conflict") throw new Problem("线上版本已变化，未覆盖。请核对新版本后再提交");
          throw e;
        } finally {
          dispose(); try { await release(); } finally {
            sourceLabel.textContent="请选择原件后继续"; start.hidden=true;
          }
        }
      },true);
      start.hidden=true; v.body.append(sourceLabel,bar(pick,start));
    });
  }
  const extension=name=>String(name).match(/\.[^.]+$/)?.[0].toLowerCase() || "";
  function saveParts(s,w,f,version,parent) {
    panel("断点下载",v=>{
      v.body.append(note(f.name+" · V"+version),note("每个文件块与完整文件均验证 SHA-256。中断时保留已验证的部分，成功另存后清除。"));
      v.body.append(v.btn("下载并另存",async()=>{
        const route=filePath(f.id);
        const chosen=(await list(s,route+"/versions")).find(item=>item.version===version);
        if (!chosen || chosen.fileId!==f.id) throw new Problem("未找到该文件版本");
        const file={name:F.safeName(f.name),workspaceId:w.id,id:f.id,version,size:chosen.size,sha256:chosen.sha256};
        const {progress,signal,dispose}=meter(v,s,file.size);
        try {
          await transfer.receive({file,scope:scope(s),progress,signal,files:F,
            range:(start,end)=>request(s,route+"/download?version="+version,"GET",undefined,null,true,
              {range:`bytes=${start}-${end}`,length:end-start+1,signal})});
          if (!v.dialog.open) return; v.dismiss();
          await parent.reload(); parent.say("已核验文件，已请求另存 "+file.name);
        } catch(e) {
          if (e.name==="AbortError" && !signal.aborted) v.say("已取消另存，断点仍保留"); else throw e;
        } finally { dispose(); }
      },true));
    });
  }
  function transfers(s,w) {
    panel("断点传输",async v=>{
      v.body.append(v.btn("刷新",v.draw),note("只列出本账号在当前项目的待办。继续上传需选择同一原件。下载缓存未单独加密，可随时清除。"));
      const records=(await transfer.list(scope(s))).filter(r=>r.workspaceId===w.id); check(s);
      const remote=writable(w) ? await list(s,W(w)+"/uploads") : [];
      const remove=r=>v.btn("清除本机记录",()=>confirm("删除本机断点",r.name+" 的本机缓存将被清除，不影响云端文件。","确认清除",async()=>{
        check(s); await transfer.forget(r.key); await v.draw();
      }));
      for (const job of remote) {
        const local=records.find(r=>r.uid===job.id || r.kind==="upload" && !r.uid && r.sha256===job.sha256 &&
          (job.fileId ? job.fileId===r.fileId && job.baseVersion===r.baseVersion : !r.fileId && r.name===job.name && r.folderId===job.folderId));
        if (local && !local.uid) { local.uid=job.id; await transfer.remember(local); }
        const item=block(v.body,job.name,"待上传 · "+size(job.receivedBytes)+" / "+size(job.size)+" · 截止 "+stamp(job.expiresAt));
        item.append(bar(v.btn("继续上传",()=>uploadStream(v,s,w,"",null,job),true),
          v.btn("取消上传",()=>confirm("放弃上传",job.name+" 的服务器暂存块将被删除，原件保留。","确认取消上传",async()=>{
            await request(s,uploadRoute(job.id),"DELETE",undefined,newId()); if(local) await transfer.forget(local.key); await v.draw();
          }))));
      }
      for (const r of records) {
        if (r.kind==="download") {
          block(v.body,r.name,"待下载 · V"+r.version+" · "+size(r.receivedBytes)+" / "+size(r.size)).append(
            bar(v.btn("继续下载",()=>saveParts(s,w,r,r.version,v),true),remove(r)));
        } else if (!remote.some(job=>job.id===r.uid)) {
          const item=block(v.body,r.name,"待确认上传 · "+size(r.size)), actions=bar(remove(r));
          if (writable(w)) actions.prepend(v.btn(r.uid ? "检查结果" : "继续上传",async()=>{
            if (!r.uid) return uploadStream(v,s,w,"",null,r);
            const job=await request(s,uploadRoute(r.uid));
            if (job.status!=="completed") return uploadStream(v,s,w,"",null,job);
            if (job.result?.sha256!==r.sha256 || job.workspaceId!==w.id) throw new Problem("无法核对已提交版本");
            await transfer.forget(r.key); await v.draw(); v.say("已经提交至 V"+job.result.version+"，无需重复上传");
          }));
          item.append(actions);
        }
      }
      if (!remote.length && !records.length) v.body.append(note("暂无待传文件"));
    });
  }

  function upload(parent, s, w, folder, file, existing = null) {
    // A closed editor may leave its last input in KantuFiles. Do not attach that version to an unrelated pick.
    const editorActive = document.querySelector('[data-kantu-surface="drawing"]')?.getClientRects().length;
    const fromEditor = editorActive && selected === file && studio.documentName === file.name;
    const editing = existing && opened && opened.scope === scope(s) && opened.fid === existing.id &&
      opened.file === F.current() && (opened.file === file || fromEditor);
    const base = editing ? opened.base : existing?.version;
    if (existing && file.name.split(".").pop().toLowerCase() !== existing.name.split(".").pop().toLowerCase()) {
      throw new Problem("文件格式与线上图纸不同，请改用上传新文件");
    }
    panel(existing ? "提交新版本" : "确认上传", v => {
      v.body.append(note(s.base + " · " + w.name), note("来源文件　" + file.name + " · " + size(file.bytes.byteLength)));
      const name = existing ? null : field(v.body,"项目文件名", file.name);
      if (existing) v.body.append(note("目标　" + existing.name + " · 基于 V" + base + "，旧版本将保留"));
      let meta;
      v.body.append(v.btn(existing ? "确认提交" : "确认上传", async () => {
        const title = existing ? existing.name : value(name);
        if (!meta) {
          meta = await store(s,{name:title,bytes:file.bytes},{wid:w.id,project:w.name,folder,fid:existing?.id,base});
          if (name) name.readOnly = true;
        }
        if (!v.dialog.open) return;
        await sendDraft(v,s,meta,file,async updated => {
          if (existing) Object.assign(existing,updated);
          if (editing) opened.base = updated.version;
          v.close(); await parent.draw(); parent.say("已同步 " + updated.name + " · V" + updated.version);
        });
      },true),note("先存为团队草稿。上传中断时可在原账号下重试，成功后自动清除这份草稿。"));
    });
  }
  async function sendDraft(v,s,meta,file,done) {
    check(s);
    if (meta.scope !== scope(s)) throw new Problem("草稿所属账号不匹配，请重新登录");
    const t = meta.target;
    const path = t.fid ? filePath(t.fid) + "/versions?baseVersion=" + t.base :
      W({id:t.wid}) + "/files?name=" + encodeURIComponent(meta.name) + "&folderId=" + encodeURIComponent(t.folder);
    let updated;
    try { updated = await post(s,path,file.bytes,meta.id); }
    catch (e) {
      if (e.name === "AbortError") throw e;
      if (e.code === "version_conflict" || e.code === "name_taken") {
        if (v.dialog.open) conflict(s,meta,file,e.current);
      }
      throw new Problem((e.message || "未能提交") + "。原稿已保存在团队草稿中");
    }
    if (!updated?.id || !updated.version) throw new Problem("服务未确认提交，团队草稿已保留");
    await removeCopy(meta); check(s); await done(updated);
  }
  function conflict(s,meta,file,current) {
    const t = meta.target;
    panel("需要处理冲突", v => {
      const text = t.fid ? "草稿基于 V" + t.base + "，线上已更新至 V" + current + "。" : "同名文件已存在。";
      v.body.append(note(text + "原稿保留在团队草稿中，不会自动覆盖。可另存后对照处理。"),
        v.btn("另存我的草稿", () => F.save(meta.name,file.bytes),true));
      if (t.fid) v.body.append(v.btn("打开线上最新版本", async () => {
        const latest = await request(s,filePath(t.fid)); await openVersion(s,latest,latest.version);
      }));
    });
  }

  async function download(s, f, version, signal) {
    const bytes = await request(s,filePath(f.id) + "/download?version=" + version,"GET",undefined,null,true,{signal});
    return {name:F.safeName(f.name),bytes};
  }
  async function openVersion(s, f, version) {
    const file = await download(s,f,version);
    return openInStudio(file,{scope:scope(s),wid:f.workspaceId,fid:f.id,base:version});
  }
  const archiveNotice = "归档保留文件和历史版本，不会撤销分享或回收已发放的图纸。";
  function archiveBanner(v,f) {
    const who = f.archivedBy || "项目成员";
    const when = f.archivedAt ? " · " + stamp(f.archivedAt) : "";
    const message = el("section","","kc-archive");
    message.append(el("strong","已归档 · " + who + when),note("提交新版本或恢复历史版本前，请先取消归档。" + archiveNotice));
    v.body.append(message);
  }
  function archivedFiles(projectView,s,w) {
    const path = W(w);
    panel("已归档文件",async v => {
      v.body.append(note(archiveNotice),v.btn("刷新",v.draw));
      const [folders,files] = await Promise.all([list(s,path + "/folders"),list(s,path + "/files?archived=1")]);
      const byId = new Map(folders.map(folder => [folder.id,folder]));
      function location(folderId) {
        const parts = [], seen = new Set();
        while (byId.has(folderId) && !seen.has(folderId)) {
          seen.add(folderId); const folder = byId.get(folderId);
          parts.unshift(folder.name); folderId = folder.parentId;
        }
        return ["根目录", ...parts].join(" / ");
      }
      const archived = files.filter(f => f.archived);
      if (!archived.length) v.body.append(note("项目中没有已归档文件"));
      for (const f of archived) v.body.append(v.row(f.name,location(f.folderId) + " · V" + f.version + " · " + (f.archivedBy || "项目成员") + " · " + stamp(f.archivedAt),
        () => documentView(v,s,w,f,projectView)));
    });
  }
  function changeArchive(v,parent,projectView,s,f) {
    const archived = !f.archived, baseVersion = f.version, key = newId();
    const action = archived ? "归档文件" : "取消归档";
    const detail = archived ? archiveNotice + "如需停止对外访问，请单独撤销链接和回收发放。" : "文件会回到原目录，保留原版本号和权限。";
    confirm(action, f.name + " · V" + baseVersion + "。" + detail, archived ? "确认归档" : "确认取消归档", async () => {
      const result = await request(s,filePath(f.id) + "/archive","PATCH",{archived,baseVersion},key);
      if (result.archived !== archived || result.id !== f.id) throw new Problem("服务未确认文件状态，请刷新后核对");
      v.close();
      await Promise.all([parent.reload(),projectView?.reload()]);
      parent.say(archived ? "已归档。已有分享和发放仍按原授权生效" : "已取消归档，文件已回到原目录");
    });
  }
  function documentView(parent,s,w,f,projectView) {
    const path = filePath(f.id);
    panel(f.name, async v => {
      const version = f.version;
      if (f.archived) archiveBanner(v,f);
      v.body.append(note("V" + version + " · " + size(f.size) + " · " + f.author + " · " + stamp(f.updatedAt)),
        bar(v.btn("打开图纸", () => openVersion(s,f,version),true),
          v.btn("另存副本",async () => F.save(f.name,(await download(s,f,version)).bytes)),
          v.btn("存为离线档", () => confirm("存入本机", "这份本机副本在退出登录后仍可打开，请确认设备允许保存。", "保存副本", async () => {
            await store(null,await download(s,f,version)); v.say("已存入本机离线档");
          })),
          v.btn("刷新", async () => { Object.assign(f, await request(s,path)); await v.draw(); })),
        v.row("版本记录", "查看历史版本及来源", () => versions(v,s,w,f)),
        v.row("图纸评论", "查看 V" + version + " 的讨论和回复", () => comments(s,w,f,version)));
      const actions=bar(v.btn("断点下载",()=>saveParts(s,w,f,version,v)));
      v.body.append(actions);
      if (viewable(f.name)) actions.append(v.btn("同步审图",()=>live(s,w,f,version)));
      const favorite=await list(s,"/v1/favorites"); f.favorite=favorite.some(x=>x.id===f.id);
      const star=v.btn(f.favorite ? "取消收藏" : "收藏文件",async()=>{
        const changed=await post(s,path+"/favorite",{favorite:!f.favorite});
        f.favorite=changed.favorite; star.textContent=f.favorite ? "取消收藏" : "收藏文件";
        if (parent.dialog.getAttribute("aria-label")==="我的收藏") await parent.reload();
      }); actions.append(star);
      if (!writable(w)) return;
      actions.append(v.btn("移动或重命名",()=>moveFile(v,parent,s,w,f)));
      if (!f.archived) actions.append(v.btn("分块提交新版本",()=>uploadStream(v,s,w,f.folderId,f)));
      if (!f.archived) v.body.append(v.row("提交新版本", "保留历史记录，冲突时保留本机草稿", () => choose("选择新版本", file => upload(v,s,w,f.folderId,file,f))));
      v.body.append(v.row("安全分享", "创建限时链接、管理权限或撤销", () => shares(s,f,version)),
        v.row("发起审批", "指定项目成员审核 V" + version, () => requestApproval(s,w,f,version)),
        v.row("定向发放", "发给指定账号，跟踪领取并支持回收", () => deliveries(s,f,version)),
        v.row(f.archived ? "取消归档" : "归档文件", f.archived ? "回到原目录，可以继续提交版本" : "移到已归档文件，保留历史和已有授权",
          () => changeArchive(v,parent,projectView,s,f)));
    });
  }
  function versions(parent,s,w,f) {
    const path = filePath(f.id);
    panel("版本记录", async v => {
      v.body.append(v.btn("刷新",v.draw));
      if (f.archived) archiveBanner(v,f);
      const all = await list(s,path + "/versions"), baseVersion = all[0]?.version;
      for (const r of all) {
        const item = block(v.body,"V" + r.version + (r.restoredFrom ? " · 恢复自 V" + r.restoredFrom : ""), r.author + " · " + stamp(r.createdAt) + " · " + size(r.size));
        const actions = bar(v.btn("打开", () => openVersion(s,f,r.version)), v.btn("评论", () => comments(s,w,f,r.version)));
        actions.append(v.btn("断点下载",()=>saveParts(s,w,f,r.version,v)));
        if (viewable(f.name)) actions.append(v.btn("同步审图",()=>live(s,w,f,r.version)));
        if (writable(w)) {
          actions.append(v.btn("分享", () => shares(s,f,r.version)));
          if (!f.archived && r.version !== baseVersion) actions.append(v.btn("恢复此版", () => {
            const key = newId();
            confirm("恢复 V" + r.version, "将基于 V" + baseVersion + " 新增版本，保留所有历史。如果线上已更新，请刷新后重新核对。", "确认恢复", async () => {
              Object.assign(f, await post(s,path + "/restore", {version:r.version,baseVersion}, key));
              v.close(); await parent.draw(); parent.say("已恢复为 V" + f.version);
            });
          }));
        }
        item.append(actions);
      }
    });
  }
  function comments(s,w,f,version) {
    const path = filePath(f.id) + "/comments";
    panel("图纸评论 · V" + version, async v => {
      v.body.append(note(f.name),v.btn("刷新",v.draw));
      if (talk(w)) {
        const location = field(v.body,"位置或图号（可选）"), text = draftField(v.body,"评论内容","textarea");
        v.body.append(v.btn("发表评论", async () => {
          await post(s,path,{version,text:value(text),anchor:{location:location.value.trim()}}); await v.draw();
        },true));
      }
      const items = await list(s,path + "?version=" + version);
      if (!items.length) v.body.append(note("此版本暂无评论"));
      for (const c of items) {
        const item = block(v.body,c.author + (c.archived ? " · 已归档" : ""), stamp(c.createdAt));
        if (c.anchor?.location) item.append(note("位置　" + c.anchor.location));
        item.append(el("div",c.text,"kc-text"));
        editTalk(v,s,w,item,c);
        for (const r of c.replies) {
          const reply=el("div","","kc-reply"); reply.append(el("p", r.author+"　"+r.text,"kc-text"));
          editTalk(v,s,w,reply,r,true); item.append(reply);
        }
        if (!talk(w)) continue;
        const route = "/v1/comments/" + id(c.id);
        if (!c.archived) {
          const reply = draftField(item,"回复 " + c.author);
          item.append(v.btn("回复", async () => { await post(s,route + "/replies",{text:value(reply)}); await v.draw(); }));
        }
        if (writable(w) || c.author === s.user.username) item.append(v.btn(c.archived ? "重新打开" : "归档", async () => {
          await request(s,route,"PATCH",{archived:!c.archived},newId()); await v.draw();
        }));
      }
    });
  }
  function toggle(box,title,checked) {
    const label = el("label","","kc-check"), input = el("input"); input.type = "checkbox"; input.checked = checked;
    label.append(input,el("span",title)); box.append(label); return input;
  }
  function expired(r) { return !!r.revokedAt || r.expiresAt * 1000 <= Date.now() || (r.maxUses > 0 && r.uses >= r.maxUses); }
  const viewable=name=>/\.(dxf|dwg|pdf|png|bmp|jpg|jpeg|webp)$/i.test(name);
  // Do not forward attachment containers, review metadata or external image references to the plotter.
  function visibleVectors(raw) {
    const hidden=new Set(raw.layers.filter(l=>l.frozen || l.visible===false || l.ktReview || /^KT-审阅(?:-\d+)?$/.test(l.name)).map(l=>l.name.toLowerCase()));
    const off=name=>hidden.has(String(name || "0").toLowerCase());
    // A block may contain both printable and private branches on different parent layers.
    const shapes=new Set(["point","line","polyline","arc","circle","ellipse","text"]);
    const entities=raw.entities.filter(e=>shapes.has(e.type) && !off(e.layer) && !e.hidden && e.visible!==false &&
      !e.ktReviewId && !e.asset && !e.media && !e.attachment &&
      !(e.parentLayers || []).some(off));
    const spaces=[...new Set(entities.map(e=>e.layout || "Model"))];
    return {entities,unit:raw.unit,layers:raw.layers.filter(l=>!off(l.name)),lineTypes:raw.lineTypes,layouts:spaces};
  }
  // Read the pinned version into an isolated canvas. Never use the editor or a screen capture.
  async function reviewCanvas(v,s,f,version,localChange) {
    const source=(await list(s,filePath(f.id)+"/versions")).find(r=>r.version===version);
    if (source?.fileId!==f.id || source.size>limit) throw new Problem("该版本无法在本机打开，请用断点下载");
    if (/\.pdf$/i.test(f.name) && source.size>64*1024*1024) throw new Problem("PDF 预览最多 64 MiB，请使用断点下载");
    const file=await download(s,f,version,v.signal);
    if (file.bytes.length!==source.size || transfer.hash(file.bytes)!==source.sha256) throw new Problem("下载与目标版本的摘要不同，已停止");
    const board=el("div","","kc-board"), canvas=el("canvas"), pointer=el("i","","kc-laser");
    canvas.width=1400;canvas.height=1000;canvas.setAttribute("aria-label","版本预览画面");
    pointer.hidden=true;board.append(canvas,pointer);v.body.append(board);
    const g=canvas.getContext("2d",{alpha:false}), controls=el("div"), noteLine=note("");
    const view={page:1,layout:"",x:0,y:0,zoom:1};
    let image, pdf, doc, pageChoice, layoutChoice, drawing=false, ready=false, allow=true, laserMode=false, drag=null;
    v.body.append(controls,noteLine);
    const release=()=>{
      image?.close?.(); image=null; doc=null; canvas.width=canvas.height=0;
      if (pdf) {pdf.destroy().catch(()=>{});pdf=null;}
    };
    v.signal.addEventListener("abort",release,{once:true});
    function paint() {
      if (!image || !v.dialog.open) return;
      const k=Math.min(canvas.width/image.width,canvas.height/image.height)*view.zoom;
      const w=image.width*k, h=image.height*k;
      g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);
      g.drawImage(image,canvas.width*(.5+view.x)-w/2,canvas.height*(.5+view.y)-h/2,w,h);
      noteLine.textContent=(pdf ? "第 "+view.page+" / "+pdf.numPages+" 页" : view.layout || "图像")+" · "+Math.round(view.zoom*100)+"%";
    }
    async function raster() {
      if (drawing) throw new Problem("页面正在渲染，请稍候");
      drawing=true; ready=false;
      try {
        let next;
        if (pdf) {
          const page=await pdf.getPage(view.page), raw=page.getViewport({scale:1});
          const viewport=page.getViewport({scale:2400/Math.max(raw.width,raw.height)});
          next=el("canvas"); next.width=Math.ceil(viewport.width);next.height=Math.ceil(viewport.height);
          await page.render({canvas:next,canvasContext:next.getContext("2d"),viewport,background:"white"}).promise;
          page.cleanup();
        } else if (doc) {
          const selection=doc.entities.filter(e=>(e.layout || "Model")===view.layout);
          const blob=await window.KantuPlot.exportImage({doc,selection},{pixels:2400,margin:6,trim:true});
          next=await createImageBitmap(blob);
        } else {
          next=await createImageBitmap(new Blob([file.bytes]));
          if (next.width*next.height>25000000) {next.close();throw new Problem("图像超过 2500 万像素，请使用较小的图像");}
        }
        if (v.signal.aborted) {next.close?.();return;}
        image?.close?.(); image=next; ready=true;
        const base=Math.min(canvas.width/image.width,canvas.height/image.height);
        const ratio=(a,b)=>Math.max(1e-8,Math.min(1,base*a/b));
        view.frame=[ratio(image.width,canvas.width),ratio(image.height,canvas.height)];
        paint();
      } catch(e) {
        g.clearRect(0,0,canvas.width,canvas.height);
        if (e instanceof Problem) throw e;
        throw new Problem("无法渲染选定页面。请检查图纸格式、可见图层和本机转换组件");
      } finally {drawing=false;}
    }
    const limitZoom=n=>Math.max(.2,Math.min(40,n));
    function changed(laser) { if (allow && ready) {paint();localChange?.({...view},laser);} }
    const reset=()=>Object.assign(view,{x:0,y:0,zoom:1});
    async function jump() {
      if (!allow || drawing) return;
      if(pageChoice) {
        if (!pageChoice.checkValidity() || !pageChoice.value) throw new Problem("请输入有效的 PDF 页码");
        view.page=Number(pageChoice.value);
      }
      if(layoutChoice) view.layout=layoutChoice.value;
      reset(); await raster(); changed(null);
    }
    try {
      if (/\.pdf$/i.test(f.name)) {
        pdf=await window.KantuPlot.openPdf(file.bytes);
        pageChoice=field(controls,"PDF 页码","1","number");pageChoice.min="1";pageChoice.max=String(Math.min(5000,pdf.numPages));
        controls.append(v.btn("切换页面",jump));
      } else if (/\.(dwg|dxf)$/i.test(f.name)) {
        if (/\.dwg$/i.test(f.name) && !window.Harmony) throw new Problem("DWG 需鸿蒙设备本地转换器，浏览器请使用 DXF");
        doc=visibleVectors(window.KantuDxf.parse((await F.dxf(file)).bytes));
        const layouts=doc.layouts.map(name=>[name,name]);
        v.body.append(note("只显示选中布局内的可见矢量，不含冻结层、关闭层、应用审阅层及媒体附件。"));
        if (!layouts.length) throw new Problem("没有可用的图纸布局");
        layoutChoice=combo(controls,"预览布局",layouts); view.layout=layouts[0][0];
        layoutChoice.onchange=()=>v.run(jump);
      }
      if (v.signal.aborted) {release();return;}
      await raster();
    } catch(e) { release(); throw e; }
    const zoom=n=>{if (allow) {view.zoom=limitZoom(view.zoom*n);changed(null);}};
    controls.append(bar(v.btn("缩小",()=>zoom(0.8)),v.btn("放大",()=>zoom(1.25)),v.btn("适合窗口",()=>{reset();changed(null);})));
    const point=e=>{
      const r=canvas.getBoundingClientRect(), unit=n=>Math.min(1,Math.max(0,n));
      return [unit((e.clientX-r.left)/r.width),unit((e.clientY-r.top)/r.height)];
    };
    const ratios=state=>state?.frame && view.frame ? view.frame.map((n,i)=>n/state.frame[i]) : [1,1];
    const marker=(p,state)=>{
      const factor=ratios(state);
      if (p) p=p.map((n,i)=>(n-.5)*factor[i]+.5);
      pointer.hidden=!p || p.some(n=>n<0 || n>1);
      if (p) {pointer.style.left=p[0]*100+"%";pointer.style.top=p[1]*100+"%";}
    };
    canvas.onpointerdown=e=>{
      if (!allow || !ready || !e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);const p=point(e);drag={p,x:view.x,y:view.y};
      if (laserMode) {marker(p);changed(p);}
    };
    canvas.onpointermove=e=>{
      if (!allow || !drag || !e.isPrimary) return;
      const p=point(e), cap=n=>Math.min(100,Math.max(-100,n));
      if (laserMode) {marker(p);changed(p);return;}
      view.x=cap(drag.x+p[0]-drag.p[0]);view.y=cap(drag.y+p[1]-drag.p[1]);changed(null);
    };
    canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null;};
    canvas.onwheel=e=>{if(allow){e.preventDefault();zoom(e.deltaY>0 ? 0.9 : 1/0.9);}};
    return {canvas,view,marker,laser(enabled){laserMode=enabled;canvas.classList.toggle("kc-pointing",enabled);},
      canEdit(enabled){allow=enabled;controls.hidden=!allow;if(!enabled){drag=null;laserMode=false;}},
      async follow(next) {
        if (drawing || !next) return;
        const layout=layoutChoice && next.layout ? next.layout : view.layout;
        const needs=!ready || pdf && next.page!==view.page || doc && layout!==view.layout;
        if (layoutChoice) layoutChoice.value=layout; if (pageChoice) pageChoice.value=String(next.page);
        Object.assign(view,{layout,page:next.page,zoom:next.zoom});
        if (needs) await raster();
        const [rx,ry]=ratios(next);
        view.x=next.x*rx; view.y=next.y*ry; paint();
      },
      pixels(){
        if (!ready || drawing || !v.dialog.open) throw new Problem("请等画面加载完成后确认");
        return new Uint8Array(g.getImageData(0,0,canvas.width,canvas.height).data.buffer);
      }};
  }
  function live(s,w,f,version) {
    panel("同步审图",async v=>{
      const path=filePath(f.id)+"/live", me=s.user.username;
      const status=note("读取 V"+version+"…"), members=note(""), actions=bar();
      let host=false, joined=false, pending=null, timer, busy=false, points=false, seq=-1, roster="";
      const invoke=(op,data={})=>request(s,path,"POST",{op,...data},undefined,false,{signal:op==="leave" ? null : v.signal});
      v.signal.addEventListener("abort",()=>{
        clearTimeout(timer); if (joined && account===s) invoke("leave").catch(()=>{});
      },{once:true});
      v.body.append(note(f.name+" · V"+version+"。各成员独立下载同一版本，仅同步视角和指针。"),status);
      const frame=await reviewCanvas(v,s,f,version,(view,laser)=>{
        if (host && joined) {pending={view,laser};schedule(95);}
      });
      if (!frame || !v.dialog.open) return;
      v.body.append(actions,members);
      function schedule(ms) {
        if (busy || !joined || v.signal.aborted) return;
        clearTimeout(timer);timer=setTimeout(heartbeat,ms);
      }
      async function heartbeat() {
        if (busy || !joined || v.signal.aborted) return;
        busy=true;
        const send=host ? pending : null; pending=null;
        try { await apply(await invoke(send ? "publish" : "poll",send || {})); }
        catch(e) {
          if (e.name==="AbortError") return;
          if (e.status===403 && send) {host=false;roster="";}
          else if (e.status===403 || e.status===404) { joined=false;v.dismiss(); F.toast("已失去审图权限");return; }
          else if (e.retryable && !pending) pending=send;
          status.textContent=e.retryable ? "与审图会话断开，正在重连" : "同步失败，请核对版本或重新进入";
        } finally { busy=false; schedule(pending ? 95 : 750); }
      }
      async function control(op,data) {
        await apply(await invoke(op,data));
      }
      async function apply(state) {
        if (!v.dialog.open) return;
        if (state.phase!=="live") {
          joined=false;clearTimeout(timer);pending=null;host=false;frame.marker(null);frame.canEdit(false);
          status.textContent="同步审图已结束"; members.textContent="";actions.replaceChildren(v.btn("退出审图",v.close)); return;
        }
        if (state.version!==version) { joined=false; throw new Problem("审图版本不一致，已停止"); }
        if (state.seq<seq) return;
        seq=state.seq; joined=true;host=state.host===me;
        const following=!host && state.following;
        if (!host) {points=false;pending=null;frame.laser(false);}
        status.textContent=(host ? "我正在主持" : following ? "跟随主持人 " + state.host : "自主看图")+" · 在线 "+state.members.length+" 人";
        frame.canEdit(!following);
        if (following) await frame.follow(state.view);
        if (!pending) frame.marker(state.laser,state.view);
        const signature=JSON.stringify([state.host,state.following,state.members]);
        if (signature===roster) return;
        roster=signature;actions.replaceChildren();
        members.textContent=state.members.map(p=>p.username+(p.username===state.host ? "（主持）" : p.following ? "（跟随）" : "（自主）")).join("、");
        if (host) {
          const laser=v.btn(points ? "关闭激光笔" : "激光笔",()=>{
            points=!points;frame.laser(points);laser.textContent=points ? "关闭激光笔" : "激光笔";
            if (!points) {pending={laser:null};frame.marker(null);schedule(95);}
          });
          actions.append(laser);
          const eligible=state.members.filter(p=>p.username!==me && writable(p));
          if (eligible.length) {
            const to=combo(actions,"交接给",eligible.map(p=>[p.username,p.username]));
            actions.append(v.btn("移交主持",()=>control("handoff",{peer:to.value})));
          }
          actions.append(v.btn("结束审图",()=>confirm("结束所有人的审图","其他成员将退出同步。图纸和评论不会改变。","确认结束",()=>control("end"))));
        } else actions.append(v.btn(following ? "自主看图" : "恢复跟随",()=>control("follow",{following:!following})));
        actions.append(v.btn("离开审图",async()=>{ await invoke("leave"); joined=false; v.dismiss(); }));
      }
      frame.canEdit(false);
      try {
        await control("join",{version,following:true});
        if (host) pending={view:{...frame.view}};
        schedule(100);
      } catch(e) {
        status.textContent=e.code==="live_version" ? "请从版本记录打开 V"+e.current+" 的同步审图" : "加入未完成";
        throw e;
      }
    });
  }

  function publishPreview(s,f,version,done) {
    panel("选择公开画面",async v=>{
      v.body.append(note(f.name+" · V"+version+"。拖动画面或缩放，框内的全部像素都将公开。请检查图签、尺寸与敏感内容。"));
      const frame=await reviewCanvas(v,s,f,version); if (!frame || !v.dialog.open) return;
      v.body.append(note("仅上传这一帧画面到 "+s.base+"。图上的文字仍可辨认，访问者可截图。"),v.btn("确认使用此画面",async()=>{
        const data=frame.pixels(), {width,height}=frame.canvas;
        const route=filePath(f.id)+`/previews?version=${version}&width=${width}&height=${height}`;
        const saved=await request(s,route,"POST",data,undefined,false,{signal:v.signal});
        if(!saved.ready || saved.version!==version) throw new Problem("服务未确认该版本画面");
        if (v.dialog.open) { done(id(saved.id),data,width,height); v.dismiss(); }
      },true));
    });
  }

  function shares(s,f,version) {
    const path = filePath(f.id) + "/shares";
    panel("安全分享", async v => {
      v.body.append(note(f.name + " · V" + version + "。持有链接的人可访问指定版本。撤销后，已经下载的副本仍然存在。"));
      const duration = ttl(v.body), uses = field(v.body,"访问次数（0 不限）","1","number"); uses.min = "0"; uses.max = "1000000";
      const password = field(v.body,"访问口令（可选，4 至 128 个字符）","","password"); password.autocomplete = "off";
      const allow = toggle(v.body,"允许下载原文件",false), name = toggle(v.body,"显示文件名",true), show = toggle(v.body,"显示图纸评论",false);
      let previewId="";
      if (viewable(f.name)) {
        const thumbnail=el("canvas","","kc-thumb");thumbnail.hidden=true;
        const use=toggle(v.body,"只分享选定画面",false); use.disabled=true;
        function lock() {
          for (const input of [allow,name,show]) { if (use.checked) input.checked=false; input.disabled=use.checked; }
          thumbnail.hidden=!use.checked;
        }
        use.onchange=lock;
        v.body.append(v.btn("选择预览画面",()=>publishPreview(s,f,version,(token,data,width,height)=>{
          previewId=token;use.disabled=false;use.checked=true;lock();
          thumbnail.width=width;thumbnail.height=height;
          thumbnail.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data.buffer),width,height),0,0);
        })),thumbnail);
        v.usePreview=()=>use.checked;
      }
      v.body.append(note("每次成功访问或下载消耗一次额度。关闭下载且未选择画面时，仅展示允许的信息。"));
      v.body.append(v.btn("创建分享链接", async () => {
        const cfg = {version,ttlSeconds:+duration.value,maxUses:Number(value(uses)),allowDownload:allow.checked,showName:name.checked,showComments:show.checked};
        if (!uses.checkValidity()) throw new Problem("访问次数应为 0 至 1000000 的整数");
        if (v.usePreview?.()) Object.assign(cfg,{showPreview:true,previewId,allowDownload:false,showName:false,showComments:false});
        if (password.value) cfg.password = password.value;
        const result = await post(s,path,cfg); password.value = "";
        if (!/^\/s\/[a-f0-9]{32}\.[a-f0-9]{64}$/.test(result.path)) throw new Problem("服务没有返回有效的分享路径");
        if (!v.dialog.open) return;
        v.reloadList().catch(() => v.say("请刷新列表确认最新分享状态", true));
        panel("分享链接已生成", child => {
          const output = field(child.body,"请立即复制，关闭后不再展示",s.base + result.path); output.readOnly = true;
          if (cfg.password) child.body.append(note("请将口令与链接分开发送。"));
          if (window.KantuQR) {
            const qr=el("canvas","","kc-qr");qr.setAttribute("aria-label","本地生成的分享二维码");
            try {
              window.KantuQR.draw(qr,output.value);
              child.body.append(qr,child.btn("保存二维码",async()=>{
                const blob=await new Promise(resolve=>qr.toBlob(resolve,"image/png"));
                if (!blob) throw new Problem("无法生成二维码图片，请复制链接");
                await F.save("分享二维码.png",new Uint8Array(await blob.arrayBuffer()));
              }));
            } catch {child.body.append(note("链接过长或二维码不可用，请直接复制链接。"));}
          }
          child.body.append(note("截止 " + stamp(result.expiresAt)),child.btn("复制链接",async () => {
            output.select();
            try { await navigator.clipboard.writeText(output.value); child.say("链接已复制"); }
            catch { child.say("请长按选中链接并复制"); }
          },true));
        });
      },true),heading("已创建的链接"));
      const area = el("div"); v.body.append(area);
      v.reloadList = async () => {
        const items = await list(s,path); area.replaceChildren();
        if (!items.length) area.append(note("还没有分享链接"));
        for (const r of items) {
          const item = block(area, "V" + r.version + " · " + r.author + (r.revokedAt ? " · 已撤销" : expired(r) ? " · 已失效" : ""),
            (r.hasPassword ? "有口令" : "无口令") + " · " + (r.allowDownload ? "可下载" : r.showPreview ? "仅预览" : "仅资料") + " · 已访问 " + r.uses + (r.maxUses ? " / " + r.maxUses : "") + " 次 · 截止 " + stamp(r.expiresAt));
          if (!expired(r)) item.append(v.btn("撤销链接", () => confirm("撤销链接", "此链接将立即失效。", "确认撤销", async () => {
            await request(s,"/v1/shares/" + id(r.id),"DELETE",undefined,newId()); await v.reloadList();
          })));
        }
      };
      await v.reloadList();
    });
  }

  function members(s,w) {
    const path = W(w) + "/members";
    panel("管理成员", async v => {
      const user = field(v.body,"已有账号"), role = combo(v.body,"项目权限",[["viewer","查看"],["commenter","评论"],["editor","编辑"]]);
      v.body.append(contactButton(v,s,user),v.btn("添加或修改成员", () => {
        const username = value(user), grant = role.value;
        confirm("确认成员权限", username + " 将获得" + roles[grant] + "权限。降级可能使原有分享和发放失效。", "确认设置", async () => {
          await post(s,path,{username,role:grant}); await v.draw();
        });
      },true));
      for (const m of await list(s,path)) {
        const item = block(v.body,m.username,roles[m.role]);
        if (m.role !== "owner") item.append(bar(v.btn("修改权限", () => { user.value = m.username; role.value = m.role; role.focus(); }),
          v.btn("移除", () => confirm("移除成员",m.username + " 将无法继续访问本项目。","确认移除",async () => {
            await request(s,path + "/" + id(m.id),"DELETE",undefined,newId()); await v.draw();
          })),
          v.btn("转交所有权", () => confirm("转交项目", "项目将转给 " + m.username + "，你将保留编辑权限。此后只有新所有者可以管理成员。", "确认转交", async () => {
            await post(s,W(w) + "/transfer",{username:m.username,removeSelf:false});
            for (const view of [...views].reverse()) view.close(); open(); projects(s);
          }))));
      }
    });
  }
  function requestApproval(s,w,f,version) {
    panel("发起审批", v => {
      v.body.append(note(f.name + " · V" + version + "，请指定另一位拥有评论或更高权限的项目成员。"));
      const assignee = field(v.body,"审批人账号"), memo = draftField(v.body,"审批说明","textarea");
      v.body.append(contactButton(v,s,assignee),v.btn("提交审批",async () => {
        await post(s,filePath(f.id) + "/approvals",{assignee:value(assignee),version,note:memo.value});
        if (v.dialog.open) { v.dismiss(); approvals(s,w); }
      },true));
    });
  }
  function approvals(s,w) {
    const labels = {requested:"发起",pending:"待审批",approved:"已通过",rejected:"已驳回",cancelled:"已取消"};
    let state="all";
    panel("审批记录",async v => {
      const select=combo(v.body,"审批状态",[["all","全部"],...Object.entries(labels).filter(([key])=>key!=="requested")]);
      select.value=state; select.onchange=()=>{state=select.value;v.reload();};
      v.body.append(v.btn("刷新",v.draw));
      const items = await list(s,W(w) + "/approvals?status="+state);
      if (!items.length) v.body.append(note("暂无审批记录"));
      for (const r of items) {
        const item = block(v.body,r.name + " · V" + r.version + " · " + labels[r.status],r.requester + " → " + r.assignee);
        item.append(v.btn("查看送审版",() => openVersion(s,{id:r.fileId,name:r.name,workspaceId:w.id},r.version)));
        for (const e of r.events) item.append(note(stamp(e.createdAt) + "　" + e.author + " · " + labels[e.action] + "　" + e.note));
        if (r.status !== "pending") continue;
        const reviewer = r.assignee === s.user.username && talk(w);
        const cancel = r.requester === s.user.username || w.role === "owner";
        if (!reviewer && !cancel) continue;
        const memo = draftField(item,"处理意见");
        const decide = (label,decision) => v.btn(label, () => confirm(label + "审批",r.name + " · V" + r.version,"确认" + label,async () => {
          await post(s,"/v1/approvals/" + id(r.id) + "/decision",{decision,note:memo.value}); await v.draw();
        }));
        const buttons = bar();
        if (reviewer) buttons.append(decide("通过","approved"),decide("驳回","rejected"));
        if (cancel) buttons.append(decide("取消","cancelled"));
        item.append(buttons);
      }
    });
  }
  function deliveries(s,f,version) {
    const path = f ? filePath(f.id) + "/distributions" : "/v1/inbox";
    panel(f ? "定向发放" : "收件箱", async v => {
      if (f) {
        v.body.append(note(f.name + " · V" + version + "。允许发给项目外的已有账号。回收不能删除下载过的副本。"));
        const name = field(v.body,"收件账号"), duration = ttl(v.body);
        v.body.append(contactButton(v,s,name),v.btn("发放图纸",() => {
          const username = value(name);
          confirm("发放图纸",f.name + " · V" + version + " 将发给 " + username,"确认发放", async () => {
            await post(s,path,{username,ttlSeconds:+duration.value,version}); await v.draw();
          });
        },true));
      }
      v.body.append(v.btn("刷新",v.draw));
      const items = await list(s,path);
      if (!items.length) v.body.append(note(f ? "暂无发放记录" : "暂无收件"));
      for (const r of items) {
        const route = "/v1/distributions/" + id(r.id);
        const status = r.revokedAt ? "已回收" : expired(r) ? "已过期" : r.claimedAt ? "已领取" : "待领取";
        const item = block(v.body,r.name + " · V" + r.version + " · " + status, r.sender + " → " + r.username + " · 截止 " + stamp(r.expiresAt));
        if (expired(r)) continue;
        if (f) item.append(v.btn("回收", () => confirm("回收发放",r.username + " 将不能再下载该版本。","确认回收",async () => {
          await request(s,route,"DELETE",undefined,newId()); await v.draw();
        })));
        else if (!r.claimedAt) item.append(v.btn("领取", async () => { await post(s,route + "/claim",{}); await v.draw(); },true));
        else item.append(v.btn("打开收件", async () => {
          const bytes = await request(s,route + "/download","GET",undefined,null,true);
          await openInStudio({name:F.safeName(r.name),bytes},{scope:scope(s)});
        },true));
      }
    });
  }
  async function feed(v,s,path,render) {
    const holder = el("div"); v.body.append(holder);
    let after = 0;
    async function page() {
      const data = await request(s,path + "?after=" + after);
      for (const item of data.items) render(holder,item);
      if (!after && !data.items.length) holder.append(note("暂无记录"));
      after = data.cursor; next.hidden = !data.hasMore;
    }
    const next = v.btn("加载更多",page); v.body.append(next); await page();
  }
  function messages(s,w) {
    const path = W(w) + "/messages";
    panel("项目消息",async v => {
      if (talk(w)) {
        const text = draftField(v.body,"消息内容","textarea");
        v.body.append(v.btn("发送消息",async () => { await post(s,path,{text:value(text)}); await v.draw(); },true));
      }
      v.body.append(bar(v.btn("刷新",v.draw),v.btn("导出消息",async () => F.save(w.name + "-项目消息.json",JSON.stringify(await request(s,path + "/export"),null,2)))));
      await feed(v,s,path,(box,r) => block(box,r.author + " · " + stamp(r.createdAt),r.text));
    });
  }
  function activity(s,w) {
    const labels = { archive_file:"归档文件",unarchive_file:"取消文件归档",new_folder:"新建文件夹",new_file:"上传图纸",new_version:"提交版本",restore:"恢复版本",new_comment:"发表评论",reply:"回复评论",archive:"归档状态变更",set_member:"设置成员",remove_member:"移除成员",new_share:"创建分享",revoke:"撤销分享",distribute:"发放图纸",recall:"回收图纸",request_approval:"发起审批",decide:"处理审批",post_message:"发布消息",transfer:"转交项目" };
    panel("项目动态",async v => {
      v.body.append(v.btn("刷新",v.draw));
      const d = await request(s,W(w) + "/dashboard");
      block(v.body, d.memberCount + " 位成员 · " + d.fileCount + " 个文件（已归档 " + (d.archivedFileCount ?? 0) + "） · " + size(d.spaceUsed),
        d.versionCount + " 个版本，" + d.openComments + " 条未归档评论，" + d.pendingApprovals + " 项待审批，" + d.activeShares + " 条有效分享，" + d.activeDistributions + " 项有效发放");
      await feed(v,s,W(w) + "/activity",(box,r) => block(box,(r.actor || "成员") + " · " + (labels[r.action] || "项目更新"),stamp(r.createdAt)));
    });
  }
  window.addEventListener("pagehide",clearSession);
  window.KantuCloud = Object.freeze({open,back() {
    const active = [...views].reverse().find(v => v.dialog.open);
    if (!active) return false; active.close(); return true;
  }});
})();
