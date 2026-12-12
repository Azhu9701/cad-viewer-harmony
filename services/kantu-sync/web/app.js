"use strict";
const $ = id => document.getElementById(id);
const roles = {owner:"所有者", editor:"编辑", commenter:"批注", viewer:"只读"};
const states = {pending:"待审批", requested:"发起", approved:"通过", rejected:"退回", cancelled:"取消"};
const errors = {invalid_credentials:"用户名或密码错误", invalid_request:"请检查输入和有效期",
  unauthorized:"登录已过期，请重新登录", forbidden:"没有操作权限，请刷新成员状态",
  not_found:"找不到记录，请核对用户名和工作区权限", version_conflict:"已有新版本，请刷新并核对后再提交",
  name_taken:"当前目录已有同名项目", too_large:"文件超过服务端限制", archived:"请先重新打开批注",
  space_limit:"工作区所有者的空间额度不足", project_limit:"已达到工作区数量上限",
  file_archived:"图纸已归档，请先恢复图纸再提交版本", upload_expired:"上传已过期，请重新选择文件",
  zip_limit:"压缩包超过 256 MiB 或 1000 项，请分批选择", zip_name:"路径或名称不适合安全打包，请先调整名称",
  parent_trashed:"请先还原上级目录", restore_conflict:"原目录已有同名项目，请先移动或重命名",
  file_checksum:"整份文件校验失败", chunk_checksum:"分块摘要校验失败", incomplete:"仍有分块未传完",
  upload_limit:"请先完成或取消其他上传", preview_limit:"预览快照数量达到上限",
  preview_missing:"请先为当前版本生成画面", project_conflict:"项目状态已更新，请刷新后再修改",
  live_missing:"等待编辑者开启同步审图", live_duplicate:"该账号已在另一设备加入审图",
  live_version:"当前审图使用另一个版本", live_capacity:"参与人数已达上限",
  unavailable:"文件已回收或过期", already_decided:"审批已结束，请刷新", storage:"存储暂不可用"};
const when = seconds => new Date(seconds * 1000).toLocaleString("zh-CN");
let token = "", user = "", room, file, folder = "", view = "drawings", busy = false;
const w = () => "/v1/workspaces/" + room.id;
const f = () => "/v1/files/" + file.id;
const canWrite = () => ["owner", "editor"].includes(room.role);
const canPost = () => room.role !== "viewer";

function statusLine(value, error = false) {
  $("status").textContent = value;
  $("status").classList.toggle("error", error);
}

// Block editing and navigation together while a request updates the current context.
async function run(task, done = "已更新") {
  if (busy) return;
  busy = true;
  statusLine("正在处理…");
  document.querySelector("main").inert = true;
  $("refresh").disabled = $("logout").disabled = true;
  try {
    await task();
    statusLine(done);
  } catch (error) {
    statusLine(error.message || "操作失败，请刷新后重试", true);
  } finally {
    document.querySelector("main").inert = false;
    $("refresh").disabled = $("logout").disabled = false;
    busy = false;
  }
}

async function request(url, method = "GET", data, key, signal) {
  const headers = {};
  if (token) headers.Authorization = "Bearer " + token;
  if (key) headers["Idempotency-Key"] = key;
  let body;
  if (data instanceof Blob) {
    headers["Content-Type"] = "application/octet-stream";
    body = data;
  } else if (data !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }
  const response = await fetch(url, {method, headers, body, signal, credentials:"omit", redirect:"error"});
  if (response.ok && ["application/octet-stream", "application/zip"].includes(response.headers.get("Content-Type"))) {
    return response.blob();
  }
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token) signOut();
    throw Object.assign(new Error(errors[result.error.code] || result.error.message),
      {status:response.status, code:result.error.code, currentVersion:result.currentVersion});
  }
  return result;
}

function signOut() {
  stopLive();
  unfinished.replaceChildren(); projectBox.replaceChildren(); projectNotes.replaceChildren();
  personal.open = false; privateList.replaceChildren(); trashBatches.replaceChildren(); batchTools.replaceChildren();
  approvalFilter.value = "all";
  token = user = folder = "";
  room = file = null;
  view = "drawings";
  $("identity").textContent = "";
  $("desk").hidden = $("logout").hidden = $("refresh").hidden = true;
  $("login").hidden = false;
  document.querySelectorAll("form").forEach(form => form.reset());
  clearDocument();
  for (const id of ["workspaces","folders","files","approvals","messages","received","members","activity","stats"]) {
    $(id).replaceChildren();
  }
}

function clearDocument() {
  stopLive();
  window.KantuPreview.clear();
  $("ks-move")?.remove();
  $("file-state").textContent = "";
  window.KantuVoice?.unmount();
  file = null;
  $("file-actions").hidden = $("share-url").hidden = true;
  $("filename").textContent = "选择一张图纸";
  $("checksum").textContent = $("share-url").value = "";
  clearQR();
  for (const id of ["versions", "comments", "sent", "shares"]) $(id).replaceChildren();
  $("file-actions").querySelectorAll("form").forEach(form => form.reset());
}

function node(tag, label, cls) {
  const element = document.createElement(tag);
  if (label !== undefined) element.textContent = label;
  if (cls) element.className = cls;
  return element;
}
function button(label, action) {
  const b = node("button", label);
  b.type = "button";
  b.onclick = () => run(action);
  return b;
}
function item(title, ...notes) {
  const row = node("div", undefined, "item");
  row.append(node("strong", title), ...notes.map(note => node("p", note)));
  return row;
}
function actions(row, ...buttons) {
  const group = node("div", undefined, "actions");
  group.append(...buttons);
  row.append(group);
}
function list(id, items, render, empty = "暂无记录") {
  $(id).replaceChildren(...(items.length ? items.map(render) : [node("p", empty)]));
}
const MIB = 1024 * 1024;
async function digestOf(blob) {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
}

