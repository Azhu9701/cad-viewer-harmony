(() => {
  'use strict';

  function child(node, name) {
    return Array.from(node.children).find((element) => element.localName === name);
  }

  function element(name, text) {
    const node = document.createElement(name);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderMeshes(link, item, resolveMesh, openMesh) {
    const references = new Map();
    const visuals = [];
    for (const part of link.children) {
      if (part.localName !== 'visual' && part.localName !== 'collision') continue;
      const role = part.localName === 'visual' ? '显示' : '碰撞';
      const geometry = child(part, 'geometry');
      const shape = geometry?.firstElementChild;
      const filename = shape?.localName === 'mesh' && shape.getAttribute('filename')?.trim();
      if (filename) {
        if (!references.has(filename)) references.set(filename, { roles: new Set() });
        references.get(filename).roles.add(role);
      }
      if (part.localName === 'visual' && shape) visuals.push({ part, shape, reference: references.get(filename) });
    }
    for (const [filename, reference] of references) {
      const row = element('div');
      const label = `${Array.from(reference.roles).join('／')}网格 ${filename}`;
      let resolved;
      let statusText = '';
      try {
        if (resolveMesh) {
          resolved = reference.entry = resolveMesh(filename);
          if (!resolved) statusText = '（未找到匹配文件）';
        }
      } catch {
        statusText = '（引用解析失败）';
      }
      if (resolved && openMesh) {
        const button = element('button', label);
        button.type = 'button';
        const status = element('span');
        status.setAttribute('role', 'status');
        button.addEventListener('click', async () => {
          button.disabled = true;
          status.textContent = ' 正在打开…';
          try {
            await openMesh(resolved, filename);
            status.textContent = '';
          } catch (error) {
            status.textContent = ` 打开失败：${error?.message || String(error)}`;
          } finally {
            button.disabled = false;
          }
        });
        row.append(button, status);
      } else {
        row.textContent = label + statusText;
      }
      item.append(row);
    }
    return visuals;
  }

  function jointDescription(joint) {
    const type = joint.getAttribute('type') || '类型未指定';
    const axis = child(joint, 'axis')?.getAttribute('xyz');
    const limit = child(joint, 'limit');
    const linear = type === 'prismatic';
    const unit = linear ? 'm' : 'rad';
    const limitFields = [['lower', '下限', unit], ['upper', '上限', unit],
      ['effort', linear ? '最大力' : '最大扭矩', linear ? 'N' : 'N·m'], ['velocity', '最大速度', unit + '/s']];
    const fields = [joint.getAttribute('name') || '未命名关节', type];
    if (axis) fields.push(`轴 ${axis}`);
    for (const [key, label, suffix] of limitFields) {
      if (type === 'continuous' && (key === 'lower' || key === 'upper')) continue;
      if (limit?.hasAttribute(key)) fields.push(`${label} ${limit.getAttribute(key)} ${suffix}`);
    }
    const mimic = child(joint, 'mimic');
    if (mimic) fields.push(`跟随 ${mimic.getAttribute('joint')}`);
    return fields.join(' · ');
  }

  function treeList() {
    const list = element('ul');
    list.style.paddingInlineStart = '1em';
    return list;
  }

  function renderUrdf(arrayBuffer, container, { resolveMesh, openMesh, loadMesh } = {}) {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(arrayBuffer);
    if (/<!DOCTYPE\b/i.test(text.replace(/<!--[\s\S]*?-->/g, ''))) {
      throw new Error('URDF 含有文档类型声明。');
    }
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    const robot = xml.documentElement;
    if (robot?.localName !== 'robot' || xml.getElementsByTagName('parsererror').length) {
      throw new Error('URDF XML 无效或缺少 robot 根节点。');
    }

    const links = new Map();
    const joints = [];
    for (const node of robot.children) {
      if (node.localName === 'joint') joints.push(node);
      if (node.localName !== 'link') continue;
      const name = node.getAttribute('name');
      if (!name || links.has(name)) throw new Error(`URDF 连杆名称缺失或重复：${name || '空'}`);
      links.set(name, { name, node, children: [], joint: null });
    }
    if (!links.size) throw new Error('URDF 未定义连杆。');
    for (const joint of joints) {
      const name = joint.getAttribute('name') || '未命名关节';
      const parent = links.get(child(joint, 'parent')?.getAttribute('link'));
      const link = links.get(child(joint, 'child')?.getAttribute('link'));
      if (!parent || !link) throw new Error(`URDF 关节引用了未知连杆：${name}`);
      if (link.joint) throw new Error(`URDF 连杆有多个父关节：${link.name}`);
      link.joint = joint;
      link.parent = parent;
      parent.children.push(link);
    }
    const roots = Array.from(links.values()).filter((link) => !link.joint);
    const visit = [...roots];
    for (let i = 0; i < visit.length; i++) {
      for (const link of visit[i].children) visit.push(link);
    }
    if (visit.length !== links.size) throw new Error('URDF 连杆关系存在循环。');

    const heading = element('h3', robot.getAttribute('name') || 'URDF 机器人');
    const count = element('p', `${links.size} 个连杆 · ${joints.length} 个关节`);
    const tree = treeList();
    const branchLists = new Map(roots.map((link) => [link, tree]));
    for (const link of visit) {
      const item = element('li');
      item.append(element('strong', link.name));
      if (link.joint) item.append(element('div', jointDescription(link.joint)));
      link.visuals = renderMeshes(link.node, item, resolveMesh, openMesh);
      if (link.children.length) {
        const branch = treeList();
        item.append(branch);
        for (const next of link.children) branchLists.set(next, branch);
      }
      branchLists.get(link).append(item);
    }
    if (!window.UrdfPose || !window.Urdf3D) {
      container.replaceChildren(heading, count, tree);
      return;
    }
    const title = element('div');
    title.className = 'urdf-title';
    title.append(heading, count);
    const pose = element('div');
    pose.className = 'urdf-pose';
    const details = element('details');
    details.className = 'urdf-tree';
    details.append(element('summary', '连杆、关节与原始网格'), tree);
    container.replaceChildren(title, pose, details);
    try {
      return window.UrdfPose.mount(pose, { visit, text, loadMesh, child, element });
    } catch (error) {
      pose.textContent = `姿态预览不可用 · ${error.message}`;
      details.open = true;
    }
  }

  function cvmBuffer(triangles) {
    const output = new DataView(new ArrayBuffer(8 + triangles * 36));
    output.setUint32(0, 0x43564d31);
    output.setUint32(4, triangles, true);
    return output;
  }

  function binaryStl(input, triangles) {
    if (!triangles) throw new Error('STL 未包含三角形。');
    const output = cvmBuffer(triangles);
    for (let triangle = 0; triangle < triangles; triangle++) {
      const sourceStart = 84 + triangle * 50 + 12;
      const outputStart = 8 + triangle * 36;
      for (let coordinate = 0; coordinate < 36; coordinate += 4) {
        const value = input.getFloat32(sourceStart + coordinate, true);
        if (!Number.isFinite(value)) throw new Error('STL 顶点坐标无效。');
        output.setFloat32(outputStart + coordinate, value, true);
      }
    }
    return output.buffer;
  }

  function asciiStl(arrayBuffer) {
    const text = new TextDecoder().decode(arrayBuffer).trimEnd();
    const number = /[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:e[+-]?[0-9]+)?/.source;
    const triple = `(${number})\\s+(${number})\\s+(${number})`;
    const vertex = `vertex\\s+${triple}`;
    const facet = new RegExp('\\s*facet\\s+normal\\s+' + triple + '\\s+outer\\s+loop\\s+' + [vertex, vertex, vertex, 'endloop', 'endfacet'].join('\\s+') + '\\b', 'iy');
    const start = /\s*solid(?:[ \t]+[^\r\n]*)?(?:\r\n?|\n)/iy;
    const end = /\s*endsolid(?:[ \t]+[^\r\n]*)?(?=\r|\n|$)/iy;
    const positions = [];
    let offset = 0;
    while (offset < text.length) {
      start.lastIndex = offset;
      if (!start.test(text)) throw new Error('STL 格式无效或文件不完整。');
      facet.lastIndex = start.lastIndex;
      let match = facet.exec(text);
      let endOfFacets = start.lastIndex;
      while (match) {
        endOfFacets = facet.lastIndex;
        for (let coordinate = 4; coordinate <= 12; coordinate++) {
          const value = Math.fround(Number(match[coordinate]));
          if (!Number.isFinite(value)) throw new Error('STL 顶点坐标无效。');
          positions.push(value);
        }
        match = facet.exec(text);
      }
      end.lastIndex = endOfFacets;
      if (!end.test(text)) throw new Error('ASCII STL 三角形定义无效或缺少 endsolid。');
      offset = end.lastIndex;
    }
    if (!positions.length) throw new Error('STL 未包含三角形。');
    const output = cvmBuffer(positions.length / 9);
    positions.forEach((value, index) => output.setFloat32(8 + index * 4, value, true));
    return output.buffer;
  }

  function stlToMesh(arrayBuffer) {
    const input = new DataView(arrayBuffer);
    if (input.byteLength >= 84) {
      const triangles = input.getUint32(80, true);
      if (input.byteLength === 84 + triangles * 50) return binaryStl(input, triangles);
    }
    return asciiStl(arrayBuffer);
  }

  window.RobotoStructure = { renderUrdf, stlToMesh };
})();
