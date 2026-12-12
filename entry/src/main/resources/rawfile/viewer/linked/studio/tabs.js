// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const files=window.KantuFiles, S=window.KantuStudio, D=window.KantuDrawing;
  const {sheet,button,bar,row,el,field,closeAll,sync}=window.KantuUI;
  const parked=[]; let serial=0, active=0, clipboard=null;
  function thumbnail(){
    const src=document.querySelector(".kd-editor canvas[aria-label=二维绘图画布]");
    if(!src||!src.width||!src.height)return null;
    const thumb=document.createElement("canvas");const ratio=Math.min(1,880/src.width,690/src.height);
    thumb.width=Math.ceil(src.width*ratio);thumb.height=Math.ceil(src.height*ratio);
    const ctx=thumb.getContext("2d");ctx.fillStyle=getComputedStyle(src).backgroundColor;ctx.fillRect(0,0,thumb.width,thumb.height);
    ctx.drawImage(src,0,0,thumb.width,thumb.height);return thumb;
  }
  function layoutMenu(){
    const pane=sheet("多图预览"),list=el("div");
    const current={name:S.documentName,id:active,dirty:D.isDirty(),thumb:thumbnail()};
    pane.body.append(el("p","显示各图上次的可见范围。点选图纸可恢复编辑，未保存的内容保留在本次会话。"));
    function arrange(mode){
      list.replaceChildren();list.className="kt-board kt-board-"+mode;
      for(const [index,item] of [current,...parked].entries()){
        const tile=button("",()=>{if(item.id===active)closeAll();else switchTo(item.id);});
        tile.style.setProperty("--kt-index",index);
        tile.append(el("strong",`${item.id===active?"当前 · ":""}${item.name} #${item.id}${item.dirty?" · 未保存":""}`));
        if(item.thumb)tile.append(item.thumb);list.append(tile);
      }
    }
    pane.body.append(bar(button("并排",()=>arrange("row")),button("上下",()=>arrange("column")),button("层叠",()=>arrange("cascade"))),list);arrange("row");
  }
  function closeSessions(){
    const dirty=parked.filter(t=>t.dirty);if(D.isDirty())dirty.push({name:S.documentName,id:active});
    const {body}=sheet("关闭全部图纸");
    if(dirty.length){body.append(el("p",`有 ${dirty.length} 张图纸尚未另存，请先逐张保存或单独关闭。`));
      for(const t of dirty)body.append(row(t.name+" #"+t.id,"继续编辑",()=>t.id===active?closeAll():switchTo(t.id)));return;}
    body.append(el("p",`将关闭 ${parked.length+1} 张图纸，原件不变。`),button("确认关闭全部",()=>{
      if (D.isDirty()||parked.some(t=>t.dirty))throw Error("图纸状态已变化，请重新确认");
      parked.splice(0);closeAll();D.close();
    },true));
  }
  function snapshot() {
    const name=S.documentName || "未命名.dxf", dirty=D.isDirty();
    const doc=D.getDocument(); if (!doc) return null;
    if (!active) active=++serial;
    const item={id:active, name, file:files.current(), dirty, entityCount:doc.entities.length};
    item.thumb=thumbnail();item.session=D.suspend(); return item;
  }
  function resume(item) {
    if (!item || !D.resume(item.session)) throw Error("图纸会话已结束");
    active=item.id; S.documentName=item.name; files.remember(item.file); sync();
  }
  function beforeOpen() {
    if(parked.length>=7) throw Error("已有 8 张图纸，请先另存并关闭一张");
    const item=snapshot(); if (item) parked.push(item);
    active=++serial;
  }
  function afterClose() {
    if (parked.length) resume(parked.pop());
    else { active=0; clipboard=null; S.documentName=""; files.remember(null); sync(); }
  }
  function switchTo(id) {
    const index=parked.findIndex(t=>t.id===id);
    if(index<0) throw Error("请重新选择图纸");
    const next=parked[index], previous=snapshot();
    try { resume(next); } catch(e) { if (previous) resume(previous); throw e; }
    parked.splice(index,1); if (previous) parked.push(previous); closeAll();
  }
  function copy() {
    const items=D.getSelection(); if(!items.length)throw Error("先在图纸中选择要复制的图元");
    const entities=items.map(e=>{
      if(!["line","polyline","text","arc","circle","point","ellipse"].includes(e.type))throw Error("复制支持线、弧、圆、点、椭圆、多段线和文字");
      const out={};
      for(const key of ["type","layer","closed","points","color","text","height","rotation","r","start","end","ratio","filled","vertices","bulges","constantWidth","startWidths","endWidths","lineType"])
        if (e[key]!==undefined)out[key]=e[key];
      return JSON.parse(JSON.stringify(out));
    });
    clipboard={unit:D.getDocument().unit,name:S.documentName,entities};
    files.toast(`已复制 ${items.length} 个图元，可切到另一张图纸粘贴`);
  }
  const mm={mm:1,cm:10,m:1000,km:1000000,in:25.4,ft:304.8,yd:914.4};
  function paste(factor,dx,dy) {
    if(!clipboard)throw Error("请先复制图元");
    if(!Number.isFinite(factor)||factor<=0||!Number.isFinite(dx)||!Number.isFinite(dy))throw Error("请输入有效比例和偏移量");
    const doc=D.getDocument();const layers=new Map(doc.layers.map(l=>[l.name,l]));
    const mapPoint=([x,y,...z])=>{const a=x*factor+dx, b=y*factor+dy;
      if (!Number.isFinite(a)||!Number.isFinite(b))throw Error("坐标超出绘图范围"); return [a,b,...z];};
    const entities=clipboard.entities.map(e=>{
      const target=layers.get(e.layer);if(target && (target.locked||target.visible===false))throw Error(`目标图层「${e.layer}」已锁定或隐藏`);
      const item={...e,layout:D.getView().layout, points:e.points.map(mapPoint)};
      if (Array.isArray(e.vertices)) item.vertices=e.vertices.map(mapPoint);
      for(const key of ["r","height","constantWidth"])if(Number.isFinite(e[key]))item[key]=e[key]*factor;
      for(const key of ["startWidths","endWidths"])if(Array.isArray(e[key]))item[key]=e[key].map(v=>v*factor);
      return item;
    });
    const placed=D.addEntities(entities); D.focus(placed); closeAll(); return placed;
  }
  function place() {
    const {body}=sheet("粘贴图元"), a=clipboard.unit,b=D.getDocument().unit;
    const ratio=a&&b&&mm[a]&&mm[b]?mm[a]/mm[b]:a===b&&a?1:null;
    body.append(el("p",`${clipboard.name} · ${clipboard.entities.length} 个图元 · ${a||"未设单位"} → ${b||"未设单位"}。复制图形与文字，块拆成可见基础图元，批注附件和关联尺寸请另存审阅包。`));
    const k=field(body,ratio?"单位换算比例":"图纸单位不明确，请输入比例",ratio??"","number");
    const x=field(body,"X 偏移（目标单位）",0,"number"), y=field(body,"Y 偏移（目标单位）",0,"number");
    for (const el of [x,y,k])el.step="any";
    body.append(button("粘贴并定位",()=>paste(k.valueAsNumber,x.valueAsNumber,y.valueAsNumber),true));
  }
  function menu() {
    const {body}=sheet("多图切换"); if(!active)active=++serial;
    const doc=D.getDocument();if(!doc)throw Error("当前没有二维图纸");
    body.append(el("strong",`当前 · ${S.documentName} #${active}`),el("p",`${doc.entities.length} 个图元${D.isDirty()?" · 尚未另存":""}。仅在当前应用会话中保留，多张图请分别另存。`));
    const operations=bar(button("再打开一张",async()=>{
      const file=await files.pick(["dxf","dwg","kantureview","bin","kkf"]);if(file)await S.openFile(file);
    },true),button("新建空图",()=>S.openDocument(window.KantuDxf.create(),"未命名.dxf")));
    const dest=button("粘贴",place);dest.disabled=!clipboard;
    body.append(operations,bar(button("复制选中图元",()=>{copy();dest.disabled=false;}),dest));
    if(parked.length)body.append(bar(button("多图预览",layoutMenu),button("关闭全部",closeSessions)));
    for (const item of [...parked].reverse())body.append(row(`${item.name} #${item.id}`,`${item.entityCount} 个图元${item.dirty?" · 尚未另存":""} · 点击继续编辑`,()=>switchTo(item.id)));
  }
  S.register("multi-drawing","多图切换","打开另一张图，保留编辑记录与视点，跨图复制图元",menu);
  window.KantuTabs=Object.freeze({beforeOpen,afterClose,switchTo,copy,paste,menu,
    list:()=>parked.map(({id,name,dirty,entityCount})=>({id,name,dirty,entityCount}))});
})();