async function retryTransfer(attempt) {
  for (let n = 0; ; n++) {
    try { return await attempt(); }
    catch (error) {
      const temporary = error instanceof TypeError || [408,429,500,502,503,504].includes(error.status);
      if (!temporary || n >= 2) throw error;
      statusLine(`传输中断，开始第 ${n+1} 次重试…`);
      await new Promise(resolve => setTimeout(resolve, n ? 900 : 300));
    }
  }
}

async function transfer(blob, revision, key) {
  if (blob.size < MIB || !window.crypto?.subtle) {
    const query = new URLSearchParams({name:blob.name, folderId:folder});
    const url = revision ? f() + "/versions?baseVersion=" + file.version : w() + "/files?" + query;
    return retryTransfer(() => request(url, "POST", blob, key));
  }
  const target = revision ? {fileId:file.id,baseVersion:file.version} : {name:blob.name,folderId:folder};
  const endpoint = w() + "/uploads";
  statusLine("正在校验本机文件…");
  const sha256 = await digestOf(blob);
  const open = (await retryTransfer(() => request(endpoint))).items;
  let session = open.find(s => s.sha256 === sha256 && s.size === blob.size && (revision
    ? s.fileId === target.fileId && s.baseVersion === target.baseVersion
    : !s.fileId && s.name === target.name && s.folderId === target.folderId));
  if (!session) session = await retryTransfer(() => request(endpoint, "POST",
    {...target, size:blob.size, sha256}, key));
  if (session.result) return session.result;
  const url = "/v1/uploads/" + session.id;
  const received = new Set(session.received);
  try {
    for (let i = 0; i < session.chunkCount; i++) {
      if (received.has(i)) continue;
      const part = blob.slice(i * session.chunkSize, (i+1) * session.chunkSize);
      const hash = await digestOf(part);
      const path = `${url}/chunks?index=${i}&sha256=${hash}`;
      statusLine(`上传 ${received.size+1} / ${session.chunkCount} 块，已校验 ${received.size} 块`);
      const result = await retryTransfer(() => request(path, "POST", part));
      if (result.index !== i || result.sha256 !== hash) throw new Error("服务器返回的分块摘要不匹配");
      received.add(i);
    }
    return await retryTransfer(() => request(url + "/complete", "POST", {}));
  } catch (error) {
    if (error instanceof TypeError) throw new Error("上传未完成。重新连接后选择相同文件可继续上传");
    throw error;
  }
}

async function rangeDownload(url, version) {
  if (!version || version.size < MIB || !window.crypto?.subtle) return request(url);
  const blocks = [];
  for (let start = 0; start < version.size; start += MIB) {
    const end = Math.min(start + MIB, version.size) - 1;
    statusLine(`正在下载 ${Math.floor(start/MIB)+1} / ${Math.ceil(version.size/MIB)} 块`);
    const part = await retryTransfer(async () => {
      const response = await fetch(url, {credentials:"omit",redirect:"error",headers:{
        Authorization:"Bearer " + token, Range:`bytes=${start}-${end}`}});
      if (response.status !== 206) throw Object.assign(new Error("下载中断，请刷新后重试"), {status:response.status});
      const data = await response.blob();
      if (response.headers.get("Content-Range") !== `bytes ${start}-${end}/${version.size}` ||
          response.headers.get("X-Content-Sha256") !== version.sha256 ||
          response.headers.get("X-Chunk-Sha256") !== await digestOf(data)) throw new Error("下载片段校验失败");
      return data;
    });
    blocks.push(part);
  }
  const result = new Blob(blocks, {type:"application/octet-stream"});
  if (await digestOf(result) !== version.sha256) throw new Error("文件摘要校验失败");
  return result;
}

const unfinished = node("div");
$("upload").after(unfinished);
async function showTransfers() {
  unfinished.replaceChildren();
  if (!canWrite()) return;
  for (const upload of (await request(w() + "/uploads")).items) {
    const row = item(`未完成 · ${upload.name}`,
      `${upload.received.length}/${upload.chunkCount} 块，${when(upload.expiresAt)} 到期`,
      "在原目录或原图纸重新选择相同文件可继续上传");
    actions(row, button("取消上传", async () => {
      if (!confirm("放弃未完成的上传并释放这些分块？")) return;
      await request("/v1/uploads/" + upload.id, "DELETE");
      await showTransfers();
    }));
    unfinished.append(row);
  }
}

function download(url, name, version) {
  return button("下载", async () => {
    const blob = await rangeDownload(url, version);
    const anchor = node("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
  });
}
function submit(form, task, done) {
  if (typeof form === "string") form = $(form);
  let key;
  form.addEventListener("input", () => { key = null; });
  form.onsubmit = event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    key ||= Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
    run(async () => {
      await task(values, key);
      form.reset();
      key = null;
    }, done);
  };
}
function inlineForm(label, fn) {
  const form = node("form");
  const input = node("input");
  input.name = "text";
  input.required = true;
  input.placeholder = label;
  input.setAttribute("aria-label", label);
  form.append(input, node("button", label));
  submit(form, fn);
  return form;
}

// A room stores only the current view. The authenticated member preview renders the file locally.
const liveBox = node("section", undefined, "ks-live");
const liveStatus = node("p");
const liveControls = node("div", undefined, "bar");
const liveDot = node("span", undefined, "ks-laser");
liveDot.hidden = true; liveDot.setAttribute("aria-hidden", "true");
$("ksp-screen").append(liveDot);
liveBox.append(liveStatus, liveControls);
$("drawing-preview").after(liveBox);
let liveRoom = null;

