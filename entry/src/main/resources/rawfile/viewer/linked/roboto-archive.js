(() => {
  const previewRoot = 'https://cadviewer.local/roboto/gerber/';
  const layerExtension = /\.(?:G(?:TL|BL|TO|BO|TS|BS|TP|BP|KO|DL|DD|[12])|DRL)$/i;
  const textExtension = /\.(?:json|txt)$/i;
  const maxArchiveBytes = 32 * 1024 * 1024;
  const maxUnpackedBytes = 64 * 1024 * 1024;
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  function unpack(buffer) {
    if (!window.fflate) throw new Error('离线 ZIP 解包组件未加载');
    if (buffer.byteLength > maxArchiveBytes) throw new Error('ZIP 超过 32 MiB 查看上限');
    const names = new Set();
    let unpackedBytes = 0;
    const files = window.fflate.unzipSync(new Uint8Array(buffer), {
      filter({ name, originalSize }) {
        if (name.endsWith('/')) return false;
        if (names.has(name) || names.size >= 128 || /(^[\/]|[\\:\x00-\x1f]|(^|\/)\.\.?(\/|$))/.test(name) || name === '__proto__') {
          throw new Error('ZIP 包含重复、不受支持或过多的成员名');
        }
        names.add(name);
        unpackedBytes += originalSize;
        if (unpackedBytes > maxUnpackedBytes) throw new Error('ZIP 解包内容超过 64 MiB 查看上限');
        return true;
      },
    });
    // The original camera ZIP uses GBK bytes without the UTF-8 flag.
    // fflate returns those bytes as Latin-1. Restore the known Roboto folder.
    return Object.entries(files).map(([name, bytes]) => ({
      name: name.replace(/^45¶È°²×°Ïà»ú\//, '45度安装相机/'),
      bytes,
    }));
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
    return (crc ^ 0xffffffff) >>> 0;
  }

  function make(doc, tag, label, style) {
    const node = doc.createElement(tag);
    if (label) node.textContent = label;
    if (style) Object.assign(node.style, style);
    return node;
  }

  function button(doc, label) {
    const node = make(doc, 'button', label);
    node.className = 'chip';
    node.type = 'button';
    return node;
  }

  function sizeLabel(bytes) {
    return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KiB`;
  }

  function renderMembers(doc, root, entries, openMember) {
    const list = make(doc, 'ul', '', { listStyle: 'none', padding: '0' });
    const status = make(doc, 'p');
    status.setAttribute('role', 'status');
    for (const { name, bytes } of entries) {
      const item = make(doc, 'li', '', { marginBottom: '8px', overflowWrap: 'anywhere' });
      const label = `${name} · ${sizeLabel(bytes.length)}`;
      if (/\.sldprt$/i.test(name) && typeof openMember === 'function') {
        const action = button(doc, label);
        Object.assign(action.style, { width: '100%', textAlign: 'left', overflowWrap: 'anywhere' });
        action.onclick = async () => {
          action.disabled = true;
          status.textContent = '';
          try {
            await openMember(name, bytes);
          } catch (error) {
            status.textContent = `无法打开成员：${error?.message || error}`;
          } finally {
            action.disabled = false;
          }
        };
        item.append(action);
      } else {
        item.textContent = label;
      }
      list.append(item);
    }
    root.append(list, status);
  }

  function sourceText(bytes, isJson) {
    const limit = 1024 * 1024;
    const text = new TextDecoder().decode(bytes.subarray(0, limit));
    if (bytes.length > limit) return `${text}\n\n（已显示前 1 MiB）`;
    if (!isJson) return text;
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return `JSON 解析失败，以下为原文。\n\n${text}`;
    }
  }

  async function renderLayers(doc, root, entries) {
    const members = entries.filter(({ name }) => layerExtension.test(name) || textExtension.test(name));
    const controls = make(doc, 'div', '', { display: 'flex', flexWrap: 'wrap', gap: '8px' });
    const select = make(doc, 'select', '', { width: '100%', display: 'block' });
    select.className = 'chip';
    select.setAttribute('aria-label', 'PCB 图层或数据文件');
    for (const [index, { name, bytes }] of members.entries()) {
      const option = make(doc, 'option', `${name} · ${sizeLabel(bytes.length)}`);
      option.value = String(index);
      select.append(option);
    }
    const source = button(doc, '查看原文');
    const zoom = button(doc, '放大至 2 倍');
    const viewport = make(doc, 'div', '', { marginTop: '10px', overflow: 'auto' });
    controls.append(select, source, zoom);
    root.append(controls, viewport);
    let manifestPromise;
    let showingSource = false;
    let revision = 0;

    async function display() {
      const request = ++revision;
      const { name, bytes } = members[Number(select.value)];
      const isLayer = layerExtension.test(name);
      source.style.display = isLayer ? '' : 'none';
      source.textContent = showingSource ? '返回图层预览' : '查看原文';
      zoom.style.display = 'none';
      viewport.scrollLeft = 0;
      if (!isLayer || showingSource) {
        viewport.replaceChildren(make(doc, 'pre', sourceText(bytes, /\.json$/i.test(name)), {
          margin: '0', padding: '12px', maxHeight: '44vh', overflow: 'auto',
          whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', background: 'var(--bg, #14171c)',
        }));
        return;
      }

      const status = make(doc, 'p', '正在读取离线图层…');
      status.setAttribute('role', 'status');
      viewport.replaceChildren(status);
      try {
        manifestPromise ||= fetch(`${previewRoot}manifest.json`).then((response) => {
          if (!response.ok) throw new Error('离线图层索引读取失败');
          return response.json();
        });
        const { previews } = await manifestPromise;
        if (request !== revision) return;
        const layer = previews?.[name];
        if (!layer || !/^layer-(?:0[1-9]|1[0-6])\.svg$/.test(layer.file) ||
            layer.size !== bytes.length || layer.crc32 !== crc32(bytes)) {
          status.textContent = '该成员没有匹配的离线图层，可查看原文。';
          return;
        }
        const image = make(doc, 'img', '', {
          display: 'block', width: '100%', height: 'auto',
          background: '#111820', borderRadius: '8px',
        });
        image.alt = `${name} 图层预览`;
        image.onload = () => {
          if (request !== revision) return;
          zoom.style.display = '';
          zoom.textContent = '放大至 2 倍';
          zoom.setAttribute('aria-pressed', 'false');
          zoom.onclick = () => {
            const enlarged = image.style.width === '200%';
            image.style.width = enlarged ? '100%' : '200%';
            zoom.textContent = enlarged ? '放大至 2 倍' : '恢复适应宽度';
            zoom.setAttribute('aria-pressed', String(!enlarged));
            if (enlarged) viewport.scrollLeft = 0;
          };
        };
        image.onerror = () => {
          if (request === revision) {
            status.textContent = '离线图层图片读取失败，可查看原文。';
            viewport.replaceChildren(status);
          }
        };
        viewport.replaceChildren(image);
        image.src = `${previewRoot}${layer.file}`;
      } catch {
        if (request === revision) status.textContent = '离线图层索引读取失败，可查看原文。';
      }
    }

    select.onchange = () => {
      showingSource = false;
      void display();
    };
    source.onclick = () => {
      showingSource = !showingSource;
      void display();
    };
    await display();
  }

  async function render(arrayBuffer, container, { openMember } = {}) {
    const entries = unpack(arrayBuffer);
    const doc = container.ownerDocument;
    const root = make(doc, 'div');
    const count = make(doc, 'p', `${entries.length} 个文件`, { color: 'var(--muted, #98a2ae)' });
    root.append(count);
    container.replaceChildren(root);
    if (entries.some(({ name }) => layerExtension.test(name))) {
      await renderLayers(doc, root, entries);
    } else {
      renderMembers(doc, root, entries, openMember);
    }
  }

  window.RobotoArchive = { render };
})();
