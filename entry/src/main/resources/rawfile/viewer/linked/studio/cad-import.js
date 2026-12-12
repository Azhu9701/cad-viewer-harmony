// SPDX-License-Identifier: GPL-3.0-or-later
// The STEP viewer owns OCCT and its WASM memory. Reuse it for these two readers.
(() => {
  "use strict";
  const matches = name => /[.](?:igs|iges|brep)$/i.test(name || "");
  const options = { linearUnit: "millimeter", linearDeflectionType: "bounding_box_ratio",
    linearDeflection: 0.001, angularDeflection: 0.25 };
  let opening = false;

  function checkSource(bytes, brep) {
    if (!(bytes instanceof Uint8Array) || !bytes.length) throw Error("文件为空，请重新选择三维文件。");
    if (bytes.byteLength > 128 * 1024 * 1024) throw Error("单个文件不能超过 128 MiB。");
    const decoder = new TextDecoder("latin1");
    const start = decoder.decode(bytes.subarray(0, 2048));
    const end = decoder.decode(bytes.subarray(Math.max(0, bytes.length - 2048)));
    if (brep) {
      if (!/CASCADE Topology V[0-9]+/.test(start)) {
        throw Error("需要 Open CASCADE 文本 BREP，不支持二进制 BREP 或其他内核的同名文件。");
      }
      if (!/[+ie-][0-9]+ +[0-9]+[ ]*$/.test(end.trimEnd())) throw Error("BREP 末尾缺少根形状，请检查文件是否完整。");
    } else {
      // IGES records are 80 bytes. Check the Start and Terminate sections without
      // building a decoded string the size of the entire CAD file.
      if (!/^.{72}S *[0-9]+/.test(start) ||
          !/S *[0-9]+G *[0-9]+D *[0-9]+P *[0-9]+.{0,52}T *[0-9]+$/.test(end.trimEnd())) {
        throw Error("IGES 起始段或终止段不完整，请检查文件格式与扩展名。");
      }
    }
  }

  function finiteTriples(values, expected) {
    if (!values?.length || values.length % 3 || (expected && values.length !== expected)) return false;
    for (let i=0; i<values.length; i++) {
      if (!Number.isFinite(values[i]) || !Number.isFinite(Math.fround(values[i]))) return false;
    }
    return true;
  }

  // buildFromMeshes clears the previous scene. Validate every mesh before calling it.
  function prepare(result, format) {
    const missing = () => Error(`${format} 未读出可显示的曲面或实体。纯线框、空形状和损坏的文件无法生成三角网格。`);
    if (!result?.success || !Array.isArray(result.meshes) || !result.meshes.length) throw missing();
    const meshes=[]; let triangles=0;
    for (const source of result.meshes) {
      const points = source?.attributes?.position?.array;
      let indices = source?.index?.array;
      if (!points?.length && !indices?.length) continue;
      if (Array.isArray(indices?.[0])) indices=indices.flat();
      if (!finiteTriples(points) || !indices?.length || indices.length%3) throw missing();
      const positions = Float32Array.from(points);
      const count=positions.length/3;
      const clean = count>65535 ? new Uint32Array(indices.length) : new Uint16Array(indices.length);
      let length=0;
      for (let i=0;i<indices.length;i+=3) {
        const a=indices[i], b=indices[i+1], c=indices[i+2];
        if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c) ||
            a<0 || b<0 || c<0 || a>=count || b>=count || c>=count) throw Error(`${format} 网格索引无效。`);
        const x=positions[b*3]-positions[a*3], y=positions[b*3+1]-positions[a*3+1], z=positions[b*3+2]-positions[a*3+2];
        const u=positions[c*3]-positions[a*3], v=positions[c*3+1]-positions[a*3+1], w=positions[c*3+2]-positions[a*3+2];
        if (y*w===z*v && z*u===x*w && x*v===y*u) continue;
        clean[length++]=a;clean[length++]=b;clean[length++]=c;
      }
      if (!length) continue;
      const attributes={ position:{array:positions} };
      const normals=source.attributes.normal?.array;
      if (finiteTriples(normals, positions.length)) attributes.normal={array:normals};
      const color=source.color;
      meshes.push({ name:String(source.name || `${format} ${meshes.length+1}`), attributes,
        color:color?.length===3 && Array.from(color).every(Number.isFinite) ? color : null,
        index:{array:clean.subarray(0,length)} });
      triangles+=length/3;
    }
    if (!meshes.length) throw missing();
    return {format, meshes, triangles, unit:"mm"};
  }

  async function read(file) {
    if (!matches(file?.name)) throw Error("请选择 IGES、IGS 或 BREP 文件。");
    const brep=/[.]brep$/i.test(file.name);
    const format=brep ? "BREP" : "IGES";
    checkSource(file.bytes, brep);
    const occt=await window.KantuScene.getOcct();
    const method=brep ? "ReadBrepFile" : "ReadIgesFile";
    if (typeof occt?.[method]!=="function") throw Error(`本机三维内核未提供 ${format} 读取功能。`);
    let result;
    try { result=occt[method](file.bytes, options); }
    catch { throw Error(`${format} 解析失败，请检查文件完整性或尝试较小的模型。`); }
    return prepare(result,format);
  }

  async function open(file) {
    if (opening) throw Error("请等待当前模型加载完成。");
    opening=true;
    try {
      window.showStatus?.("正在用本机内核转换三维模型…");
      await new Promise(resolve=>setTimeout(resolve,25));
      const data=await read(file);
      window.KantuScene.load(data.meshes,file.name);
      window.KantuPMI?.clear();
      window.currentFile=file.name;
      window.KantuUI.closeAll();
      window.KantuScene.refresh();
      const unit=data.format==="BREP" ? "BREP 无单位，按毫米显示" : "已换算为毫米";
      window.showStatus?.(`${data.format} · ${data.meshes.length} 个网格 · ${data.triangles} 个三角面 · ${unit}`);
      if (data.format==="BREP") window.KantuFiles.toast(unit);
    } catch (error) {
      window.showStatus?.("未能打开三维模型");
      throw error;
    } finally { opening=false; }
  }

  window.KantuStudio.fileHandlers.push({matches,open,read});
})();
