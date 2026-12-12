// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit transfers only. A server session lives in this closure, never in storage.
(() => {
  "use strict";
  const UI = window.KantuUI, F = window.KantuFiles, studio = window.KantuStudio;
  const { el, field, bar } = UI;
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
    invalid_credentials: "账号或密码不正确", invalid_request: "请检查名称、账号、期限和提交内容",
    forbidden: "没有操作权限。请刷新项目或联系所有者", not_found: "项目、成员或文件不存在，或已无访问权限",
    origin_denied: "服务未允许当前应用来源，请检查服务器配置", name_taken: "同名文件或目录已存在，请另取名称",
    project_limit: "项目数量已达上限", space_limit: "项目空间不足", version_conflict: "线上已有更新，未覆盖任何版本",
    file_archived: "文件已归档，请先到项目的已归档文件中取消归档",
    archived: "讨论已经归档，请先重新打开", already_decided: "审批已经结束，请刷新",
    unavailable: "发放已过期或已被收回", not_claimed: "请先领取图纸", busy: "服务繁忙，请稍后再试"
  };
  async function request(s, path, method = "GET", data, key, binary = false) {
    const login = path === "/v1/login";
    if (!login) check(s);
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), binary || data instanceof Uint8Array ? 120000 : 30000);
    s.pending.add(ctrl);
    const headers = {};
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
        throw new Problem(message, code, info?.currentVersion);
      }
      if (binary) {
        const expected = Number(response.headers.get("Content-Length"));
        if (expected > limit) throw new Problem("文件超过本机 128 MiB 限制");
        if (!Number.isSafeInteger(expected) || expected < 1) throw new Problem("服务没有提供有效文件大小");
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.byteLength !== expected) throw new Problem("文件接收不完整，请重新下载");
        const digest = response.headers.get("X-Content-Sha256");
        if (digest && crypto.subtle) {
          const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
          if (Array.from(hash, b => b.toString(16).padStart(2, "0")).join("") !== digest) throw new Problem("文件校验失败，请重新下载");
        }
        check(s); return bytes;
      }
      const result = await response.json();
      if (!login) check(s);
      return result;
    } catch (e) {
      if (e instanceof Problem || (!login && account !== s)) throw e;
      throw new Problem(ctrl.signal.aborted ? "连接超时，请检查网络后重试" : "无法连接团队服务，请检查地址、网络和服务器跨域设置");
    } finally { clearTimeout(timer); s.pending.delete(ctrl); }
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
    // The host back dispatcher calls dialog.close() directly. Guard only this instance.
    v.dismiss = v.dialog.close.bind(v.dialog);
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
          const message = e instanceof Problem ? e.message : "操作未完成，请检查文件和服务配置后重试";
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
  function projects(s) {
    panel("团队项目", async v => {
      check(s);
      v.body.append(note(s.user.username + " · " + s.base),bar(v.btn("刷新", v.draw), v.btn("团队草稿", () => archive(s)),
        v.btn("收件箱", () => deliveries(s)), v.btn("退出登录", () => logout(s))));
      const create = field(v.body, "项目名称");
      v.body.append(v.btn("创建项目", async () => { await post(s, "/v1/workspaces", {name:value(create)}); await v.draw(); },true));
      const [items, quota] = await Promise.all([list(s, "/v1/workspaces"),request(s, "/v1/usage")]);
      v.body.append(note("已创建 " + quota.projectCount + (quota.projectLimit ? " / " + quota.projectLimit : "") + " 个项目 · 已用 " + size(quota.spaceUsed) + (quota.spaceLimit ? " / " + size(quota.spaceLimit) : "")));
      if (!items.length) v.body.append(note("还没有项目。可创建项目，或请所有者将你加入团队。"));
      for (const w of items) v.body.append(v.row(w.name,roles[w.role] || "无权限", () => project(s,w)));
    });
  }
  function project(s, w) {
    let folder = ""; const path = W(w);
    panel(w.name, async v => {
      const nav = bar(v.btn("刷新", v.draw),v.btn("项目消息", () => messages(s,w)),v.btn("审批记录", () => approvals(s,w)),v.btn("项目动态", () => activity(s,w)));
      nav.append(v.btn("已归档文件", () => archivedFiles(v,s,w)));
      if (w.role === "owner") nav.append(v.btn("管理成员", () => members(s,w)));
      v.body.append(note("我的权限 · " + roles[w.role]),nav);
      const [folders,files] = await Promise.all([list(s,path + "/folders"),list(s,path + "/files?folderId=" + encodeURIComponent(folder))]);
      const here = folders.find(f => f.id === folder);
      if (here) v.body.append(v.btn("上级目录", () => { folder = here.parentId; return v.draw(); }));
      v.body.append(heading(here?.name || "根目录"));
      if (writable(w)) v.body.append(bar(v.btn("上传新文件", () => choose("上传新文件", file => upload(v,s,w,folder,file)),true),
        v.btn("新建文件夹", () => panel("新建文件夹", child => {
          const name = field(child.body,"文件夹名称");
          child.body.append(child.btn("创建", async () => { await post(s,path + "/folders",{name:value(name),parentId:folder}); child.close(); await v.draw(); },true));
        }))));
      const children = folders.filter(f => f.parentId === folder);
      for (const d of children) v.body.append(v.row(d.name,"文件夹",() => { folder = id(d.id); return v.draw(); }));
      for (const f of files) v.body.append(v.row(f.name,"V" + f.version + " · " + size(f.size) + " · " + f.author, () => documentView(v,s,w,f)));
      if (!files.length && !children.length) v.body.append(note("此目录还没有文件"));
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

  async function download(s, f, version) {
    const bytes = await request(s,filePath(f.id) + "/download?version=" + version,"GET",undefined,null,true);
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
      if (!writable(w)) return;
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
        for (const r of c.replies) item.append(el("p", r.author + "　" + r.text,"kc-text"));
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
  function shares(s,f,version) {
    const path = filePath(f.id) + "/shares";
    panel("安全分享", async v => {
      v.body.append(note(f.name + " · V" + version + "。持有链接的人可访问指定版本。撤销后，已经下载的副本仍然存在。"));
      const duration = ttl(v.body), uses = field(v.body,"访问次数（0 不限）","1","number"); uses.min = "0"; uses.max = "1000000";
      const password = field(v.body,"访问口令（可选，4 至 128 个字符）","","password"); password.autocomplete = "off";
      const allow = toggle(v.body,"允许下载原文件",false), name = toggle(v.body,"显示文件名",true), show = toggle(v.body,"显示图纸评论",false);
      v.body.append(note("关闭下载时仅展示指定信息和勾选的评论，不能查看图形。每次成功访问或下载消耗一次额度。"));
      v.body.append(v.btn("创建分享链接", async () => {
        const cfg = {version,ttlSeconds:+duration.value,maxUses:Number(value(uses)),allowDownload:allow.checked,showName:name.checked,showComments:show.checked};
        if (!uses.checkValidity()) throw new Problem("访问次数应为 0 至 1000000 的整数");
        if (password.value) cfg.password = password.value;
        const result = await post(s,path,cfg); password.value = "";
        if (!/^\/s\/[a-f0-9]{32}\.[a-f0-9]{64}$/.test(result.path)) throw new Problem("服务没有返回有效的分享路径");
        if (!v.dialog.open) return;
        v.reloadList().catch(() => v.say("请刷新列表确认最新分享状态", true));
        panel("分享链接已生成", child => {
          const output = field(child.body,"请立即复制，关闭后不再展示",s.base + result.path); output.readOnly = true;
          if (cfg.password) child.body.append(note("请将口令与链接分开发送。"));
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
            (r.hasPassword ? "有口令" : "无口令") + " · " + (r.allowDownload ? "可下载" : "仅资料") + " · 已访问 " + r.uses + (r.maxUses ? " / " + r.maxUses : "") + " 次 · 截止 " + stamp(r.expiresAt));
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
      v.body.append(v.btn("添加或修改成员", () => {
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
      v.body.append(v.btn("提交审批",async () => {
        await post(s,filePath(f.id) + "/approvals",{assignee:value(assignee),version,note:memo.value});
        if (v.dialog.open) { v.dismiss(); approvals(s,w); }
      },true));
    });
  }
  function approvals(s,w) {
    const labels = {requested:"发起",pending:"待审批",approved:"已通过",rejected:"已驳回",cancelled:"已取消"};
    panel("审批记录",async v => {
      v.body.append(v.btn("刷新",v.draw));
      const items = await list(s,W(w) + "/approvals");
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
        v.body.append(v.btn("发放图纸",() => {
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
