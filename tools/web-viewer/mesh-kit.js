// SPDX-License-Identifier: MIT
// Exported pages include this viewer and the Three.js license.
import { Scene, Box3, Color, Vector3, HemisphereLight, DirectionalLight, WebGLRenderer, PerspectiveCamera, BufferGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, LoadingManager, Matrix4 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

async function decode(name, bytes) {
  const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length);
  const manager=new LoadingManager();
  manager.setURLModifier(url=>{
    if (!/^(blob:|data:)/.test(url)) throw Error("不加载模型中的外部资源");
    return url;
  });
  let root;
  if (/\.stl$/i.test(name)) {
    if (bytes.length<16) throw Error("STL 不完整");
    const tri=bytes.length>=84?new DataView(data).getUint32(80,true):0;
    if (84+tri*50!==bytes.length && !new TextDecoder().decode(bytes.subarray(0,120)).trimStart().toLowerCase().startsWith("solid")) throw Error("STL 面数与文件不符");
    if (84+tri*50===bytes.length && tri>2500000) throw Error("三角面过多，请分件读取");
    const geo=new STLLoader(manager).parse(data);
    const mat=new MeshStandardMaterial({color:0xb3c9ed,side:DoubleSide,roughness:.6});
    root=new Group();root.add(new Mesh(geo,mat));
  } else if (/\.obj$/i.test(name)) {
    root=new OBJLoader(manager).parse(new TextDecoder().decode(data));
  } else if (/\.glb$/i.test(name)) {
    const gltf=await new GLTFLoader(manager).parseAsync(data,"");
    root=gltf.scene;root.scale.multiplyScalar(1000);
  } else throw Error("请选择 STL、OBJ 或二进制 GLB");
  root.updateMatrixWorld(true);
  const bounds=new Box3().setFromObject(root);
  if (bounds.isEmpty()||!bounds.min.toArray().concat(bounds.max.toArray()).every(Number.isFinite)) throw Error("模型不含可用网格");
  return root;
}

async function ingest(name, bytes) {
  const root=await decode(name,bytes), output=[]; let count=0;
  root.traverse(obj=>{
    if (!obj.isMesh) return;
    const g=obj.geometry, pos=g.getAttribute("position"), ids=g.getIndex();
    if (!pos || !pos.count) return;
    const total=ids?.count??pos.count; count+=total;
    if(count>7500000||pos.count>7500000||total%3!==0)throw Error("面片数据不完整或过大");
    const points=new Float32Array(pos.count*3), order=new Uint32Array(total), v=new Vector3();
    for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld);v.toArray(points,i*3);}
    if (!points.every(Number.isFinite))throw Error("网格坐标无效");
    for(let i=0;i<total;i++){const a=ids?ids.getX(i):i;if(!Number.isSafeInteger(a)||a<0||a>=pos.count)throw Error("三角面索引超界");order[i]=a;}
    if(obj.matrixWorld.determinant()<0)for(let i=0;i<total;i+=3)[order[i+1],order[i+2]]=[order[i+2],order[i+1]];
    const rgb=(Array.isArray(obj.material)?obj.material[0]:obj.material)?.color;
    output.push({name:obj.name||name,attributes:{position:{array:points}},index:{array:order},color:rgb?.toArray()});
  });
  if (!output.length) throw Error("模型里没有三角面");
  return output;
}

async function preview(container, bytes, allowVR=true) {
  const root=await decode("model.glb",bytes);
  const scene=new Scene(); const bounds=new Box3().setFromObject(root);
  const center=bounds.getCenter(new Vector3());const scale=1/Math.max(.0001,bounds.getSize(new Vector3()).length());
  const pivot=new Group();pivot.add(root);pivot.scale.setScalar(scale);pivot.position.copy(center).multiplyScalar(-scale);
  const model=new Group();model.add(pivot);scene.add(model);
  const camera=new PerspectiveCamera(42,1,.005,100);
  const renderer=new WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setClearColor(0x131e31);container.append(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true;
  const hemi=new HemisphereLight(0xe4efff,0xb6c8d9,2.5); const sun=new DirectionalLight(0xffffff,2);
  sun.position.set(2,4,3);scene.add(hemi,sun);
  function reset(){camera.position.set(.91,.71,1.26);controls.target.set(0,0,0);controls.update();}
  function resize(){const w=container.clientWidth,h=container.clientHeight;if(w&&h){camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);}}
  const ro=new ResizeObserver(resize);ro.observe(container);resize();reset();
  renderer.domElement.ondblclick=reset;
  let session=null;
  renderer.setAnimationLoop(()=>{ if (!renderer.xr.isPresenting)controls.update(); renderer.render(scene,camera); });
  async function vr(){
    if(!navigator.xr||!allowVR)throw Error("需要支持 WebXR 的安全浏览器和已连接头显");
    if(session){await session.end();return;}
    session=await navigator.xr.requestSession("immersive-vr",{optionalFeatures:["local-floor"]});
    renderer.xr.enabled=true; renderer.xr.setReferenceSpaceType("local");
    const controller=renderer.xr.getController(0);scene.add(controller);
    const held=new Matrix4();let pressed=false;
    const press=()=>{pressed=true;held.copy(controller.matrixWorld).invert().multiply(model.matrixWorld);};
    controller.addEventListener("selectstart",press);controller.addEventListener("selectend",()=>{pressed=false;});
    camera.position.set(0,0,0);camera.rotation.set(0,0,0);model.position.set(0,0,-1.65);
    session.addEventListener("end",()=>{session=null;scene.remove(controller);controller.removeEventListener("selectstart",press);model.position.set(0,0,0);model.rotation.set(0,0,0);reset();});
    await renderer.xr.setSession(session);
    renderer.setAnimationLoop(()=>{
      if(renderer.xr.isPresenting && pressed){
        model.matrix.multiplyMatrices(controller.matrixWorld,held);model.matrix.decompose(model.position,model.quaternion,model.scale);
      } else if(!renderer.xr.isPresenting)controls.update();
      renderer.render(scene,camera);
    });
  }
  return {reset,vr,dispose(){session?.end();ro.disconnect();controls.dispose();renderer.setAnimationLoop(null);renderer.dispose();renderer.domElement.remove();root.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.();});}};
}
window.KantuMeshKit = { ingest, preview };