function indicateLaser(coords) {
  liveDot.hidden = !coords;
  if (coords) {
    liveDot.style.left = (coords[0] * 100) + "%";
    liveDot.style.top = (coords[1] * 100) + "%";
  }
}

function lockView(locked) {
  $("ksp-screen").inert = $("ksp-zoom").inert = locked;
  $("ksp-page").disabled = $("ksp-layout").disabled = locked;
}

function stopLive(reason = "", notify = true) {
  const old = liveRoom;
  liveRoom = null;
  if (old) {
    clearTimeout(old.timer);
    if (notify && token) request(old.path, "POST", {op:"leave"}).catch(() => {});
  }
  lockView(false); indicateLaser(null);
  liveStatus.textContent = reason || "与同项目成员同步查看本版图纸";
  liveControls.replaceChildren(button("加入同步审图", joinLive));
}

async function displayLive(state, data) {
  if (state !== liveRoom) return;
  if (data.phase !== "live") return stopLive("同步审图已结束", false);
  if (data.version !== state.version) return stopLive("审图版本已变化，请重新选择版本");
  if (state.seq > data.seq) return;
  const mine = data.host === user;
  const follow = !mine && data.following;
  const dimensions = JSON.stringify(window.KantuPreview.view()?.frame);
  const changed = state.seq !== data.seq || dimensions !== state.dimensions;
  state.dimensions = dimensions;
  state.seq = data.seq;
  if ((follow && changed) || (mine && state.host && state.host !== user)) {
    await window.KantuPreview.follow(data.view);
    if (state !== liveRoom) return;
  }
  state.host = data.host;
  state.following = data.following;
  if (!mine) state.pointing = false;
  lockView(follow); indicateLaser(follow ? window.KantuPreview.laser(data.laser, data.view) : data.laser);
  const mode = mine ? "正在主持" : follow ? "跟随主持人" : "自主看图";
  liveStatus.textContent = `${mode} · V${state.version} · 主持人 ${data.host} · ${data.members.length} 人在线`;
  const signature = JSON.stringify([data.host, data.members, state.pointing]);
  if (signature === state.controls) return;
  state.controls = signature;
  const send = async body => displayLive(state, await request(state.path, "POST", body));
  const controls = [];
  if (mine) {
    controls.push(button(state.pointing ? "关闭激光笔" : "激光笔", async () => {
      state.pointing = !state.pointing;
      state.laser = null;
      await send({op:"publish",laser:null});
    }));
    const eligible = data.members.filter(m => m.username !== user && ["editor","owner"].includes(m.role));
    if (eligible.length) {
      const select = node("select");
      select.setAttribute("aria-label", "接任主持人");
      select.replaceChildren(...eligible.map(m => new Option(m.username, m.username)));
      controls.push(select, button("移交主持", () => send({op:"handoff", peer:select.value})));
    }
    controls.push(button("结束审图", () => send({op:"end"})));
  } else {
    controls.push(button(follow ? "自主看图" : "跟随主持人", () => send({op:"follow", following:!follow})));
  }
  controls.push(button("离开审图", () => send({op:"leave"})));
  liveControls.replaceChildren(...controls);
}

async function liveTick(state) {
  if (liveRoom !== state) return;
  const mine = state.host === user;
  const position = window.KantuPreview.view();
  let next = {op:"poll"};
  const key = JSON.stringify(position);
  const laser = state.laser;
  if (mine && position && (state.previous !== key || laser)) {
    next = {op:"publish", view:position};
    if (laser) next.laser = laser;
  }
  try {
    const data = await request(state.path, "POST", next);
    if (next.op === "publish") {
      state.previous = key;
      if (state.laser === laser) state.laser = null;
    }
    await displayLive(state, data);
    state.failures = 0;
  } catch (error) {
    if (liveRoom !== state) return;
    if (error.status === 404 || error.status === 401) {
      clearDocument();
      statusLine("审图权限已变化，请刷新", true);
      return;
    }
    if (error.status === 403) state.host = "";
    if (++state.failures >= 5) return stopLive("连接中断，请重新加入");
    liveStatus.textContent = "正在重新同步…";
  }
  if (liveRoom === state) state.timer = setTimeout(() => liveTick(state), mine && state.pointing ? 120 : 550);
}

async function joinLive() {
  if (!window.KantuPreview.view()) throw new Error("请先打开可预览的图纸");
  const state = {path:f() + "/live",version:Number($("ksp-version").value),seq:-1,failures:0};
  let data;
  try { data = await request(state.path, "POST", {op:"join",version:state.version}); }
  catch (error) {
    if (error.code === "live_version") throw new Error(`主持人正在查看 V${error.currentVersion}，请切换到该版本`);
    throw error;
  }
  liveRoom = state;
  await displayLive(state, data);
  liveTick(state);
}

function pointAt(event) {
  if (!liveRoom?.pointing || liveRoom.host !== user) return;
  event.preventDefault(); event.stopPropagation();
  if (event.type === "pointermove" && !event.buttons) return;
  const rect = $("ksp-canvas").getBoundingClientRect();
  const normalized = v => Math.max(0, Math.min(v, 1));
  liveRoom.laser = [normalized((event.clientX-rect.left)/rect.width), normalized((event.clientY-rect.top)/rect.height)];
  indicateLaser(liveRoom.laser);
}
for (const event of ["pointerdown", "pointermove"]) $("ksp-screen").addEventListener(event, pointAt, true);
window.addEventListener("kantu-preview-changing", () => stopLive());
window.addEventListener("pagehide", () => stopLive());
stopLive();

