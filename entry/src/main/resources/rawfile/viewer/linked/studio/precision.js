// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const {el,field,sheet,button,row,bar,closeAll}=KantuUI;
  const D=()=>window.KantuDrawing;
  const number=s=>{ if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(String(s).trim()))throw Error("请输入完整数字");
    const v=Number(s);if(!Number.isFinite(v)||Math.abs(v)>1e12)throw Error("数值超出范围");return v; };
  const rad=x=>number(x)*Math.PI/180;
  function coordinates(text,basis=[0,0,0]) {
    const [x,y,angle]=basis,theta=rad(angle),cos=Math.cos(theta),sin=Math.sin(theta);
    const values=[];const tokens=text.trim().replaceAll("，",",").replaceAll("＜","<").split(/[\s；;]+/).filter(Boolean);
    if(tokens.length>20000)throw Error("请分段导入坐标");
    for(let token of tokens){
      const relative=token.startsWith("@");if(relative)token=token.slice(1);
      const polar=token.includes("<"),args=token.split(polar?"<":",").map(number);
      if(args.length!==2)throw Error("每个点使用 x,y 或 距离<角度");
      let [p,q]=args;if(polar){q=rad(q);[p,q]=[p*Math.cos(q),p*Math.sin(q)];}
      const [u,v]=relative&&values.length?values.at(-1):[number(x),number(y)];
      const point=[u+p*cos-q*sin,v+p*sin+q*cos];
      if(!point.every(t=>Number.isFinite(t)&&Math.abs(t)<=1e12))throw Error("坐标超出可用范围");values.push(point);
    }return values;
  }
  function command(line,basis=[0,0,0]) {
    const parts=line.trim().split(/\s+/);const opcode=parts.shift().toLowerCase();
    const keys={l:"line",line:"line",直线:"line",pl:"polyline",pline:"polyline",多段线:"polyline",pol:"polygon",polygon:"polygon",正多边形:"polygon",el:"ellipse",ellipse:"ellipse",椭圆:"ellipse",c:"circle",circle:"circle",圆:"circle",p:"point",point:"point",点:"point"};
    const op=Object.hasOwn(keys,opcode)?keys[opcode]:null;if(!op)throw Error("请选择支持的命令");
    if(["point","line","polyline"].includes(op)){
      const closed=op==="polyline"&&["闭合","c"].includes(parts.at(-1)?.toLowerCase());if(closed)parts.pop();
      const pts=coordinates(parts.join(" "),basis);if(!pts.length||op!=="point"&&pts.length<(closed?3:2))throw Error("坐标点数不足");
      if(op==="point")return pts.map(p=>({type:"point",points:[p]}));
      if(pts.some((p,i)=>i>0&&p[0]===pts[i-1][0]&&p[1]===pts[i-1][1]))throw Error("相邻坐标点重合");
      if(op==="line")return pts.slice(1).map((end,i)=>({type:"line",points:[pts[i],end]}));
      return [{type:"polyline",points:pts,closed}];
    }
    const center=coordinates(parts.shift()||"",basis)[0], radius=number(parts.shift());
    if(!(radius>0)||!center)throw Error("请指定圆心和正半径");
    if(op==="circle"){if(parts.length)throw Error("圆只需要中心和半径");return [{type:"circle",points:[center],r:radius}];}
    const amount=number(parts.shift()), angle=rad(parts.shift()||0)+rad(basis[2]);if(parts.length)throw Error("存在多余参数");
    const onCircle=a=>[center[0]+Math.cos(a)*radius,center[1]+Math.sin(a)*radius];
    if(op==="ellipse"){if(amount<=0||amount>radius)throw Error("短半轴需大于零且不大于长半轴");
      return [{type:"ellipse",points:[center,onCircle(angle)],ratio:amount/radius,start:0,end:2*Math.PI}];}
    if(!Number.isInteger(amount)||amount<3||amount>512)throw Error("多边形边数为 3 至 512 的整数");
    return [{type:"polyline",closed:true,points:Array.from({length:amount},(_,i)=>onCircle(angle+i*2*Math.PI/amount))}];
  }
  function open(){
    const {body}=sheet("坐标与精确绘图"),d=D();
    const type=el("select");type.setAttribute("aria-label","示例命令");
    const list=[["选择命令示例",""],["直线 · 相对与极坐标","L 0,0 @30,0 @20<90"],["闭合多段线","PL 0,0 40,0 40,20 0,20 C"],["正多边形 · 圆心、外接半径、边数、角度","POL 0,0 20 6 0"],["椭圆 · 中心、长短半轴、角度","EL 0,0 30 10 15"],["圆 · 圆心和半径","C 0,0 10"],["批量布点","P 10,20 30,40 50,60"]];
    for(const [label,cmd] of list){const opt=el("option",label);opt.value=cmd;type.append(opt);}body.append(type);
    const input=field(body,"指令，换行可一次绘制多组","","textarea");input.rows=4;input.placeholder="L 0,0 @30,0 @20<90";
    const details=el("details");details.append(el("summary","自定义坐标系（默认世界坐标）"));body.append(details);
    const ox=field(details,"原点 X",0,"number"),oy=field(details,"原点 Y",0,"number"),angle=field(details,"逆时针角度（度）",0,"number");
    const basis=()=>[ox,oy,angle].map(n=>number(n.value));
    const result=el("div");
    const clear=()=>result.replaceChildren();for(const n of [input,ox,oy,angle])n.oninput=clear;
    type.onchange=()=>{if(type.value)input.value=type.value;clear();};
    function preview(){
      const all=input.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).flatMap(line=>command(line,basis()));
      if(!all.length||all.length>20000)throw Error("请输入 1 至 20,000 个图元");
      clear();result.append(el("strong",`即将绘制 ${all.length} 个图元`));
      for(const e of all.slice(0,8))result.append(el("p",e.points.slice(0,10).map(p=>p.map(x=>Number(x.toFixed(5))).join(", ")).join(" → ")));
      result.append(button("绘制并定位",()=>{const ids=d.addEntities(all);closeAll();d.focus(ids);},true));
    }
    async function exportXY(){
      const [x,y,a]=basis(),c=Math.cos(rad(a)),s=Math.sin(rad(a));const rows=[["图元","图层","序号","世界 X","世界 Y","局部 X","局部 Y"]];
      const selected=d.getSelection();if(!selected.length)throw Error("请先框选要提取坐标的图元");
      const visible=new Set(d.getVisibleLayers());
      for(const e of selected)if(visible.has(e.layer))for(const [i,p] of e.points.entries()){
        const u=p[0]-x,v=p[1]-y;rows.push([e.id,e.layer,i+1,p[0],p[1],u*c+v*s,v*c-u*s]);
      }
      if(rows.length===1)throw Error("未选中可见图元");
      await KantuFiles.save("选区坐标.xlsx",KantuData.workbook(rows));
    }
    body.append(el("p","坐标单位沿用原图。@ 表示相对上一个点，距离<角度为极坐标。导出时圆取圆心，弧和椭圆取定义点。"),bar(button("预览坐标",preview,true),button("导出选区坐标",exportXY)),result);
  }
  window.KantuPrecision={coordinates,command,open};KantuStudio.register("precision","坐标与精确绘图","相对与极坐标、正多边形、椭圆、选区坐标表",open);
})();
