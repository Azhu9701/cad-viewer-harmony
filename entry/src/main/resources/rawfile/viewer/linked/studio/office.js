// SPDX-License-Identifier: GPL-3.0-or-later
// Extract document content. Never load package HTML, script, hyperlinks, OLE or VBA.
(() => {
  "use strict";
  const F=window.KantuFiles,U=window.KantuUI,S=window.KantuStudio;
  const {el,button,bar}=U, note=text=>el("p",text,"ko-note");
  const modern=["docx","docm","pptx","pptm","xlsx","xlsm"],old=["doc","ppt","xls"];
  const ext=name=>String(name||"").split(".").pop().toLowerCase();
  const base=name=>name.replace(/[.][^.]+$/,"");
  const NL=String.fromCharCode(10),TAB=String.fromCharCode(9);
  const check=(v,msg)=>{if(!v)throw Error(msg || "文档内容无效或超出本机处理范围。");};
  const nodes=(n,tag)=>Array.from(n.getElementsByTagNameNS("*",tag));
  const attr=(node,local)=>Array.from(node?.attributes||[]).find(v=>v.localName===local)?.value;
  const child=(node,local)=>Array.from(node.children).filter(n=>n.localName===local);
  function resolve(from,target) {
    if (!target || target.startsWith("//"))return null;
    try {target=decodeURIComponent(target);}catch{return null;}
    if (target.includes(":") || target.includes(String.fromCharCode(92)) || target.startsWith("//") || target.includes("#") || target.includes("?"))return null;
    const pieces=target.startsWith("/")?[]:from.split("/").slice(0,-1);
    for(const part of target.split("/")){
      if(part==="..") {if(!pieces.length)return null;pieces.pop();}
      else if(part && part!==".") pieces.push(part);
    }
    return pieces.join("/");
  }
  function relationships(pkg,path) {
    const p=path.lastIndexOf("/")+1, part=path.slice(0,p)+"_rels/"+path.slice(p)+".rels";
    const items=new Map();if(!pkg.has(part))return items;
    for(const node of pkg(part).children){
      if(node.localName!=="Relationship" || String(attr(node,"TargetMode")).toLowerCase()==="external")continue;
      const id=attr(node,"Id"),type=(attr(node,"Type")||"").split("/").pop();
      if(!["officeDocument","slide","image","worksheet","drawing"].includes(type))continue;
      const target=resolve(path,attr(node,"Target"));
      if(id && target && pkg.has(target))items.set(id,{target,type});
    }
    return items;
  }
  function imageType(b) {
    if (b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71) return "png";
    if (b[0]===255&&b[1]===216&&b[2]===255) return "jpeg";
    if (b[0]===71&&b[1]===73&&b[2]===70) return "gif";
    if (b[0]===66&&b[1]===77) return "bmp";
    if (String.fromCharCode(...b.slice(0,4))==="RIFF" && String.fromCharCode(...b.slice(8,12))==="WEBP") return "webp";
    return null;
  }
  function read(file) {
    const kind=ext(file.name), group=kind.slice(0,3);
    check(modern.includes(kind),"请使用 DOCX、XLSX、PPTX 或相应的含宏版本。");
    check(file.bytes?.byteLength<=32*1024*1024,"文档上限为 32 MiB。");
    const pkg=window.KantuSheets.archive(file.bytes);
    const type=pkg("[Content_Types].xml");
    const main=[...relationships(pkg,"").values()].find(v=>v.type==="officeDocument")?.target;
    const root=({doc:"document",ppt:"presentation",xls:"workbook"})[group];
    check(main && type.localName==="Types","没有找到文档主部件。");
    const doc=pkg(main);check(doc.localName===root,"文档内部类型与文件名不符。");
    const rels=relationships(pkg,main), images=new Map(),pages=[],warnings=new Set();
    const macros=kind.endsWith("m") || pkg.names.some(x=>/vbaProject|activeX|macrosheets/i.test(x));
    if(macros)warnings.add("含宏格式仅读取正文，未执行宏、控件或嵌入程序。");
    let chars=0,rows=0,mediaSize=0;
    function page(label) {
      check(pages.length<320,"可预览的页或工作表超过 320 个。");
      const value={label,blocks:[]};pages.push(value);return value;
    }
    function text(p,s) {
      chars+=s.length;check(chars<2500000,"文档文字超过 250 万字符。");
      if(s.trim())p.blocks.push({kind:"text",text:s});
    }
    function binary(p,part) {
      if(!part || part.type!=="image")return;
      if(!images.has(part.target)) {
        if(images.size>=160 || mediaSize>48*1024*1024){warnings.add("图片超过本机预览上限，后续图片已略过。");return;}
        const data=pkg.bytes(part.target),kind=imageType(data);
        if(!kind){warnings.add("已略过不支持的图片格式。");return;}
        mediaSize+=data.length;images.set(part.target,{data,kind,name:`image-${images.size+1}.${kind}`});
      }
      p.blocks.push({kind:"image",image:images.get(part.target)});
    }
    function embedded(p,node,rel) {
      for(const pic of nodes(node,"blip"))binary(p,rel.get(attr(pic,"embed")));
    }
    function table(p,grid,merged=[]) {
      rows+=grid.length;check(rows<=50000,"文档表格行数超出限制。");
      if(grid.length && grid.some(row=>row.length))p.blocks.push({kind:"table",rows:grid,merged});
    }
    const inline=node=>nodes(node,"t").map(n=>n.textContent).join("");
    function xmlTable(p,node) {
      const data=child(node,"tr").map(tr=>child(tr,"tc").map(cell=>child(cell,"p").map(inline).join(NL) || inline(cell)));
      check(data.length<10001 && !data.some(r=>r.length>256),"单张表格过大。");
      table(p,data);
    }
    if(group==="doc"){
      const body=child(doc,"body")[0];check(body,"缺少 Word 正文。");
      let current=page("第 1 页");
      const next=()=>{if(current.blocks.length)current=page(`第 ${pages.length+1} 页`);};
      for(const node of body.children){
        if(node.localName==="tbl"){xmlTable(current,node);embedded(current,node,rels);continue;}
        if(node.localName!=="p")continue;
        if(nodes(node,"pageBreakBefore").length)next();
        let line="";
        for(const obj of node.getElementsByTagName("*")){
          if(obj.localName==="t")line+=obj.textContent;
          if(obj.localName==="tab")line+=TAB;
          if(obj.localName==="br" || obj.localName==="lastRenderedPageBreak") {
            if(attr(obj,"type")==="page" || obj.localName==="lastRenderedPageBreak"){text(current,line);line="";next();}
            else line+=NL;
          }
          if(obj.localName==="blip") {text(current,line);line="";binary(current,rels.get(attr(obj,"embed")));}
        }
        text(current,line);
      }
      if(!current.blocks.length && pages.length>1)pages.pop();
      warnings.add("按显式分页符分段，自动分页、页眉页脚与原字体可能不同。");
    } else if(group==="ppt") {
      for(const id of nodes(doc,"sldId")) {
        const rid=id.getAttribute("r:id") || Array.from(id.attributes).find(a=>a.localName==="id" && a.namespaceURI)?.value;
        const record=rels.get(rid);check(record?.type==="slide","演示文稿缺少引用的幻灯片。");
        const slide=pkg(record.target);if(attr(slide,"show")==="0" || attr(slide,"show")==="false")continue;
        const rel=relationships(pkg,record.target),p=page(`幻灯片 ${pages.length+1}`);
        const root=nodes(slide,"spTree")[0];check(root,"幻灯片缺少形状树。");
        for(const item of root.getElementsByTagName("*")){
          if(item.localName==="blip")binary(p,rel.get(attr(item,"embed")));
          if(item.localName==="tbl")xmlTable(p,item);
          if(item.localName==="p" && item.parentElement?.parentElement?.localName!=="tc")text(p,inline(item));
        }
      }
      warnings.add("按可见幻灯片顺序提取，不还原动画、备注与精确位置。");
    } else {
      // Reuse the sheet reader, after validating the referenced XML with the package guard.
      const sources=nodes(doc,"sheet").filter(e=>!attr(e,"state") || attr(e,"state")==="visible");
      const sheets=sources.map(node=>rels.get(node.getAttribute("r:id") || attr(node,"id")));
      for(const entry of sheets){check(entry?.type==="worksheet","工作表引用丢失或指向外部。");pkg(entry.target);}
      if(pkg.has("xl/sharedStrings.xml"))pkg("xl/sharedStrings.xml");
      const book=window.KantuTable.readWorkbook(file.bytes);
      for(let i=0;i<book.names.length;i++){
        const p=page(book.names[i]), result=book.read(i);
        if(result.formulas)warnings.add("公式仅显示已缓存的值，不重新求值或更新外部数据。");
        table(p,result.rows,result.merged);
        const path=sheets[i]?.target;if(!path)continue;
        for(const record of relationships(pkg,path).values())if(record.type==="drawing")embedded(p,pkg(record.target),relationships(pkg,record.target));
      }
      warnings.add("仅读取可见工作表。数值使用文件中的原始缓存值，不还原图表、日期格式和条件样式。");
    }
    check(pages.length && pages.some(p=>p.blocks.length),"没有找到支持的正文、表格或内嵌图片。");
    return {pages,images:[...images.values()],warnings:[...warnings],macros};
  }

  function textOf(page) {
    return [page.label,...page.blocks.map(b=>b.kind==="text"?b.text:b.kind==="image"?`［${b.image.name}］`:
      b.rows.map(row=>row.join(TAB)).join(NL))].join(NL);
  }
  function csv(rows) {
    // Keep formula-like values literal when imported into a spreadsheet application.
    const cell=value=>{
      let s=String(value);if (/^[\s]*[=+@-]/.test(s) && !/^[+-]?[0-9]+([.][0-9]+)?$/.test(s))s="\u0027"+s;
      return '"'+s.replaceAll('"','""')+'"';
    };
    return "\uFEFF"+rows.map(r=>r.map(cell).join(",")).join("\r\n");
  }
  function workbook(item) {
    const col=window.KantuTable.colName;
    const ranges=item.merged.map(([row,column,endRow,endColumn])=>`${col(column)}${row+1}:${col(endColumn)}${endRow+1}`);
    return window.KantuData.workbook(item.rows,ranges);
  }
  function tableNode(value) {
    const host=el("div","","ko-table"), table=el("table");
    const spans=new Map(),skip=new Set();
    for (const [r,c,y,x] of value.merged) {
      if (r<0 || c<0 || y>=value.rows.length || x>=value.rows[r]?.length || (y-r+1)*(x-c+1)>10000)continue;
      spans.set(`${r},${c}`,[y-r+1,x-c+1]);
      for(let i=r;i<=y;i++)for(let j=c;j<=x;j++)if(i!==r||j!==c)skip.add(`${i},${j}`);
    }
    for(const [r,row] of value.rows.entries()){
      const tr=el("tr");
      for(const [c,text] of row.entries()){
        if(skip.has(`${r},${c}`))continue;
        const cell=el("td",String(text));const span=spans.get(`${r},${c}`);
        if(span) [cell.rowSpan,cell.colSpan]=span;tr.append(cell);
      }
      table.append(tr);
    }
    host.append(table);return host;
  }
  function reflow(pages) {
    const docs=[];
    for(const page of pages){
      let doc,y;
      function begin() {
        check(docs.length<60,"重排超过 60 页，请选择单页另存。");
        doc=window.KantuDxf.create();doc.unit="mm";docs.push({doc,window:[0,0,190,277]});y=270;
      }
      function line(text,h) {
        if(y<8)begin();
        doc.entities.push({type:"text",text,height:h,points:[[4,y]],color:"#15191d",layer:"0"});y-=h*1.55;
      }
      begin();line(page.label,5);y-=2;
      for(const row of textOf(page).split(NL).slice(1)){
        let s="",width=0;
        for(const ch of row.replaceAll(TAB,"   |   ")) {
          const weight=ch.charCodeAt(0)>255?1:.55;
          if(width+weight>49){line(s,3.6);s="";width=0;}
          s+=ch;width+=weight;
        }
        line(s,3.6);
      }
    }
    return window.KantuPlot.exportPdf(docs,{paper:"A4",orientation:"portrait",margin:10,ratio:1});
  }
  function panel(title){const p=U.sheet(title);p.dialog.classList.add("ko-sheet");return p;}
  function legacy(file) {
    const p=panel("旧版办公文档"),{body}=p;
    body.append(el("strong",file.name),note("移动端不解析旧版 Office 二进制内容。可在装有 LibreOffice 的本机运行项目提供的转换脚本，转成新版文档或 PDF 后再打开。"),
      el("code","python3 tools/office-convert/convert.py --out ./converted example."+ext(file.name)),
      note("把 example 替换为实际文件名。增加 --pdf 可转为 PDF。转换不会覆盖已有同名文件。"),
      button("另存原件",()=>F.save(file.name,file.bytes)));
  }
  async function open(file) {
    file ||= await F.pick([...modern,...old,"pdf"]);if(!file)return;
    const {name,bytes}=file, extension=ext(name);
    if(extension==="pdf")return window.KantuSheets.open(file);
    if(old.includes(extension))return legacy(file);
    const result=read(file), {pages,images,warnings}=result;
    const p=panel("办公文档"), {body}=p, filename=base(name);
    const selector=el("select"), host=el("article","","ko-body"), imagesInPage=[];
    selector.setAttribute("aria-label","当前页或工作表");
    for (const [i,page] of pages.entries()){const option=el("option",page.label);option.value=i;selector.append(option);}
    const query=U.field(body,"全文查找","","search"), hits=el("div","","ko-results");
    const previous=button("上一页",()=>show(+selector.value-1)),next=button("下一页",()=>show(+selector.value+1));
    const revoke=()=>{for (const url of imagesInPage) URL.revokeObjectURL(url);imagesInPage.length=0;};
    p.dialog.addEventListener("close",revoke,{once:true});
    function show(index){
      revoke();host.replaceChildren();selector.value=index;previous.disabled=index<=0;next.disabled=index>=pages.length-1;
      const page=pages[index];let tableNo=0;
      host.append(el("h3",page.label));
      for (const item of page.blocks){
        if (item.kind==="text") host.append(el("p",item.text));
        if (item.kind==="image") {
          const {data,kind,name}=item.image, url=URL.createObjectURL(new Blob([data],{type:`image/${kind}`}));
          imagesInPage.push(url);const image=el("img");image.alt="内嵌图片";image.loading="lazy";image.src=url;
          host.append(image,button("另存图片 "+name,()=>F.save(name,data)));
        }
        if(item.kind==="table") {
          const key=`${filename}-${index+1}-表${++tableNo}`;
          host.append(tableNode(item),bar(button("导出 CSV",()=>F.save(key+".csv",csv(item.rows))),
            button("另存 Excel",()=>F.save(key+".xlsx",workbook(item)))));
        }
      }
      host.scrollTop=0;
    }
    selector.onchange=()=>show(Number(selector.value));
    query.oninput=()=>{
      hits.replaceChildren();const q=query.value.trim().toLocaleLowerCase();if(!q)return;
      for(const [i,page] of pages.entries()){
        const text=textOf(page),k=text.toLocaleLowerCase().indexOf(q);if(k<0)continue;
        hits.append(U.row(page.label,text.slice(Math.max(0,k-15),k+52),()=>{show(i);hits.replaceChildren();host.scrollIntoView({block:"center"});}));
      }
      if(!hits.children.length)hits.append(note("没有匹配文字。"));
    };
    const actions=bar(button("保存全部文字",()=>F.save(filename+".txt",pages.map(textOf).join(NL+NL))),
      button("当前页转 PDF",()=>F.save(filename+`-${Number(selector.value)+1}.pdf`,reflow([pages[+selector.value]]))),
      button("全部文字转 PDF",()=>F.save(filename+"-文字.pdf",reflow(pages)),true));
    if(images.length)actions.append(button("提取全部图片",()=>{
      const files=Object.fromEntries(images.map(i=>[i.name,i.data]));
      return F.save(filename+"-图片.zip",window.fflate.zipSync(files,{level:0}));
    }));
    actions.append(button("另存原件",()=>F.save(name,bytes)));
    body.prepend(el("strong",name),note(`${pages.length} 页或工作表 · ${images.length} 张图片 · 本机结构预览`),note(warnings.join(" ")));
    body.append(hits,bar(previous,selector,next),host,note("文字 PDF 重新排版，表格按行输出，图片以文件名占位。原件另存不会移除宏或外部引用。"),actions);
    show(0);return p;
  }
  const matches=name=>[...modern,...old].includes(ext(name));
  S.fileHandlers.push({matches,open});
  S.register("office-docs","办公文档与转换","Word、Excel、PowerPoint、PDF · 提取正文、图片和表格",()=>open(),"home");
  window.KantuOffice=Object.freeze({open,read,textOf,csv,reflow});
})();