const changeNotice = button("项目有新动态，点击刷新", () => refresh());
changeNotice.hidden = true;
$("create").before(changeNotice);
let lastSeq = 0, checking = false;
async function checkChanges() {
  if (checking || busy || document.hidden || !room || !token) return;
  const previous = room;
  checking = true;
  try {
    const delta = await request(w() + "/sync?after=" + lastSeq);
    if (room !== previous || busy) return;
    if (delta.role !== room.role) await run(() => refresh());
    else changeNotice.hidden = !delta.items.length;
  } catch (error) {
    if (room === previous && !busy && error.status === 404) {
      clearDocument(); await run(() => refresh());
    }
  } finally { checking = false; }
}
window.addEventListener("online", checkChanges);
window.addEventListener("focus", checkChanges);
setInterval(checkChanges, 5000);

async function refresh(preferredRoom = room?.id) {
  const [rooms, usage] = await Promise.all([request("/v1/workspaces"), request("/v1/usage")]);
  $("identity").textContent = `${user} · 自有 ${usage.projectCount} 个工作区 · ${(usage.spaceUsed / 1048576).toFixed(2)} MiB`;
  const next = rooms.items.find(r => r.id === preferredRoom) || rooms.items[0];
  if (next?.id !== room?.id || next?.role !== room?.role) {
    personal.open = false; privateList.replaceChildren(); projectNotes.replaceChildren();
    trashBatches.replaceChildren(); unfinished.replaceChildren();
    $("file-view").value = "0";
    clearDocument();
    folder = "";
    $("desk").querySelectorAll("form").forEach(form => form.reset());
  }
  room = next;
  changeNotice.hidden = true;
  lastSeq = room ? (await request(w() + "/sync?after=0")).latest : 0;
  if (room) $("identity").textContent += " · " + roles[room.role];
  $("workspaces").replaceChildren(...rooms.items.map(r => new Option(`${r.name} · ${roles[r.role]}`, r.id)));
  $("workspaces").value = room?.id || "";
  $("workspaces").hidden = false;
  if (!room) {
    $("workspaces").hidden = true;
    view = "inbox";
    $("create").open = true;
  }
  $("desk").hidden = $("refresh").hidden = $("logout").hidden = false;
  $("login").hidden = true;
  document.querySelectorAll("[data-view]").forEach(b => {
    b.hidden = !room && b.dataset.view !== "inbox";
    b.setAttribute("aria-current", b.dataset.view === view ? "page" : "false");
    $(b.dataset.view).hidden = b.dataset.view !== view;
  });
  document.querySelectorAll("[data-post]").forEach(el => { el.hidden = !room || !canPost(); });
  document.querySelectorAll("[data-write]").forEach(el => { el.hidden = !room || !canWrite(); });
  if (view !== "drawings") {
    stopLive();
    window.KantuVoice?.unmount();
    window.KantuPreview.clear();
  }
  if (view === "inbox") return inbox();
  if (view === "team") return team();
  return drawings();
}

const personal = node("details", undefined, "sheet ks-project");
const privateList = node("div");
personal.append(node("summary", "最近打开、收藏和联系人"), privateList);
$("create").after(personal);
const trashPane = node("details");
const trashBatches = node("div");
const batchTools = node("div", undefined, "ks-batch");
const favoriteButton = button("收藏图纸", async () => {
  const favorite = favoriteButton.getAttribute("aria-pressed") !== "true";
  await request(f() + "/favorite", "POST", {favorite});
  markFavorite(favorite);
  if (personal.open) await showPersonal();
});
$("archive-file").before(favoriteButton);
trashPane.append(node("summary", "回收站"), trashBatches);
$("files").before(batchTools); $("files").after(trashPane);

function markFavorite(flag) {
  favoriteButton.textContent = flag ? "取消收藏" : "收藏图纸";
  favoriteButton.setAttribute("aria-pressed", String(flag));
}

async function showPersonal() {
  const signedIn = token, scope = room;
  const [recent, favorites, contacts] = await Promise.all(["recent","favorites","contacts"].map(k => request("/v1/" + k)));
  if (token !== signedIn || scope !== room || !personal.open) return;
  privateList.replaceChildren();
  for (const [label, result] of [["我的收藏", favorites], ["最近打开", recent]]) {
    const box = node("div"); box.append(node("strong", label));
    if (!result.items.length) box.append(node("p", "暂无记录"));
    for (const entry of result.items) {
      const row = item(`${entry.name} · V${entry.version}`);
      actions(row, button("打开所在目录", async () => {
        const latest = await request("/v1/files/" + entry.id);
        if (room?.id !== latest.workspaceId) await refresh(latest.workspaceId);
        clearDocument(); view = "drawings"; file = latest; folder = latest.folderId;
        $("file-view").value = latest.archived ? "1" : "0";
        personal.open = false;
        await refresh(latest.workspaceId);
      }));
      box.append(row);
    }
    privateList.append(box);
  }
  const address = node("div"), form = node("form"), who = node("input"), remark = node("input");
  who.name = "username"; who.placeholder = "同项目账号"; who.required = true;
  who.setAttribute("aria-label", "联系人账号"); remark.name = "remark";
  remark.placeholder = "私人备注"; remark.setAttribute("aria-label", "私人备注");
  form.append(who,remark,node("button", "保存联系人"));
  submit(form, async values => {
    await request("/v1/contacts", "POST", values); await showPersonal();
  });
  address.append(node("strong", "我的联系人"),form);
  for (const person of contacts.items) {
    const row = item(person.username, person.remark);
    const controls = [button("移除联系人", async () => {
      await request("/v1/contacts/" + person.id, "DELETE"); await showPersonal();
    })];
    if (file && canWrite() && view === "drawings") controls.unshift(button("填入发放对象", async () => {
      $("send").elements.namedItem("username").value = person.username;
      $("send").closest("details").open = true; personal.open = false;
      $("send").scrollIntoView({block:"center"});
    }));
    actions(row, ...controls); address.append(row);
  }
  privateList.append(address);
}
personal.ontoggle = () => {
  if (personal.open && token) showPersonal().catch(error => statusLine(error.message, true));
  else privateList.replaceChildren();
};

