// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const studio = window.KantuStudio, ui = window.KantuUI;
  const {el} = ui;
  const directions = [
    ["等轴测", [1,.8,1]], ["前视", [0,0,1]], ["右视", [1,0,0]], ["后视", [0,0,-1]],
    ["左视", [-1,0,0]], ["俯视", [0,1,.0001]], ["仰视", [0,-1,.0001]]
  ];
  const mix = (a,b,t) => a + (b-a)*t;
  const blend = (a,b,t) => a.map((n,i)=>mix(n,b[i],t));
  const geometric = (a,b,t) => Math.exp(mix(Math.log(a),Math.log(b),t));
  const clamp = (x,min,max) => Math.min(max,Math.max(min,x));
  const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  let active = null;

  // Keep the same content key as the bookmark manager in data.js. Never key by filename.
  async function readBookmarks(doc) {
    const payload = window.KantuDxf.encode(doc);
    let fingerprint;
    if (globalThis.crypto?.subtle) {
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256",payload));
      fingerprint = Array.from(hash,b=>b.toString(16).padStart(2,"0")).join("");
    } else {
      let a=2166136261, b=311107573;
      for (const v of payload) { a=Math.imul(a^v,16777619); b=Math.imul(b^v,2654435761); }
      fingerprint = [payload.length,a>>>0,b>>>0].join("-");
    }
    let saved;
    try { saved = JSON.parse(localStorage.getItem("kantu.view.v2:"+fingerprint) || "[]"); }
    catch { throw Error("无法读取这张图的本机书签，请检查存储设置"); }
    const layouts = new Set(["Model", ...(doc.layouts || []).map(v=>v.name || v)]);
    for (const e of doc.entities) if (e.layout) layouts.add(e.layout);
    if (!Array.isArray(saved)) return [];
    return saved.filter(v=>typeof v?.title==="string" && layouts.has(v.view?.layout) &&
      Array.isArray(v.view.center) && v.view.center.length===2 && v.view.center.every(Number.isFinite) &&
      Number.isFinite(v.view.scale) && v.view.scale>0);
  }

  function drawingPlayer(editor,doc,bookmarks) {
    const canvas = document.querySelector('[data-kantu-surface="drawing"] .kd-board canvas');
    if (!canvas) throw Error("请先打开二维图纸");
    const initial = editor.getView(), selection = editor.getSelection();
    const apply = view => {
      if (!editor.setView(view)) throw Error("书签指向的布局已不存在");
    };
    return {
      title:"书签巡览", node:canvas, items:bookmarks,
      valid:()=>editor.getDocument()===doc, current:()=>editor.getView(), target:item=>item.view, apply,
      fit:()=>editor.fit(),
      interpolate(a,b,t) {
        return {center:blend(a.center,b.center,t),scale:geometric(a.scale,b.scale,t),layout:b.layout};
      },
      move(dx,dy,zoom) {
        const {scale,center:[x,y]} = editor.getView();
        apply({center:[x-dx/scale,y+dy/scale],scale:scale*zoom});
      },
      restore() {
        if (selection.length && !editor.getSelection().length) editor.focus(selection);
        apply(initial);
      }
    };
  }

  function polar([x,y,z]) {
    return {azimuth:Math.atan2(x,z), elevation:Math.atan2(y,Math.hypot(x,z))};
  }
  function modelPlayer(scene) {
    const mesh = scene?.model?.children[0], box = mesh && scene.bounds();
    if (!box) throw Error("请先打开并显示一个三维模型");
    const camera = scene.camera(), controls = scene.controls(), canvas = scene.renderer.domElement;
    const node = canvas.parentElement;
    if (!node || node.id!=="view" || node.closest("[data-kantu-surface]")) throw Error("请先退出其他模型工具");
    const center = box.getCenter(new scene.THREE.Vector3()).toArray();
    const radius = Math.max(.001,box.getSize(new scene.THREE.Vector3()).length()/2);
    const saved = {position:camera.position.clone(), target:controls.target.clone(), up:camera.up.clone(),
      zoom:camera.zoom, damping:controls.enableDamping, auto:controls.autoRotate, enabled:controls.enabled,
      view:document.querySelector('#viewcube [aria-pressed="true"]')?.dataset.view || ""};
    function current() {
      const offset = camera.position.clone().sub(controls.target);
      return {...polar(offset.toArray()),center:controls.target.toArray(),distance:offset.length(),zoom:camera.zoom};
    }
    function framed(angles) {
      const aspect = Math.max(.01,canvas.clientWidth/Math.max(1,canvas.clientHeight));
      const margin = Math.min(1,aspect), half = (camera.fov || 45)*Math.PI/360;
      const distance = radius*1.12/Math.sin(Math.atan(Math.tan(half)*margin));
      const zoom = camera.isOrthographicCamera ? camera.top*margin/(radius*1.12) : 1;
      return {...angles,center,distance,zoom};
    }
    function apply(view) {
      const {azimuth:a,elevation:e,distance:d} = view;
      controls.target.fromArray(view.center);
      camera.position.set(d*Math.cos(e)*Math.sin(a),d*Math.sin(e),d*Math.cos(e)*Math.cos(a)).add(controls.target);
      camera.zoom=view.zoom;camera.updateProjectionMatrix();
      controls.update();camera.updateMatrixWorld();scene.refresh();
    }
    return {
      title:"标准视图巡览", node, items:directions.map(([title,v])=>({title,view:polar(v)})),
      valid:()=>scene.model.children[0]===mesh && scene.camera()===camera,
      current, apply, target:item=>framed(item.view), fit:()=>apply(framed(current())),
      mount() {
        // Mark the pose as user-controlled so host resizes cannot re-fit during an orbit.
        controls.enabled=false; controls.autoRotate=false; controls.enableDamping=false;
        if (!saved.view) controls.dispatchEvent({type:"start"});
        camera.position.copy(saved.position);controls.target.copy(saved.target);
        camera.up.copy(saved.up);controls.update();scene.refresh();
      },
      interpolate(a,b,t) {
        const angle = b.azimuth-a.azimuth;
        return {azimuth:a.azimuth+t*Math.atan2(Math.sin(angle),Math.cos(angle)),elevation:mix(a.elevation,b.elevation,t),
          distance:geometric(a.distance,b.distance,t),center:blend(a.center,b.center,t),zoom:geometric(a.zoom,b.zoom,t)};
      },
      move(dx,dy,zoom) {
        const v=current(), sensitivity=Math.PI/Math.max(canvas.clientHeight,100);
        v.azimuth-=dx*sensitivity;v.elevation=clamp(v.elevation+dy*sensitivity,-Math.PI/2+.0001,Math.PI/2-.0001);
        v.zoom=clamp(v.zoom*zoom,.00001,1e6);apply(v);
      },
      restore() {
        camera.position.copy(saved.position);camera.up.copy(saved.up);controls.target.copy(saved.target);
        camera.zoom=saved.zoom;camera.updateProjectionMatrix();controls.update();camera.updateMatrixWorld();scene.refresh();
      },
      release() {
        controls.enabled=saved.enabled;controls.enableDamping=saved.damping;controls.autoRotate=saved.auto;
      }
    };
  }

  function mount(player) {
    const root=el("section","","kvt-player"), head=el("header"), stage=el("div","","kvt-stage");
    const glass=el("div","","kvt-glass"), status=el("div","","kvt-status"), nav=el("nav");
    const step=el("strong"), heading=el("h2", player.title), mode=el("span");
    const meter=el("progress"), track=el("div","","kvt-track");
    const savedFocus=document.activeElement, placeholder=document.createComment("kantu-tour-view");
    const abort=new AbortController(), motion=matchMedia("(prefers-reduced-motion: reduce)");
    const on=(target,name,fn,opts={})=>target.addEventListener(name,fn,{...opts,signal:abort.signal});
    const control=(key,title,fn,primary=false)=>{
      // Playback state owns disabled, including after the button handler returns.
      const b=el("button",title,primary ? "kt-solid" : "");b.type="button";b.dataset.kvt=key;
      b.onclick=()=>{try { fn(); } catch(error) { pause();ui.report(error); }};return b;
    };
    let order=player.items.slice(), included=new Set(order), playlist=order.slice(), interval=2500, loop=false;
    let index=-1, running=false, ended=false, frame=0, timer=0, panel=null, closed=false;
    let phase="就绪", transition=false, holdUntil=0, remaining=0;
    const play=control("play","播放",toggle,true), exit=control("exit","退出",close);
    const settings=control("settings","播放顺序",configure);
    const prev=control("prev","上一视图",()=>skip(-1)), next=control("next","下一视图",()=>skip(1));
    const fit=control("fit","适应",adapt), stop=control("stop","停止",reset);
    root.dataset.kantuSurface="tour";root.setAttribute("role","dialog");root.setAttribute("aria-modal","true");
    root.setAttribute("aria-label",player.title);head.append(exit,heading,settings);
    status.setAttribute("role","status");status.append(step,mode);
    meter.setAttribute("aria-label","巡览进度");track.append(status,meter);
    nav.setAttribute("aria-label","巡览控制");nav.append(prev,play,next,stop,fit);
    glass.setAttribute("aria-label","拖动或缩放可暂停巡览，双击适应视图");glass.tabIndex=0;
    stage.append(glass);root.append(head,stage,track,nav);
    function update() {
      root.dataset.phase=phase;root.dataset.index=String(index);
      step.textContent=index<0 ? `共 ${playlist.length} 个视图` : `${index+1} / ${playlist.length} · ${playlist[index].title}`;
      step.title=step.textContent;mode.textContent=phase+(motion.matches ? " · 减少动态效果" : "");
      meter.max=playlist.length;meter.value=index+1;
      play.textContent=running ? "暂停" : ended ? "重播" : index<0 ? "播放" : "继续";
      prev.disabled=index<=0;next.disabled=index>=playlist.length-1;
      stop.disabled=index<0 && phase==="就绪";
    }
    function cancel() {
      if (frame) cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
      frame=timer=0;running=false;
    }
    function pause() {
      if (!running) return;
      remaining=timer ? Math.max(0,holdUntil-performance.now()) : 0;
      cancel();phase="已暂停";update();
    }
    function interrupt() {
      cancel();remaining=0;transition=false;ended=false;phase="手动查看";update();
    }
    function ensure() {
      if (closed) return false;
      if (player.valid()) return true;
      close();return false;
    }
    function hold(delay) {
      transition=false;holdUntil=performance.now()+delay;remaining=0;
      timer=setTimeout(()=>{
        timer=0;if (!running || !ensure()) return;
        if (index===playlist.length-1 && !loop) {
          running=false;ended=true;phase="已播完";update();return;
        }
        go((index+1)%playlist.length);
      },delay);
    }
    function go(to) {
      if (!ensure()) return;
      index=to;running=true;ended=false;transition=true;phase="播放中";update();
      const from=player.current(), item=playlist[index], start=performance.now();
      function tick(now) {
        frame=0;if (!running || !ensure()) return;
        const target=player.target(item);
        const t=motion.matches || from.layout!==target.layout ? 1 : clamp((now-start)/800,0,1);
        if (t===1) { player.apply(target);hold(interval);return; }
        player.apply(player.interpolate(from,target,t*t*(3-2*t)));
        frame=requestAnimationFrame(tick);
      }
      tick(start);
    }
    function toggle() {
      if (running) return pause();
      if (!ensure()) return;
      if (index<0 || ended) go(0);
      else if (transition) go(index);
      else if (remaining>0) { running=true;phase="播放中";hold(remaining);update(); }
      else go((index+1)%playlist.length);
    }
    function skip(delta) {
      if (!ensure()) return;
      interrupt();index=clamp(index+delta,0,playlist.length-1);
      player.apply(player.target(playlist[index]));phase="已暂停";update();
    }
    function reset() {
      cancel();if (!ensure()) return;
      player.restore();index=-1;ended=transition=false;remaining=0;phase="就绪";update();
    }
    function adapt() {
      if (!ensure()) return;
      interrupt();player.fit();phase="已适应";update();
    }
    function configure() {
      pause();
      const pane=panel=ui.sheet("播放顺序"), draft=order.slice(), checked=new Set(included);
      pane.dialog.classList.add("kvt-options");pane.head.setAttribute("data-engineering-slot","");
      const list=el("ol"), options=el("div","","kvt-options-line");
      const duration=el("select"), intervalLabel=el("label","每个视图停留"), repeat=el("input"), loopLabel=el("label");
      const error=el("p","","kvt-error");error.setAttribute("role","alert");
      for (const ms of [1000,2500,5000,10000]) duration.add(new Option(`${ms/1000} 秒`,String(ms)));
      duration.value=String(interval);intervalLabel.append(duration);
      repeat.type="checkbox";repeat.checked=loop;loopLabel.append(repeat,document.createTextNode("循环播放"));
      options.append(intervalLabel,loopLabel);
      function rows(focus,delta) {
        list.replaceChildren();
        for (const [i,item] of draft.entries()) {
          const row=el("li"), label=el("label"), check=el("input");
          check.type="checkbox";check.checked=checked.has(item);
          check.onchange=()=>{ if (check.checked) checked.add(item);else checked.delete(item);error.textContent=""; };
          label.append(check,el("span",item.title));row.append(label);
          for (const n of [-1,1]) {
            const j=i+n, move=control(n<0?"up":"down",n<0?"↑":"↓",()=>{
              [draft[i],draft[j]]=[draft[j],draft[i]];rows(j,n);
            });
            move.setAttribute("aria-label",(n<0?"上移 ":"下移 ")+item.title);move.disabled=j<0 || j>=draft.length;
            row.append(move);
          }
          list.append(row);
        }
        if (focus!=null) {
          const row=list.children[focus], target=row.querySelector(`[data-kvt=${delta<0?"up":"down"}]`);
          (target.disabled ? row.querySelector("input") : target).focus();
        }
      }
      rows();
      const apply=control("apply","应用顺序",()=>{
        if (!checked.size) { error.textContent="请至少选择一个视图";return; }
        const current=playlist[index];order=draft;included=checked;playlist=draft.filter(x=>checked.has(x));
        interval=Number(duration.value);loop=repeat.checked;index=playlist.indexOf(current);
        remaining=0;ended=false;transition=index>=0;phase=index<0 ? "就绪" : "已暂停";update();pane.close();
      },true);
      pane.body.append(options,list,error,apply);
      pane.dialog.addEventListener("close",()=>{if(panel===pane)panel=null;},{once:true});
    }

    // The gesture layer keeps drawing commands and model picking inactive during a tour.
    const pointers=new Map();let origin, previous, pinch=0, moved=false, lastTap;
    const pointer=e=>[e.clientX,e.clientY];
    const middle=([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    on(glass,"pointerdown",ev=>{
      if (ev.button!==0 || pointers.size>=2 || !ensure()) return;
      pause();glass.setPointerCapture(ev.pointerId);pointers.set(ev.pointerId,pointer(ev));
      if (pointers.size===1) { origin=previous=pointer(ev);moved=false; }
      else {
        const pair=[...pointers.values()];previous=middle(pair);pinch=dist(...pair);moved=true;lastTap=null;
      }
    });
    on(glass,"pointermove",ev=>{
      if (!pointers.has(ev.pointerId)) return;
      let target=pointer(ev), zoom=1;pointers.set(ev.pointerId,target);
      if (pointers.size===2) {
        const pair=[...pointers.values()], d=dist(...pair);target=middle(pair);
        if (pinch>0 && d>0) zoom=d/pinch;pinch=d;
      } else if (!moved && dist(target,origin)<4) return;
      if (phase!=="手动查看") interrupt();
      moved=true;lastTap=null;player.move(target[0]-previous[0],target[1]-previous[1],zoom);previous=target;
    });
    function lift(ev) {
      if (!pointers.delete(ev.pointerId)) return;
      if (pointers.size) { previous=[...pointers.values()][0];return; }
      if (moved || ev.type!=="pointerup" || window.KantuPrefs?.get()?.doubleTap===false) { lastTap=null;return; }
      const now=performance.now(), p=pointer(ev);
      if (lastTap && now-lastTap.time<360 && dist(lastTap.p,p)<26) { lastTap=null;adapt(); }
      else lastTap={time:now,p};
    }
    for (const event of ["pointerup","pointercancel","lostpointercapture"]) on(glass,event,lift);
    on(glass,"wheel",ev=>{
      ev.preventDefault();if (!ensure()) return;interrupt();player.move(0,0,Math.exp(clamp(-ev.deltaY*.0015,-2,2)));
    },{passive:false});
    on(window,"keydown",ev=>{
      if (panel?.dialog.open || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const keys={ArrowLeft:()=>skip(-1),ArrowRight:()=>skip(1),Home:adapt,Escape:close};
      if (ev.key==="Tab") {
        const nodes=[...root.querySelectorAll('button:enabled,[tabindex="0"]')].filter(n=>!player.node.contains(n));
        const i=nodes.indexOf(document.activeElement);ev.preventDefault();ev.stopPropagation();
        nodes[(i+(ev.shiftKey?-1:1)+nodes.length)%nodes.length].focus();return;
      }
      const action=ev.key===" " && ev.target===glass ? toggle : Object.hasOwn(keys,ev.key) && keys[ev.key];
      // The editor also handles keyboard shortcuts while its document is open.
      ev.stopPropagation();if (!action) return;ev.preventDefault();action();
    },{capture:true});
    on(document,"visibilitychange",()=>{if(document.hidden) pause();});
    on(window,"pagehide",pause);
    on(motion,"change",()=>{
      if (motion.matches && running && transition) { cancel();go(index); }
      else update();
    });
    function close() {
      if (closed) return;
      closed=true;cancel();abort.abort();panel?.close();
      if (placeholder.parentNode) placeholder.replaceWith(player.node);
      root.remove();active=null;
      try { if (player.valid()) player.restore(); }
      finally {
        player.release?.();ui.sync();
        if (savedFocus?.isConnected && !savedFocus.closest("dialog:not([open])")) savedFocus.focus?.({preventScroll:true});
      }
    }
    active={back(){if(panel?.dialog.open) panel.close();else close();return true;},close};
    try {
      player.node.before(placeholder);document.body.append(root);stage.prepend(player.node);
      player.mount?.();update();ui.sync();play.focus({preventScroll:true});
    } catch (error) { close();throw error; }
  }

  function model() {
    if (active) return;
    const player=modelPlayer(window.KantuScene);ui.closeAll();mount(player);
  }
  async function drawing() {
    const editor=window.KantuDrawing, doc=editor?.getDocument();
    if (!doc) throw Error("请先打开二维图纸");
    const bookmarks=await readBookmarks(doc);
    if (active || editor.getDocument()!==doc) return;
    if (!bookmarks.length) {
      const {body}=ui.sheet("还没有可用书签");
      body.append(el("p","在「更多 → 数据与测量 → 视点书签」保存当前视点，再回来巡览。书签只用于保存时的这版图纸。"));
      return;
    }
    const player=drawingPlayer(editor,doc,bookmarks);ui.closeAll();mount(player);
  }
  const api=Object.freeze({model,drawing,back:()=>active?.back() || false});
  window.KantuTour=studio.pages.tour=api;
  studio.register("tour3d","标准视图巡览","按顺序转动已打开的三维模型",model,"home");
  studio.register("tour2d","书签巡览","按顺序查看这张图纸已保存的视点",drawing,"more");
})();
