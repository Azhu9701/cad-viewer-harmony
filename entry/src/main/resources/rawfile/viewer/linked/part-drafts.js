(() => {
  const store = "kantu.roboto-part-drawings.v2";
  const legacyStore = "kantu.roboto-part-drawings.v1";
  const requests = new Map();
  let next = 0;
  const saved = () => JSON.parse(localStorage.getItem(store) || "{}");
  function element(tag, text, target) {
    const node = document.createElement(tag); node.textContent = text; target.append(node); return node;
  }
  function action(text,target,perform) {
    const button = element("button",text,target); button.type="button"; button.className="chip"; button.onclick=perform; return button;
  }
  const keyFor = part => part.storageKey || part.code || part.name;
  function show(part, draft, target) {
    target.replaceChildren();
    const header = element("header","",target); header.className="part-sheet-summary";
    const meta = element("div","",header);
    element("h3", part.name + " · 三视图工程图草稿",meta);
    element("p", "A3 · 第一角投影 · 待人工复核",meta);
    const viewport = element("div","",target); viewport.className="part-sheet-viewport";
    const zoom = action("放大图纸",header,() => {
      const enlarged = viewport.classList.toggle("part-sheet-enlarged");
      zoom.textContent = enlarged ? "适合页面" : "放大图纸";
      zoom.setAttribute("aria-pressed",String(enlarged));
    });
    zoom.setAttribute("aria-pressed","false");
    const svg=PartDrawingSheet.make(part,draft); viewport.append(svg);
    const info=element('p','',target); info.setAttribute('role','status');
    action('导出 SVG',header,async()=>{
      try {
        const saved=await CadExport.save(part.name.slice(0,80)+'-待复核.svg',new XMLSerializer().serializeToString(svg));
        info.textContent=saved?'已导出矢量草稿 · 待人工复核':'已取消导出';
      } catch(error) { info.textContent=error.message; }
    });
    element("p","AI 复核提示 · " + draft.note,target);
    element("p","已保存到此零件的关联资料",target);
  }
  function showLegacy(part, draft, target) {
    target.replaceChildren();
    element("h3", part.name + " · 三视图草稿",target);
    element("p", "模型网格投影 · 待人工复核",target);
    element("p", "模型包络 " + draft.dimensions + " mm",target);
    const views = element("div","",target); views.className="part-draft-views";
    draft.paths.forEach((data,i) => {
      const panel=element("figure","",views);
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 164 164"); svg.setAttribute("aria-hidden","true");
      const path=document.createElementNS(svg.namespaceURI,"path");
      path.setAttribute("d",data); path.setAttribute("fill","none"); path.setAttribute("stroke","#1c2b2c"); path.setAttribute("stroke-width","0.6");
      svg.append(path); panel.append(svg); element("figcaption",["正视（XZ）","俯视（XY）","侧视（YZ）"][i],panel);
    });
    element("p","AI 复核提示 · " + draft.note,target);
    element("p","已保存到此零件的关联资料",target);
  }
  function render(part,target) {
    const key = keyFor(part);
    const historicalKey = !part.assembly && (part.code || part.name);
    let legacy;
    try {
      const drawings = saved();
      if (drawings[key]) { show(part,drawings[key],target); return; }
      if (historicalKey) {
        const previous = drawings[historicalKey];
        const old = JSON.parse(localStorage.getItem(legacyStore) || '{}')[historicalKey];
        if (previous || old) {
          const actual = window.assemblyPartDraft?.(part.index);
          const same = record => actual && record?.dimensions === actual.dimensions &&
            Array.isArray(record.paths) && record.paths.length === actual.paths.length &&
            actual.paths.every((path,i)=>record.paths[i]===path);
          if (same(previous)) { show(part,previous,target); return; }
          if (same(old)) legacy = old;
          else element('p','另有同名旧稿，投影与当前实例不符，未自动关联。',target);
        }
      }
    } catch { element('p','无法读取已保存草稿，原记录已保留。',target); }
    if (legacy) showLegacy(part,legacy,target);
    else element("p","未找到此零件的原始图纸",target);
    const trigger = action("生成三视图工程图",target,() => {
      const geometry = window.assemblyPartDraft?.(part.index);
      if (!geometry) { element("p","当前零件网格无法生成可读三视图",target); return; }
      const panel=element("section","",target); panel.className="engineering-confirm";
      trigger.after(panel);
      element("h3","确认生成图纸草稿",panel);
      element("p",`将发送零件名称「${part.name}」及模型包络 ${geometry.dimensions} mm 给采了么，生成复核提示。三视图在手机上生成。`,panel);
      const start=action("确认发送并生成",panel,() => {
        const id = ++next; start.disabled=true; cancel.hidden=true;
        const status=element("p","正在生成…",panel);
        const timeout=setTimeout(()=>{ if(requests.delete(id)) { start.disabled=false;cancel.hidden=false;status.textContent="生成超时，请重试"; } },95000);
        requests.set(id,{part,key,geometry,target,start,cancel,status,timeout});
        Harmony.generatePartDrawing(id,part.name,geometry.dimensions);
      });
      const cancel=action("取消",panel,()=>panel.remove());
      trigger.hidden=true;
      cancel.addEventListener("click",()=>{trigger.hidden=false;});
      panel.scrollIntoView({block:"nearest"});
    });
    if (legacy) target.prepend(trigger);
  }
  window.PartDrafts = { render, done(id,note,error) {
    const job = requests.get(id); if (!job) return;
    requests.delete(id); clearTimeout(job.timeout);
    if (error || !note) { job.status.textContent=error || "没有收到复核提示"; job.start.disabled=false; job.cancel.hidden=false; return; }
    try {
      const all = saved();
      const draft = {...job.geometry,note};
      PartDrawingSheet.make(job.part,draft);
      all[job.key]=draft; localStorage.setItem(store,JSON.stringify(all));
      if (job.target.isConnected) show(job.part,draft,job.target);
    } catch (error) { job.status.textContent=error.name === "QuotaExceededError" ? "本机存储空间不足，草稿未保存" : error.message; job.start.disabled=false; job.cancel.hidden=false; }
  }};
})();
