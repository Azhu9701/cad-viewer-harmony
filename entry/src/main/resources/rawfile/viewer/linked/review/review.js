(() => {
  const by = (id) => document.getElementById(id);
  const data = new Map(ReviewEvidence.map((item) => [item.key, item]));
  const store = "kantu-review-KT101-KT102-A-v1";
  const local = location.protocol === "http:" && location.hostname === "127.0.0.1";
  let current, tab, candidate = 0, angle = 0;
  let issues = {};
  try { issues = JSON.parse(localStorage.getItem(store) || "{}"); } catch {}
  function route(key, view) { return `#review/${key}/${view}`; }
  function result(item) {
    const measures = ReviewChecks[item.key].measures;
    const [min,max] = item.bounds;
    const delta = Math.max(0,min-measures[0],measures[0]-max);
    return { measures, delta, state:measures.length>1 ? "待复核" : delta>1e-6 ? "公差带外" : "区间内" };
  }
  function put(tag, text, parent) { const el = document.createElement(tag); el.textContent = text; parent.append(el); return el; }
  function crossChecks(item) {
    const verified = ReviewChecks[item.key];
    return [
      ["PDF 第 " + item.page + " 页文字层", verified.pdfText],
      ["STEP 圆柱回读", item.features.map((feature, i) =>
        `${feature.feature || "中央孔"} ${feature.surface_entities.join(" / ")}，${verified.measures[i].toFixed(3)} mm，Z ${feature.trim_vertex_z_range_mm.join(" 至 ")} mm`).join("；")],
      ["图模关联", item.key === "pin" ? "端视图两段外圆重合，缺少轴向定位，需补侧视引线或轴向尺寸。" : "当前图纸引线指向中央孔；复核设计修订和公差来源。"],
      ["判定范围", "原件尺寸与名义几何核对；实物验收仍需量检记录。"],
    ];
  }
  function renderIssues() {
    const list = by("review-issues");
    list.replaceChildren();
    for (const item of data.values()) {
      if (issues[item.key]?.sha !== item.sha) continue;
      const entry = put("li", "", list);
      const a = put("a", `${item.part} · ${item.label} · ${result(item).state}`, entry);
      a.href = route(item.key,"drawing");
    }
    list.closest(".review-log").hidden = !list.children.length;
    by("review-summary").disabled = by("review-export").disabled = !savedItems().length;
  }
  function savedItems() { return [...data.values()].filter((item) => issues[item.key]?.sha === item.sha); }
  function drawMesh() {
    if (!current || tab !== "model") return;
    const canvas = by("review-canvas");
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const density = Math.min(2,devicePixelRatio || 1);
    canvas.width=w*density;canvas.height=h*density;
    const ctx=canvas.getContext("2d");ctx.scale(density,density);
    const meshes=current.key === "r19" ? ARM_MESH : PIN_MESH;
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for (const m of meshes) m.p.forEach((v,i)=>{const a=i%3;min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);});
    const center=min.map((v,i)=>(v+max[i])/2);
    const scale=Math.min(w,h)*0.9/Math.hypot(...max.map((v,i)=>v-min[i]));
    const yaw=angle ? 0.15 : 0.7, pitch=angle ? 0.15 : .68;
    function project(point) {
      const [x,y,z]=point.map((v,i)=>v-center[i]);
      const u=x*Math.cos(yaw)+z*Math.sin(yaw),v=z*Math.cos(yaw)-x*Math.sin(yaw);
      return [w/2+u*scale,h/2-(y*Math.cos(pitch)-v*Math.sin(pitch))*scale,y*Math.sin(pitch)+v*Math.cos(pitch)];
    }
    const triangles=[];
    for (const mesh of meshes) {
      const pts=[];for(let i=0;i<mesh.p.length;i+=3)pts.push(project(mesh.p.slice(i,i+3)));
      for(let i=0;i<mesh.i.length;i+=3){
        const [a,b,c]=mesh.i.slice(i,i+3).map((j)=>pts[j]);
        const u=b.map((v,j)=>v-a[j]),v=c.map((v,j)=>v-a[j]);
        const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const tint=Math.round(83+98*Math.abs(n[2])/Math.max(Math.hypot(...n),1));
        triangles.push({a,b,c,z:a[2]+b[2]+c[2],tint});
      }
    }
    triangles.sort((a,b)=>a.z-b.z);
    for(const {a,b,c,tint} of triangles){
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
      ctx.fillStyle=`rgb(${tint-15},${tint+13},${tint+21})`;ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.5;ctx.stroke();
    }
    const f=current.features[candidate], radius=f.diameter_mm/2;
    const [x,y]=f.axis_origin_mm;
    for(const z of f.trim_vertex_z_range_mm){
      ctx.beginPath();
      for(let j=0;j<=48;j++){const a=j*Math.PI/24;const [u,v]=project([x+Math.cos(a)*radius,y+Math.sin(a)*radius,z]);if(j)ctx.lineTo(u,v);else ctx.moveTo(u,v);}
      ctx.strokeStyle="#101622";ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle="#a6c1ff";ctx.lineWidth=3;ctx.stroke();
    }
  }
  new ResizeObserver(drawMesh).observe(by("review-canvas"));
  by("review-orbit").onclick = () => { angle=1-angle; drawMesh(); };
  function open(hash) {
    const [,key,view] = hash.split("/");
    const next = data.get(key) || data.get("r19");
    if (current !== next) { candidate=0; angle=0; }
    current=next; tab=view === "model" ? "model" : "drawing";
    const value=result(current);
    for(const option of document.querySelectorAll("[data-review-case]")) {
      if(option.dataset.reviewCase===current.key)option.setAttribute("aria-current","page");else option.removeAttribute("aria-current");
    }
    for (const name of ["drawing","model"]) {
      const link=by(`review-${name}-tab`);link.href=route(current.key,name);
      if(tab===name) link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
      by(`review-${name}`).hidden=tab!==name;
    }
    by("review-image").src=`assets/review/${current.key}.png`;
    const [l,t,r,b]=current.box;
    const marker=by("review-annotation");
    marker.style.left=`${(l+r)*50}%`;marker.style.top=`${(t+b)*50}%`;marker.textContent=current.label;
    marker.onclick=()=>{location.hash=route(current.key,"model");};
    by("review-location").textContent=current.location;
    for(const type of ["pdf","step"]) { const a=by(`review-${type}`);a.href=`assets/review/${current.key}.${type}`;a.download=current[type]; }
    by("review-verdict").textContent=value.state;
    by("review-verdict").dataset.state=value.state;
    by("review-values").replaceChildren();
    for (const [k,v] of [["零件版本",current.part],["图纸允许区间",current.bounds.map(n=>n.toFixed(2)).join("–")+" mm"],["STEP 复算",value.measures[0].toFixed(3)+" mm"],["差值或候选",value.measures.length>1?"2 个候选，需核对引线":`距区间 ${value.delta.toFixed(2)} mm`]]){
      const row=put("div","",by("review-values"));put("dt",k,row);put("dd",v,row);
    }
    by("review-interpretation").textContent=current.note;
    by("review-entities").textContent="STEP 实体 "+current.features.map(f=>f.surface_entities.join(" / ")).join("、");
    const checks = by("review-check-values");
    checks.replaceChildren();
    for (const [label, text] of crossChecks(current)) {
      const row = put("div", "", checks);
      put("dt", label, row);
      put("dd", text, row);
    }
    by("review-features").replaceChildren();
    current.features.forEach((feature,i)=>{
      const button=put("button",feature.feature || "中央孔",by("review-features"));button.type="button";button.className="secondary";
      button.setAttribute("aria-pressed",String(i===candidate));
      button.onclick=()=>{candidate=i;open(`review/${current.key}/model`);};
    });
    by("review-feedback").textContent=issues[current.key]?.sha===current.sha ? "这条问题已保存" : "";
    renderIssues();requestAnimationFrame(drawMesh);
  }
  by("review-save").onclick=()=>{
    const next={...issues,[current.key]:{sha:current.sha, part:current.part, page:current.page, box:current.box}};
    try {localStorage.setItem(store,JSON.stringify(next));issues=next;by("review-feedback").textContent="已保存为问题";renderIssues();}
    catch{by("review-feedback").textContent="浏览器无法保存问题";}
  };
  function evidence(item) {
    const v=result(item);
    return `${item.part} ${item.label}（${item.key}）｜${v.state}｜图纸区间 ${item.bounds.join("–")} mm，STEP ${v.measures.map(n=>n.toFixed(3)).join(" / ")} mm｜${item.note}｜${crossChecks(item).map(([label,text]) => `${label}：${text}`).join("｜")}`;
  }
  by("review-export").onclick=()=>{
    const text=["# 看图审图报告",...savedItems().map(item=>`- ${evidence(item)}
  - [图纸位置](index.html${route(item.key,"drawing")}) · [STEP 模型证据](index.html${route(item.key,"model")})
  - ${item.pdf} 第 ${item.page} 页，PDF SHA-256 ${ReviewChecks[item.key].pdfSha}，STEP SHA-256 ${item.sha}`)].join("\n\n");
    const url=URL.createObjectURL(new Blob([text],{type:"text/markdown;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="看图审图报告.md";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const screen = by("review-screen");
  let request = 0, pending, auditChat;
  by("review-summary").hidden = true;
  function openReview(key, fromDrawing = false) {
    if (!data.has(key)) return;
    if (!screen.open) screen.showModal();
    by("review-close").textContent = fromDrawing ? "‹ 返回加工图" : "‹ 文件";
    location.hash = route(key, "drawing"); open("review/" + key + "/drawing");
  }
  window.DrawingReview = { openFromDrawing(key) { openReview(key, true); } };
  by("home-review").onclick = () => openReview("r19");
  by("review-close").onclick = () => screen.close();
  screen.addEventListener("close", () => {
    if (location.hash.startsWith("#review/")) history.replaceState(null,"",location.pathname + location.search);
  });
  function showRoute() {
    if (!location.hash.startsWith("#review/")) return;
    if (!screen.open) screen.showModal();
    open(location.hash.slice(1));
  }
  window.addEventListener("hashchange",showRoute); showRoute();
  let confirmationCard, confirmationTrace;
  function askToSend(title, text, execute, cancel) {
    const card = addChat("发送确认", title);
    card.classList.add("engineering-confirm");
    const excerpt = put("pre", text, card);
    excerpt.tabIndex = 0;
    const actions = put("div", "", card);
    for (const [label, action] of [["取消", cancel], ["确认发送", execute]]) {
      const button = put("button", label, actions);
      button.type = "button"; button.className = "secondary";
      button.onclick = () => { confirmationCard = null; card.remove(); action(); };
    }
    confirmationCard = card; thread.scrollTop = thread.scrollHeight;
  }
  function beginAudit(sample, question) {
    if (pending || confirmationCard || chatBusy) return;
    auditChat = {sample, question}; request++;
    chatBusy = true; refreshChat(); status.textContent = "正在读取样件证据…";
    Harmony.reviewRead(request, sample, question);
  }
  by("review-explain").onclick = () => {
    openAssistant({sample:current.key});
    const question = "请核对 " + current.title + " " + current.label;
    addChat("你", question); beginAudit(current.key, question);
  };
  async function sendAudit(id, ticket, evidence) {
    status.textContent = "正在请求采了么…";
    const sample = auditChat.sample;
    try {
      const answer = await window.runPiReview(evidence, () => new Promise((resolve,reject) => {
        const timeout = setTimeout(() => { pending=undefined; reject(Error("审图请求超时")); },150000);
        pending = {id,resolve,reject,timeout}; Harmony.reviewConfirm(id,ticket);
      }));
      appendAudit(sample, answer); status.textContent = "";
    } catch(error) { status.textContent = error.message; }
    finally { chatBusy=false; refreshChat(); }
  }
  by("review-import").onclick = () => Harmony.reviewImportKnowledge();
  const assistant = by("engineering-chat");
  const thread = by("engineering-thread");
  const input = by("engineering-input");
  const send = by("engineering-send");
  const status = by("engineering-status");
  let attached = "", chatAuthorized = false, chatBusy = false, turn = 0, chatPending;
  let savedScroll = 0, follow = true, latestRetry;
  const fab = by("engineering-fab"), latest = by("engineering-latest"), theme = by("engineering-theme");
  function nearBottom() { return thread.scrollHeight - thread.scrollTop - thread.clientHeight < 36; }
  function followLatest() {
    if (assistant.open && follow) thread.scrollTop = thread.scrollHeight;
    latest.hidden = follow;
  }
  let lastScrollInput = -Infinity;
  const markScrollInput = () => { lastScrollInput = performance.now(); };
  for (const event of ["touchmove", "wheel", "pointermove", "keydown"]) {
    thread.addEventListener(event, (inputEvent) => {
      if (event !== "pointermove" || inputEvent.buttons) markScrollInput();
    }, {passive:true});
  }
  thread.addEventListener("scroll", () => {
    if (!assistant.open) return;
    if (performance.now() - lastScrollInput < 1500) follow = nearBottom();
    savedScroll = thread.scrollTop; latest.hidden = follow;
  });
  new MutationObserver(followLatest).observe(thread,{childList:true,subtree:true,characterData:true});
  latest.onclick = () => { lastScrollInput = -Infinity; follow = true; followLatest(); };
  const dark = matchMedia("(prefers-color-scheme: dark)");
  try { theme.value = localStorage.getItem("engineering-theme") || "auto"; } catch {}
  function applyTheme() { assistant.dataset.theme = theme.value === "auto" ? (dark.matches ? "dark" : "light") : theme.value; }
  theme.onchange = () => { try { localStorage.setItem("engineering-theme", theme.value); } catch {} applyTheme(); };
  dark.addEventListener("change", applyTheme); applyTheme();
  const fabRow = document.createElement("div");
  fabRow.className = "engineering-entry-row";
  function placeFab() {
    if (assistant.open) { fab.hidden = true; return; }
    // Keep the assistant in Settings while About and its child sheet are on top.
    if (by("kantu-about")?.open) { fab.hidden = true; return; }
    const modal = [...document.querySelectorAll("dialog:modal")].filter((dialog) => dialog !== assistant).at(-1);
    const slot = modal ? modal.querySelector("[data-engineering-slot]") : by("appbar");
    if (slot) {
      if (fab.parentElement !== slot) slot.append(fab);
      fabRow.remove();
    } else {
      if (fabRow.parentElement !== modal) modal.prepend(fabRow);
      if (fab.parentElement !== fabRow) fabRow.append(fab);
    }
    fab.hidden = false;
  }
  new MutationObserver(placeFab).observe(document.body, {subtree:true,attributes:true,attributeFilter:["open"]});
  placeFab();
  fab.onclick = () => openAssistant(screen.open ? {sample:current.key} : window.LinkedDocs?.engineeringContext());
  function closeAssistant() {
    savedScroll = thread.scrollTop; assistant.close(); placeFab();
  }
  assistant.addEventListener("cancel", (event) => { event.preventDefault(); closeAssistant(); });
  function addChat(role, text) {
    const message = put("article", "", thread);
    message.className = role === "你" ? "engineering-message user" : "engineering-message";
    put("h3", role, message);
    if(text) put("p", text, message);
    followLatest();
    return message;
  }
  let source = null;
  function refreshChat() {
    const selected = data.get(attached);
    by("engineering-context").textContent = source?.label || (selected ? "当前样件 · " + selected.title + " " + selected.label : "机械 · 机电 · 硬件");
    by("engineering-include").hidden = !source?.drawing;
    by("engineering-page").hidden = !source?.drawing;
    by("engineering-login").hidden = chatAuthorized; send.disabled = chatBusy;
  }
  function openAssistant(context = null) {
    source = context; attached = context?.sample || "";
    assistant.classList.toggle("contextual", Boolean(context));
    by("engineering-current").checked = Boolean(source?.drawing);
    if (!assistant.open) {
      assistant.showModal();
      thread.scrollTop = savedScroll; latest.hidden = follow; placeFab();
    }
    Harmony.cailemeStatus(); refreshChat();
  }

  by("engineering-close").onclick = closeAssistant;
  by("engineering-login").onclick = () => Harmony.loginCaileme();
  by("engineering-import").onclick = () => Harmony.reviewImportKnowledge();
  by("engineering-page").onclick = () => {
    by("engineering-current").checked = true;
    sendQuestion("请概括当前 PDF 页的主要标注，并指出有哪项需要我在原图确认。", false, true);
  };
  function appendAudit(key, answer) {
    const item = data.get(key);
    const message = addChat("机电硬件大师", item.title + " " + item.label + " · 本地判定 " + result(item).state);
    const display = put("div", "", message);
    const layout = new ResizeObserver(() => {
      if (!display.firstElementChild) return;
      layout.disconnect();
      thread.scrollTop = thread.scrollHeight;
    });
    layout.observe(display);
    window.ReviewOpenUI(answer,display);
    const links = put("nav", "", message); links.className="engineering-links";
    for (const [view, caption] of [["drawing","查看图纸"],["model","查看 STEP 模型"]]) {
      const link = put("a", caption, links);
      link.href = route(key, view);
      link.addEventListener("click", event => {
        event.preventDefault(); closeAssistant(); location.hash = route(key,view); showRoute();
      });
    }
    const details = put("details", "", message);
    put("summary", "调用记录 · 已保存本地复核", details);
    put("pre", confirmationTrace || "", details);
    thread.scrollTop = thread.scrollHeight;
  }
  async function sendQuestion(question, useReferences = false, onlyPage = false) {
    if(!question || chatBusy || pending || confirmationCard) return;
    const named = /导向销|KT102/i.test(question) ? "pin" : /R19|关节检具|KT101/i.test(question) ? "r19" : "";
    const selected = named || attached;
    const asksForAudit = /审图|审一下|帮我审|核对|复核|超差|待复核|引线指向/.test(question);
    const followsSelected = attached && /(?:这条|这处|这两个|当前|那|它).*(?:补|确认|图纸|尺寸|孔|引线|审|核)/.test(question);
    const directAudit = /^(?:请|帮我|请帮我)?s*(?:审图|审一下这|核对当前|复核当前)/.test(question);
    if(!onlyPage && ((named && asksForAudit) || followsSelected || directAudit)) {
      if(selected || !source?.drawing) { addChat("你",question); input.value=""; }
      if(!selected && !source?.drawing) { addChat("机电硬件大师","请选上方的 R19 或导向销，也可以从图纸上的审图按钮带入当前样件。"); return; }
      if(selected) { attached=selected; refreshChat(); beginAudit(attached,question); return; }
      input.value=question;
    }
    if(!chatAuthorized) { status.textContent="请先授权采了么"; return; }
    input.value = ""; follow = true;
    addChat("你", question);
    await runChatTurn(question, (id) => Harmony.engineeringAsk(id,question,useReferences,by("engineering-current").checked ? source?.drawing || 0 : 0));
  }
  async function runChatTurn(question, launch, message, retainedSources = "") {
    const id = ++turn; chatBusy = true; refreshChat();
    status.textContent = "正在连接…";
    const response = message || addChat("机电硬件大师", "");
    let body = response.querySelector(".engineering-reply-body");
    if (!body) { body = put("div", "", response); body.className = "engineering-reply-body"; }
    const oldActions = response.querySelector(".engineering-message-actions");
    oldActions?.remove();
    const previous = response.dataset.reply || "";
    let accumulated = "", confirmedReferences = retainedSources, frame, cancelled = false;
    const size = new ResizeObserver(followLatest); size.observe(body);
    const paint = (text, sources = "") => {
      if (window.EngineeringOpenUI) window.EngineeringOpenUI(body,text,sources);
      else body.textContent = text;
    };
    function actions(text) {
      const row = put("div", "", response); row.className="engineering-message-actions";
      if (text) { const copy = put("button","复制",row); copy.className="secondary"; copy.onclick=()=>Harmony.engineeringCopy(text); }
      const retry = put("button","重新生成",row); retry.className="secondary";
      retry.onclick=()=>{ if (!chatBusy && latestRetry === retry) runChatTurn(question,(next)=>Harmony.engineeringRetry(next,id),response,confirmedReferences); };
      if(latestRetry) latestRetry.hidden=true; latestRetry=retry;
    }
    try {
      const reply = await window.runPiReview(question, () => new Promise((resolve,reject) => {
        const timeout = setTimeout(() => { if(chatPending?.id===id)chatPending=undefined; reject(Error("问答超时，请重试")); },150000);
        chatPending = {id,resolve,reject,timeout, recordReferences(text) { confirmedReferences = text; },
          delta(text) {
            accumulated += text; status.textContent="正在生成…";
            cancelAnimationFrame(frame); frame = requestAnimationFrame(()=>paint(accumulated));
          }};
        launch(id);
      }));
      cancelAnimationFrame(frame); response.dataset.reply = reply; paint(reply,confirmedReferences); actions(reply); status.textContent="";
    } catch (error) {
      cancelAnimationFrame(frame); status.textContent=error.message;
      cancelled = error.message === "已取消发送";
      if (cancelled) response.remove();
      else { const fallback = previous || accumulated; paint(fallback || "本轮未收到完整回复。",confirmedReferences); actions(fallback); }
    } finally {
      requestAnimationFrame(()=>{followLatest();requestAnimationFrame(()=>size.disconnect());});
      chatBusy=false; refreshChat();
    }
  }
  let searchQuery = "";
  function searchLocal(query) {
    if(!query) {status.textContent="先输入要查的主题"; return;}
    searchQuery = query;
    Harmony.engineeringSearch(++turn,query.slice(0,160)); status.textContent="正在查本地资料…";
  }
  by("engineering-search").onclick=()=>searchLocal(input.value.trim());
  by("engineering-form").onsubmit=event=>{
    event.preventDefault(); const text=input.value.trim();
    if(/^查(一下)?(知识库|本地资料)/.test(text)) searchLocal(text.replace(/^查(一下)?(知识库|本地资料)s*/,""));
    else sendQuestion(text);
  };
  for(const shortcut of assistant.querySelectorAll("[data-suggest]")) shortcut.onclick=()=>sendQuestion(shortcut.dataset.suggest);
  window.EngineeringChat = {
    notice(message) { status.textContent = message; },
    delta(id,text) { if (chatPending?.id === id) chatPending.delta(text); },
    documentChanged() { if (assistant.open) { source=window.LinkedDocs?.engineeringContext(); attached=source?.sample || ""; refreshChat(); } },
    prepared(id,ticket,text) {
      if(chatPending?.id!==id) return;
      status.textContent="请核对本轮附带的资料";
      askToSend("本轮将带上以下资料",text,()=>{
        if (chatPending?.id !== id) return;
        const separator = "本地参考摘录：\n";
        const start = text.lastIndexOf(separator);
        if (start >= 0) chatPending.recordReferences(text.slice(start + separator.length));
        status.textContent="正在思考…"; Harmony.engineeringConfirm(id,ticket,true);
      },()=>Harmony.engineeringConfirm(id,ticket,false));
    },
    auth(connected) { chatAuthorized=connected; refreshChat(); },
    references(id,text) {
      if(id!==turn) return;
      status.textContent="";
      const entry=addChat("本地资料",text || "没有匹配的本地资料。可以导入有授权的参考资料包。");
      const question=searchQuery;
      if(text && question) {
        const action=put("button","结合参考回答",entry); action.className="secondary"; action.onclick=()=>sendQuestion(question,true);
      }
    },
    done(id,text,error) {
      if(chatPending?.id!==id)return;
      const entry=chatPending; chatPending=undefined; clearTimeout(entry.timeout);
      if(error)entry.reject(Error(error)); else entry.resolve(text);
    },
  };
  window.NativeReview = {
    knowledge(message) { by("review-knowledge-state").textContent=message; status.textContent=message; },
    auth() {},
    prepared(id,value,evidence,error) {
      if(id!==request) return;
      if(error || !value) { status.textContent=error || "证据无法读取"; chatBusy=false; refreshChat(); return; }
      status.textContent="请核对本轮样件证据";
      askToSend("本轮将带上当前样件证据",evidence,()=>sendAudit(id,value,evidence),()=>{chatBusy=false;status.textContent="已取消发送";refreshChat();});
    },
    done(id,answer,trace,error) {
      if(pending?.id!==id)return;
      const entry=pending;pending=undefined;clearTimeout(entry.timeout); confirmationTrace=trace;
      if(error) entry.reject(Error(error)); else entry.resolve(answer);
    },
  };
})();
