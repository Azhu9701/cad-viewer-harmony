// SPDX-License-Identifier: GPL-3.0-or-later
// Lazy import. Only embedded resources and user-selected bytes may enter the viewer.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, LoadingManager, Matrix4, CanvasTexture, EdgesGeometry,
  Mesh, MeshStandardMaterial, Points, PointsMaterial, SRGBColorSpace, Vector3, Box3, ShapeUtils, Vector2 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLLoader } from "three/addons/loaders/VRMLLoader.js";
import { ThreeMFLoader } from "three/addons/loaders/3MFLoader.js";
import { AMFLoader } from "three/addons/loaders/AMFLoader.js";
import { VTKLoader } from "three/addons/loaders/VTKLoader.js";
import { ColladaLoader } from "three/addons/loaders/ColladaLoader.js";
import { TDSLoader } from "three/addons/loaders/TDSLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
const text=b=>new TextDecoder().decode(b);
const MAX=2500000, fail=message=>{throw Error(message);};
function faces(vertices, face){
  if(face.length<3||face.length>512||face.some(i=>!Number.isInteger(i)||i<0||i*3>=vertices.length))fail("面片索引不完整或超出边界");
  if(face.length===3)return face;
  const points=face.map(i=>new Vector3().fromArray(vertices,i*3));
  const normal=new Vector3();for(let i=0;i<points.length;i++)normal.add(new Vector3().crossVectors(points[i],points[(i+1)%points.length]));
  const axis=normal.toArray().map(Math.abs);const d=axis.indexOf(Math.max(...axis));
  const polygon=points.map(p=>new Vector2(p.getComponent((d+1)%3),p.getComponent((d+2)%3)));
  const triangles=ShapeUtils.triangulateShape(polygon,[]);if(!triangles.length)fail("多边形无法三角化");
  return triangles.flatMap(ids=>{if(normal.getComponent(d)<0)ids.reverse();return ids.map(i=>face[i]);});
}
function renderBuffer(vertices,indices,colors,fields=[],props={}){
  const geometry=new BufferGeometry();geometry.setAttribute("position",new Float32BufferAttribute(vertices,3));
  if(colors?.length===vertices.length)geometry.setAttribute("color",new Float32BufferAttribute(colors,3));
  const params={vertexColors:!!geometry.attributes.color,color:geometry.attributes.color?0xffffff:0xb6d4fa};
  let object;
  if(indices.length){
    geometry.setIndex(indices);geometry.computeVertexNormals();
    object=new Mesh(geometry,new MeshStandardMaterial({...params,side:DoubleSide,roughness:.56}));
  }else{
    object=new Points(geometry,new PointsMaterial({...params,size:4,sizeAttenuation:false}));
  }
  object.userData.scalarFields=fields;object.userData.properties=props;return object;
}
function ply(bytes){
  const preview=new TextDecoder("latin1").decode(bytes.subarray(0,65536));
  const match=/^ply\r?\n([\s\S]*?)^end_header[ \t]*\r?\n/m.exec(preview);
  if(!match||match.index!==0)fail("没有完整的 PLY 头");
  const body=bytes.subarray(match[0].length), defs=[];let format, element;
  const types={char:"Int8",int8:"Int8",uchar:"Uint8",uint8:"Uint8",int16:"Int16",short:"Int16",ushort:"Uint16",uint16:"Uint16",int:"Int32",int32:"Int32",uint:"Uint32",uint32:"Uint32",float:"Float32",float32:"Float32",double:"Float64",float64:"Float64"};
  for(const line of match[1].split(/\r?\n/)){
    const [key,type,arg,value,label]=line.trim().split(/\s+/);
    if(key==="format")format=type;
    if(key==="element"){const count=Number(arg);if(!Number.isSafeInteger(count)||count<0||count>MAX)fail("PLY 数量超出限制");element={name:type,count,fields:[]};defs.push(element);}
    if(key==="property"){
      if(!element||element.fields.length>=64)fail("PLY 属性过多");
      const field=type==="list"?{count:arg,type:value,key:label}:{key:arg,type};
      if(!field.key||!Object.hasOwn(types,field.type)||(field.count&&!Object.hasOwn(types,field.count)))fail("不支持的 PLY 字段");
      element.fields.push(field);
    }
  }
  if(!["ascii","binary_little_endian","binary_big_endian"].includes(format))fail("不支持的 PLY 编码");
  const ascii=format==="ascii"?text(body):null,data=new DataView(body.buffer,body.byteOffset,body.byteLength);let offset=0;
  function read(type){
    let n;
    if(ascii!==null){
      while(offset<ascii.length&&ascii.charCodeAt(offset)<=32)offset++;const start=offset;
      while(offset<ascii.length&&ascii.charCodeAt(offset)>32)offset++;if(start===offset)fail("PLY 数据截断");n=Number(ascii.slice(start,offset));
    }else{
      const f=types[type],size=Number(f.match(/[0-9]+/)[0])/8;if(offset+size>body.length)fail("PLY 数据截断");
      n=data["get"+f](offset,format==="binary_little_endian");offset+=size;
    }if(!Number.isFinite(n))fail("PLY 中含无效数值");return n;
  }
  const v=[],rgb=[],idx=[],vertexFields=new Map(),faceFields=new Map(),faceRGB=[];
  let nFace=0;
  const channels=["red","green","blue"],reserved=new Set(["x","y","z","nx","ny","nz","u","v","s","t","texture_u","texture_v","alpha",...channels]);
  for(const def of defs){
    const isFace=def.name==="face",isVertex=def.name==="vertex";
    const scalars=isFace?faceFields:vertexFields;
    if(isFace||isVertex)for(const f of def.fields){
      if(!f.count&&!reserved.has(f.key)&&!f.key.startsWith("diffuse_"))scalars.set(f.key,[]);
    }
    if(def.count*Math.max(1,def.fields.length)>18000000)fail("PLY 属性数据过大");
    for(let n=0;n<def.count;n++){
      const obj=Object.create(null);
      for(const f of def.fields){
        if(!f.count)obj[f.key]=read(f.type);
        else{const len=read(f.count);if(!Number.isSafeInteger(len)||len<0||len>4096)fail("PLY 列表过长");
          obj[f.key]=Array.from({length:len},()=>read(f.type));}
      }
      if(!isVertex&&!isFace)continue;
      if(isVertex)v.push(obj.x,obj.y,obj.z);
      const polygon=isFace?faces(v,obj.vertex_indices||obj.vertex_index||[]):null;
      if(isFace){idx.push(...polygon);nFace++;if(idx.length>MAX*3)fail("展开后面片过多");}
      const color=channels.map(k=>obj[k]??obj["diffuse_"+k]);
      const srgb=color.every(Number.isFinite)?new Color().setRGB(...color.map(n=>n/255),SRGBColorSpace).toArray():null;
      const times=isFace?polygon.length:1;
      for(let j=0;j<times;j++){
        if(srgb)(isFace?faceRGB:rgb).push(...srgb);
        for(const [name,target] of scalars)target.push(obj[name]);
      }
    }
  }
  if(!v.length||!v.every(Number.isFinite))fail("PLY 未包含有效顶点");
  const props={"文件编码":format,"顶点数":v.length/3,"面数":nFace};
  const expand=a=>{const out=new Float32Array(idx.length*3);for(let i=0;i<idx.length;i++)out.set(a.slice(3*idx[i],3*idx[i]+3),3*i);return out;};
  const split=idx.length&&(faceRGB.length||faceFields.size);
  const fields=[];for(const [name,a] of vertexFields)fields.push({name,unit:"",values:split?Float32Array.from(idx,i=>a[i]):new Float32Array(a)});
  for(const [name,a] of faceFields)fields.push({name:"面 · "+name,unit:"",values:new Float32Array(a)});
  if(split){const order=Array.from({length:idx.length},(_,i)=>i);
    return renderBuffer(expand(v),order,faceRGB.length?faceRGB:rgb.length?expand(rgb):null,fields,props);}
  return renderBuffer(v,idx,rgb,fields,props);
}
function off(bytes){
  const rows=text(bytes).replace(/#[^\n]*/g,"").split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const head=rows.shift()?.split(/\s+/);if(!head||!["OFF","COFF"].includes(head[0]))fail("OFF 文件头无效");
  const [nv,nf]=(head.length>1?head.slice(1):rows.shift().split(/\s+/)).map(Number);
  if(!Number.isInteger(nv)||nv<1||nv>MAX||!Number.isInteger(nf)||nf<0||nv+nf>rows.length)fail("OFF 数量无效");
  const v=[],idx=[],colors=[];
  for(let i=0;i<nv;i++){const row=rows[i].split(/\s+/).map(Number);if(row.length<3||!row.every(Number.isFinite))fail("OFF 坐标无效");
    v.push(...row.slice(0,3));if(row.length>=6){const c=row.slice(3,6),k=Math.max(...c)>1?255:1;colors.push(...new Color().setRGB(...c.map(x=>x/k),SRGBColorSpace).toArray());}}
  for(let i=0;i<nf;i++){const [n,...verts]=rows[nv+i].split(/\s+/).map(Number);if(!Number.isSafeInteger(n)||verts.length<n)fail("OFF 面片不完整");
    idx.push(...faces(v,verts.slice(0,n)));if(idx.length>MAX*3)fail("OFF 面片过多");}
  return renderBuffer(v,idx,colors);
}
function xyz(bytes){
  const v=[],col=[],fields=[];
  for (const raw of text(bytes).split(/\n/)){
    const line=raw.trim();if(!line||line.startsWith("#"))continue;
    const data=line.split(/[ ,;\t]+/).map(Number);
    if(data.length<3||!data.every(Number.isFinite)||v.length>=MAX*3)fail("点云数据格式或数量无效");
    v.push(...data.slice(0,3));
    if(data.length===4)fields.push(data[3]);
    if(data.length>=6){const c=data.slice(-3);col.push(...new Color().setRGB(...c.map(s=>s/255),SRGBColorSpace).toArray());}
  }
  if(!v.length)fail("点云为空");
  return renderBuffer(v,[],col,fields.length===v.length/3?[{name:"数值",values:fields,unit:""}]:[]);
}
const suffix=name=>name.split(".").at(-1).toLowerCase();
function packageFiles(bytes){
  if(bytes.length>128*1024*1024)fail("压缩包超过 128 MiB");
  let total=0,items=0;const clean=new Set();
  const files=window.fflate.unzipSync(bytes,{filter(item){
    const name=item.name; if(++items>2048||!Number.isSafeInteger(item.originalSize)||(total+=item.originalSize)>192*1024*1024)fail("压缩包解开后体积或数量过大");
    if(clean.has(name)||name.startsWith("/")||name.includes("\\")||name.split("/").some(x=>x===".."||x==="__proto__")||name.includes(":"))fail("包内文件名不安全或重名");
    clean.add(name);return !name.endsWith("/");
  }});return files;
}
function checkedArchive(bytes, match){
  const pack=packageFiles(bytes);const name=Object.keys(pack).find(n=>match.test(n));
  if(!name)fail("压缩包缺少模型文件");return pack[name];
}
const modelUnit={micron:.001,micrometer:.001,millimeter:1,centimeter:10,meter:1000,inch:25.4,foot:304.8};
function checkedXML(bytes){
  const source=text(bytes);if(/<!DOCTYPE|<!ENTITY/i.test(source))fail("模型包含不支持的 XML 外部声明");
  return source;
}
function cleanParts(root,name){
  if(!root)fail("无法解码模型");const parts=[];let total=0;
  root.updateMatrixWorld(true);
  root.traverseVisible(obj=>{
    if(!obj.isMesh&&!obj.isPoints)return;
    if(obj.isSkinnedMesh||obj.isInstancedMesh)fail("请先将骨骼动画和实例烘焙为静态网格");
    const src=obj.geometry, pos=src?.attributes.position, count=src?.index?.count??pos?.count;
    if(!pos||!pos.count||!count||obj.isMesh&&count%3)fail("模型坐标或面片数量无效");
    if((total+=count)>MAX*3||pos.count>MAX||parts.length>=8192)fail("请简化模型后再打开");
    if(src.index)for(let i=0;i<count;i++){const n=src.index.getX(i);if(!Number.isInteger(n)||n<0||n>=pos.count)fail("面片引用越界");}
    const g=src.clone();
    if(g.attributes.position.isInterleavedBufferAttribute){
      const p=new Float32Array(pos.count*3),v=new Vector3();
      for(let i=0;i<pos.count;i++)v.fromBufferAttribute(pos,i).toArray(p,3*i);g.setAttribute("position",new Float32BufferAttribute(p,3));
    }
    g.applyMatrix4(obj.matrixWorld);
    if(!g.attributes.position.array.every(Number.isFinite))fail("模型数据包含无效坐标");
    if(obj.isMesh && obj.matrixWorld.determinant()<0){
      if(!g.index)g.setIndex(Array.from({length:count},(_,i)=>i));
      const ids=g.index.array;for(let j=0;j<count;j+=3)[ids[j+1],ids[j+2]]=[ids[j+2],ids[j+1]];
    }
    if(!g.attributes.normal&&obj.isMesh)g.computeVertexNormals();
    const material=Array.isArray(obj.material)?obj.material.map(m=>m.clone()):obj.material.clone();
    const part=obj.isPoints?new Points(g,material):new Mesh(g,material);
    part.name=obj.name||name;part.userData.scalarFields=obj.userData.scalarFields||[];
    part.userData.properties={...obj.userData.properties,"来源":name,"源节点":obj.name||"未命名"};
    for(const [k,v] of Object.entries(obj.userData))if(["string","number","boolean"].includes(typeof v)&&!k.startsWith("_"))part.userData.properties[k]=v;
    const maps=new Set();for(const m of [material].flat())for(const value of Object.values(m))if(value?.isTexture)maps.add(value);
    part.userData.kantuOwnedMaps=Array.from(maps);parts.push(part);
  });
  if(!parts.length)fail("文件没有可绘制的静态面或点集");return parts;
}
async function decode(name,bytes,files={}){
  if(!bytes?.length||bytes.length>128*1024*1024)fail("模型为空或超过 128 MiB");
  const ext=suffix(name), data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  const manager=new LoadingManager(),urls=new Map();let waitForMaps=null, imported,finalize,bad;
  const dir=name.slice(0,name.lastIndexOf("/")+1);
  manager.onStart=()=>{waitForMaps=new Promise(resolve=>{finalize=resolve;});};
  manager.onLoad=()=>finalize?.();manager.onError=()=>{bad=true;};
  manager.setURLModifier(url=>{
    if(/^(blob:|data:)/i.test(url))return url;
    const id=dir+decodeURIComponent(url.replace(/^(?:[.][/])+/g,""));
    if(!Object.hasOwn(files,id))fail("外部纹理或缓冲区未包含在本地模型包内");
    if(!urls.has(id))urls.set(id,URL.createObjectURL(new Blob([files[id]])));return urls.get(id);
  });
  try {
    if(ext==="ply")imported=ply(bytes);
    else if(ext==="off"||ext==="coff")imported=off(bytes);
    else if(ext==="xyz")imported=xyz(bytes);
    else if(ext==="3mf"){
      const xml=checkedXML(checkedArchive(bytes,/^3d\/[^/]+[.]model$/i));
      const unit=/<model\b[^>]*\bunit=["']([^"']+)["']/i.exec(xml)?.[1]||"millimeter";
      if(!Object.hasOwn(modelUnit,unit))fail("未知的 3MF 文件单位");
      imported=new ThreeMFLoader(manager).parse(data);imported.scale.multiplyScalar(modelUnit[unit]);
    }else if(ext==="amf"){
      const xml=bytes[0]===80?checkedArchive(bytes,/[.]amf$/i):bytes; checkedXML(xml);
      imported=new AMFLoader(manager).parse(xml.slice().buffer);
    }else if(ext==="vtk"||ext==="vtp"){
      // r170 sniffs 250 bytes, even for a complete legacy ASCII file smaller than that.
      let view=data;
      if(bytes.length<250){
        const head=text(bytes);
        if(!head.startsWith("<?xml")&&!/^ASCII\s*$/im.test(head))fail("二进制 VTK 内容过短");
        const padded=new Uint8Array(250).fill(32);padded.set(bytes);view=padded.buffer;
      }
      const g=new VTKLoader(manager).parse(view);imported=new Mesh(g,new MeshStandardMaterial({side:DoubleSide,vertexColors:!!g.attributes.color}));
    }else if(ext==="wrl"||ext==="vrml"){
      imported=new VRMLLoader(manager).parse(text(bytes),"");imported.scale.multiplyScalar(1000);
    }else if(ext==="dae"){
      const doc=checkedXML(bytes);const meta=new DOMParser().parseFromString(doc,"application/xml");
      imported=new ColladaLoader(manager).parse(doc,"").scene;
      if(meta.querySelector("asset > up_axis")?.textContent.trim()==="X_UP")imported.rotateZ(Math.PI/2);
      imported.scale.multiplyScalar(1000);
    }else if(ext==="3ds"){imported=new TDSLoader(manager).parse(data,"");imported.rotateX(-Math.PI/2);
    }else if(ext==="fbx"){
      imported=new FBXLoader(manager).parse(data,"");
      const settings=imported.userData;const cm=settings.unitScaleFactor;
      const axis=Number(settings.upAxis??1), sign=Number(settings.upAxisSign??1);
      if(![0,1,2].includes(axis)||![1,-1].includes(sign)||cm!==undefined&&(!Number.isFinite(cm)||cm<=0))fail("FBX 轴向或长度单位无效");
      const transform=new Group();transform.add(imported);
      if(axis===0)transform.rotation.z=sign*Math.PI/2;
      if(axis===2)transform.rotation.x=-sign*Math.PI/2;
      if(axis===1&&sign===-1)transform.rotation.x=Math.PI;
      transform.scale.setScalar(cm===undefined?1:cm*10);imported=transform;
    }else if(ext==="gltf"||ext==="glb"){
      const result=await new GLTFLoader(manager).parseAsync(data,"");imported=result.scene; imported.scale.multiplyScalar(1000);
    }else if(ext==="obj"){
      const obj=text(bytes);const mt=/^mtllib\s+(.+)$/m.exec(obj);const loader=new OBJLoader(manager);
      if(mt){const id=dir+mt[1].trim();if(!Object.hasOwn(files,id))fail("请将 OBJ、MTL 和贴图在本地打包为 ZIP");
        const mats=new MTLLoader(manager).parse(text(files[id]),"");mats.preload();loader.setMaterials(mats);}
      imported=loader.parse(obj);
    }else if(ext==="stl"){
      const g=new STLLoader(manager).parse(data);imported=new Mesh(g,new MeshStandardMaterial({side:DoubleSide}));
    }else fail("无法识别此网格格式");
    if(waitForMaps)await waitForMaps;if(bad)fail("有纹理或缓冲区未能解码，已保留原场景");
    return cleanParts(imported,name);
  }finally{for(const url of urls.values())URL.revokeObjectURL(url);}
}
window.KantuExtendedMesh={decode,packageFiles,types:{CanvasTexture, EdgesGeometry, Points, PointsMaterial, SRGBColorSpace}};
