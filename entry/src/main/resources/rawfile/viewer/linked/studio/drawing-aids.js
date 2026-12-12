// SPDX-License-Identifier: GPL-3.0-or-later
// Local drawing assistance. All stroke thresholds are CSS pixels, independent of drawing scale.
(function (global) {
  "use strict";
  const U=global.KantuUI, tau=2*Math.PI, sessions=new WeakMap();
  let active=null;
  const length=v=>Math.hypot(v[0],v[1]);
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const distance=(a,b)=>length(sub(a,b));
  const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const valid=p=>Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  function check(ok,msg) {if(!ok) throw Error(msg);}
  function samples(points) {
    const lengths=[0];
    for(let i=1;i<points.length;i++) lengths.push(lengths.at(-1)+distance(points[i-1],points[i]));
    const total=lengths.at(-1);
    check(total>=22,"笔画过短，请画长一些");
    const path=[];let edge=1;
    for(let i=0;i<=80;i++) {
      const target=total*i/80;
      while(edge<lengths.length-1 && lengths[edge]<target)edge++;
      const fraction=(target-lengths[edge-1])/(lengths[edge]-lengths[edge-1]||1);
      const [x,y]=points[edge-1],delta=sub(points[edge],points[edge-1]);
      path.push([x+fraction*delta[0],y+fraction*delta[1]]);
    }
    return {path,total};
  }
  function fitCircle(p,total) {
    const mean=[0,0];
    for(const q of p) {mean[0]+=q[0]/p.length;mean[1]+=q[1]/p.length;}
    let xx=0,yy=0,xy=0,xr=0,yr=0;
    for(const q of p) {
      const [x,y]=sub(q,mean),r2=(x*x+y*y)/2;
      xx+=x*x;yy+=y*y;xy+=x*y;xr+=x*r2;yr+=y*r2;
    }
    const determinant=xx*yy-xy*xy;
    if(determinant<=1e-6)return null;
    const center=[mean[0]+(xr*yy-yr*xy)/determinant,mean[1]+(yr*xx-xr*xy)/determinant];
    const radii=p.map(q=>distance(q,center)),r=radii.reduce((a,b)=>a+b,0)/p.length;
    if(r<10 || Math.abs(total/(tau*r)-1)>.14)return null;
    const deviations=radii.map(n=>Math.abs(n/r-1));
    if(Math.max(...deviations)>.16 || deviations.reduce((s,d)=>s+d*d,0)/p.length>.0045)return null;
    let turn=0;
    for(let i=1;i<p.length;i++) {
      const a=sub(p[i-1],center),b=sub(p[i],center);
      turn+=Math.atan2(cross(a,b),dot(a,b));
    }
    return Math.abs(turn)>=tau*.89 ? {type:"circle",points:[center],r} : null;
  }
  function fitRectangle(path,total) {
    // Fit the smallest rotated enclosing rectangle, then require contact with all four edges.
    let best=null;
    for(let n=0;n<90;n++) {
      const theta=n*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
      const local=path.map(([x,y])=>[x*c+y*s,y*c-x*s]);
      const x=local.map(q=>q[0]),y=local.map(q=>q[1]);
      const x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y);
      const area=(x1-x0)*(y1-y0);
      if(!best||area<best.area)best={area,x0,x1,y0,y1,local,c,s};
    }
    const {x0,x1,y0,y1,local,c,s}=best,w=x1-x0,h=y1-y0;
    if(Math.min(w,h)<15 || Math.abs(total/(2*(w+h))-1)>.15)return null;
    const tolerance=Math.max(2.5,.085*Math.min(w,h)), coverage=[0,0,0,0];
    let error=0;
    for(const [x,y] of local) {
      const gaps=[x-x0,x1-x,y-y0,y1-y],d=Math.min(...gaps);
      if(d>1.75*tolerance)return null;
      error+=d*d;coverage[gaps.indexOf(d)]++;
    }
    if(coverage.some(n=>n<2)||Math.sqrt(error/path.length)>tolerance)return null;
    const corners=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
    if(corners.some(q=>!local.some(p=>distance(p,q)<=Math.max(total/70,tolerance*1.75))))return null;
    return {type:"polyline",closed:true,points:corners.map(([x,y])=>[x*c-y*s,x*s+y*c])};
  }
  function recognize(points) {
    check(Array.isArray(points) && points.length>=2 && points.length<=8192 && points.every(valid),"笔画无效，请重新绘制");
    const {path,total}=samples(points),a=path[0],b=path.at(-1),v=sub(b,a),chord=length(v);
    if(chord>=total*.92) {
      const errors=path.map(p=>Math.abs(cross(sub(p,a),v))/chord);
      if(Math.max(...errors)<=Math.max(3.5,chord*.065) &&
          Math.sqrt(errors.reduce((s,n)=>s+n*n,0)/path.length)<=Math.max(2,chord*.033)) return {type:"line",points:[a,b]};
    }
    const box=Math.max(...path.map(p=>distance(a,p)));
    check(chord<Math.max(9,box*.18),"未形成直线或闭合图形，请重画");
    const shape=fitCircle(path,total)||fitRectangle(path,total);
    check(shape,"未识别出矩形或圆，请重画");return shape;
  }
  function offsetDistance(e,p) {
    if(e.type==="arc"||e.type==="circle")return Math.abs(distance(p,e.points[0])-e.r);
    check(["line","polyline"].includes(e.type)&&!e.spline&&!e.bulges?.some(Boolean),"通过点偏移支持直线、直边多段线、圆和圆弧");
    const path=e.points, n=path.length-(e.closed?0:1);
    let closest=Infinity, distanceToLine;
    for(let i=0;i<n;i++) {
      const a=path[i],v=sub(path[(i+1)%path.length],a),q=sub(p,a),len=dot(v,v);
      if(!len)continue;
      const t=clamp(dot(q,v)/len,0,1),gap=Math.hypot(q[0]-v[0]*t,q[1]-v[1]*t);
      if(gap<closest) {closest=gap;distanceToLine=Math.abs(cross(q,v))/Math.sqrt(len);}
    }
    return distanceToLine;
  }
  function renameLayer(doc,oldName,newName) {
    const name=String(newName??"").trim(), layer=doc.layers.find(l=>l.name===oldName);
    check(layer && oldName!=="0" && !/^KT-DIM-/i.test(oldName),"默认层或尺寸专用层不能改名");
    check(!layer.locked,"请先解锁图层");
    check(name.length && name.length<=255 && !/[<>/\\":;?*|=,`\x00-\x1f]/.test(name) && !/^KT-DIM-/i.test(name),"请输入有效的 DXF 图层名称");
    check(name!==oldName && !doc.layers.some(l=>l.name!==oldName && l.name.toUpperCase()===name.toUpperCase()),"新名称与现有图层重复");
    const next={...doc,layers:doc.layers.map(l=>l!==layer?l:{...l,name,originalName:l.originalName||oldName})};
    for(const key of ["entities","inserts","hatches","embedded","proxies","xrefs","viewports"]) {
      if(Array.isArray(doc[key]))next[key]=doc[key].map(e=>e.layer===oldName?{...e,layer:name}:e);
    }
    return next;
  }
  function filterLayer(doc,{layer,layout="Model",text="",color=""},visible) {
    const item=doc.layers.find(l=>l.name===layer);
    if(!item || item.frozen || (visible?!visible(layer):item.visible===false))return [];
    const needle=text.trim().toLocaleLowerCase(),ink=color.toLowerCase();
    return doc.entities.filter(e=>e.layer===layer && (e.layout||"Model")===layout && !e.hidden && e.visible!==false &&
      (!needle || e.type==="text" && String(e.text||"").toLocaleLowerCase().includes(needle)) &&
      (!ink || String(e.color||item.color||"").toLowerCase()===ink));
  }

  // A DXF serializer may renumber the source entities. Rebind only unique geometric matches.
  function renamedDocument(doc,from,to) {
    const simple=renameLayer(doc,from,to), name=to.trim();
    const next={...doc,...(global.KantuDxf?.renameLayer?.(doc,from,name) || simple)};
    next.layers=next.layers.map(l=>{
      const old=doc.layers.find(x=>x.name===(l.name===name?from:l.name));
      return {...l,...(old?.originalName||l.name===name?{originalName:old?.originalName||from}:{}),
        ...(old?.userCreated?{userCreated:true}:{})};
    });
    const m=global.KantuMeasurements;
    if(!m || !doc.entities.some(e=>e.kantuDim)) return next;
    const updated=new Map(), matches=new Map();
    for(const e of doc.entities) if(e.layer===from) updated.set(m.geometryKey(e),m.geometryKey({...e,layer:name}));
    for(const e of next.entities) if(e.layer===name) {
      const k=m.geometryKey(e);matches.set(k,matches.has(k)?null:e.id);
    }
    return {...next,entities:next.entities.map(e=>{
      if(!e.kantuDim)return e;
      try {
        const link=JSON.parse(e.kantuDim);let changed=false;
        for(const ref of link.refs) {
          const k=updated.get(ref.key), id=matches.get(k);
          if(id) {ref.key=k;ref.id=id;changed=true;}
        }
        if(changed)return {...e,kantuDim:JSON.stringify(link).replace(/[^\x20-\x7e]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"))};
      } catch { /* Preserve unrecognized application data. */ }
      return e;
    })};
  }
  function option(box,name,caption,list,value) {
    const label=U.el("label",caption), select=U.el("select");select.name=name;
    for(const [v,t] of list) {const item=U.el("option",t);item.value=v;select.append(item);}
    select.value=value;label.append(select);box.append(label);return select;
  }
  function checkbox(box,text,checked) {
    const label=U.el("label","","kda-check"),input=U.el("input");input.type="checkbox";input.checked=checked;
    label.append(input,U.el("span",text));box.append(label);return input;
  }
  function stateFor(root) {
    if(sessions.has(root))return sessions.get(root);
    const state={history:[],initialized:false,options:{lens:true,size:"medium",position:"follow",sun:false,repeat:false}};
    try {
      const prefs=JSON.parse(global.localStorage.getItem("kantu.drawing.aids.v1"));
      if(prefs) {
        for(const k of ["lens","sun","repeat"])if(typeof prefs[k]==="boolean")state.options[k]=prefs[k];
        if(["small","medium","large"].includes(prefs.size))state.options.size=prefs.size;
        if(["left","right","follow"].includes(prefs.position))state.options.position=prefs.position;
      }
    } catch { /* Browser storage may be unavailable for local views. */ }
    sessions.set(root,state);return state;
  }
  function connect(host) {
    const {root,canvas,getView,getDocument,world,screen,setView,notify,shown,editable}=host;
    const state=stateFor(root),board=canvas.parentElement;
    const lens=U.el("canvas","","kda-lens"), stroke=U.el("canvas","","kda-stroke");
    const tools=U.el("div","","kda-toolbar"), hint=U.el("span");
    const done=U.button("完成",()=>cancel());
    done.dataset.aid="done"; tools.append(hint,done);
    board.append(tools);stroke.hidden=lens.hidden=tools.hidden=true;
    let pen=null,mode=null,repeat=false,origin=null,amount=null,targetLayer="source",savingView=false;
    let magnifyTimer, lastPoint, wheelTime=-Infinity;
    const changed=(a,b)=>a.layout!==b.layout || Math.abs(a.scale/b.scale-1)>1e-8 || distance(a.center,b.center)*b.scale>.25;
    function remember(view=getView()) {
      if(savingView||!view)return;
      if(!state.initialized){state.initialized=true;return;}
      if(!state.history.length || changed(state.history.at(-1),view))state.history.push(view);
      if(state.history.length>32)state.history.shift();
    }
    function previous() {
      const now=getView();savingView=true;
      try {
        while(state.history.length) {
          const v=state.history.pop();
          if(changed(v,now) && setView(v))return true;
        }
      } finally { savingView=false; }
      throw Error("没有更早的视图");
    }
    function wheel() {
      const time=performance.now();if(time-wheelTime>280)remember();wheelTime=time;
    }
    canvas.addEventListener("wheel",wheel,{capture:true,passive:true});
    function setDisplay() {
      root.classList.toggle("kda-sun",!!state.options.sun);
      root.classList.toggle("kda-repeat",!!state.options.repeat);host.render();
    }
    setDisplay();
    function hideLens() { clearTimeout(magnifyTimer);lens.hidden=true;lens.remove(); }
    function magnify() {
      if(!lastPoint || !state.options.lens || !canvas.isConnected)return;
      const w=canvas.clientWidth,h=canvas.clientHeight, dpr=canvas.width/w;
      const [x,y]=lastPoint, size=Math.min(({small:90,medium:132,large:178})[state.options.size],w-26,h-26);
      if(size<40)return;
      const r=size/2, pos=state.options.position;
      let left=pos==="left"?10:pos==="right"?w-size-10:x-r;
      let top=pos==="follow"?(y>size+52?y-size-40:y+40):10;
      left=clamp(left,8,w-size-8);top=clamp(top,8,h-size-8);
      Object.assign(lens.style,{left:left+"px",top:top+"px",width:size+"px",height:size+"px",background:getComputedStyle(board).backgroundColor});
      if(!lens.isConnected)board.append(lens);
      lens.width=lens.height=Math.round(size*dpr); lens.hidden=false;
      const ctx=lens.getContext("2d"),factor=2.5;ctx.scale(dpr,dpr);
      ctx.drawImage(canvas,(x-r/factor)*dpr,(y-r/factor)*dpr,size*dpr/factor,size*dpr/factor,0,0,size,size);
      ctx.lineWidth=1.4;ctx.strokeStyle="#e03f22";ctx.beginPath();
      ctx.moveTo(r-17,r);ctx.lineTo(r+17,r);ctx.moveTo(r,r-17);ctx.lineTo(r,r+17);ctx.stroke();
    }
    function preview(failed=false) {
      if(!pen?.points.length)return;
      if(!stroke.isConnected)board.append(stroke);
      stroke.hidden=false;stroke.width=canvas.width;stroke.height=canvas.height;
      const ctx=stroke.getContext("2d");ctx.scale(canvas.width/canvas.clientWidth,canvas.height/canvas.clientHeight);
      ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=2.4;ctx.strokeStyle=failed?"#db571c":state.options.sun?"#000":"#3973ff";
      const [a,b]=[pen.points[0],pen.points.at(-1)];
      if(mode==="window") {
        ctx.fillStyle="rgba(58,105,238,.17)";ctx.fillRect(...a,b[0]-a[0],b[1]-a[1]);
        ctx.setLineDash([5,4]);ctx.strokeRect(...a,b[0]-a[0],b[1]-a[1]);
      } else if(mode==="pen") {ctx.beginPath();for(const p of pen.points)ctx.lineTo(...p);ctx.stroke();}
      else if(origin) {
        ctx.setLineDash([6,4]);ctx.beginPath();
        for(const p of global.KantuDxf.sample(origin))ctx.lineTo(...screen(p));ctx.stroke();
      }
    }
    function abortStroke() {
      hideLens();pen=null;lastPoint=null;stroke.hidden=true;stroke.remove();
    }
    function cancel() {
      if(!mode)return false;
      abortStroke();mode=null;origin=null;tools.hidden=true;root.removeAttribute("data-kda-mode");return true;
    }
    function start(kind,info,continuous=false) {
      cancel();host.reset();mode=kind;repeat=continuous;hint.textContent=info;
      root.dataset.kdaMode=kind;tools.hidden=false;U.closeAll();
    }
    function begin(p) {
      hideLens();lastPoint=p;stroke.hidden=true;stroke.remove();
      pen={points:[p],before:getView()};
      if(state.options.lens && mode!=="window" && mode!=="pen")magnifyTimer=setTimeout(magnify,510);
    }
    function drag(p) {
      lastPoint=p;
      if(!lens.hidden)magnify();
      if(!pen)return false;
      if(!mode) {
        if(!pen.moved && distance(p,pen.points[0])>5) {remember(pen.before);pen.moved=true;}
        return false;
      }
      if(pen.points.length<8191 && distance(p,pen.points.at(-1))>=1)pen.points.push(p);
      preview();return true;
    }
    function finish(p) {
      hideLens();lastPoint=null;
      if(!mode || !pen){pen=null;return false;}
      const trace=pen.points;trace.push(p);
      try {
        if(mode==="window") {
          const [x,y]=trace[0],w=Math.abs(p[0]-x),h=Math.abs(p[1]-y);
          check(w>=12&&h>=12,"请拖出更大的放大窗口");
          const scale=getView().scale*.92*Math.min(canvas.clientWidth/w,canvas.clientHeight/h);
          setView({center:world([(p[0]+x)/2,(p[1]+y)/2]),scale});
        } else if(mode==="pen") {
          const e=recognize(trace);const {scale}=getView();
          e.points=e.points.map(world);if(e.r)e.r/=scale;
          if(!repeat) {
            if(e.type==="line") {
              e.points=e.points.map(host.snap);
              check(distance(...e.points)>1e-9,"捕捉后的两点重合，请重新绘制");
            } else if(e.type==="circle") e.points=[host.snap(e.points[0])];
            else {
              const shift=sub(host.snap(e.points[0]),e.points[0]);
              e.points=e.points.map(([x,y])=>[x+shift[0],y+shift[1]]);
            }
          }
          host.addEntities([e]);
          const result={line:"直线",polyline:"矩形",circle:"圆"}[e.type];
          if(repeat)hint.textContent=`已画${result} · 继续画或完成`;else notify("已识别为"+result);
        } else if(mode==="offset") {
          const point=world(p);
          if(!origin) {
            const e=host.pick(point);
            check(e && ["circle","arc","line","polyline"].includes(e.type) && !e.spline && !e.bulges?.some(Boolean),"请选择未锁定的直线、圆、圆弧或直边多段线");
            origin=e;hint.textContent=amount===null?"点选偏移后要通过的位置":"点选偏移方向";
            preview();pen=null;return true;
          }
          check(getDocument().entities.includes(origin) && editable(origin.layer),"来源已变化，取消后重试");
          const step=amount??offsetDistance(origin,point);check(step>1e-9 && Number.isFinite(step),"通过点位于原线上，请换一个点");
          const result=host.offset(origin,step,point);
          for(const key of ["id","blockId","block","measurementId","kantuDim"])delete result[key];
          if(targetLayer==="current")delete result.layer;host.addEntities([result]);
        }
        stroke.hidden=true;stroke.remove();pen=null;if(!repeat)cancel();
      } catch(error) {
        preview(true);pen=null;hint.textContent=error.message;
      }
      return true;
    }

    function preferences() {
      const {body}=U.sheet("放大镜与强光设置"), prefs=state.options;
      const lensOn=checkbox(body,"长按半秒显示局部放大镜",prefs.lens);
      const grid=U.el("div","","kda-grid");body.append(grid);
      const size=option(grid,"size","放大镜大小",[["small","小"],["medium","中"],["large","大"]],prefs.size);
      const position=option(grid,"position","放大镜位置",[["left","左侧"],["right","右侧"],["follow","随动"]],prefs.position);
      const sun=checkbox(body,"强光黑白模式",prefs.sun);
      const continuous=checkbox(body,"连续绘制常规图元",prefs.repeat);
      body.append(U.el("p","强光模式仅改变显示。连续绘图时，直线接上一个终点，点取消结束。"),
        U.button("应用设置",()=>{
          state.options={lens:lensOn.checked,size:size.value,position:position.value,sun:sun.checked,repeat:continuous.checked};
          try {global.localStorage.setItem("kantu.drawing.aids.v1",JSON.stringify(state.options));}
          catch {notify("设置仅在本次会话保留");}
          setDisplay();U.closeAll();
        },true));
    }
    function offsets() {
      const {body}=U.sheet("偏移方式");
      const layer=option(body,"layer","偏移结果图层",[["source","沿用原对象图层"],["current","当前绘图层"]],"source");
      const dist=U.field(body,"偏移距离（图纸单位）",5,"number");dist.step="any";dist.min="0";
      const apply=step=>{
        if(step!==null)check(Number.isFinite(step)&&step>0,"偏移距离须大于零");
        start("offset","先点选要偏移的对象");amount=step;targetLayer=layer.value;
      };
      body.append(U.bar(U.button("定距偏移",()=>apply(dist.valueAsNumber),true),U.button("通过点偏移",()=>apply(null))),
        U.el("p","支持直线、直边多段线、圆和圆弧。通过点模式按第二次点选的位置计算实际距离。"));
    }
    function layerPanel() {
      const doc=getDocument(), {body}=U.sheet("图层整理"),current=host.current();
      let matches=[];
      const validate=()=>check(active?.root===root && doc===getDocument(),"图纸已更换，请重新打开图层整理");
      const layer=option(body,"layer","选择图层",doc.layers.map(l=>[l.name,l.name]),current);
      const name=U.field(body,"新图层名",layer.value);name.maxLength=255;
      const rename=U.button("修改图层名称",()=>{
        validate();const old=layer.value, next=renamedDocument(doc,old,name.value);
        host.changeLayers(next,old,name.value.trim());U.closeAll();notify("图层已改名，可撤销");
      });
      const lock=U.button("锁定图层",()=>{
        validate();const layers=doc.layers.map(l=>l.name===layer.value?{...l,locked:!l.locked}:l);
        host.changeLayers({...doc,layers});U.closeAll();notify("已更新图层锁定状态");
      });
      body.append(U.bar(rename,lock),U.el("strong","筛选当前布局内的图元"));
      const words=U.field(body,"文字包含（可选）",""), colors=option(body,"color","对象颜色",[["","全部颜色"]],"");
      const kind=option(body,"type","对象类型",[["","全部类型"],["line","直线"],["polyline","多段线"],["text","文字"],["circle","圆"],["arc","圆弧"],["ellipse","椭圆"],["point","点"]],"");
      const status=U.el("output","","kda-summary"), list=U.el("div","","kda-matches");
      status.setAttribute("role","status");
      const locate=items=>{validate();check(items.length,"没有可定位对象");U.closeAll();host.focus(items);};
      const select=U.button("定位筛选结果",()=>locate(matches),true);
      body.append(status,U.bar(select),list);
      function refresh() {
        const l=doc.layers.find(v=>v.name===layer.value);
        const options={layer:l.name,layout:getView().layout,text:words.value,color:colors.value};
        matches=filterLayer(doc,options,shown).filter(e=>!kind.value||e.type===kind.value);
        const m=global.KantuMeasurements, {ratio,precision}=host.measurementOptions();
        let total=0,approx=false;
        for(const e of matches) if(m) {
          try {const x=m.measures(e);total+=x.length;approx||=x.approximate;}catch{approx=true;}
        }
        select.disabled=!matches.length;
        status.textContent=shown(l.name)?`${matches.length} 个图元 · 总长 ${approx?"≈ ":""}${(total*ratio).toFixed(precision)} ${doc.unit||"单位"}${l.locked?" · 已锁定，仅定位":""}`:"此层隐藏或不在当前隔离范围内";
        list.replaceChildren();
        for(const e of matches.slice(0,60)) {
          const title=e.type==="text"?e.text:({line:"直线",circle:"圆",arc:"圆弧",ellipse:"椭圆",point:"点",polyline:"多段线"}[e.type]||"其他对象");
          list.append(U.row(title,`${e.layer} · ${e.color||l.color||"随层"}`,()=>locate([e])));
        }
        if(matches.length>60)list.append(U.el("p","仅列出前 60 项，定位使用全部匹配对象。"));
      }
      function change() {
        const item=doc.layers.find(l=>l.name===layer.value);
        name.value=item.name;lock.textContent=item.locked?"解锁图层":"锁定图层";
        rename.disabled=item.locked||item.name==="0"||/^KT-DIM-/i.test(item.name);
        const inks=new Set(doc.entities.filter(e=>e.layer===item.name && !e.hidden && e.visible!==false && (e.layout||"Model")===getView().layout).map(e=>e.color||item.color).filter(Boolean));
        colors.replaceChildren(new Option("全部颜色",""));
        for(const ink of inks)colors.append(new Option(ink,ink));
        refresh();
      }
      layer.onchange=change;words.oninput=colors.onchange=kind.onchange=refresh;change();
    }
    function menu() {
      const {body}=U.sheet("辅助绘图与图层");
      const options=state.options;
      body.append(U.row("放大镜与强光设置",`${options.lens?"长按 0.5 秒放大":"放大镜已关闭"} · ${options.sun?"强光黑白":"正常颜色"}`,preferences),
        U.el("strong","智能笔 · 一笔画直线、矩形或圆"),
        U.bar(U.button("单笔识别",()=>start("pen","画一笔，松手识别")),U.button("连续智能笔",()=>start("pen","连续画图，点完成结束",true),true)),
        U.bar(U.button("框选放大",()=>start("window","拖出要放大的矩形")),U.button("上一视图",()=>{previous();U.closeAll();})),
        U.row("定距与通过点偏移","按距离或指定通过点，选择输出图层",offsets),
        U.row("图层整理","改名、锁定、按文字颜色和类型筛选",layerPanel));
    }
    function dispose() {
      abortStroke();canvas.removeEventListener("wheel",wheel,true);
      lens.remove();stroke.remove();tools.remove();root.removeAttribute("data-kda-mode");
      if(active?.root===root)active=null;
    }
    active={root,menu,previous,begin,drag,finish,cancel,abortStroke,remember,dispose,
      get sun(){return state.options.sun;},get repeat(){return state.options.repeat;}};
    return active;
  }
  function menu() {check(active,"请先打开图纸");active.menu();}
  global.KantuDrawingAids=Object.freeze({connect,recognize,renameLayer:renamedDocument,filterLayer,offsetDistance,menu,previousView:()=>active?.previous()});
  global.KantuStudio?.register?.("drawing-aids","辅助绘图与图层","智能笔、放大镜、强光、框选放大、偏移与图层筛选",menu,"more");
})(window);