function selectedFiles() {
  const ids = [...$("files").querySelectorAll("input:checked")].map(box => box.value);
  if (!ids.length) throw new Error("请先勾选图纸");
  return {fileIds:ids};
}

async function exportZip(selection) {
  const blob = await request(w() + "/export", "POST", selection);
  const a = node("a");
  a.href = URL.createObjectURL(blob); a.download = "drawings.zip"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

async function recycle(selection) {
  const target = selection.folderIds ? "当前文件夹及全部子目录" : `${selection.fileIds.length} 张图纸`;
  if (!confirm(`将${target}移入回收站？保留历史和批注，撤销分享与发放，取消待审批和未完成传输。还原后须重新授权。`)) return;
  await request(w() + "/trash", "POST", selection);
  if (selection.folderIds) folder = "";
  clearDocument(); await refresh();
}

async function fileTools() {
  batchTools.replaceChildren(button("打包勾选图纸", () => exportZip(selectedFiles())),
    button("打包当前目录", () => exportZip({folderIds:[folder]})));
  trashPane.hidden = !canWrite(); trashBatches.replaceChildren();
  if (!file) favoriteButton.hidden = true;
  else {
    favoriteButton.hidden = false;
    markFavorite((await request("/v1/favorites")).items.some(row => row.id === file.id));
  }
  if (!canWrite()) return;
  batchTools.append(button("回收勾选项", () => recycle(selectedFiles())));
  if (folder) batchTools.append(button("回收当前文件夹", () => recycle({folderIds:[folder]})));
  const batches = (await request(w() + "/trash")).items;
  if (!batches.length) trashBatches.append(node("p", "回收站为空"));
  for (const batch of batches) {
    const names = [...batch.folders, ...batch.files].map(i => i.name);
    const row = item(`${batch.folders.length} 个目录 · ${batch.files.length} 张图纸`,
      names.slice(0, 8).join("、") + (names.length > 8 ? "…" : ""), `${batch.actor} · ${when(batch.createdAt)}`);
    actions(row, button("原位还原整批", async () => {
      await request(w() + "/trash/" + batch.id + "/restore", "POST", {});
      clearDocument(); $("file-view").value = "all";
      folder = batch.folders[0]?.id || batch.files[0]?.folderId || "";
      await refresh();
    }));
    trashBatches.append(row);
  }
}

function fileManagement() {
  $("ks-move")?.remove();
  if (!canWrite()) return;
  const box = node("details"); box.id = "ks-move";
  const form = node("form");
  const name = node("input"); name.value = file.name; name.required = true;
  name.setAttribute("aria-label", "图纸名称");
  const dest = node("select"); dest.setAttribute("aria-label", "目标文件夹");
  dest.replaceChildren(...[...$("folders").options].map(o => new Option(o.text, o.value)));
  dest.value = file.folderId;
  form.append(name, dest, node("button", "保存图纸位置"));
  form.onsubmit = event => {
    event.preventDefault();
    run(async () => {
      file = await request(f(), "PATCH", {name:name.value, folderId:dest.value, baseVersion:file.version});
      folder = file.folderId;
      await refresh();
    });
  };
  box.append(node("summary", "移动或重命名"), form);
  $("revise").before(box);
}

function messageControls(row, record, reply = false) {
  const label = reply ? "回复" : "批注";
  const path = (reply ? "/v1/replies/" : "/v1/comments/") + record.id;
  const controls = [];
  if (record.author === user && canPost()) controls.push(button("编辑" + label, async () => {
    const modified = prompt("修改" + label, record.text);
    if (modified === null || modified === record.text) return;
    await request(path, "PATCH", {text:modified});
    await drawings();
  }));
  if (canWrite() || (record.author === user && canPost())) controls.push(button("删除" + label, async () => {
    if (!confirm(reply ? "确定删除这条回复？无法撤销。" : "确定删除这条批注和所有回复？无法撤销。")) return;
    await request(path, "DELETE");
    await drawings();
  }));
  if (controls.length) actions(row, ...controls);
}

async function drawings() {
  await showTransfers();
  const folders = (await request(w() + "/folders")).items;
  const paths = new Map([["", "根目录"]]);
  for (const dir of folders) paths.set(dir.id, paths.get(dir.parentId) + " / " + dir.name);
  if (!paths.has(folder)) folder = "";
  $("folders").replaceChildren(...Array.from(paths, ([id, name]) => new Option(name, id)));
  $("folders").value = folder;
  const filter = $("file-view").value;
  const files = (await request(w() + "/files?folderId=" + folder + "&archived=" + filter)).items;
  const next = files.find(row => row.id === file?.id) || files[0];
  if (next?.id !== file?.id) clearDocument();
  file = next;
  list("files", files, row => {
    const b = button(`${row.name} · V${row.version}${row.archived ? " · 已归档" : ""}`, async () => {
      clearDocument();
      file = row;
      await drawings();
    });
    if (file.id === row.id) b.setAttribute("aria-current", "page");
    const entry = node("div", undefined, "ks-entry"), checkbox = node("input");
    checkbox.type = "checkbox"; checkbox.value = row.id;
    checkbox.setAttribute("aria-label", `勾选 ${row.name}`);
    entry.append(checkbox,b); return entry;
  }, "当前目录暂无图纸");
  await fileTools();
  if (personal.open) await showPersonal();
  if (!file) return;
  $("filename").textContent = `${file.name} · V${file.version}`;
  $("checksum").textContent = `${file.size} B · SHA-256 ${file.sha256}`;
  const [versions, comments, shares, sent] = await Promise.all([
    request(f() + "/versions"), request(f() + "/comments"),
    canWrite() ? request(f() + "/shares") : {items:[]},
    canWrite() ? request(f() + "/distributions") : {items:[]}
  ]);
  $("file-actions").hidden = false;
  $("file-state").textContent = file.archived
    ? `已归档 · ${file.archivedBy} · ${when(file.archivedAt)}。归档不撤销已有分享。` : "在用图纸";
  $("archive-file").textContent = file.archived ? "恢复图纸" : "归档图纸";
  $("revise").hidden = !canWrite() || file.archived;
  fileManagement();
  window.KantuPreview.mount(file, versions.items, request);
  window.KantuVoice?.mount({root:$("voice-review"), api:request, projectId:room.id,
    username:user, fileId:file.id, version:file.version});
  list("versions", versions.items, version => {
    const origin = version.restoredFrom ? ` · 恢复自 V${version.restoredFrom}` : "";
    const row = item(`V${version.version} · ${version.author}${origin}`, when(version.createdAt));
    const controls = [download(f() + "/download?version=" + version.version, file.name, version)];
    controls.unshift(button(`预览 V${version.version}`, () => window.KantuPreview.select(version.version)));
    if (canWrite() && !file.archived && version.version !== file.version) controls.push(button("恢复为新版", async () => {
      await request(f() + "/restore", "POST", {version:version.version, baseVersion:file.version});
      await drawings();
    }));
    actions(row, ...controls);
    return row;
  });
  list("comments", comments.items, thread => {
    const path = "/v1/comments/" + thread.id;
    const row = item(`V${thread.version} · ${thread.author}${thread.archived ? " · 已归档" : ""}`, thread.text);
    messageControls(row, thread);
    for (const reply of thread.replies) {
      row.append(node("p", `${reply.author} 回复 · ${reply.text}`));
      messageControls(row, reply, true);
    }
    if (canPost() && !thread.archived) row.append(inlineForm("回复", async (body, key) => {
      await request(path + "/replies", "POST", body, key);
      await drawings();
    }));
    if (canWrite() || (canPost() && thread.author === user)) {
      actions(row, button(thread.archived ? "重新打开" : "归档", async () => {
        await request(path, "PATCH", {archived:!thread.archived});
        await drawings();
      }));
    }
    return row;
  });
  for (const [id, entries] of [["shares", shares.items], ["sent", sent.items]]) {
    list(id, entries, d => {
      const sent = id === "sent";
      const row = item(`V${d.version} · ${d.username || d.author}`, deliveryState(d));
      if (!sent) row.append(node("p", `${d.hasPassword ? "有口令" : "无口令"} · ${d.allowDownload ? "可下载" : d.showPreview ? "仅画面" : "仅说明"} · 已用 ${d.uses} / ${d.maxUses || "不限"}`));
      if (active(d)) actions(row, button(sent ? "回收" : "撤销", async () => {
        await request((sent ? "/v1/distributions/" : "/v1/shares/") + d.id, "DELETE");
        $("share-url").hidden = true; clearQR();
        await drawings();
      }));
      return row;
    });
  }
}

const active = d => !d.revokedAt && d.expiresAt * 1000 > Date.now() && (!d.maxUses || d.uses < d.maxUses);
function deliveryState(d) {
  if (d.revokedAt) return "已撤销";
  if (d.maxUses && d.uses >= d.maxUses) return "次数已用尽";
  if (!active(d)) return "已过期";
  return `${d.claimedAt ? "已领取 · " : ""}${when(d.expiresAt)} 到期`;
}
async function inbox() {
  list("received", (await request("/v1/inbox")).items, d => {
    const row = item(`${d.name} · V${d.version} · 来自 ${d.sender}`, deliveryState(d));
    const path = "/v1/distributions/" + d.id;
    if (active(d)) actions(row, d.claimedAt ? download(path + "/download", d.name) : button("领取", async () => {
      await request(path + "/claim", "POST", {});
      await inbox();
    }));
    return row;
  }, "还没有收到图纸");
}

const eventNames = {new_workspace:"创建工作区", new_file:"上传图纸", new_folder:"新建文件夹",
  start_upload:"开始分块上传",complete_upload:"完成分块上传",make_preview:"生成受控画面",
  edit_comment:"更新批注",edit_reply:"修改回复",delete_comment:"删除批注",delete_reply:"删除回复",
  move_file:"调整图纸位置",update_project:"修改项目状态",
  export_zip:"导出 ZIP",recycle:"移入回收站",restore_batch:"原位还原",
  new_version:"提交新版本", restore:"恢复历史版本", download:"下载图纸", set_member:"调整成员",
  archive_file:"归档图纸", unarchive_file:"恢复归档图纸",
  remove_member:"移除成员", post_message:"发送消息", export_messages:"导出消息", transfer:"转交工作区",
  request_approval:"发起审批", decide:"处理审批", new_comment:"发布批注", reply:"回复批注",
  archive:"更新归档", new_share:"创建分享", revoke:"撤销分享", public_download:"下载分享附件",
  open_share:"领取分享", distribute:"定向发放", recall:"回收发放", claim:"领取图纸", receive:"下载发放附件"};

async function allPages(path) {
  const result = [];
  let cursor = 0;
  do {
    const page = await request(path + "?after=" + cursor);
    result.push(...page.items);
    cursor = page.hasMore ? page.cursor : 0;
  } while (cursor);
  return result.reverse();
}

const projectStatuses = {active:"进行中", paused:"已暂停", completed:"已完成", archived:"已归档"};
const projectBox = node("section", undefined, "sheet ks-project");
const projectNotes = node("details", undefined, "sheet ks-project");
$("board").before(projectBox);
$("board").after(projectNotes);
const approvalFilter = node("select");
approvalFilter.setAttribute("aria-label", "审批状态");
for (const key of ["all","pending","approved","rejected","cancelled"]) {
  approvalFilter.add(new Option(states[key] || "全部审批", key));
}
approvalFilter.onchange = () => run(() => team());
$("approvals").before(approvalFilter);

async function projectTools() {
  const project = await request(w() + "/project");
  projectBox.replaceChildren(node("h2", `${project.name} · ${projectStatuses[project.status]}`),
    node("p", project.description || "暂无项目说明"));
  if (room.role === "owner") {
    const details = node("details"), form = node("form");
    const name = node("input"), status = node("select"), description = node("input");
    name.value = project.name; name.required = true; name.setAttribute("aria-label", "项目名称");
    status.setAttribute("aria-label", "项目状态");
    for (const [key,label] of Object.entries(projectStatuses)) status.add(new Option(label,key));
    status.value = project.status;
    description.value = project.description; description.placeholder = "项目说明";
    description.setAttribute("aria-label", "项目说明");
    form.append(name, status, description, node("button", "更新项目"));
    form.onsubmit = event => {
      event.preventDefault();
      run(async () => {
        await request(w() + "/project", "PATCH", {name:name.value, status:status.value,
          description:description.value, expectedRevision:project.revision});
        await refresh();
      });
    };
    details.append(node("summary", "编辑项目状态"), node("p", "项目状态仅用于管理，不会撤销成员和分享权限。"), form);
    projectBox.append(details);
  }
  const search = node("form"), state = node("select"), author = node("input"), results = node("div");
  state.setAttribute("aria-label", "批注归档筛选");
  state.append(new Option("全部批注", "all"),new Option("未归档", "0"),new Option("已归档", "1"));
  author.placeholder = "作者用户名"; author.setAttribute("aria-label", "批注作者");
  search.append(author, state, node("button", "查找批注"));
  projectNotes.replaceChildren(node("summary", "跨图纸批注"), search, results);
  search.onsubmit = event => {
    event.preventDefault();
    run(async () => {
      const query = new URLSearchParams({archived:state.value});
      if (author.value.trim()) query.set("author", author.value.trim());
      const notes = (await request(w() + "/comments?" + query)).items;
      results.replaceChildren();
      for (const note of notes) {
        const row = item(`${note.name} · V${note.version} · ${note.author}`, note.text);
        actions(row, button("定位图纸", async () => {
          const target = await request("/v1/files/" + note.fileId);
          clearDocument(); file = target; folder = target.folderId; view = "drawings";
          $("file-view").value = target.archived ? "1" : "0";
          await refresh();
          if (note.version !== file?.version) await window.KantuPreview.select(note.version);
        }));
        results.append(row);
      }
      if (!notes.length) results.append(node("p", "没有符合条件的批注"));
    });
  };
}

async function team() {
  await projectTools();
  const stats = await request(w() + "/dashboard");
  const labels = {memberCount:"成员", folderCount:"文件夹", fileCount:"图纸总数", archivedFileCount:"已归档图纸", versionCount:"版本",
    openComments:"未归档批注", pendingApprovals:"待审批", messageCount:"消息", activeShares:"有效分享",
    activeDistributions:"有效发放", spaceUsed:"图纸 MiB"};
  list("stats", Object.keys(labels), key => item(key === "spaceUsed" ? (stats[key]/1048576).toFixed(2) : stats[key], labels[key]));
  const activity = await allPages(w() + "/activity");
  list("activity", activity, e => node("p", `${when(e.createdAt)} · ${e.actor || "匿名"} · ${eventNames[e.action] || e.action} ${e.targetId?.slice(0, 8) || ""}`));
  $("admin").hidden = room.role !== "owner";
  if (room.role === "owner") {
    list("members", (await request(w() + "/members")).items, member => {
      const row = item(member.username + " · " + roles[member.role]);
      if (member.role !== "owner") actions(row, button("移除", async () => {
        if (!confirm(`移除 ${member.username} 并撤销其发放和分享？`)) return;
        await request(w() + "/members/" + member.id, "DELETE");
        await team();
      }));
      return row;
    });
  }
  list("messages", await allPages(w() + "/messages"), m => item(`${m.author} · ${when(m.createdAt)}`, m.text));
  list("approvals", (await request(w() + "/approvals?status=" + approvalFilter.value)).items, a => {
    const row = item(`${a.name} · V${a.version} · ${states[a.status]}`, `${a.requester} → ${a.assignee}`);
    for (const e of a.events) row.append(node("p", `${when(e.createdAt)} ${e.author} ${states[e.action]} ${e.note}`));
    const buttons = [download(`/v1/files/${a.fileId}/download?version=${a.version}`, a.name)];
    const decide = decision => button(states[decision], async () => {
      const note = prompt("处理意见（可留空）", "");
      if (note === null) return;
      await request(`/v1/approvals/${a.id}/decision`, "POST", {decision, note});
      await team();
    });
    if (a.status === "pending" && canPost()) {
      if (a.assignee === user) buttons.push(decide("approved"), decide("rejected"));
      if (a.requester === user || room.role === "owner") buttons.push(decide("cancelled"));
    }
    actions(row, ...buttons);
    return row;
  });
}

$("export").onclick = () => run(async () => {
  const data = await request(w() + "/messages/export");
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:"application/json"}));
  const a = node("a");
  a.href = url;
  a.download = "messages.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}, "已请求浏览器导出消息");
