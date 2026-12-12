(() => {
  const ns = "http://www.w3.org/2000/svg";
  function node(tag, attrs, parent, text) {
    const item = document.createElementNS(ns, tag);
    for (const [key,value] of Object.entries(attrs)) item.setAttribute(key,String(value));
    if (text !== undefined) item.textContent = text;
    parent.append(item); return item;
  }
  function make(part, draft) {
    const [xLen,yLen,zLen] = draft.extents;
    const divider = [1,2,5,10,20,50,100].find(value => Math.max(xLen,yLen,zLen)/value <= 80);
    if (!divider) throw new Error("模型尺寸超出图幅范围");
    const scale = 1/divider;
    const pathScale = scale * Math.max(1,xLen,yLen,zLen)/140;
    const sizes = draft.extents.map(value => value.toFixed(2));
    const sheet=document.createElementNS(ns,"svg");
    sheet.setAttribute("viewBox","0 0 420 297");
    sheet.setAttribute("width","420mm"); sheet.setAttribute("height","297mm");
    sheet.setAttribute("role","img");
    sheet.setAttribute("aria-label", `${part.name} A3 第一角投影工程图草稿，模型包络 ${sizes.join(" × ")} mm`);
    const pen=(x1,y1,x2,y2,width=.28)=>node("line",{x1,y1,x2,y2,stroke:"#162126","stroke-width":width},sheet);
    const box=(x,y,width,height,fill="none")=>node("rect",{x,y,width,height,fill,stroke:"#162126","stroke-width":.45},sheet);
    const text=(x,y,value,size=3.5,extra={})=>node("text",{x,y,fill:"#162126","font-size":size,...extra},sheet,value);
    const middle=(x,y,value,size=3.5,extra={})=>text(x,y,value,size,{"text-anchor":"middle",...extra});
    box(0,0,420,297,"white"); box(20,10,390,277);
    middle(215,22,"三视图工程图草稿",5,{"font-weight":700});
    const right={x:60,y:128}, front={x:184,y:128}, top={x:184,y:247};
    [[right,2,"右视图",yLen],[front,0,"主视图",xLen],[top,1,"俯视图",xLen]].forEach(([view,index,label,width])=>{
      node("path",{d:draft.paths[index],transform:`translate(${view.x} ${view.y}) scale(${pathScale}) translate(-12 -152)`,fill:"none",stroke:"#162126","stroke-width":0.38/pathScale,"stroke-linejoin":"round"},sheet);
      middle(view.x+width*scale/2,view.y+17,label,4);
    });
    function arrow(x,y,ux,uy) {
      const bx=x+ux*2.2, by=y+uy*2.2;
      node("path",{d:`M${x},${y}L${bx+uy*.45},${by-ux*.45}L${bx-uy*.45},${by+ux*.45}Z`,fill:"#162126"},sheet);
    }
    function horizontal(view,width,anchors,value) {
      const ax=view.x, bx=ax+width*scale, y=view.y+9;
      pen(ax,view.y-anchors[0]*scale+.6,ax,y+1.3);
      pen(bx,view.y-anchors[1]*scale+.6,bx,y+1.3);
      const short=bx-ax<11;
      pen(ax-(short?3:0),y,bx+(short?3:0),y);
      arrow(ax,y,short?-1:1,0); arrow(bx,y,short?1:-1,0);
      middle((ax+bx)/2,y-1.1,value);
    }
    function vertical(view,height,anchors,value) {
      const bottom=view.y, topY=bottom-height*scale, x=view.x-11;
      pen(view.x+anchors[0]*scale-.6,bottom,x-1.4,bottom);
      pen(view.x+anchors[1]*scale-.6,topY,x-1.4,topY);
      const short=bottom-topY<11;
      pen(x,topY-(short?3:0),x,bottom+(short?3:0));
      arrow(x,topY,0,short?-1:1); arrow(x,bottom,0,short?1:-1);
      const mid=(bottom+topY)/2;
      middle(x-1,mid,value,3.5,{transform:`rotate(-90 ${x-1} ${mid})`});
    }
    if (xLen > 0) horizontal(front,xLen,draft.anchors[0],sizes[0]);
    if (zLen > 0) vertical(front,zLen,draft.anchors[1],sizes[2]);
    if (yLen > 0) vertical(top,yLen,draft.anchors[2],sizes[1]);
    text(28,245,"制图说明",4,{"font-weight":700});
    text(28,255,"1. 尺寸为装配模型网格沿坐标轴的包络，单位 mm。",3.1);
    text(28,263,"2. 轮廓为网格投影，视图方向需结合装配基准复核。",3.1);
    text(28,271,"3. 草稿待复核，孔径、公差、材料和工艺待确认。",3.1);
    const left=283; box(left,231,127,56);
    for (const y of [244,257,272]) pen(left,y,410,y);
    pen(333,257,333,272); pen(372,257,372,272);
    text(288,240,"零件名称",3.3);
    const name=[...part.name];
    text(288,253,name.length>34 ? name.slice(0,33).join("")+"…" : part.name,4.6,{"font-weight":700});
    text(288,267,"图幅 A3 · 第 1 / 1 张",3.3);
    text(337,267,`比例 1:${divider}`,3.3); text(375,267,"单位 mm",3.3);
    text(288,281,"第一角投影 · 网格草稿 · 待人工复核",3.5);
    return sheet;
  }
  window.PartDrawingSheet = { make };
})();
