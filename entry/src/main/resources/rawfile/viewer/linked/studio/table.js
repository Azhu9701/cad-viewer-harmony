// SPDX-License-Identifier: GPL-3.0-or-later
// Recover rectangular cells from uninterrupted borders. Do not infer cells across a damaged outline.
(() => {
  "use strict";
  const D=()=>window.KantuDrawing, K=window.KantuStudio, F=window.KantuFiles;
  const {el,sheet,row,field,bar,button,closeAll}=window.KantuUI;
  const colName=i=>{let v="";for(let n=i+1;n;n=Math.floor((n-1)/26))v=String.fromCharCode(65+(n-1)%26)+v;return v;};
  const rc=name=>{
    const parts=/^([A-Z]{1,3})([1-9][0-9]{0,6})$/.exec(name||"");if(!parts)throw Error("无效的单元格位置");
    const c=Array.from(parts[1]).reduce((v,ch)=>v*26+ch.charCodeAt(0)-64,0)-1;
    return [+parts[2]-1,c];
  };
  const coord=(r,c)=>colName(c)+(r+1);
  function gridTable(entities, texts, margin) {
    if (!texts.length) return null;
    const eps=Math.max(1e-7,margin||0.00001);
    const va=[],ha=[];
    function line(a,b) {
      const dx=Math.abs(a[0]-b[0]), dy=Math.abs(a[1]-b[1]);
      if(dx<=eps&&dy>eps)va.push([(a[0]+b[0])/2,Math.min(a[1],b[1]),Math.max(a[1],b[1])]);
      if(dy<=eps&&dx>eps)ha.push([(a[1]+b[1])/2,Math.min(a[0],b[0]),Math.max(a[0],b[0])]);
    }
    for(const e of entities){
      if(e.type!=="line"&&e.type!=="polyline")continue;
      const pts=e.points; for(let i=1;i<pts.length;i++)line(pts[i-1],pts[i]);
      if(e.closed&&pts.length>2)line(pts.at(-1),pts[0]);
    }
    function runs(lines){
      const result=[];lines.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      for(const [pos,min,max] of lines){
        let axis=result.at(-1);
        if(!axis||pos-axis.p>eps){axis={p:pos,runs:[]};result.push(axis);}
        axis.runs.push([min,max]);
      }
      for(const axis of result){
        const merged=[];
        for(const [lo,hi] of axis.runs.sort((a,b)=>a[0]-b[0])){
          const prev=merged.at(-1);if(prev&&lo<=prev[1]+eps)prev[1]=Math.max(prev[1],hi);else merged.push([lo,hi]);
        }axis.runs=merged;
      }return result;
    }
    const vx=runs(va), hy=runs(ha).reverse();
    if(vx.length<2||hy.length<2||vx.length*hy.length>60000||vx.length>512)return null;
    const covers=(axis,l,r)=>axis.runs.some(([a,b])=>a<=l+eps&&b>=r-eps);
    const left=vx[0].p,right=vx.at(-1).p,top=hy[0].p,bottom=hy.at(-1).p;
    if(!covers(vx[0],bottom,top)||!covers(vx.at(-1),bottom,top)||!covers(hy[0],left,right)||!covers(hy.at(-1),left,right))return null;
    const w=vx.length-1,h=hy.length-1;
    if(w*h<2)return null;
    const parent=Int32Array.from({length:w*h},(_,i)=>i);
    const root=p=>{while(parent[p]!==p){parent[p]=parent[parent[p]];p=parent[p];}return p;};
    const union=(i,j)=>{const a=root(i),b=root(j);parent[Math.max(a,b)]=Math.min(a,b);};
    for(let r=0;r<h;r++)for(let c=0;c<w;c++){
      if(c&&!covers(vx[c],hy[r+1].p,hy[r].p))union(r*w+c,r*w+c-1);
      if(r&&!covers(hy[r],vx[c].p,vx[c+1].p))union(r*w+c,(r-1)*w+c);
    }
    const groups=new Map();
    for(let r=0;r<h;r++)for(let c=0;c<w;c++){
      const id=root(r*w+c),g=groups.get(id)||{r0:r,c0:c,r1:r,c1:c,n:0};
      g.r1=Math.max(g.r1,r);g.c1=Math.max(g.c1,c);g.n++;groups.set(id,g);
    }
    const merges=[];
    for(const g of groups.values()){
      if(g.n!==(g.r1-g.r0+1)*(g.c1-g.c0+1))return null;
      if(g.n>1)merges.push(`${coord(g.r0,g.c0)}:${coord(g.r1,g.c1)}`);
    }
    const rows=Array.from({length:h},()=>Array(w).fill(""));let included=0;
    for(const e of [...texts].sort((a,b)=>b.points[0][1]-a.points[0][1]||a.points[0][0]-b.points[0][0])){
      const [x,y]=e.points[0];
      if(x<left-eps||x>right+eps||y>top+eps||y<bottom-eps)continue;
      const col=vx.findIndex((v,i)=>i>0&&v.p>=x-eps)-1, rr=hy.findIndex((v,i)=>i>0&&v.p<=y+eps)-1;
      if(col<0||rr<0)continue;const group=groups.get(root(rr*w+col));const cell=rows[group.r0];
      cell[group.c0]+=(cell[group.c0]?"\n":"")+e.text; included++;
    }
    if(included!==texts.length)return null;
    return {rows,merges};
  }
  const xml=s=>{
    if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error("该工作簿含不支持的 XML 声明");
    const doc=new DOMParser().parseFromString(s,"application/xml");
    if(doc.querySelector("parsererror"))throw Error("Excel 内容不完整");return doc;
  };
  function readWorkbook(bytes){
    if(bytes.length>32*1024*1024)throw Error("工作簿请控制在 32 MiB 内");
    let total=0;
    const parts=window.fflate.unzipSync(bytes,{filter(e){
      if(!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet[0-9]+\.xml)$/.test(e.name))return false;
      total+=e.originalSize; if(!Number.isSafeInteger(total)||total>48*1024*1024)throw Error("工作簿展开后超过限制");return true;
    }});
    const part=n=>{if(!parts[n])throw Error("缺少工作表内容");return xml(new TextDecoder().decode(parts[n]));};
    const rel=new Map(Array.from(part("xl/_rels/workbook.xml.rels").getElementsByTagNameNS("*","Relationship"),node=>[node.getAttribute("Id"),node.getAttribute("Target")]));
    const tables=Array.from(part("xl/workbook.xml").getElementsByTagNameNS("*","sheet"),node=>{
      const dest=rel.get(node.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id")||node.getAttribute("r:id"))||"";
      const path=dest.startsWith("/")?dest.slice(1):"xl/"+dest;
      return {name:node.getAttribute("name"),path,visible:!node.hasAttribute("state")||node.getAttribute("state")==="visible"};
    }).filter(t=>t.visible&&/^xl\/worksheets\/sheet[0-9]+\.xml$/.test(t.path)&&parts[t.path]);
    if(!tables.length)throw Error("没有可读取的工作表");
    const strings=parts["xl/sharedStrings.xml"]?Array.from(part("xl/sharedStrings.xml").getElementsByTagNameNS("*","si"),n=>n.textContent):[];
    return {names:tables.map(t=>t.name), read(index,range){
      const t=tables[index];if(!t)throw Error("找不到工作表");
      const sheet=part(t.path), values=new Map(),merged=[];let formulas=0;
      const split=(a)=>{const [start,end]=a.toUpperCase().split(":");return [...rc(start),...rc(end||start)];};
      let [r0,c0,r1,c1]=range?split(range):[0,0,0,0];
      for(const cell of sheet.getElementsByTagNameNS("*","c")){
        const [r,c]=rc(cell.getAttribute("r"));if(range&&(r<r0||r>r1||c<c0||c>c1))continue;
        if(cell.querySelector("f"))formulas++;
        const raw=cell.querySelector("v")?.textContent||"", type=cell.getAttribute("t");
        const value=type==="inlineStr"?cell.querySelector("is")?.textContent||"":type==="s"?strings[Number(raw)]||"":raw;
        if(!value)continue;values.set(coord(r,c),value);if(!range){r1=Math.max(r1,r);c1=Math.max(c1,c);}
      }
      for(const merge of sheet.getElementsByTagNameNS("*","mergeCell")){
        const [a,b,y,x]=split(merge.getAttribute("ref"));
        if(range&&(a<r0||b<c0||y>r1||x>c1))continue;
        if(!range){r1=Math.max(r1,y);c1=Math.max(c1,x);}merged.push([a-r0,b-c0,y-r0,x-c0]);
      }
      if(!values.size)throw Error("范围内没有可读取的单元格值");
      if(r1<r0||c1<c0||c1-c0>=128||(r1-r0+1)*(c1-c0+1)>10000)throw Error("请选择至多 128 列、10,000 格的有效区域");
      const rows=Array.from({length:r1-r0+1},(_,r)=>Array.from({length:c1-c0+1},(_,c)=>values.get(coord(r+r0,c+c0))||""));
      return {name:t.name,rows,merged,formulas,range:`${coord(r0,c0)}:${coord(r1,c1)}`};
    }};
  }
  function geometry(data, config, doc) {
    const {rows,merged}=data, w=rows[0].length, h=rows.length;
    const {x,y,width,height,layout,layer,id,source}=config;
    if (![x,y,width,height].every(Number.isFinite)||width<=0||height<=0||width>1e8||height>1e8) throw Error("请输入有效的插入点和单元格尺寸");
    if(doc.layers.some(l=>l.name===layer&&(l.locked||l.visible===false)))throw Error("目标表格图层已锁定或隐藏");
    const cells=new Int32Array(w*h).fill(-1);
    for(const [r,c,b,d] of merged){
      if(b<r||d<c||b>=h||d>=w)throw Error("非法合并区域");
      for(let j=r;j<=b;j++)for(let i=c;i<=d;i++){
        const p=j*w+i;if(cells[p]!==-1)throw Error("工作表中合并区域有重叠");cells[p]=r*w+c;
      }
    }
    const result=[], key={...config,source,range:data.range,sheet:data.name};
    const add=entity=>result.push({...entity,layer,layout,tableId:id,tableInfo:key});
    const line=(l,t,r,b)=>add({type:"line",points:[[x+l*width,y-t*height],[x+r*width,y-b*height]]});
    for(let r=0;r<h;r++)for(let c=0;c<w;c++){
      const k=r*w+c;
      if(!r||cells[k]<0||cells[k-w]!==cells[k])line(c,r,c+1,r);
      if(!c||cells[k]<0||cells[k-1]!==cells[k])line(c,r,c,r+1);
      const text=rows[r][c]; if(!text||cells[k]>=0&&cells[k]!==k)continue;
      const fontHeight=Math.min(height*.52,width*.9/Math.max(1,[...text].length));
      add({type:"text",text,points:[[x+(c+.08)*width,y-(r+.76)*height]],height:fontHeight,rotation:0});
    }
    line(0,h,w,h);line(w,0,w,h);return result;
  }
  async function insert(prev){
    const d=D(),doc=d.getDocument();
    const file=await F.pick(["xlsx"]);if(!file)return;const book=readWorkbook(file.bytes);
    const {body}=sheet(prev?"刷新 Excel 表":"插入 Excel 表");
    body.append(el("p",`${file.name} · 仅使用单元格已保存的值。公式不重算，更新时需重新选择文件。`));
    const select=el("select");select.setAttribute("aria-label","工作表");
    book.names.forEach((name,i)=>{const opt=el("option",name);opt.value=i;select.append(opt);});body.append(select);
    if(prev&&book.names.includes(prev.sheet))select.value=String(book.names.indexOf(prev.sheet));
    const area=field(body,"单元格范围（留空取全部，如 A1:D8）",prev?.range||"");
    const input=[];
    for (const [k,label,val] of [["x","左上角 X",0],["y","左上角 Y",0],["width","列宽",32],["height","行高",8]]){
      const n=field(body,label,prev?.[k]??val,"number");n.step="any";input.push([k,n]);
    }
    const preview=el("div");
    function update(){
      preview.replaceChildren();
      if(!/^(?:[A-Z]{1,3}[1-9]\d{0,6}(?::[A-Z]{1,3}[1-9]\d{0,6})?)?$/i.test(area.value.trim()))throw Error("请按 A1:D8 填写范围");
      const data=book.read(Number(select.value),area.value.trim());
      const cfg={...Object.fromEntries(input.map(([k,n])=>[k,n.valueAsNumber])),source:file.name,
        id:prev?.id||crypto.randomUUID(),layout:prev?.layout||d.getView().layout,layer:prev?.layer||"Excel表格"};
      const items=geometry(data,cfg,doc);
      preview.append(el("p",`${data.name} · ${data.range} · ${data.rows.length} 行 × ${data.rows[0].length} 列，${data.merged.length} 处合并，${data.formulas} 个公式格。`));
      const wrap=el("div","","kt-scroll"),table=el("table");
      for(const rr of data.rows.slice(0,15)){const tr=el("tr");for(const v of rr.slice(0,10))tr.append(el("td",v));table.append(tr);}wrap.append(table);preview.append(wrap);
      const rev=[select,area,...input.map(([k,n])=>n)].map(n=>n.value);
      preview.append(button(prev?"替换所选表格":"确认插入",()=>{
        if(d.getDocument()!==doc) throw Error("图纸已变化，请重新选择表格");
        if([select,area,...input.map(([k,n])=>n)].some((n,i)=>n.value!==rev[i]))throw Error("参数已更改，请更新预览");
        const layers=doc.layers.some(l=>l.name===cfg.layer)?doc.layers:doc.layers.concat({name:cfg.layer,visible:true,color:"#4c86d8"});
        const prefix="excel-"+cfg.id+"-";
        const placed=items.map((e,i)=>({...e,id:prefix+i}));
        const retained=doc.entities.filter(e=>e.tableId!==cfg.id);
        d.replaceDocument({...doc,layers,entities:retained.concat(placed)});closeAll();d.focus(placed);
      },true));
    }
    body.append(bar(button("更新预览",update)),preview);
    try{update();}catch(e){preview.append(el("p",e.message));}
  }
  async function refreshBatch(items) {
    const drawing=D(),doc=drawing.getDocument();
    const {body}=sheet("批量刷新表格"), pending=new Map(), status=el("p");
    body.append(el("p","请为每个来源重新选择本机工作簿。同一文件名按同一来源处理，若同名文件实际不同，请单独刷新。确认后表内手工修改会被替换，所有表格可一起撤销。"));
    const changes=new Map();
    const apply=button("一次刷新全部",()=>{
      if (drawing.getDocument()!==doc)throw Error("图纸已变化，请重新打开刷新面板");
      if(changes.size!==items.length)throw Error("仍有来源没有核验");
      const result=doc.entities.filter(e=>!changes.has(e.tableId));
      for(const values of changes.values())for(const e of values)result.push(e);
      drawing.replaceDocument({...doc,entities:result});closeAll();F.toast(`已更新 ${items.length} 张表格，可以一次撤销`);
    },true);
    const update=()=>{status.textContent=`已核对 ${changes.size} / ${items.length} 张表格`;apply.disabled=changes.size!==items.length;};
    for (const info of items){
      const key=info.source; if(!pending.has(key))pending.set(key,[]);pending.get(key).push(info);
    }
    for(const [name,links] of pending){
      const pick=row(name,links.map(q=>q.sheet+" · "+q.range).join("、"),async()=>{
        const file=await F.pick(["xlsx"]);if(!file)return;
        for(const link of links)changes.delete(link.id);update();
        const book=readWorkbook(file.bytes), temp=new Map();
        for(const link of links){
          const sheet=book.names.indexOf(link.sheet);if(sheet<0)throw Error(`未找到工作表「${link.sheet}」`);
          const next=geometry(book.read(sheet,link.range),{...link,source:file.name},doc);
          temp.set(link.id,next.map((e,i)=>({...e,id:"excel-"+link.id+"-"+i})));
        }
        for(const [id,list] of temp)changes.set(id,list);
        pick.querySelector("strong").textContent=`已选择 · ${file.name}`;update();
      });body.append(pick);
    }
    update();body.append(status,bar(apply));
  }
  function linkMenu() {
    const {body}=sheet("Excel 表格管理");
    const doc=D().getDocument();const tableMap=new Map();
    for(const e of doc.entities)if(e.tableInfo&&e.tableId)tableMap.set(e.tableId,e.tableInfo);
    body.append(row("插入 Excel 表","选择 .xlsx 文件，可指定工作表和范围",()=>insert()));
    if(!tableMap.size)body.append(el("p","插入后可在当前图纸会话里重新选择工作簿刷新。另存 DXF 保留可编辑的线和文字，不记录文件路径。"));
    if(tableMap.size)body.append(row("刷新全部关联表",`${tableMap.size} 张表，先核对工作表与范围，再整体更新`,()=>refreshBatch([...tableMap.values()])));
    for(const info of tableMap.values()){
      body.append(row(`刷新 · ${info.source}`,`${info.sheet} · ${info.range} · ${info.layout}，刷新会替换关联表格上的手改内容，可撤销`,()=>insert(info)));
    }
  }
  K.register("excel-link","Excel 表格管理","选区插入、合并单元格、重新指定来源和刷新",linkMenu);
  window.KantuTable={gridTable,readWorkbook,geometry,colName};
})();
