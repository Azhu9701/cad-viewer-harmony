(() => {
  const key = 'kantu.localPreviewPlugins.v1';
  const reserved = new Set('docx pptx tmp pdf xlsx sldasm sldprt slddrw step stp stl dxf dwg zip urdf md png jpeg jpg kpreview'.split(' '));
  const files = new Map();
  let pending;
  let status = '';
  let container;
  let sample;
  let connected = false;
  let authMessage = '';
  let generation = 0;
  let nextGeneration = 0;

  const text = (value, limit) => typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= limit;
  const shape = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length && keys.every((name) => Object.hasOwn(obj, name));

  function parse(raw) {
    const value = JSON.parse(raw);
    const { id, name, version, apiVersion, publisher, extensions, permissions, renderer } = value ?? {};
    if (!shape(value, ['id','name','version','apiVersion','publisher','extensions','permissions','renderer']) ||
        !text(id, 80) || !/^[a-z][a-z0-9-]*(?:[.][a-z][a-z0-9-]*)+$/.test(id) ||
        !text(name, 60) || !text(publisher, 60) || !text(version, 24) || !/^[0-9]+[.][0-9]+[.][0-9]+$/.test(version) ||
        apiVersion !== 1 || !Array.isArray(extensions) || extensions.length !== 1 ||
        !text(extensions[0], 20) || !/^[a-z][a-z0-9-]+$/.test(extensions[0]) || (reserved.has(extensions[0]) || window.ImagePreview?.supports(extensions[0])) ||
        !Array.isArray(permissions) || permissions.length !== 1 || permissions[0] !== 'read-current-file') {
      throw new Error('插件声明无效，或所选格式已有内置查看器');
    }
    if (!shape(renderer, ['type','key','columns']) || renderer.type !== 'json-table' ||
        !Array.isArray(renderer.columns) || renderer.columns.length < 1 || renderer.columns.length > 12 ||
        !renderer.columns.every((col) => shape(col, ['field','label']) && text(col.field, 32) &&
          /^[A-Za-z][A-Za-z0-9_]*$/.test(col.field) && text(col.label, 40)) ||
        new Set(renderer.columns.map((col) => col.field)).size !== renderer.columns.length ||
        !renderer.columns.some((col) => col.field === renderer.key)) {
      throw new Error('插件必须声明合法的 JSON 表格列和定位键');
    }
    return value;
  }

  function element(tag, value = '') {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  }

  function verifyAvailable(manifest) {
    for (const item of PreviewPlugins.describe()) {
      if (item.id === manifest.id || item.extensions.some((kind) => manifest.extensions.includes(kind))) {
        throw new Error('这个插件或文件格式已安装');
      }
    }
  }

  function register(record) {
    const manifest = parse(record.raw);
    verifyAvailable(manifest);
    PreviewPlugins.registerExternal({ ...manifest, source: 'local', locations: ['row'] }, {
      render({ bytes, target, signal }) {
        if (bytes.byteLength > 4 * 1024 * 1024) throw new Error('当前插件支持 4 MB 以内的原件');
        signal.throwIfAborted();
        const rows = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
        if (!Array.isArray(rows) || rows.length > 5000 || rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
          throw new Error('原件须为包含对象的 JSON 数组，最多 5000 行');
        }
        const { columns, key: keyField } = manifest.renderer;
        const panel = element('section');
        panel.append(element('h3', manifest.name));
        const table = element('table');
        const head = table.createTHead().insertRow();
        for (const column of columns) head.append(element('th', column.label));
        const body = table.createTBody();
        const entries = [];
        const cellValue = (row, field) => {
          const value = Object.hasOwn(row, field) ? row[field] : null;
          return ['string','number','boolean'].includes(typeof value) ? String(value) : '';
        };
        for (const row of rows) {
          const item = body.insertRow();
          entries.push({ key: cellValue(row, keyField), item });
          for (const column of columns) item.insertCell().textContent = cellValue(row, column.field);
        }
        panel.append(table);
        target.replaceChildren(panel);
        return {
          goTo(location) {
            if (location?.kind !== 'row' || typeof location.key !== 'string' || !location.key) return false;
            const matching = entries.filter((entry) => entry.key === location.key);
            if (matching.length !== 1) return false;
            entries.forEach(({ item }) => item.classList.toggle('linked-target', item === matching[0].item));
            matching[0].item.scrollIntoView({ block: 'nearest' });
            return true;
          },
          destroy() { panel.remove(); },
        };
      },
    });
    files.set(manifest.id, record);
  }

  function action(label, perform) {
    const button = element('button', label);
    button.className = 'chip';
    button.type = 'button';
    button.onclick = perform;
    return button;
  }

  function renderSample() {
    if (!sample) return;
    container.append(element('h3', '从样例生成预览插件'),
      element('p', '样例格式 .' + sample.extension),
      element('p', '发送给采了么模型的内容仅包括以下结构。原件中的值留在本机。'));
    container.append(element('pre', JSON.stringify(sample.summary, null, 2)));
    const generate = action('发送结构摘要并生成', () => {
      generation = ++nextGeneration;
      status = '正在生成插件声明…';
      window.Harmony.generatePreviewPlugin(generation, sample.extension, JSON.stringify(sample.summary));
      render();
    });
    generate.disabled = Boolean(generation) || !connected;
    container.append(generate);
  }

  function extractSchema(bytes) {
    if (bytes.byteLength > 256 * 1024) throw new Error('请选择 256 KB 以内的 JSON 样件');
    const source = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!Array.isArray(source) || !source.length || source.some((row) => !row || typeof row !== 'object' || Array.isArray(row))) {
      throw new Error('首版支持 JSON 对象数组样件');
    }
    const rows = source.slice(0, 20);
    const fields = [...new Set(rows.flatMap((row) => Object.keys(row)))].filter((field) => /^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(field));
    if (fields.length > 64) throw new Error('样例字段超过 64 个');
    const summary = fields.map((field) => {
      const values = rows.map((row) => Object.hasOwn(row, field) ? row[field] : undefined);
      const scalars = values.filter((value) => ['string','number','boolean'].includes(typeof value));
      return { field, types: [...new Set(scalars.map((value) => typeof value))],
        unique: scalars.length === rows.length && scalars.every((value) => String(value).trim()) &&
          new Set(scalars.map(String)).size === rows.length };
    }).filter((entry) => entry.types.length);
    if (!summary.some((entry) => entry.unique)) throw new Error('找不到可用作定位键的唯一字段');
    return { rowCount: rows.length, fields: summary };
  }

  function render() {
    if (!container?.isConnected) return;
    container.replaceChildren(action('选择插件包', () => window.Harmony.pickPreviewPlugin()),
      action('选文件生成预览插件', () => window.Harmony.pickPreviewSample()));
    container.append(action(connected ? '重新授权采了么' : '登录采了么', () => window.Harmony.loginCaileme()),
      action('授权与用量', () => window.Harmony.manageCaileme()));
    if (authMessage) container.append(element('p', authMessage));
    if (status) container.append(element('p', status));
    renderSample();
    if (pending) {
      const { manifest, file, digest, raw } = pending;
      container.append(element('h3', '确认安装 ' + manifest.name),
        element('p', `发布者（包内声明） ${manifest.publisher} · 版本 ${manifest.version}`),
        element('p', `本地文件 ${file} · 格式 .${manifest.extensions[0]}`),
        element('p', '权限：只读当前打开的原件'), element('p', `SHA-256 ${digest}`));
      if (pending.generated) {
        container.append(element('pre', raw), action('另存 .kpreview', () => window.Harmony.saveGeneratedPlugin(file, raw)));
      }
      container.append(
        action('确认安装', () => {
          try {
            verifyAvailable(manifest);
            const record = { raw, file, digest };
            localStorage.setItem(key, JSON.stringify([...files.values(), record]));
            register(record);
            status = '已安装 ' + manifest.name;
            pending = undefined;
          } catch (error) { status = error.message; }
          render();
        }), action('取消安装', () => { pending = undefined; status = '已取消安装'; render(); }));
    }
    container.append(element('h3', '内置查看器'));
    for (const name of ['PDF 图纸与文档预览', 'Excel 工作簿预览']) container.append(element('p', name));
    const manifests = PreviewPlugins.describe();
    for (const manifest of manifests.filter(item => item.source === 'builtin')) {
      container.append(element('p', `${manifest.name || manifest.id} · .${manifest.extensions.join(' / .')}`));
    }
    const added = manifests.filter(item => item.source === 'local');
    if (added.length) container.append(element('h3', '已安装的预览插件'));
    for (const manifest of added) {
      container.append(element('p', `${manifest.extensions[0].toUpperCase()} 数据表预览 · ${manifest.name} · v${manifest.version}`));
    }
  }

  const openManager = () => {
    pending = undefined;
    sample = undefined;
    generation = 0;
    status = '';
    container = LinkedDocs.openContent('预览插件');
    render();
    window.Harmony.cailemeStatus();
  };
  window.LocalPreviewPlugins = Object.freeze({
    pickedSample(kind, raw) {
      if (container?.isConnected) this.fromSample({ kind }, () => Promise.resolve(new TextEncoder().encode(raw)));
    },
    async fromSample(entry, read) {
      openManager();
      const destination = container;
      try {
        if (!/^[a-z][a-z0-9-]+$/.test(entry.kind) || reserved.has(entry.kind)) throw new Error('该格式已有内置查看器或不支持');
        const bytes = await read();
        if (container !== destination || !destination.isConnected) return;
        sample = { extension: entry.kind, summary: extractSchema(bytes) };
      } catch (error) { if (container === destination) status = error.message; }
      render();
    },
    auth(ready, message) { connected = ready; authMessage = message; render(); },
    generated(request, raw, file, digest, error) {
      if (generation !== request || !container?.isConnected) return;
      generation = 0;
      if (error) { status = error; render(); return; }
      this.picked(raw, file, digest, true);
    },
    picked(raw, file, digest, generated = false) {
      if (!container?.isConnected) return;
      pending = undefined;
      try {
        const manifest = parse(raw);
        verifyAvailable(manifest);
        if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error('无法验证插件包摘要');
        if (generated && manifest.extensions[0] !== sample?.extension) throw new Error('生成声明的格式与原件不符');
        pending = { manifest, file, digest, raw, generated };
        status = '';
      } catch (error) { status = error.message; }
      render();
    },
    feedback(message) { status = message; render(); },
    error(message) { pending = undefined; status = message; render(); },
  });
  try {
    const records = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(records)) throw new Error('无效的插件目录');
    for (const record of records) register(record);
  } catch (error) { status = '部分已安装插件无法恢复'; }
  document.getElementById('preview-plugin-manager').addEventListener('click', openManager);
})();