submit("transfer", async values => {
  const warning = values.removeSelf ? "你将退出，原分享和发放会被撤销。" : "你将保留编辑权限。";
  if (!confirm(`确认将工作区交给 ${values.username}？${warning}`)) throw new Error("已取消转交");
  await request(w() + "/transfer", "POST", {username:values.username, removeSelf:!!values.removeSelf});
  await refresh();
}, "所有权已移交");

submit("login", async values => {
  const session = await request("/v1/login", "POST", values);
  token = session.token;
  user = session.user.username;
  $("login").reset();
  await refresh();
}, "已登录");
$("logout").onclick = () => run(async () => {
  try { await request("/v1/logout", "POST"); } finally { signOut(); }
}, "已退出");
$("refresh").onclick = () => run(() => refresh());
$("workspaces").onchange = () => run(() => refresh($("workspaces").value));
$("folders").onchange = () => run(async () => { folder = $("folders").value; clearDocument(); await drawings(); });
$("file-view").onchange = () => run(async () => { clearDocument(); await drawings(); });
$("archive-file").onclick = () => {
  const archived = !file.archived;
  if (archived && !confirm("归档后停止提交新版本，保留历史与批注。归档不撤销已有分享。确认归档？")) return;
  run(async () => {
    file = await request(f() + "/archive", "PATCH", {archived, baseVersion:file.version});
    $("file-view").value = archived ? "1" : "0";
    await drawings();
  }, archived ? "图纸已归档，已有分享仍然有效" : "图纸已恢复至在用目录");
};
document.querySelectorAll("[data-view]").forEach(b => {
  b.onclick = () => run(async () => { view = b.dataset.view; await refresh(); });
});
submit("new-workspace", async (values, key) => {
  const result = await request("/v1/workspaces", "POST", values, key);
  view = "drawings";
  $("create").open = false;
  await refresh(result.id);
});
submit("new-folder", async (values, key) => {
  folder = (await request(w() + "/folders", "POST", {...values, parentId:folder}, key)).id;
  clearDocument();
  await drawings();
});
submit("upload", async (values, key) => {
  const created = await transfer(values.file, false, key);
  clearDocument();
  file = created;
  $("file-view").value = "0";
  await refresh();
});
submit("revise", async (values, key) => {
  await transfer(values.file, true, key);
  await refresh();
});
submit("annotate", async (values, key) => {
  await request(f() + "/comments", "POST", {...values, version:file.version}, key);
  await drawings();
});
const shareChoice = node("label");
const showPreview = node("input");
showPreview.type = "checkbox"; showPreview.name = "showPreview";
shareChoice.append(showPreview, "仅分享当前画面");
$("share").prepend(shareChoice);
$("share").before(node("p", "分享将生成静态图片。审阅包批注和媒体已排除，请核对图框、图章等可见信息，对方仍可截图。"));
showPreview.onchange = () => {
  for (const name of ["allowDownload", "showName", "showComments"]) {
    const control = $("share").elements.namedItem(name);
    if (showPreview.checked) control.checked = false;
    control.disabled = showPreview.checked && name === "allowDownload";
  }
};
$("share").addEventListener("reset", () => { $("share").elements.namedItem("allowDownload").disabled = false; });
submit("share", async (values, key) => {
  const options = {ttlSeconds:Number(values.hours)*3600, version:file.version, maxUses:Number(values.maxUses),
    showName:!!values.showName, showComments:!!values.showComments, allowDownload:!!values.allowDownload};
  if (values.password) options.password = values.password;
  if (values.showPreview) {
    const pixels = window.KantuPreview.snapshot(file.id, file.version);
    const url = `${f()}/previews?version=${file.version}&width=${pixels.width}&height=${pixels.height}`;
    const raster = await retryTransfer(() => request(url, "POST", pixels.blob, key + "-png"));
    Object.assign(options, {showPreview:true, previewId:raster.id, allowDownload:false});
  }
  const link = await retryTransfer(() => request(f() + "/shares", "POST", options, key));
  $("share-url").value = location.origin + link.path;
  $("share-url").hidden = false;
  clearQR(); qrButton.hidden = false;
  await drawings();
}, "链接已生成，请复制保存");
$("share-url").onclick = () => $("share-url").select();
const qrImage = node("canvas", undefined, "ks-qr");
qrImage.setAttribute("aria-label", "分享二维码");
const qrButton = button("显示二维码", async () => {
  if (!window.KantuQR) await new Promise((resolve, reject) => {
    const script = node("script"); script.src = "/qr.js";
    script.onload = resolve; script.onerror = () => reject(new Error("无法读取本地二维码组件"));
    document.head.append(script);
  });
  window.KantuQR.draw(qrImage,$("share-url").value,6);
  qrImage.hidden = false;
});
function clearQR() {
  qrButton.hidden = qrImage.hidden = true;
  qrImage.width = qrImage.height = 1;
}
clearQR(); $("share-url").after(qrButton,qrImage);
submit("send", async (values, key) => {
  await request(f() + "/distributions", "POST", {username:values.username, ttlSeconds:Number(values.hours)*3600, version:file.version}, key);
  await drawings();
}, "已发到对方收件箱");
submit("review", async (values, key) => {
  await request(f() + "/approvals", "POST", {...values, version:file.version}, key);
  view = "team";
  await refresh();
}, "审批已发起");
for (const [form, endpoint] of [["message", "messages"], ["member", "members"]]) {
  submit(form, async (values, key) => {
    await request(w() + "/" + endpoint, "POST", values, key);
    await team();
  });
}
