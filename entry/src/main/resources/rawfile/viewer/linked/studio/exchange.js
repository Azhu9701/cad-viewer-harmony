// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const F=KantuFiles, S=KantuStudio, {sheet, button, row, el, field, closeAll, report} = KantuUI;
  let pending;
  function engine(){
    if(window.KantuMeshKit) return Promise.resolve(window.KantuMeshKit);
    if(!pending) pending=new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="linked/studio/mesh-kit.js";
      script.onload=()=>window.KantuMeshKit?resolve(window.KantuMeshKit):reject(Error("三维引擎初始化失败"));
      script.onerror=()=>reject(Error("无法读取网格组件")); document.head.append(script);
    }).catch(e=>{pending=null;throw e;});
    return pending;
  }
  const extraSuffixes=["ply","xyz","off","coff","3mf","amf","vtk","vtp","gltf","dae","3ds","fbx","wrl","vrml","stpz","stepz"];
  const formats=["stl","obj","glb","step","stp","iges","igs","brep",...extraSuffixes];
  const matches=name=>["obj","glb","stl",...extraSuffixes].includes(name.split(".").at(-1).toLowerCase());
  let loadExtra;
  function extended(){
    if(!loadExtra)loadExtra=new Promise((resolve,reject)=>{
      const register=()=>{
        if(!window.KantuExtendedMesh)return reject(Error("扩展读取器加载失败"));
        Object.assign(KantuScene.THREE,KantuExtendedMesh.types);resolve(KantuExtendedMesh);
      };
      if(window.KantuExtendedMesh)return register();
      const s=document.createElement("script");s.src="linked/studio/extended-mesh.js";
      s.onload=register;s.onerror=()=>reject(Error("无法读取本地模型扩展"));document.head.append(s);
    }).catch(e=>{loadExtra=null;throw e;});return loadExtra;
  }
  async function useObject(file,resources={},label=file.name,append=false){
    const kit=await extended(), parts=await kit.decode(file.name,file.bytes,resources);
    if(append&&KantuScene.meshes())throw Error("原生装配请先导出为 GLB，再追加其他模型");
    closeAll();window.WorkspaceUI?.showViewer();
    if(append&&KantuScene.model.children.length){
      KantuScene.appendObjects(parts);F.remember(null);
    }else{KantuScene.loadObjects(parts,label);F.remember(file);}
    const pointCount=parts.filter(i=>i.isPoints).length;
    F.toast(`${parts.length} 个对象${pointCount?` · ${pointCount} 个点集`:""} · ${/[.](glb|gltf|vrml|wrl|dae)$/i.test(file.name)?"已转换为毫米":/[.](amf|3mf)$/i.test(file.name)?"按文件单位换算":"未指定单位时按毫米"}`);
  }
  async function archive(file){
    if(!file)return;const kit=await extended();const files=kit.packageFiles(file.bytes);
    const entries=Object.keys(files).filter(k=>/[.](stp|step|obj|glb|gltf|ply|off|fbx|3ds|dae|stl|3mf|amf|wrl|vrml|vtk|vtp|xyz)$/i.test(k));
    if(!entries.length)throw Error("压缩包里没有支持的模型");
    async function choose(key){
      const model={name:key,bytes:files[key]};
      if(/[.](step|stp)$/i.test(key))return S.openFile({name:key.split("/").at(-1),bytes:model.bytes});
      await useObject(model,files,key.split("/").at(-1));
    }
    if(entries.length===1)return choose(entries[0]);
    const {body}=sheet("选择包内模型");
    for(const key of entries)body.append(row(key,`${files[key].length} 字节`,()=>choose(key)));
  }
  async function open(file){
    if(!file)return;
    if (/[.](stpz|stepz)$/i.test(file.name))return archive(file);
    if(!/[.](stl|obj)$/i.test(file.name)&&KantuScene.loadObjects)return useObject(file);
    const kit=await engine();const meshes=await kit.ingest(file.name,file.bytes);
    closeAll();window.KantuPMI?.clear();window.WorkspaceUI?.showViewer(); KantuScene.load(meshes,file.name);
    F.remember(file); F.toast(`${meshes.length} 个网格 · STL 和 OBJ 按毫米，GLB 由米换算`);
  }
  function currentModel(){
    const mask=KantuScene.visibility();
    const parts=KantuModelLab.modelParts().filter(part=>mask[part.index]===true);
    if (!parts.length) throw Error("没有可分享的可见零件");
    return KantuModelLab.exportMesh(parts,"glb");
  }
  function base64(bytes){
    const chunks=[];for(let i=0;i<bytes.length;i+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
    return chunks.join("");
  }
  // Only a constant renderer and base64 geometry enter this document, never drawing text as HTML.
  async function portable(bytes=currentModel()){
    await engine();
    if(bytes.length>72*1024*1024) throw Error("网页过大，请先隔离需要分享的零件");
    const runtime=window.kantuMeshStart.toString().replace(/<\/script/gi,"<\\/script");
    const header='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>看图 · 三维预览</title>';
    const css="body{margin:0;background:#131e31;color:#f5f8ff;font:15px system-ui}main{height:100dvh}nav{position:absolute;left:12px;top:14px;display:flex;gap:10px;align-items:center}button{font:inherit;padding:10px 15px;color:white;background:#2054ed;border:1px solid #90b6ff;border-radius:12px}canvas{display:block;touch-action:none}p{position:absolute;left:16px;bottom:0}";
    const boot=(async function(){
      const info=document.querySelector("p");
      try{
        const bytes=Uint8Array.from(atob(document.getElementById("data").textContent),c=>c.charCodeAt(0));
        const scene=await window.KantuMeshKit.preview(document.querySelector("main"),bytes);
        document.getElementById("reset").onclick=scene.reset;
        if(navigator.xr && await navigator.xr.isSessionSupported("immersive-vr").catch(()=>false)){
          const vr=document.getElementById("vr");vr.hidden=false;vr.onclick=()=>scene.vr().catch(e=>{info.textContent=e.message;});
        }
        info.textContent="拖动旋转 · 双指缩放 · 双击复位"; document.body.dataset.ready="true";
      }catch(e){info.textContent="无法显示模型 · "+e.message;}
    }).toString();
    return new Blob([header,"<style>",css,"</style><body><main></main>",
      '<nav><strong>看图</strong><button id="reset">复位</button><button hidden id="vr">进入 VR</button></nav><p>读取模型中…</p>',
      '<script id="data" type="application/octet-stream">',base64(bytes),"</script><script>(",runtime,")();(",boot,")();</script></body></html>"],{type:"text/html;charset=utf-8"});
  }
  async function headset(){
    const data=currentModel(); const kit=await engine();const pane=sheet("头显与旋转预览");
    const area=el("div");area.style.height="min(45vh,360px)";pane.body.append(area);
    const ctl=await kit.preview(area,data);
    if(!pane.dialog.open){ctl.dispose();return;}
    pane.dialog.addEventListener("close",()=>ctl.dispose(),{once:true});
    const supported=navigator.xr && await navigator.xr.isSessionSupported("immersive-vr").catch(()=>false);
    if(supported)pane.body.append(button("进入 VR",ctl.vr,true));
    else pane.body.append(el("p","设备或当前浏览器没有可用的 WebXR 头显。可将离线网页在支持 WebXR 的头显浏览器中打开。"));
    pane.body.append(button("复位",ctl.reset));
  }
  async function send(file){
    if(!file) return;
    if(typeof F.share==="function")return F.share(file.name,file.bytes);
    const payload=new File([file.bytes],file.name,{type:"application/octet-stream"});
    if(navigator.canShare?.({files:[payload]})){await navigator.share({files:[payload]});return;}
    const {body}=sheet("发送附件");
    body.append(el("p","当前环境没有系统分享面板。可先保存文件，从邮件应用添加附件，或选择工作区发送。"),button("另存附件",()=>F.save(file.name,file.bytes)),button("项目协作",()=>KantuCloud.open(file)));
  }
  async function network(){
    const {body}=sheet("读取链接");
    const address=field(body,"可直接下载的 HTTPS 图纸地址","","url");
    body.append(el("p","仅访问你填写的地址，不发送登录信息。服务端需允许跨域读图。"));
    body.append(button("读取并打开",async()=>{
      const url=new URL(address.value);
      if(url.protocol!=="https:"||url.username||url.password)throw Error("需要 HTTPS 直链，地址中请勿含账号或口令");
      const name=decodeURIComponent(url.pathname.split("/").at(-1));
      if(!matches(name)&&!/[.](dwg|dxf|stp|step|iges|igs|brep|kantureview)$/i.test(name))throw Error("地址需要以图纸或模型扩展名结尾");
      const response=await fetch(url.href,{credentials:"omit",referrerPolicy:"no-referrer",redirect:"error"});
      if(!response.ok)throw Error(`读取失败 (${response.status})`);
      const limit=128*1024*1024;const reader=response.body?.getReader();
      if(!reader || Number(response.headers.get("content-length"))>limit)throw Error("文件过大或无法读取");
      const chunks=[];let length=0;
      while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;
        if(length>limit){await reader.cancel();throw Error("下载超出 128 MiB");}chunks.push(value);}
      await S.openFile({name,bytes:await F.asBytes(new Blob(chunks))});
    },true));
  }
  function exchange(){
    const {body}=sheet("模型与文件交换");
    body.append(row("打开三维文件","STEP、IGES、BREP、STL、OBJ、PLY、3MF、glTF 等",async()=>S.openFile(await F.pick(formats))),
      row("打开本地模型包","ZIP 内选择模型与关联贴图，也支持压缩 STEP",async()=>archive(await F.pick(["zip","stpz","stepz"]))),
      row("追加模型","将网格或点云叠放到当前场景，坐标按毫米对齐",async()=>{
        const f=await F.pick(formats.filter(matchesFormat=>matches("a."+matchesFormat)&&!matchesFormat.endsWith("z")));
        if(f)await useObject(f,{},f.name,true);
      }),
      row("读取图纸链接","打开直链中的图纸或模型",network),
      row("导出离线三维网页","包括可见零件的原位网格和名称，不含原始 CAD 文件",async()=>F.save("三维预览.html",await portable())),
      row("头显与旋转预览","已打开模型 · WebXR 设备可进入 VR",headset),
      row("分享可见零件","通过系统发送 GLB 模型",()=>send({name:"可见零件.glb",bytes:currentModel()})),
      row("分享本机文件","选取附件后在系统面板中选择接收方式",async()=>send(await F.pick())));
  }
  S.register("exchange","模型与文件交换","STL、OBJ、GLB、离线网页、VR 和附件分享",exchange,"home");
  S.fileHandlers.push({matches,open});
  window.KantuExchange=Object.freeze({portable,send,open,engine,currentModel,extended,archive});
})();
