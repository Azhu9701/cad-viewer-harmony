// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const {el,bar,button,row,field,sheet,closeAll} = window.KantuUI;
  const studio = window.KantuStudio, files = window.KantuFiles;
  const drawing = () => window.KantuDrawing;
  const documentNow = () => drawing().getDocument();
  const base = () => studio.documentName.replace(/[.][^.]+$/, "");
  const selected = () => drawing().getSelection() || [];
  const selectedIds = () => new Set(selected().map(e=>e.id));
  const layout = () => drawing().getView().layout || "Model";
  const here = () => documentNow().entities.filter(e => (e.layout || "Model") === layout());
  const zoom = entities => {
    closeAll();
    if(window.KantuDimensions?.highlight) KantuDimensions.highlight(entities);
    else drawing().focus(entities);
  };
  const ok = msg => {closeAll(); files.toast(msg);};
  function table(target, heads, rows, maxRows=150) {
    const scroller=el("div","","kt-scroll"), t=el("table"), header=el("tr");
    for (const text of heads) header.append(el("th",text));
    t.append(header);
    for (const row of rows.slice(0,maxRows)) {
      const tr=el("tr"); for (const x of row) tr.append(el("td",x ?? "")); t.append(tr);
    }
    scroller.append(t); target.append(scroller);
    if (rows.length>maxRows) target.append(el("p",`预览前 ${maxRows} 行，导出含全部 ${rows.length} 行。`));
  }
  const xmlCell = x => String(x??"").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  function workbook(rows) {
    const entries={}; const store=(name,xml)=>{entries[name]=new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+xml);};
    const sheetNS="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    const part="http://schemas.openxmlformats.org/package/2006/relationships";
    store("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
    store("_rels/.rels",`<Relationships xmlns="${part}"><Relationship Id="r1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    store("xl/workbook.xml",`<workbook xmlns="${sheetNS}" xmlns:r="${rel}"><sheets><sheet name="图纸数据" sheetId="1" r:id="r1"/></sheets></workbook>`);
    store("xl/_rels/workbook.xml.rels",`<Relationships xmlns="${part}"><Relationship Id="r1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`);
    if (rows.length > 1048576 || rows.some(r => r.length > 16384)) throw new Error("数据超出单个 Excel 工作表上限，请缩小范围");
    const body=rows.map((r,i)=>`<row r="${i+1}">${r.map(x=>Number.isFinite(x)?`<c><v>${x}</v></c>`:`<c t="inlineStr"><is><t xml:space="preserve">${xmlCell(x)}</t></is></c>`).join("")}</row>`).join("");
    store("xl/worksheets/sheet1.xml",`<worksheet xmlns="${sheetNS}"><sheetData>${body}</sheetData></worksheet>`);
    return window.fflate.zipSync(entries,{level:4});
  }
  function exportTable(title,heads,rows) {
    if (!rows.length) throw new Error("没有可导出的记录");
    return files.save(`${base()}-${title}.xlsx`,workbook([heads,...rows]));
  }
  function records(title,heads,rows) {
    const {body}=sheet(title);
    if (!rows.length) {body.append(el("p","当前范围没有记录"));return;}
    body.append(bar(button("导出 Excel",()=>exportTable(title,heads,rows),true)));table(body,heads,rows);
  }
  function textSearch(){
    const sm=sheet("文字查找与替换"), body=sm.body;
    const scope = selectedIds(), query=field(body,"查找内容"), replacement=field(body,"替换为");
    const area=el("select"); area.setAttribute("aria-label","查找范围");
    for(const [id,name] of [["layout","当前布局"],["all","所有布局"],["picked",`已选图元（${scope.size}）`]]){
      const opt=el("option",name); opt.value=id;opt.disabled=id==="picked"&&!scope.size;area.append(opt);
    }
    const results=el("div");
    const matches=()=>documentNow().entities.filter(e=>e.type==="text" && (area.value==="all"|| (area.value==="picked"?scope.has(e.id):(e.layout||"Model")===layout())) && String(e.text).includes(query.value));
    const heads=["文字","图层","布局","X","Y","图块","编号"];
    function rows(){return matches().map(t=>[t.text,t.layer,t.layout||"Model",...t.points[0].slice(0,2),t.block||"",t.id]);}
    function update(){
      const hits=matches(); results.replaceChildren(el("p",`共 ${hits.length} 处，点选结果定位图元`));
      for(const e of hits.slice(0,80))results.append(row(e.text || "空文字",`${e.layer} · ${e.points[0].slice(0,2).map(n=>n.toFixed(2)).join(", ")}`,()=>zoom(e.id)));
      if(hits.length>80) results.append(el("p","仅显示前 80 条。可缩小范围或导出全部。"));
    }
    function replace(){
      if(!query.value) throw new Error("请先输入要查找的内容");
      const doc=documentNow();const locked=new Set(doc.layers.filter(l=>l.locked).map(l=>l.name));
      const hits=matches().filter(e=>!locked.has(e.layer));
      if(!hits.length) throw new Error("没有可编辑的匹配项");
      const confirm=sheet("确认替换");confirm.body.append(el("p",`将 ${hits.length} 个图元中的「${query.value}」替换为「${replacement.value}」。已跳过锁定图层。`));
      confirm.body.append(button("替换并返回图纸",()=>{
        const ids=new Set(hits.map(t=>t.id));
        drawing().replaceDocument({...doc, entities:doc.entities.map(t=>ids.has(t.id)?{...t,text:String(t.text).replaceAll(query.value,()=>replacement.value)}:t)});
        ok(`已替换 ${hits.length} 个文字图元，可撤销`);
      },true));
    }
    body.append(area,bar(button("替换全部",replace),button("定位全部",()=>{const found=matches();if(found.length)zoom(found.map(e=>e.id));}),button("导出 Excel",()=>exportTable("文字",heads,rows()),true)),results);
    area.onchange=query.oninput=update;update();
  }
  function extractTable() {
    const ids=selectedIds(),texts=here().filter(e=>e.type==="text"&&(!ids.size||ids.has(e.id)));
    if(!texts.length)throw new Error("当前范围没有文字。先选择表格里的文字图元。");
    const heights=texts.map(t=>Math.abs(t.height||1)).sort((a,b)=>a-b);
    const h=heights[heights.length>>1];
    function group(axis,tolerance){
      const groups=[];
      for(const t of [...texts].sort((a,b)=>a.points[0][axis]-b.points[0][axis])){
        const n=t.points[0][axis];
        if(!groups.length||n-groups.at(-1).pos>tolerance)groups.push({pos:n,items:[]});
        groups.at(-1).items.push(t);
      }return groups;
    }
    const cols=group(0,h*.95),lines=group(1,h*.58).reverse(), map=new Map();
    if(cols.length*lines.length>400000)throw new Error("文字分布过散，请只选中所需表格");
    cols.forEach((c,i)=>c.items.forEach(t=>map.set(t.id,i)));
    const grid=lines.map(r=>{const cells=Array(cols.length).fill("");for(const t of r.items){const i=map.get(t.id);cells[i]+=(cells[i]?" ":"")+t.text;}return cells;});
    const {body}=sheet("提取表格");body.append(el("p",`按文字插入点对齐，识别到 ${lines.length} 行、${cols.length} 列。合并单元格和不同对齐方式请核对后导出。`));
    body.append(button("导出 Excel",()=>files.save(base()+"-表格.xlsx",workbook(grid)),true));table(body,grid[0],grid.slice(1));
  }
  function blockReport() {
    const doc = documentNow(), stats = KantuDxf.stats(doc);
    const {body}=sheet("图块与属性");
    const heads=["块名","实例数"],rows=stats.blocks.map(b=>[b.name,b.count]);
    const tags=["块名","实例","布局","图层","属性","值"];
    const values=stats.attributes.map(t=>[t.block,t.blockId,t.layout,t.layer,t.tag,t.value]);
    body.append(el("p",`${stats.entities} 个图元 · ${stats.layers.length} 个图层 · ${values.length} 条属性`));
    if(rows.length)body.append(bar(button("导出块统计",()=>exportTable("图块",heads,rows)),button("查看属性",()=>records("属性",tags,values))));
    for(const [name,count] of rows)body.append(row(name,`${count} 个实例 · 定位`,()=>zoom(doc.entities.filter(e=>e.block===name).map(e=>e.id))));
    table(body,["图元类型","数量"],Object.entries(stats.types));
    for(const note of new Set(doc.warnings||[]))body.append(el("p",note));
  }
  const dist=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
  function measures(e) {
    const p=e.points||[],segments=[];let area=0, length=0;
    if (e.type==="arc" || e.type==="circle") {
      const tau=2*Math.PI; const sweep=e.type==="circle"?tau:((e.end-e.start)%tau+tau)%tau || tau;
      length=e.r*sweep; segments.push(length);
      if(e.type==="circle")area=Math.PI*e.r**2;
    } else if(e.type==="line"|| e.type==="polyline" || e.type==="ellipse"){
      const q=e.type==="ellipse"?KantuDxf.sample(e):p;
      for(let k=1;k<=q.length;k++){
        if(k===q.length&&!e.closed && e.type!=="ellipse")break;
        const a=q[k-1],b=q[k%q.length]; const d=dist(a,b);if(!d)continue;
        segments.push(d); length+=d;area+=a[0]*b[1]-a[1]*b[0];
      }
      area=e.closed || (e.type==="ellipse"&&q.length&&dist(q[0],q.at(-1))<1e-8)?Math.abs(area*.5):0;
    }
    return {length,area,segments};
  }
  function batchMeasure() {
    const scope=selected().length?selected():here();const unit=documentNow().unit||"图纸单位";
    const {body}=sheet("批量测量");
    const ratio=field(body,"每个图纸单位对应的实际长度",drawing().measurementOptions().ratio,"number");ratio.min="0";ratio.step="any";
    const side=field(body,"计算侧面时输入高度（实际长度）",0,"number");side.min="0";
    const result=el("div");
    function calculate(){
      const k=Number(ratio.value),h=Number(side.value);
      if(!(k>0)||!Number.isFinite(k)||!Number.isFinite(h)||h<0)throw new Error("比例要大于零，高度不能为负数");
      const rows=[],segs=[];let total=0, square=0;
      for(const e of scope){
        const m=measures(e); if(!m.length)continue;
        total+=m.length*k; square+=m.area*k*k;
        rows.push([e.id,e.layer,e.type,m.length*k,m.area*k*k,m.length*k*h]);
        m.segments.forEach((v,i)=>segs.push([e.id,i+1,v*k]));
      }
      const heads=["图元","图层","类型","长度","封闭面积","侧面积"];
      result.replaceChildren(el("p",`${rows.length} 个图元 · 总长 ${total.toFixed(3)} ${unit}，面积合计 ${square.toFixed(3)} ${unit}²，侧面 ${(total*h).toFixed(3)} ${unit}²`));
      result.append(el("p","重叠区域按图元分别累加，椭圆及展开的多段弧线为近似值。"));
      if(rows.length){result.append(bar(button("导出汇总",()=>exportTable("批量测量",heads,[...rows,["合计","","",total,square,total*h]])),button("分段长度",()=>records("分段长度",["图元","段号","长度"],segs))));table(result,heads,rows);} }
    body.append(bar(button("重新计算",calculate,true)),result);calculate();
  }
  function logMeasurements(){
    const all=drawing().getMeasurements(); const sums=new Map();
    const heads=["项目","数值","单位","比例","布局","取点"];
    const rows=all.map(m=>{const k=m.type+" / "+m.unit; const old=sums.get(k)||[m.label,0,m.unit,0];old[1]+=m.value;old[3]++;sums.set(k,old);return [m.label,m.value,m.unit,m.ratio,m.layout,JSON.stringify(m.points)];});
    const totals=[...sums.values()].map(([label,v,u,c])=>[`${label}（${c} 条）`,v,u]);
    const {body}=sheet("测量统计");
    if(!all.length){body.append(el("p","先用量测工具完成一次测量。"));return;}
    const exportRows=[...rows,[],["按项目与单位合计","数值","单位"],...totals];
    body.append(bar(button("导出 Excel",()=>exportTable("测量记录",heads,exportRows),true),button("分享给团队",()=>KantuCloud.open({name:base()+"-测量.xlsx",bytes:workbook([heads,...exportRows])}))));
    table(body,["分类","合计","单位"],totals);table(body,heads,rows);
  }
  async function fingerprint(doc) {
    // Stable over pan/zoom; no file paths, names or geometry leave the device.
    const payload=KantuDxf.encode(doc);
    if(globalThis.crypto?.subtle){
      const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",payload));
      return Array.from(hash,b=>b.toString(16).padStart(2,"0")).join("");
    }
    let a=2166136261, b=311107573;
    for(const v of payload){a=Math.imul(a^v,16777619);b=Math.imul(b^v,2654435761);}
    return [payload.length,a>>>0,b>>>0].join("-");
  }
  async function bookmarks() {
    const doc=documentNow(), fingerprintKey=await fingerprint(doc);
    if(doc!==documentNow())return;
    const {body}=sheet("图纸书签");
    const key="kantu.view.v2:"+fingerprintKey;
    let saved;try{saved=JSON.parse(localStorage.getItem(key)||"[]");}catch{saved=[];}
    const title=field(body,"视点名称",`视点 ${saved.length+1}`);
    const list=el("div");
    function paint(){
      localStorage.setItem(key,JSON.stringify(saved));list.replaceChildren();
      for(const [i,v] of saved.entries()) {
        const item=row(v.title,`${v.view.layout} · ${v.view.center.map(x=>x.toFixed(1)).join(", ")}`,()=>{
          if(drawing().setView(v.view)===false) throw new Error("此布局已不存在");closeAll();
        });
        item.style.flex="1 1 60%";
        list.append(bar(item,button("移除",()=>{saved.splice(i,1);paint();})));
      }
    }
    body.append(button("保存当前视点",()=>{if(!title.value.trim())throw new Error("请输入名称");saved.push({title:title.value.trim(),view:drawing().getView()});paint();title.value=`视点 ${saved.length+1}`;},true),list);paint();
  }
  function applyScale(file) {
    if (!file) return;
    const doc=documentNow();
    if(!doc) throw new Error("请先打开目标图纸，再导入比例");
    if(file.bytes.byteLength>8192) throw new Error("比例文件过大");
    const p=JSON.parse(new TextDecoder().decode(file.bytes));
    if(p?.kind!=="kantu-scale" || p.version!==1 || !Number.isFinite(p.ratio) || !(p.ratio>0) || p.ratio>1e12 || !Number.isInteger(p.precision) || p.precision<0 || p.precision>8) throw new Error("无效的比例文件");
    const target=drawing().measurementOptions();
    if(target.unit!==p.unit)throw new Error(`图纸单位不一致（${target.unit||"未知"} / ${p.unit||"未知"}），已保留原比例`);
    const {body}=sheet("核对比例");
    body.append(el("p",`当前为 ${target.ratio}，拟改为 ${p.ratio} ${p.unit}，保留 ${p.precision} 位小数。已完成的记录不改变。`));
    body.append(button("应用到新测量",()=>{if(documentNow()!==doc)throw new Error("图纸已切换");drawing().measurementOptions(p);ok("已应用比例与精度");},true));
  }
  function scaleProfile() {
    const {body}=sheet("同步比例");const opts=drawing().measurementOptions();
    const name=base()+".ktscale", bytes=new TextEncoder().encode(JSON.stringify({kind:"kantu-scale",version:1,...opts}));
    body.append(el("p",`1 图纸单位对应 ${opts.ratio} ${opts.unit}，保留 ${opts.precision} 位小数。仅包含参数。`),
      row("导出到本机",name,()=>files.save(name,bytes)),
      row("从本机导入","核对单位后应用",async()=>applyScale(await files.pick(["ktscale"]))),
      row("发送至团队","在协作中将比例文件保存至本机，在另一张图纸导入",()=>KantuCloud.open({name,bytes})));
  }
  function split() {
    const entities=selected();if(!entities.length)throw new Error("请先选中需要分图导出的图元");
    const doc={...KantuDxf.create(),unit:documentNow().unit,layers:documentNow().layers,entities:entities.map((e,i)=>({...e,id:"export-"+i,layout:"Model"}))};
    return files.save(base()+"-选区.dxf",KantuDxf.encode(doc));
  }
  function menu(){
    const {body}=sheet("数据与测量");
    const rows=[["文字查找与替换","按布局或选区查找、定位，导出 Excel",textSearch],["图块与属性","统计数量，查看插入属性及图层",blockReport],["提取表格","将对齐的文字还原成行和列",extractTable],["批量测量","长度、分段、闭合面积和侧面积",batchMeasure],["测量统计","查看、汇总、导出与分享已有记录",logMeasurements],["同步比例","导入、导出或分享当前比例和精度",scaleProfile],["视点书签","保存和恢复缩放、位置与布局",bookmarks],["导出所选图元","另存为独立 DXF 副本",split]];
    for(const action of rows)body.append(row(...action));
  }
  studio.register("data","数据与测量","查找、替换、提表、批量测量、书签与分图",menu);
  window.KantuData=Object.freeze({workbook,measures,menu});
})();
