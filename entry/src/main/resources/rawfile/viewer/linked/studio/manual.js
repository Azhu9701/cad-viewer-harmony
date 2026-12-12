// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const cssUrl=new URL("manual.css",document.currentScript.src).href;
  // Standalone viewer. Its source is also embedded in the offline document. Do not close
  // over the app, source file, account, file paths, native bridge or any private state.
  function display(root,data,host) {
    const make=(tag,text,cls)=>{
      const n=document.createElement(tag);if (text!=null) n.textContent=text;if (cls) n.className=cls;return n;
    };
    const el=(text,cls)=>make("div",text,cls);
    const button=(key,text,fn)=>{
      const b=make("button",text);b.type="button";b.dataset.kma=key;
      b.onclick=()=>{try {fn();} catch(e) {warn(e);} };return b;
    };
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    const axis=[0,1,2];
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const sub=(a,b)=>axis.map(i=>a[i]-b[i]);
    const add=(a,b,k=1)=>axis.map(i=>a[i]+b[i]*k);
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const norm=a=>Math.hypot(...a);
    const copy=x=>JSON.parse(JSON.stringify(x));
    const active=()=>data.steps[index];
    const canvasArea=el(null,"kma-pair"), bar=el(null,"kma-bar"), note=el(null,"kma-note");
    const title=make("strong"), instructions=make("p"), position=make("span");
    const prompt=make("div","","kma-feedback"), select=make("select"), aside=make("aside");
    const main=make("section"), panel=el(null,"kma-grid");
    select.setAttribute("aria-label","装配步骤");prompt.setAttribute("role","status");
    const memory=new Map(), reduced=matchMedia("(prefers-reduced-motion: reduce)");
    let index=0, view=copy(data.steps[0].view), pointer=null, cropping=false, playing=false, closed=false;
    let raf=0,timer=0,renderId=0,finished=false;
    const clear=()=>{prompt.textContent="";delete prompt.dataset.error;};
    function warn(error) { pause();prompt.dataset.error="true";prompt.textContent=error.message || String(error); }
    function basis(v) {
      const a=Math.cos(v.yaw),b=Math.sin(v.yaw),c=Math.cos(v.pitch),d=Math.sin(v.pitch);
      return [[a,0,-b],[-b*d,c,-a*d],[b*c,d,a*c]];
    }
    function fit(ids) {
      const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      for (const id of ids) {
        const {pos}=memory.get(id);
        for (let i=0;i<pos.length;i+=3) for (const j of axis) {
          lo[j]=Math.min(lo[j],pos[i+j]);hi[j]=Math.max(hi[j],pos[i+j]);
        }
      }
      if (!Number.isFinite(lo[0])) return;
      view.center=axis.map(j=>(lo[j]+hi[j])/2);view.size=Math.max(.001,norm(sub(hi,lo))*1.08);
    }
    function provide(ids) {
      const missing=ids.filter(id=>!memory.has(id));if (!missing.length) return;
      const entries=host ? host.load(missing) : missing.map(id=>data.meshes[id]);
      for (const v of entries) memory.set(v.id,v);
    }
    // Two real orthographic cameras with a shared world-space focus and independent axes.
    function viewport(second) {
      const zone=el(null,"kma-pane"), canvas=make("canvas"), pin=el(null,"kma-pin"), box=el(null,"kma-box");
      const tag=make("span",second?"右视":"主视角","kma-tag");
      const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,preserveDrawingBuffer:true});
      if (!gl) throw Error("此设备不支持 WebGL 2，无法显示装配说明");
      canvas.setAttribute("aria-label",second?"联动视图":"装配主视图");canvas.tabIndex=0;
      box.hidden=pin.hidden=true;zone.append(canvas,pin,box,tag);canvasArea.append(zone);
      const program=gl.createProgram();
      function shader(kind,code) {
        const shader=gl.createShader(kind);gl.shaderSource(shader,code);gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error("装配图形渲染器初始化失败");
        gl.attachShader(program,shader);gl.deleteShader(shader);
      }
      shader(gl.VERTEX_SHADER,["#version 300 es",
        "layout(location=0) in vec3 p; layout(location=1) in vec3 rgb;",
        "uniform vec3 center, right, up, forward, scale; out vec3 tint, coord;",
        "void main(){ vec3 q=p-center; coord=vec3(dot(q,right),dot(q,up),dot(q,forward));",
        "gl_Position=vec4(coord*scale,1.0);tint=rgb;}"].join("\n"));
      shader(gl.FRAGMENT_SHADER,["#version 300 es","precision highp float;",
        "in vec3 tint,coord;out vec4 pixel;void main(){",
        "vec3 n=normalize(cross(dFdx(coord),dFdy(coord)));",
        "float lum=.57+.43*abs(dot(n,normalize(vec3(.3,.55,.8))));pixel=vec4(tint*lum,1.0);}"] .join("\n"));
      gl.linkProgram(program);gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error("装配图形渲染器链接失败");
      const uniforms=Object.fromEntries(["center","right","up","forward","scale"].map(k=>[k,gl.getUniformLocation(program,k)]));
      const meshes=new Map();
      function buffers(id) {
        if (meshes.has(id)) return meshes.get(id);
        const {pos,faces,rgb}=memory.get(id), vao=gl.createVertexArray();gl.bindVertexArray(vao);
        const colors=new Uint8Array(pos.length);
        for (let i=0;i<rgb.length;i++) {colors[i*3]=rgb[i]>>16;colors[i*3+1]=rgb[i]>>8;colors[i*3+2]=rgb[i];}
        const bind=(target,values)=>{const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,values,gl.STATIC_DRAW);return b;};
        const v=bind(gl.ARRAY_BUFFER,new Float32Array(pos));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
        const c=bind(gl.ARRAY_BUFFER,colors);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.UNSIGNED_BYTE,true,0,0);
        const t=bind(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(faces));
        const obj={vao,v,c,t,count:faces.length};meshes.set(id,obj);return obj;
      }
      let u,v,n,scale,w,h,other={yaw:Math.PI/2,pitch:0};
      function locate(p) {
        const q=sub(p,view.center);return [w/2+dot(q,u)*scale,h/2-dot(q,v)*scale];
      }
      function draw() {
        if (zone.hidden) return;
        w=canvas.clientWidth;h=canvas.clientHeight;if (!w || !h) return;
        const d=Math.min(devicePixelRatio || 1,2);
        if (canvas.width!==Math.round(w*d)) canvas.width=Math.round(w*d);
        if (canvas.height!==Math.round(h*d)) canvas.height=Math.round(h*d);
        [u,v,n]=basis(second ? other : view);scale=Math.min(w,h)/view.size;
        gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.uniform3fv(uniforms.center,view.center);gl.uniform3fv(uniforms.right,u);gl.uniform3fv(uniforms.up,v);gl.uniform3fv(uniforms.forward,n);
        gl.uniform3f(uniforms.scale,2*scale/w,2*scale/h,-1/Math.max(view.size*20,1));
        for (const id of active().ids) {
          const m=buffers(id);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0);
        }
        pin.hidden=!pointer;
        if (pointer) { const [x,y]=locate(pointer);pin.style.left=x+"px";pin.style.top=y+"px"; }
      }
      function at(p) {return add(add(view.center,u,(p[0]-w/2)/scale),v,(h/2-p[1])/scale);}
      function hit(point) {
        const origin=at(point);let best=-Infinity;
        for (const id of active().ids) {
          const {pos,faces}=memory.get(id);
          const vertex=i=>[pos[3*i],pos[3*i+1],pos[3*i+2]];
          for (let i=0;i<faces.length;i+=3) {
            const a=vertex(faces[i]), e1=sub(vertex(faces[i+1]),a),e2=sub(vertex(faces[i+2]),a);
            const p=cross(n,e2),det=dot(e1,p);if (Math.abs(det)<1e-13) continue;
            const q=sub(origin,a), x=dot(q,p)/det;if (x<0 || x>1) continue;
            const r=cross(q,e1),y=dot(r,n)/det;if (y<0 || y+x>1) continue;
            best=Math.max(best,dot(r,e2)/det);
          }
        }
        return Number.isFinite(best) ? add(origin,n,best) : null;
      }
      let origin,prev,moved=false;
      const point=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
      canvas.onpointerdown=e=>{
        if (!e.isPrimary || e.button!==0) return;
        pause();clear();canvas.setPointerCapture(e.pointerId);origin=prev=point(e);moved=false;
      };
      canvas.onpointermove=e=>{
        if (!origin || !e.isPrimary) return;
        const [x,y]=point(e), [a,b]=origin;
        if (!moved && Math.hypot(x-a,y-b)<4) return;
        moved=true;
        if (cropping) {
          box.hidden=false;box.style.left=Math.min(a,x)+"px";box.style.top=Math.min(b,y)+"px";
          box.style.width=Math.abs(a-x)+"px";box.style.height=Math.abs(b-y)+"px";
        } else {
          const camera=second?other:view;camera.yaw-=(x-prev[0])*.012;
          camera.pitch=clamp(camera.pitch+(y-prev[1])*.012,-Math.PI/2,Math.PI/2);
          if (second) tag.textContent="联动视角";
          redraw();
        }
        prev=[x,y];
      };
      canvas.onpointerup=e=>{
        if (!origin || !e.isPrimary) return;
        const p=point(e);box.hidden=true;
        if (cropping) {
          const dx=Math.abs(origin[0]-p[0]),dy=Math.abs(origin[1]-p[1]);
          if (dx>6 && dy>6) {
            view.center=at([(origin[0]+p[0])/2,(origin[1]+p[1])/2]);
            view.size=Math.max(.0001,view.size*Math.max(dx/w,dy/h)*1.05);
            cropping=false;crop.setAttribute("aria-pressed","false");
          } else prompt.textContent="拖出矩形可放大两幅图的相同区域";
        } else if (!moved) {
          pointer=hit(p);
          prompt.textContent=pointer ? "联动指针 · "+pointer.map(n=>n.toFixed(2)).join(", ")+" mm" : "未点中表面，请点零件内部";
        }
        origin=null;redraw();
      };
      canvas.onpointercancel=()=>{origin=null;box.hidden=true;};
      canvas.addEventListener("wheel",e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0015,-1,1)));},{passive:false});
      canvas.ondblclick=()=>{pause();fit(active().ids);redraw();};
      return {draw,close(){
        for (const m of meshes.values()) {gl.deleteVertexArray(m.vao);for (const b of [m.v,m.t,m.c]) gl.deleteBuffer(b);}
        gl.deleteProgram(program);gl.getExtension("WEBGL_lose_context")?.loseContext();
      }};
    }
    function redraw() {
      if (!renderId && !closed) renderId=requestAnimationFrame(()=>{
        renderId=0;views.forEach(v=>v.draw());
        canvasArea.dataset.pose=[view.yaw,view.pitch,...view.center,view.size].join(",");
      });
    }
    function zoom(f) {pause();view.size=clamp(view.size*f,.00001,1e10);redraw();}
    const views=[viewport(false),viewport(true)];
    const play=button("play","播放",()=>playing ? pause() : run(finished?0:index));
    const stop=button("stop","停止",()=>{pause();show(0);});
    const previous=button("previous","上一步",()=>{pause();show(index-1);});
    const next=button("next","下一步",()=>{pause();show(index+1);});
    const crop=button("crop","框选放大",()=>{pause();cropping=!cropping;crop.setAttribute("aria-pressed",String(cropping));});
    function controls() {
      play.textContent=playing?"暂停":finished?"重播":"播放";
      play.setAttribute("aria-pressed",String(playing));
      previous.disabled=index<=0;next.disabled=index>=data.steps.length-1;
      select.value=String(index);position.textContent=`${index+1} / ${data.steps.length}`;
      title.textContent=active().name || `步骤 ${index+1}`;
      instructions.textContent=active().note || (active().ids.length ? "点模型查看坐标，拖动任一视图旋转。" : "请勾选本步骤涉及的零件，再旋转视图并记住视角。");
      canvasArea.classList.toggle("kma-empty",!active().ids.length);
      if (host) aside.inert=playing;
    }
    function stopTasks() {cancelAnimationFrame(raf);clearTimeout(timer);raf=timer=0;}
    function pause() {stopTasks();playing=false;controls();}
    function go(i) {
      index=clamp(i,0,data.steps.length-1);finished=false;pointer=null;clear();
      provide(active().ids);controls();if (host) editStep();
    }
    function show(i) {go(i);view=copy(active().view);redraw();}
    function run(i) {
      if (host && data.steps.some(step=>!step.ids.length)) throw Error("请为每个步骤勾选至少一个零件");
      const from=copy(view);stopTasks();playing=true;go(i);
      const to=active().view,start=performance.now();
      function animate(now) {
        raf=0;if (!playing || closed) return;
        const t=reduced.matches ? 1 : clamp((now-start)/750,0,1);
        const k=t*t*(3-2*t), delta=to.yaw-from.yaw;
        view=t===1 ? copy(to) : {yaw:from.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*k,
          pitch:from.pitch+(to.pitch-from.pitch)*k,center:add(from.center,sub(to.center,from.center),k),
          size:from.size*Math.pow(to.size/from.size,k)};
        redraw();
        if (t<1) raf=requestAnimationFrame(animate);
        else timer=setTimeout(()=>{
          if (index+1<data.steps.length) run(index+1);
          else {finished=true;pause();}
        },active().duration);
      }
      animate(start);
    }
    function options() {
      select.replaceChildren();data.steps.forEach((v,i)=>select.add(new Option(`${i+1} · ${v.name || "未命名"}`,i)));
      select.value=String(index);
    }
    select.onchange=()=>{const i=Number(select.value);pause();show(i);};
    const frame=el(null,"kma-actions");
    frame.append(crop,button("fit","适配",()=>{pause();fit(active().ids);redraw();}),button("plus","＋",()=>zoom(.75)),
      button("minus","−",()=>zoom(1.35)),button("front","前视",()=>{pause();view.yaw=view.pitch=0;redraw();}),
      button("iso","等轴测",()=>{pause();view.yaw=.75;view.pitch=.52;redraw();}));
    bar.append(previous,play,next,stop);note.append(position,title,instructions);
    main.append(select,canvasArea,frame,bar,note,prompt);panel.append(main);root.append(panel);

    function editStep() {
      const step=active();aside.replaceChildren();
      const field=(label,key,multiline=false)=>{
        const wrap=make("label",label), input=make(multiline?"textarea":"input");
        input.dataset.kma=key;input.value=step[key];input.maxLength=multiline?1500:90;
        input.oninput=()=>{step[key]=input.value;controls();options();};
        wrap.append(input);aside.append(wrap);
      };
      field("步骤标题","name");field("操作说明","note",true);
      const chosen=el(null,"kma-parts"), heading=make("strong",`选择零件（${step.ids.length}）`);
      const delay=make("select"), delayLabel=make("label","停留时间");
      [1000,2500,5000,10000].forEach(ms=>delay.add(new Option(`${ms/1000} 秒`,ms)));
      delay.value=step.duration;delay.onchange=()=>{step.duration=Number(delay.value);};delayLabel.append(delay);
      for (const part of host.parts) {
        const label=make("label"), box=make("input");box.type="checkbox";box.value=part.id;box.checked=step.ids.includes(part.id);
        box.onchange=()=>{
          try {
            clear();const ids=box.checked ? [...step.ids,part.id] : step.ids.filter(i=>i!==part.id);
            provide(ids);step.ids=ids;pointer=null;fit(ids);step.view=copy(view);
            heading.textContent=`选择零件（${ids.length}）`;controls();redraw();
          } catch(e) { box.checked=!box.checked;warn(e); }
        };
        label.append(box,document.createTextNode(part.name));chosen.append(label);
      }
      const actions=el(null,"kma-actions");
      const previous=button("up","前移",()=>move(-1)), next=button("down","后移",()=>move(1));
      const remove=button("remove","删除此步",()=>{data.steps.splice(index,1);options();show(index);});
      previous.disabled=index===0;next.disabled=index===data.steps.length-1;remove.disabled=data.steps.length===1;
      function move(delta) {
        const target=index+delta;[data.steps[index],data.steps[target]]=[data.steps[target],data.steps[index]];
        options();show(target);
      }
      actions.append(button("set","记住视角",()=>{step.view=copy(view);clear();prompt.textContent="已保存当前视角";}),
        button("add","新增步骤",()=>{
          if (data.steps.length>=100) throw Error("每份说明最多 100 步");
          data.steps.splice(index+1,0,{name:`步骤 ${data.steps.length+1}`,note:"",view:copy(view),ids:[],duration:step.duration});
          options();show(index+1);
        }),previous,next,remove);
      aside.append(delayLabel,heading,chosen,actions);
    }
    function visibility() { if (document.hidden) pause(); }
    const observer=new ResizeObserver(redraw);observer.observe(canvasArea);
    document.addEventListener("visibilitychange",visibility);
    if (host) {
      panel.append(aside);
      const save=button("export","导出离线说明",async()=>{
        try {
          pause();clear();save.disabled=true;await host.save(data);
          prompt.textContent="已生成离线说明";
        } catch(e) {warn(e);} finally {save.disabled=false;}
      });
      host.footer.append(make("span","只导出各步勾选的可见零件、视角和说明。旋转后请点「记住视角」。"),save);
    } else root.classList.add("kma-offline");
    options();show(0);
    return ()=>{
      closed=true;stopTasks();cancelAnimationFrame(renderId);observer.disconnect();
      document.removeEventListener("visibilitychange",visibility);views.forEach(v=>v.close());memory.clear();
    };
  }

  // Only this module’s scoped CSS is embedded. Do not serialize the host DOM or source scene.
  function styleText() {
    const sheet=Array.from(document.styleSheets).find(s=>s.href===cssUrl);
    if (!sheet) throw Error("装配说明样式尚未加载，请稍后再试");
    return Array.from(sheet.cssRules).map(rule=>rule.cssText).join("\n");
  }
  function html(data,load) {
    if (data.steps.some(step=>!step.ids.length)) throw Error("请为每个步骤勾选至少一个零件");
    const selected=[...new Set(data.steps.flatMap(step=>step.ids))], geometry=load(selected);
    const map=new Map(geometry.map((m,i)=>[m.id,i]));
    if (selected.some(id=>!map.has(id))) throw Error("零件已隐藏，请重新选择");
    const meshes=geometry.map(({pos,faces,rgb},id)=>({id,pos,faces,rgb}));
    const steps=data.steps.map(({name,note,view,ids,duration})=>({name,note,
      view:{yaw:view.yaw,pitch:view.pitch,center:view.center.slice(0,3),size:view.size},
      ids:ids.map(id=>map.get(id)),duration}));
    const serialized=JSON.stringify({steps,meshes}).replace(/[<>&\u2028\u2029]/g,
      c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
    const page=["<!doctype html>",'<html lang="zh-CN"><head><meta charset="utf-8">',
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`,
      '<meta name="viewport" content="width=device-width, initial-scale=1"><title>装配技术说明</title>',
      "<style>body{margin:0;font:16px system-ui,sans-serif}html{color-scheme:light dark}",styleText(),"</style></head>",
      '<body><main class="kma-manual"><h1>装配技术说明</h1></main>',
      `<script type="application/json" id="steps" nonce="${nonce}">${serialized}</script>`,
      `<script nonce="${nonce}">(${display.toString()})(document.querySelector("main"),JSON.parse(document.getElementById("steps").textContent));</script>`,
      "</body></html>"];
    const blob=new Blob(page,{type:"text/html;charset=utf-8"});
    if (blob.size>128*1024*1024) throw Error("离线文件超过 128 MiB，请减少零件");
    return blob;
  }
  const drafts=new WeakMap();let active=null;
  function open() {
    if (active?.dialog.open) return;
    const output=window.KantuModelOutput, scene=window.KantuScene, ui=window.KantuUI;
    const parts=output.parts(), source=scene.model.children[0];
    if (!parts.length) throw Error("当前没有可用的三维网格");
    const load=ids=>{
      if (scene.model.children[0]!==source) throw Error("当前模型已更改，请重新打开装配说明");
      return output.geometry(ids);
    };
    const sheet=active=ui.sheet("装配技术说明"), {dialog,body}=sheet;
    dialog.classList.add("kma-sheet");body.classList.add("kma-manual");
    sheet.head.setAttribute("data-engineering-slot","");
    const footer=ui.el("footer");dialog.append(footer);
    const data=drafts.get(source) || {steps:[{name:"步骤 1",note:"",ids:[],duration:2500,
      view:{yaw:.75,pitch:.52,center:[0,0,0],size:1}}]};
    const visible=new Set(parts.map(p=>p.id));
    for (const step of data.steps) step.ids=step.ids.filter(id=>visible.has(id));
    drafts.set(source,data);
    try {
      const destroy=display(body,data,{parts,load,footer,save:state=>window.KantuFiles.save("装配技术说明.html",html(state,load))});
      dialog.addEventListener("close",()=>{destroy();if(active===sheet)active=null;},{once:true});
    } catch(error) {sheet.close();throw error;}
  }
  window.KantuManual=Object.freeze({open,back(){if(!active?.dialog.open)return false;active.close();return true;}});
  window.KantuStudio.register("assembly-manual","装配技术说明","编排步骤与视角，联动指针，生成可离线播放的说明",open,"home");
})();
