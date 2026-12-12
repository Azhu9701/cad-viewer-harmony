// Local reading preferences. A preference never carries a file, review or credential.
(() => {
  const byId = id => document.getElementById(id);
  const ui = byId("reading-settings");
  const store = "kantu.reading.v1";
  const rows = [
    ["start", "启动页", "home", [["home", "首页"], ["last", "上次工程"]]],
    ["layout", "展开屏默认布局", "split", [["split", "模型与资料"], ["model", "模型优先"]]],
    ["hideSeconds", "工具栏自动收起", 4, [[2, "2 秒"], [4, "4 秒"], [8, "8 秒"], [0, "常驻"]]],
    ["font", "界面字号", 100, [[90, "小"], [100, "标准"], [115, "大"], [130, "特大"]]],
    ["pinch", "资料双指缩放", true], ["drag", "拖动查看资料", true],
    ["doubleTap", "双击复位", true]
  ];
  let saved;
  try { saved = JSON.parse(localStorage.getItem(store)); } catch {}
  const state = {}, inputs = [];
  for (const [key, label, fallback, choices] of rows) {
    const valid = choices ? choices.some(([v]) => v === saved?.[key]) : typeof saved?.[key] === "boolean";
    state[key] = valid ? saved[key] : fallback;
    const row = document.createElement("div"), title = document.createElement("span");
    row.className = "reading-row"; title.textContent = label; row.append(title);
    const group = document.createElement("div");
    group.setAttribute("role", "group"); group.setAttribute("aria-label", label);
    for (const [value, text] of choices || [[true, label]]) {
      const option = document.createElement("button"); option.type = "button";
      option.dataset.pref = key; option.dataset.value = String(value);
      if (choices) option.textContent = text;
      else { option.setAttribute("role", "switch"); option.setAttribute("aria-label", label); }
      inputs.push(() => option.setAttribute(choices ? "aria-pressed" : "aria-checked", String(state[key] === value)));
      option.onclick = () => {
        state[key] = choices ? value : !state[key];
        try {
          localStorage.setItem(store, JSON.stringify(state));
          byId("reading-confirm").dataset.error = "false";
          byId("reading-confirm").textContent = key === "start" ? "下次启动时生效" : key === "layout" ? "下次打开装配时生效" : "已保存在本机";
        } catch {
          byId("reading-confirm").dataset.error="true";
          byId("reading-confirm").textContent="本机无法保存，关闭应用后设置会还原";
        }
        apply();
      };
      group.append(option);
    }
    row.append(group); byId("reading-options").append(row);
  }
  function apply() {
    document.documentElement.style.setProperty("--ui-scale", String(state.font / 100));
    for (const update of inputs) update();
    window.dispatchEvent(new Event("kantu-preferences"));
  }
  byId("reading-open").onclick = () => {
    if (byId("reading-confirm").dataset.error!=="true") byId("reading-confirm").textContent = "设置保存在本机，不改变图纸尺寸";
    ui.showModal();
  };
  byId("reading-about").addEventListener("toggle", event => {
    if (event.target.open) event.target.scrollIntoView({block:"nearest"});
  });
  const body = document.body, doc = byId("linked-doc"), wake = byId("reading-wake");
  const held = new Set();
  let timer;
  function busy() {
    return held.size || window.cadToolActive?.() || body.classList.contains("arm-more-open") ||
      document.querySelector("dialog[open]:not(#linked-doc), .local-project-dialog.is-open, #feature-measure:not([hidden]), #arm-tools:not([hidden]) [data-arm-tool]:not([data-arm-tool=rotate])[aria-pressed=true], .pr-picking, [data-pr=open][aria-expanded=true], :focus-visible:is(input, textarea, select)") ||
      document.activeElement?.matches("input, textarea, select, [contenteditable=true]");
  }
  function schedule() {
    clearTimeout(timer);
    if (held.size || !state.hideSeconds || (body.classList.contains("kantu-home") && !doc.open)) return;
    timer = setTimeout(() => {
      if (busy()) return schedule();
      body.classList.add("reading-idle");
      wake.hidden = body.classList.contains("kantu-home") || doc.matches(":modal");
    }, state.hideSeconds * 1000);
  }
  function reveal() { if (body.classList.contains("reading-idle")) body.classList.remove("reading-idle"); wake.hidden = true; schedule(); }
  wake.onclick = reveal;
  document.addEventListener("pointerdown", event => { held.add(event.pointerId); clearTimeout(timer); }, true);
  function release(event) { held.delete(event.pointerId); if (!held.size) schedule(); }
  for (const name of ["pointerup", "pointercancel"]) document.addEventListener(name, release, true);
  // Defer geometry changes until the model picker / table has handled this click.
  document.addEventListener("click", reveal);
  document.addEventListener("keydown", reveal, true);
  document.addEventListener("wheel", schedule, {passive:true});
  window.addEventListener("blur", () => { held.clear(); clearTimeout(timer); });
  window.addEventListener("focus", reveal);
  window.addEventListener("kantu-preferences", reveal);
  new MutationObserver(reveal).observe(doc, {attributes:true, attributeFilter:["open"]});
  new MutationObserver(() => { if (body.classList.contains("kantu-home") && !doc.open) reveal(); }).observe(body, {attributes:true, attributeFilter:["class"]});
  apply();

  // Keep the original table and PDF nodes. Coordinates refer to the unscaled sheet.
  const linked = byId("linked-body");
  function bindPage(viewport, sheet, adapter) {
    if (sheet.dataset.kantuGesture) return;
    sheet.dataset.kantuGesture = "1";
    const points = new Map();
    let initial, moved = false, lastTap, suppressUntil = 0;
    const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
    function gesture() {
      const [a,b] = points.values();
      return b ? {x:(a.x+b.x)/2, y:(a.y+b.y)/2, span:Math.max(1,distance(a,b))} : a;
    }
    function anchor(at) {
      const box = sheet.getBoundingClientRect();
      return {at, x:(at.x-box.left)/box.width, y:(at.y-box.top)/box.height,
        zoom:adapter.getZoom(), left:viewport.scrollLeft, top:viewport.scrollTop};
    }
    function scaleTo(scale, start, at) {
      adapter.setZoom(scale, undefined, true);
      const box = sheet.getBoundingClientRect();
      viewport.scrollLeft += box.left + box.width*start.x - at.x;
      viewport.scrollTop += box.top + box.height*start.y - at.y;
    }
    function reset(at) { scaleTo(1, anchor(at), at); }
    sheet.addEventListener("pointerdown", e => {
      if (e.button !== 0 || !adapter.active() || points.size >= 2) return;
      if (!points.size) { moved=false; suppressUntil=0; }
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      initial = anchor(gesture());
      if (points.size===2) { moved=true; lastTap=null; }
    });
    sheet.addEventListener("pointermove", e => {
      if (!points.has(e.pointerId) || !adapter.active()) return;
      points.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const at = gesture();
      if (!moved && distance(at, initial.at)<5) return;
      moved=true; lastTap=null;
      if (!sheet.hasPointerCapture(e.pointerId)) sheet.setPointerCapture(e.pointerId);
      if (at.span && state.pinch) {
        scaleTo(initial.zoom*at.span/initial.at.span,initial,state.drag ? at : initial.at);
      } else if (state.drag) {
        viewport.scrollLeft = initial.left + initial.at.x-at.x;
        const next = initial.top + initial.at.y-at.y;
        viewport.scrollTop = next;
        // A fitted PDF can sit inside a taller, scrolling review form.
        if (linked!==viewport && !viewport.scrollTop && viewport.clientHeight>=viewport.scrollHeight) {
          linked.scrollTop += next; initial=anchor(at);
        }
      }
    });
    function finish(e) {
      // A cell can lose implicit capture when the whole table takes over the drag.
      if (e.type === "lostpointercapture" && e.target !== sheet) return;
      if (!points.delete(e.pointerId)) return;
      if (moved || e.type!=="pointerup") { lastTap=null; suppressUntil=performance.now()+450; }
      if (points.size) { initial=anchor(gesture()); return; }
      if (moved || e.type!=="pointerup" || !state.doubleTap || !adapter.active()) return;
      const touch={x:e.clientX,y:e.clientY,time:performance.now()};
      if (lastTap && touch.time-lastTap.time<330 && distance(touch,lastTap)<24) {
        reset(touch); lastTap=null; suppressUntil=performance.now()+350;
      } else lastTap=touch;
    }
    for (const type of ["pointerup","pointercancel","lostpointercapture"]) sheet.addEventListener(type,finish);
    sheet.addEventListener("click", e => {
      if (performance.now()<suppressUntil) {e.preventDefault();e.stopImmediatePropagation();}
    }, true);
    sheet.addEventListener("dragstart",e=>e.preventDefault());
  }
  function bindTable(table) {
    const bar=document.createElement("div"); bar.className="reading-zoom";
    const minus=document.createElement("button"), fit=document.createElement("button"), plus=document.createElement("button");
    for (const [button,name,text] of [[minus,"缩小表格","−"],[fit,"表格复位","100%"],[plus,"放大表格","+"]]) {
      button.type="button"; button.className="chip"; button.setAttribute("aria-label",name); button.textContent=text; bar.append(button);
    }
    let zoom=1;
    function setZoom(next) {
      zoom=Math.max(.6,Math.min(4,next));
      table.style.zoom=String(zoom);
      fit.textContent=Math.round(zoom*100)+"%"; minus.disabled=zoom<=.6; plus.disabled=zoom>=4;
    }
    function adjust(next) {
      const row=table.querySelector(".linked-target"), before=row?.getBoundingClientRect();
      setZoom(next);
      if (row) linked.scrollTop+=row.getBoundingClientRect().top-before.top;
      if (next===1) linked.scrollLeft=0;
    }
    minus.onclick=()=>adjust(zoom/1.25); plus.onclick=()=>adjust(zoom*1.25); fit.onclick=()=>adjust(1);
    table.before(bar);
    bindPage(linked,table,{active:()=>true,getZoom:()=>zoom,setZoom});
  }
  const watch = new MutationObserver(changes => {
    for (const change of changes) for (const node of change.addedNodes) {
      if (node.nodeType!==1 || !node.isConnected) continue;
      if (node.matches("table.linked-table:not([data-kantu-gesture])")) bindTable(node);
      for (const t of node.querySelectorAll("table.linked-table:not([data-kantu-gesture])")) bindTable(t);
    }
  });
  watch.observe(linked,{childList:true,subtree:true});
  let pending = false;
  window.KantuPrefs = Object.freeze({
    get:()=>({...state}), bindPage, reveal,
    onRestore(manifest) {
      if (!pending) return;
      pending=false;
      if (manifest?.files?.length && body.classList.contains("kantu-home") && !document.querySelector("dialog[open], .local-project-dialog.is-open")) byId("local-project-open").click();
    }
  });
  window.addEventListener("load", () => {
    if (state.start!=="last" || !window.Harmony?.restoreLocalProject || !body.classList.contains("kantu-home")) return;
    pending=true;
    try { Harmony.restoreLocalProject(); } catch { pending=false; }
  }, {once:true});
})();
