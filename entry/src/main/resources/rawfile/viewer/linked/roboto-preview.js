(() => {
  const resource = 'https://cadviewer.local/roboto/file/';
  const nameOf = (entry) => entry.path.slice(entry.path.lastIndexOf('/') + 1);
  const parentOf = (entry) => entry.path.slice(0, entry.path.lastIndexOf('/') + 1);
  const isLocal = (entry) => Number.isSafeInteger(entry.id);
  const urlFor = (entry) => isLocal(entry) ? 'https://cadviewer.local/project/file/' + entry.id : resource + entry.sha;
  let drawingId = 0;
  let currentDrawing;

  async function load(entry, signal) {
    const response = await fetch(urlFor(entry), { signal });
    if (!response.ok) throw new Error('原件无法读取');
    return response.arrayBuffer();
  }

  function paragraph(content, message) {
    const line = document.createElement('p');
    line.textContent = message;
    content.append(line);
    return line;
  }

  function addButton(content, label, callback) {
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'chip';
    action.textContent = label;
    action.onclick = callback;
    content.append(action);
  }

  function finishCad() {
    const dialog = document.getElementById('linked-doc');
    if (dialog.open) dialog.close();
    RobotoRepo.resetAssembly();
  }

  function viewPdf(entry, dock = false, partCode = "", part = null) {
    const documentKey = entry.sha || JSON.stringify([ProjectLibrary.current()?.snapshot,entry.path]);
    LinkedDocs.openPdf({ page:1, name:nameOf(entry), browse:true, dock, partCode, part, documentKey }, (page, id) => {
      if (isLocal(entry)) Harmony.renderLocalPdf(entry.id, page, id);
      else Harmony.renderRobotoPdf(entry.sha, page, id);
    });
  }

  async function previewDrawing(entry, files, content, dock, part) {
    const id = ++drawingId;
    const source = entry.path.replace(/[.][^.]+$/, '');
    const stem = nameOf(entry).replace(/[.][^.]+$/, '').toLowerCase();
    const exports = files.filter(item => item.kind === 'pdf' && nameOf(item).replace(/[.][^.]+$/, '').toLowerCase() === stem);
    const exact = exports.filter(item => item.path.slice(0,-4) === source);
    const companion = exact.length === 1 ? exact[0] : exports.length === 1 ? exports[0] : undefined;
    currentDrawing = { id, content, companion, dock, part };
    paragraph(content, '正在读取工程图原生对象…');
    try {
      const bytes = await load(entry);
      if (!content.isConnected || id!==drawingId) return;
      content.replaceChildren();
      const native = document.createElement('section'); content.append(native);
      const info = await window.SwDrawing.mount(native,bytes,nameOf(entry));
      if (info?.sheets?.length) {
        if (companion) addButton(content,'查看同编号 PDF 工程图',()=>viewPdf(companion,dock,part?.code,part));
        if (part) addButton(content,'在 3D 中定位 '+part.code,()=>RobotoRepo.locatePart(part.code));
        return;
      }
    } catch { /* Older streams can still have an embedded preview. */ }
    if (id!==drawingId || !content.isConnected) return;
    content.replaceChildren();
    paragraph(content,'正在读取内嵌预览…');
    if (isLocal(entry)) Harmony.renderLocalSwDrawing(entry.id, id);
    else Harmony.renderRobotoSwDrawing(entry.sha, id);
  }

  function showNativePreview(id, url) {
    if (id !== currentDrawing?.id || !currentDrawing.content.isConnected) return;
    const { content, companion, dock, part } = currentDrawing;
    content.replaceChildren();
    if (url) {
      paragraph(content, 'SolidWorks 原件内嵌预览');
      const image = document.createElement('img');
      image.alt = 'SolidWorks 工程图原件内嵌预览';
      image.src = url;
      content.append(image);
    } else {
      paragraph(content, '原件没有可读取的内嵌预览');
    }
    if (companion) addButton(content, '查看同编号 PDF 工程图', () => viewPdf(companion,dock,part?.code,part));
  }

  function showMarkdown(buffer, content) {
    const text = new TextDecoder().decode(buffer);
    const blocks = text.split(/\r?\n/);
    let fence;
    let list;
    for (const line of blocks) {
      if (line.trimStart().startsWith('```')) {
        if (fence) fence = undefined;
        else { fence = document.createElement('pre'); content.append(fence); }
        list = undefined;
      } else if (fence) {
        fence.append(line + '\n');
      } else if (line.startsWith('#')) {
        const match = line.match(/^(#{1,6}) +(.*)$/);
        const heading = document.createElement(match ? 'h' + Math.min(match[1].length + 1, 6) : 'p');
        heading.textContent = match ? match[2] : line;
        content.append(heading);
        list = undefined;
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        if (!list) { list = document.createElement('ul'); content.append(list); }
        const item = document.createElement('li');
        item.textContent = line.slice(2);
        list.append(item);
      } else {
        if (line.trim()) paragraph(content, line);
        list = undefined;
      }
    }
  }

  async function getMesh(entry) {
    if (entry.kind === 'stl') return RobotoStructure.stlToMesh(await load(entry));
    if (entry.kind === 'step' || entry.kind === 'stp') {
      const result = await window.readCadStep(new Uint8Array(await load(entry)));
      const meshes = result?.meshes || [];
      const size = meshes.reduce((n,mesh) => n + mesh.index.array.length, 0);
      if (!size || size%3 || size>12000000) throw new Error('STEP 无有效三角面或超出移动端比较范围');
      const data = new ArrayBuffer(8 + size * 12);
      new Uint8Array(data,0,4).set([67,86,77,49]);
      new DataView(data).setUint32(4,size/3,true);
      const xyz = new Float32Array(data,8); let offset = 0;
      for (const mesh of meshes) {
        const points = mesh.attributes.position.array;
        for (const i of mesh.index.array) {
          if (i<0 || i*3+2 >= points.length) throw new Error('STEP 顶点索引无效');
          for (let j=0;j<3;j++) xyz[offset++] = points[3*i+j];
        }
      }
      return data;
    }
    const response = await fetch('https://cadviewer.local/project/compare/'+entry.id,{cache:'no-store'});
    if (!response.ok) throw new Error('无法提取比较网格');
    return response.arrayBuffer();
  }

  async function openMeshFile(entry) {
    finishCad();
    if (entry.kind === 'step' || entry.kind === 'stp') {
      const key = isLocal(entry) ? JSON.stringify([ProjectLibrary.current().snapshot,entry.path]) : entry.sha;
      await window.openStep(urlFor(entry), nameOf(entry), key);
    } else if (entry.kind === 'stl') {
      const mesh = RobotoStructure.stlToMesh(await load(entry));
      const url = URL.createObjectURL(new Blob([mesh]));
      try { await window.openMesh(url, nameOf(entry)); } finally { URL.revokeObjectURL(url); }
    } else if (isLocal(entry) && ['sldprt', 'dxf', 'dwg'].includes(entry.kind)) {
      Harmony.openLocalCad(entry.id);
    } else if (entry.kind === 'sldprt') {
      Harmony.openRobotoPart(entry.sha, nameOf(entry));
    }
  }

  function resolveMesh(files, entry, filename) {
    const name = filename.slice(filename.lastIndexOf('/') + 1);
    const parent = parentOf(entry);
    const direct = new URL(filename, 'https://local.invalid/' + parent).pathname;
    const exact = files.find((item) => '/' + item.path === decodeURI(direct));
    if (exact) return exact;
    const matches = files.filter((item) => nameOf(item).toLowerCase() === name.toLowerCase());
    return new Set(matches.map((item) => isLocal(item) ? item.id : item.sha)).size === 1 ? matches[0] : undefined;
  }

  function archiveMember(path, bytes) {
    const name = path.slice(path.lastIndexOf('/') + 1);
    if (!name.toLowerCase().endsWith('.sldprt')) return;
    let text = '';
    for (let offset = 0; offset < bytes.length; offset += 8192) text += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    finishCad();
    Harmony.openRobotoZipPart(name, btoa(text));
  }

  async function open(entry, files, dock = false, partCode = "", part = null) {
    const name = nameOf(entry);
    if (entry.kind === 'pdf') { viewPdf(entry, dock, partCode, part); return; }
    if (entry.kind === 'xlsx') { await LinkedDocs.openWorkbook({ url: urlFor(entry), dock }); return; }
    if (entry.kind === 'sldasm') {
      finishCad();
      if (isLocal(entry)) { Harmony.openLocalCad(entry.id); return; }
      const members = files.filter((item) => parentOf(item) === parentOf(entry) && ['sldasm', 'sldprt'].includes(item.kind))
        .map((item) => ({ name: nameOf(item), sha: item.sha }));
      Harmony.openRobotoAssembly(entry.sha, name, JSON.stringify(members));
      return;
    }
    if (['step', 'stp', 'stl', 'sldprt', 'dxf', 'dwg'].includes(entry.kind)) {
      try { await openMeshFile(entry); } catch (error) { showStatus(error.message); }
      return;
    }
    const content = LinkedDocs.openContent(name, dock);
    if (entry.kind === 'slddrw') { await previewDrawing(entry, files, content, dock, part); return; }
    try {
      if (PreviewPlugins.supports(entry)) {
        await PreviewPlugins.open(entry, (signal) => load(entry, signal), content);
        return;
      }
      if (ImagePreview.supports(entry.kind)) {
        await ImagePreview.render(entry, () => load(entry), content);
        return;
      }
      const buffer = await load(entry);
      if (!content.isConnected) return;
      if (['docx', 'pptx', 'tmp'].includes(entry.kind)) {
        await RobotoOffice.render(entry.kind, buffer, content);
      } else if (entry.kind === 'zip') {
        await RobotoArchive.render(buffer, content, { openMember: archiveMember });
      } else if (entry.kind === 'urdf') {
        await RobotoStructure.renderUrdf(buffer, content, {
          loadMesh: load,
          resolveMesh: (filename) => resolveMesh(files, entry, filename),
          openMesh: (mesh) => openMeshFile(mesh),
        });
      } else if (entry.kind === 'md') {
        showMarkdown(buffer, content);

      } else {
        const details = [`${entry.kind.toUpperCase()} · ${buffer.byteLength} 字节`];
        if (entry.sha) details.push(entry.sha);
        paragraph(content, details.join(' · '));
        if (isLocal(entry) && !PreviewPlugins.supports(entry) && /^[a-z][a-z0-9-]+$/.test(entry.kind)) {
          addButton(content, '用 AI 生成预览插件', () => LocalPreviewPlugins.fromSample(entry, () => Promise.resolve(buffer)));
        }
      }
    } catch (error) {
      if (content.isConnected) { content.replaceChildren(); paragraph(content, error.message || '此原件无法预览'); }
    }
  }

  window.RobotoPreview = { open, showNativePreview, getMesh };
  window.LocalProjectPreview = { open };
})();
