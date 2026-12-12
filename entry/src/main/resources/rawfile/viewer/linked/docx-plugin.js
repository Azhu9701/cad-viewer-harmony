(() => {
  const manifest = {
    id: 'kantu.docx', name: 'Word 文档预览', version: '1.0.0', apiVersion: 1, source: 'builtin',
    extensions: ['docx'], locations: ['page'],
  };

  async function localDocument(bytes, signal) {
    const zip = await JSZip.loadAsync(bytes);
    if (!zip.file('word/document.xml')) throw new Error('文件缺少 DOCX 正文');
    let modified = false;
    for (const [name, entry] of Object.entries(zip.files)) {
      signal.throwIfAborted();
      if (entry.dir || !name.endsWith('.rels')) continue;
      const xml = new DOMParser().parseFromString(await entry.async('string'), 'application/xml');
      if (xml.querySelector('parsererror')) throw new Error('DOCX 引用文件无法读取');
      const external = [...xml.getElementsByTagNameNS('*', 'Relationship')].filter((item) =>
        item.getAttribute('TargetMode')?.toLowerCase() === 'external' ||
        /^[a-z][a-z0-9+.-]*:/i.test(item.getAttribute('Target') ?? '') ||
        (item.getAttribute('Target') ?? '').startsWith('//'));
      if (!external.length) continue;
      external.forEach((node) => node.remove());
      zip.file(name, new XMLSerializer().serializeToString(xml));
      modified = true;
    }
    return modified ? zip.generateAsync({ type: 'arraybuffer' }) : bytes;
  }

  const button = (title) => {
    const element = document.createElement('button');
    element.className = 'chip';
    element.type = 'button';
    element.textContent = title;
    return element;
  };

  async function render({ bytes, target, signal }) {
    target.textContent = '正在排版 DOCX…';
    const documentBytes = await localDocument(bytes, signal);
    signal.throwIfAborted();
    const root = document.createElement('div');
    root.className = 'docx-preview';
    const styles = document.createElement('div');
    const pagesHost = document.createElement('div');
    pagesHost.className = 'docx-viewport';
    root.append(styles, pagesHost);
    await docx.renderAsync(documentBytes, pagesHost, styles, {
      className: 'kantu-docx-page', inWrapper: true, breakPages: true,
      ignoreLastRenderedPageBreak: false, useBase64URL: true, renderAltChunks: false,
    });
    signal.throwIfAborted();
    const pages = [...pagesHost.querySelectorAll('section.kantu-docx-page')];
    if (!pages.length) throw new Error('DOCX 没有可显示的页面');
    const toolbar = document.createElement('div');
    toolbar.className = 'docx-toolbar';
    const previous = button('上一页');
    const next = button('下一页');
    const label = document.createElement('span');
    label.setAttribute('aria-live', 'polite');
    toolbar.append(previous, label, next);
    root.prepend(toolbar);
    let page = 1;
    function goTo(location) {
      if (location?.kind !== 'page' || !Number.isInteger(location.page) ||
        location.page < 1 || location.page > pages.length) return false;
      page = location.page;
      pages.forEach((element, index) => { element.hidden = index !== page - 1; });
      label.textContent = `第 ${page} 页 / 共 ${pages.length} 页`;
      previous.disabled = page === 1;
      next.disabled = page === pages.length;
      pagesHost.scrollTo(0, 0);
      return true;
    }
    previous.onclick = () => goTo({ kind: 'page', page: page - 1 });
    next.onclick = () => goTo({ kind: 'page', page: page + 1 });
    target.replaceChildren(root);
    goTo({ kind: 'page', page: 1 });
    return {
      goTo,
      resize({ width }) {
        for (const element of pages) {
          const pageWidth = Number.parseFloat(getComputedStyle(element).minWidth);
          if (width > 0 && pageWidth > 0) element.style.zoom = String(Math.min(1, width / pageWidth));
        }
      },
      destroy() { root.remove(); },
    };
  }

  PreviewPlugins.registerBuiltin(manifest, { render });
})();
