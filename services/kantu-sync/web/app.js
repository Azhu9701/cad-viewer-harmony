"use strict";
const $ = id => document.getElementById(id);
const roles = {owner:"所有者", editor:"编辑", commenter:"批注", viewer:"只读"};
const states = {pending:"待审批", requested:"发起", approved:"通过", rejected:"退回", cancelled:"取消"};
const errors = {invalid_credentials:"用户名或密码错误", invalid_request:"请检查输入和有效期",
  unauthorized:"登录已过期，请重新登录", forbidden:"没有操作权限，请刷新成员状态",
  not_found:"找不到记录，请核对用户名和工作区权限", version_conflict:"已有新版本，请刷新并核对后再提交",
  name_taken:"当前目录已有同名项目", too_large:"文件超过服务端限制", archived:"请先重新打开批注",
  space_limit:"工作区所有者的空间额度不足", project_limit:"已达到工作区数量上限",
  file_archived:"图纸已归档，请先恢复图纸再提交版本",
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
  if (data instanceof File) {
    headers["Content-Type"] = "application/octet-stream";
    body = data;
  } else if (data !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }
  const response = await fetch(url, {method, headers, body, signal, credentials:"omit", redirect:"error"});
  if (response.ok && response.headers.get("Content-Type") === "application/octet-stream") {
    return response.blob();
  }
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && token) signOut();
    throw new Error(errors[result.error.code] || result.error.message);
  }
  return result;
}

function signOut() {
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
  window.KantuPreview.clear();
  $("file-state").textContent = "";
  window.KantuVoice?.unmount();
  file = null;
  $("file-actions").hidden = $("share-url").hidden = true;
  $("filename").textContent = "选择一张图纸";
  $("checksum").textContent = $("share-url").value = "";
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
function download(url, name) {
  return button("下载", async () => {
    const blob = await request(url);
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

async function refresh(preferredRoom = room?.id) {
  const [rooms, usage] = await Promise.all([request("/v1/workspaces"), request("/v1/usage")]);
  $("identity").textContent = `${user} · 自有 ${usage.projectCount} 个工作区 · ${(usage.spaceUsed / 1048576).toFixed(2)} MiB`;
  const next = rooms.items.find(r => r.id === preferredRoom) || rooms.items[0];
  if (next?.id !== room?.id) {
    $("file-view").value = "0";
    clearDocument();
    folder = "";
    $("desk").querySelectorAll("form").forEach(form => form.reset());
  }
  room = next;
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
    window.KantuVoice?.unmount();
    window.KantuPreview.clear();
  }
  if (view === "inbox") return inbox();
  if (view === "team") return team();
  return drawings();
}

async function drawings() {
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
    return b;
  }, "当前目录暂无图纸");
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
  window.KantuPreview.mount(file, versions.items, request);
  window.KantuVoice?.mount({root:$("voice-review"), api:request, projectId:room.id,
    username:user, fileId:file.id, version:file.version});
  list("versions", versions.items, version => {
    const origin = version.restoredFrom ? ` · 恢复自 V${version.restoredFrom}` : "";
    const row = item(`V${version.version} · ${version.author}${origin}`, when(version.createdAt));
    const controls = [download(f() + "/download?version=" + version.version, file.name)];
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
    for (const reply of thread.replies) row.append(node("p", `${reply.author} 回复 · ${reply.text}`));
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
      if (!sent) row.append(node("p", `${d.hasPassword ? "有口令" : "无口令"} · ${d.allowDownload ? "可下载" : "仅说明"} · 已用 ${d.uses} / ${d.maxUses || "不限"}`));
      if (active(d)) actions(row, button(sent ? "回收" : "撤销", async () => {
        await request((sent ? "/v1/distributions/" : "/v1/shares/") + d.id, "DELETE");
        $("share-url").hidden = true;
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

async function team() {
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
  list("approvals", (await request(w() + "/approvals")).items, a => {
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
  const query = new URLSearchParams({name:values.file.name, folderId:folder});
  const created = await request(w() + "/files?" + query, "POST", values.file, key);
  clearDocument();
  file = created;
  $("file-view").value = "0";
  await refresh();
});
submit("revise", async (values, key) => {
  await request(f() + "/versions?baseVersion=" + file.version, "POST", values.file, key);
  await refresh();
});
submit("annotate", async (values, key) => {
  await request(f() + "/comments", "POST", {...values, version:file.version}, key);
  await drawings();
});
submit("share", async (values, key) => {
  const options = {ttlSeconds:Number(values.hours)*3600, version:file.version, maxUses:Number(values.maxUses),
    showName:!!values.showName, showComments:!!values.showComments, allowDownload:!!values.allowDownload};
  if (values.password) options.password = values.password;
  const link = await request(f() + "/shares", "POST", options, key);
  $("share-url").value = location.origin + link.path;
  $("share-url").hidden = false;
  await drawings();
}, "链接已生成，请复制保存");
$("share-url").onclick = () => $("share-url").select();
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
