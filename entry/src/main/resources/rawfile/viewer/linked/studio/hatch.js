// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only HATCH overlay and measurements. The original DXF owns the paths.
(function (global) {
  "use strict";
  const ruleNames=["奇偶交替","仅最外层","忽略内部环"];
  function measure(hatch, options={}) {
    if (!hatch?.valid) return null;
    const ratio=options.ratio ?? 1, unit=options.unit || "图纸单位";
    if (!Number.isFinite(ratio) || ratio<=0) throw new Error("测量比例必须是正数。");
    const area=hatch.area*ratio*ratio, outerPerimeter=hatch.outerPerimeter*ratio, innerPerimeter=hatch.innerPerimeter*ratio;
    if (!Number.isFinite(area+outerPerimeter+innerPerimeter)) throw new Error("换算结果超出可显示范围，请核对比例。");
    return {area,outerPerimeter,innerPerimeter,perimeter:outerPerimeter+innerPerimeter,ratio,unit,areaUnit:unit+"²",
      holes:hatch.holes,regions:hatch.regions,approximate:hatch.approximate,numericalLength:hatch.numericalLength};
  }
  function bounds(doc,layout="Model",shown) {
    const visible=shown || (name=>doc.layers?.find(l=>l.name===name)?.visible!==false);
    return (doc.hatches || []).filter(h=>h.valid && !h.hidden && h.layout===layout && visible(h.layer));
  }
  function outline(ctx,hatch,project,ink,preview) {
    ctx.beginPath();
    for (const ring of hatch.loops) {
      if (!ring.active) continue;
      for (let i=0;i<ring.points.length;i++) {
        const p=project(ring.points[i]);
        if (i) ctx.lineTo(p[0],p[1]); else ctx.moveTo(p[0],p[1]);
      }
      ctx.closePath();
    }
    ctx.globalAlpha=preview ? .27 : .17; ctx.fillStyle=ink; ctx.fill("evenodd");
    ctx.globalAlpha=preview?1:.75; ctx.strokeStyle=ink; ctx.lineWidth=preview?1.6:1; ctx.stroke();
  }
  function paint(ctx,doc,layout,screen,shown,accent="#2054ed",view) {
    if (!doc.hatches?.length) return;
    ctx.save();
    try {
      for (const hatch of bounds(doc,layout,shown)) {
        const [x0,y0,x1,y1]=hatch.box;
        if (view && (x1<view[0] || x0>view[2] || y1<view[1] || y0>view[3])) continue;
        const color=hatch.color || doc.layers?.find(l=>l.name===hatch.layer)?.color;
        outline(ctx,hatch,screen,!color || /^#(?:fff(?:fff)?|000(?:000)?)$/i.test(color) ? accent : color,false);
      }
    } finally { ctx.restore(); }
  }
  function frame(hatch,width,height) {
    const [x0,y0,x1,y1]=hatch.box;
    return {layout:hatch.layout,center:[(x0+x1)/2,(y0+y1)/2],scale:.78*Math.min(width/(x1-x0),height/(y1-y0))};
  }
  const ui=global.KantuUI;
  function preview(body,hatch) {
    const canvas=ui.el("canvas","","kh-preview");
    canvas.setAttribute("role","img"); canvas.setAttribute("aria-label","填充轮廓及孔洞预览");
    Object.assign(canvas.style,{width:"100%",height:"164px",display:"block",background:"var(--bg)",borderRadius:"12px"});
    body.append(canvas);
    const width=canvas.clientWidth || 280,height=164,dpr=Math.min(global.devicePixelRatio || 1,2);
    canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
    const ctx=canvas.getContext("2d"), {center,scale}=frame(hatch,width,height);
    ctx.scale(dpr,dpr);
    const project=p=>[(p[0]-center[0])*scale+width/2,(center[1]-p[1])*scale+height/2];
    outline(ctx,hatch,project,getComputedStyle(canvas).getPropertyValue("--accent").trim() || "#2054ed",true);
  }
  function open() {
    const drawing=global.KantuDrawing, doc=drawing?.getDocument();
    if (!doc) throw new Error("请先打开二维图纸。");
    const {body}=ui.sheet("填充面积与孔洞"), all=doc.hatches || [];
    if (!all.length) {
      body.append(ui.el("p","图纸里没有 HATCH 填充记录。普通闭合线可使用绘图测量中的面积工具。")); return;
    }
    const options=drawing.measurementOptions(), digits=options.precision, unit=options.unit || "图纸单位";
    const layout=drawing.getView()?.layout || "Model", layouts=[...new Set(all.map(h=>h.layout))];
    const select=ui.el("select"), label=ui.el("label","图纸空间");
    for (const name of layouts) {
      const opt=ui.el("option",name==="Model"?"模型空间":name); opt.value=name; select.append(opt);
    }
    if (layouts.includes(layout)) select.value=layout;
    label.append(select); body.append(label);
    const note=ui.el("p"), list=ui.el("div","","kh-list");
    const caption=`每图纸单位对应 ${options.ratio} ${unit}，面积按比例的平方换算。`;
    body.append(note,ui.el("p",caption+"各填充单独列示，不累加可能重叠的区域。"),list,
      ui.el("p","按导入时的边界计量。编辑关联线或块后请核对原图。保留填充请用 DXF 原格式另存，兼容副本可能改用轮廓或独立填充。"));
    const fmt=(n,approx)=> (approx?"≈ ":"")+n.toFixed(digits);
    const area=m=>fmt(m.area,m.approximate)+" "+m.areaUnit;
    const perim=(m,v)=>fmt(v,m.approximate||m.numericalLength)+" "+m.unit;
    const hidden=h=>h.hidden || doc.layers?.find(l=>l.name===h.layer)?.visible===false;
    function detail(h,title) {
      const pane=ui.sheet(title), m=measure(h,options);
      if (!m) { pane.body.append(ui.el("p","未计量。"+h.reason+"。原始记录仍保留。")); return; }
      preview(pane.body,h);
      const table=ui.el("table","","kh-values");
      for (const [k,v] of [["净面积",area(m)],["外周长",perim(m,m.outerPerimeter)],["内周长",perim(m,m.innerPerimeter)],
          ["总周长",perim(m,m.perimeter)],["区域与孔洞",`${m.regions} 个区域，${m.holes} 个孔洞`],["填充规则",ruleNames[h.style]]]) {
        const row=ui.el("tr"); row.append(ui.el("th",k),ui.el("td",v)); table.append(row);
      }
      pane.body.append(table,ui.el("p",caption));
      if (m.approximate) pane.body.append(ui.el("p","样条采用采样近似，净面积和周长均为估算值。"));
      else if (m.numericalLength) pane.body.append(ui.el("p","椭圆弧的周长采用数值积分近似。"));
      if (hidden(h)) pane.body.append(ui.el("p","图元或所属图层已隐藏。"));
      else pane.body.append(ui.button("定位到图纸",()=>{
        const canvas=document.querySelector('[data-kantu-surface="drawing"] canvas');
        const view=frame(h,canvas?.clientWidth || 300,canvas?.clientHeight || 420);
        ui.closeAll(); drawing.setView(view);
      },true));
    }
    function refresh() {
      const items=all.filter(h=>h.layout===select.value), ok=items.filter(h=>h.valid).length;
      note.textContent=`可计量 ${ok} 个，未计量 ${items.length-ok} 个。`;
      list.replaceChildren();
      let index=0;
      function page() {
        const end=Math.min(index+40,items.length);
        for (;index<end;index++) {
          const h=items[index],m=measure(h,options);
          const title=`填充 ${index+1} · ${h.layer}`+(h.pattern?" · "+h.pattern:"");
          const text=m?`净面积 ${area(m)}，${m.holes} 个孔洞，外周长 ${perim(m,m.outerPerimeter)}，内周长 ${perim(m,m.innerPerimeter)}`
            : "未计量 · "+h.reason;
          list.append(ui.row(title,text+(hidden(h)?" · 已隐藏":""),()=>detail(h,title)));
        }
        if (index<items.length) {
          const next=ui.button("显示更多填充",()=>{next.remove();page();}); list.append(next);
        }
      }
      page();
    }
    select.onchange=refresh; refresh();
  }
  global.KantuHatch=Object.freeze({measure,bounds,paint,open});
  global.KantuStudio?.register("hatch-area","填充面积与孔洞","按填充规则扣除孔洞，核对净面积与内外周长",open,"more");
})(window);
