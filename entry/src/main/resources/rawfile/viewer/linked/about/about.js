"use strict";
(() => {
  const root = document.getElementById("kantu-about");
  const detail = document.getElementById("ka-detail");
  const entry = document.getElementById("reading-about");
  const status = document.getElementById("ka-status");
  const qr = document.getElementById("ka-wechat");
  const save = detail.querySelector('[data-ka-action="save"]');
  const profile = detail.querySelector(".ka-address").textContent;
  const links = new Map([
    ["profile", profile],
    ["github", "https://github.com/Azhu9701/cad-viewer-harmony"],
    ["gitee", "https://gitee.com/chentai_admin/cad-viewer-harmony"],
    ["gitcode", "https://gitcode.com/gcw_javqMRzf/cad-viewer-harmony"],
  ]);
  const labels = {author:"Azhu9701", project:"项目仓库", support:"微信赞赏"};
  let configured = false;
  let pending = false;
  let ticket = 0;

  // Keep the drawing and its two link markers on the same frame.
  function setupAssembly() {
    const scale = document.getElementById("ka-level");
    const robot = document.getElementById("ka-robot");
    const figure = robot.closest("figure");
    const ends = figure.querySelectorAll("[data-ka-end]");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Each pair is the projection of a visible surface on the right upper arm and left shin.
    const anchors = window.KT01Anchors;
    const last = anchors.length-1;
    const links = Array.from(figure.querySelectorAll(".ka-marks g"),g => ({
      path:g.querySelector("path"), dot:g.querySelector("circle"), tail:g.dataset.tail
    }));
    const frames = [];
    let request=0, wanted=last, displayed=-1;
    const url = i => "linked/about/positions/position-" + String(i).padStart(2,"0") + ".webp";
    function show(i) {
      if (displayed===i || wanted!==i || !frames[i]?.naturalWidth) return;
      robot.src=url(i);
      links.forEach(({path,dot,tail},k) => {
        const [x,y]=anchors[i].slice(2*k,2*k+2);
        path.setAttribute("d",`M${x} ${y} ${tail}`);
        dot.setAttribute("cx",x); dot.setAttribute("cy",y);
      });
      displayed=i;
    }
    function paint(value) {
      const i=Math.min(last,Math.max(0,Math.round(value)));
      const percent=Math.round(i*100/last);
      wanted=i; scale.value=i; scale.style.setProperty("--fill",(100*i/last)+"%");
      const label=i===0 ? "已合拢" : i===last ? "已拆开" : `拆解 ${percent}%`;
      scale.setAttribute("aria-valuetext",label);
      ends.forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.kaEnd===i)));
      show(i);
    }
    function pause(){ cancelAnimationFrame(request);request=0; }
    function jump(to){
      pause();
      const from=scale.valueAsNumber;
      if(reduce.matches || from===to) return paint(to);
      const start=performance.now(), duration=180+Math.abs(to-from)*17;
      function step(now){
        const t=Math.max(0,Math.min(1,(now-start)/duration));
        paint(from+(to-from)*t*t*(3-2*t));
        if(t<1) request=requestAnimationFrame(step);
      }
      request=requestAnimationFrame(step);
    }
    scale.addEventListener("pointerdown",pause);
    scale.addEventListener("input",()=>{pause();paint(scale.valueAsNumber);});
    ends.forEach(b=>b.addEventListener("click",()=>jump(+b.dataset.kaEnd)));
    document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
    for(let i=last;i>=0;--i){
      const img=new Image(); frames[i]=img;
      img.onload=()=>show(i); img.src=url(i);
    }
    paint(scale.valueAsNumber);
  }

  function back() {
    if (detail.open) detail.close();
    else if (root.open) root.close();
  }
  function result(id, message) {
    if (id !== ticket || !detail.open) return;
    status.textContent = message;
    pending = false;
    save.disabled = qr.hidden;
  }
  function request(action) {
    if (pending || !detail.open) return;
    const id = ++ticket;
    pending = true;
    save.disabled = true;
    status.textContent = action === "save" ? "正在保存…" : "";
    try {
      if (window.Harmony?.aboutAction) {
        window.Harmony.aboutAction(id, action);
      } else if (links.has(action)) {
        window.open(links.get(action), "_blank", "noopener,noreferrer");
        result(id, "");
      } else if (action === "copy" && navigator.clipboard) {
        navigator.clipboard.writeText(profile).then(() => result(id,"已复制主页地址"), () => result(id,"请长按主页地址复制"));
      } else {
        result(id, "请在鸿蒙应用中使用此功能");
      }
    } catch (_) { result(id,"操作未完成，请重试"); }
  }
  function openPanel(name) {
    if (!Object.hasOwn(labels, name) || detail.open) return;
    pending = false;
    ++ticket;
    for (const el of detail.querySelectorAll("[data-ka-kind]")) el.hidden = el.dataset.kaKind !== name;
    document.getElementById("ka-label").textContent = labels[name];
    status.textContent = "";
    detail.showModal();
    detail.scrollTop = 0;
    if (name !== "support") return;
    qr.hidden = true;
    save.disabled = true;
    status.textContent = "正在读取赞赏码…";
    const id = ticket;
    const source = new Image();
    source.onload = () => {
      if (id !== ticket || !detail.open) return;
      qr.src = source.src;
      qr.hidden = false;
      save.disabled = !window.Harmony?.aboutAction;
      status.textContent = "在微信中扫一扫，或保存后从相册选择。";
    };
    source.onerror = () => {
      if (id === ticket && detail.open) status.textContent = "暂时无法显示赞赏码，感谢你的支持。";
    };
    source.src = "linked/about/wechat.png";
  }
  entry.addEventListener("click", () => {
    if (root.open) return;
    if (!configured) { setupAssembly(); configured = true; }
    root.showModal();
    root.querySelector(".ka-scroll").scrollTop = 0;
    const version = window.Harmony?.aboutVisible?.(true);
    document.getElementById("ka-version").textContent = version ? "v" + version : document.getElementById("appver").textContent;
  });
  root.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.hasAttribute("data-ka-back")) return back();
    if (button.dataset.kaPanel) return openPanel(button.dataset.kaPanel);
    if (button.dataset.kaAction && detail.open && !pending) request(button.dataset.kaAction);
  });
  detail.addEventListener("click", e => {
    if (e.target !== detail) return;
    const rect = detail.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) back();
  });
  detail.addEventListener("close", () => {
    if (detail.open) return;
    ++ticket; pending = false;
    qr.hidden = true; qr.removeAttribute("src"); save.disabled = true;
  });
  root.addEventListener("close", () => {
    if (root.open) return;
    if (detail.open) detail.close();
    window.Harmony?.aboutVisible?.(false);
    entry.focus({preventScroll:true});
  });
  window.KantuAbout = {back, result};
})();
