(function () {
  'use strict';

  const word = 'wordprocessingml';
  const drawing = 'drawingml';
  const presentation = 'presentationml';
  const relationshipNamespaces = [
    'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'http://purl.oclc.org/ooxml/officeDocument/relationships'
  ];
  const imageTypes = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
    bmp: 'image/bmp', webp: 'image/webp'
  };

  function is(node, family, name) {
    return node && node.localName === name && (
      node.namespaceURI === `http://schemas.openxmlformats.org/${family}/2006/main` ||
      node.namespaceURI === `http://purl.oclc.org/ooxml/${family}/main`
    );
  }

  function child(node, family, name) {
    return Array.from(node.children).find((element) => is(element, family, name));
  }

  function relationId(node, attribute) {
    for (const namespace of relationshipNamespaces) {
      const id = node.getAttributeNS(namespace, attribute);
      if (id) return id;
    }
    return null;
  }

  function resolvePart(part, target) {
    if (!target) return null;
    let path;
    try {
      path = decodeURIComponent(target);
    } catch {
      return null;
    }
    if (/[:\\?#\x00-\x1f]/.test(path) || path.startsWith('//')) return null;
    const segments = path.startsWith('/') || !part ? [] : part.split('/').slice(0, -1);
    for (const segment of path.split('/')) {
      if (!segment || segment === '.') continue;
      if (segment === '..') {
        if (!segments.length) return null;
        segments.pop();
      } else {
        segments.push(segment);
      }
    }
    return segments.join('/');
  }

  function openPackage(fflate, arrayBuffer) {
    let totalBytes = 0;
    const files = fflate.unzipSync(new Uint8Array(arrayBuffer), {
      filter(entry) {
        const extension = entry.name.split('.').pop().toLowerCase();
        if (!['xml', 'rels'].includes(extension) && !Object.hasOwn(imageTypes, extension)) return false;
        totalBytes += entry.originalSize;
        if (entry.originalSize > 32 * 1024 * 1024 || totalBytes > 96 * 1024 * 1024) {
          throw new Error('Office 文件的预览内容超过大小限制。');
        }
        return true;
      }
    });
    const parser = new DOMParser();
    const imageSources = new Map();
    const get = (path) => Object.hasOwn(files, path) ? files[path] : null;

    function xml(path) {
      const bytes = get(path);
      if (!bytes) throw new Error(`Office 包缺少部件：${path}`);
      const source = fflate.strFromU8(bytes);
      if (/<!DOCTYPE/i.test(source)) throw new Error('Office XML 包含不支持的文档类型声明。');
      const parsed = parser.parseFromString(source, 'application/xml');
      if (parsed.getElementsByTagName('parsererror').length) {
        throw new Error(`无法解析 Office XML 部件：${path}`);
      }
      return parsed.documentElement;
    }

    function relationships(part) {
      const separator = part.lastIndexOf('/') + 1;
      const path = `${part.slice(0, separator)}_rels/${part.slice(separator)}.rels`;
      const result = new Map();
      if (!get(path)) return result;
      for (const item of xml(path).children) {
        if (item.localName !== 'Relationship' || item.getAttribute('TargetMode') === 'External') continue;
        const id = item.getAttribute('Id');
        const type = (item.getAttribute('Type') || '').split('/').pop();
        const target = resolvePart(part, item.getAttribute('Target'));
        if (id && target) result.set(id, { type, target });
      }
      return result;
    }

    function imageSource(path) {
      if (imageSources.has(path)) return imageSources.get(path);
      const extension = path.split('.').pop().toLowerCase();
      const bytes = get(path);
      if (!Object.hasOwn(imageTypes, extension) || !bytes || !bytes.length) return null;
      const chunks = [];
      for (let i = 0; i < bytes.length; i += 8192) {
        chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
      }
      const source = `data:${imageTypes[extension]};base64,${btoa(chunks.join(''))}`;
      imageSources.set(path, source);
      return source;
    }

    return { xml, relationships, imageSource };
  }

  function appendImage(target, reference, context) {
    const relation = context.relationships.get(relationId(reference, 'embed'));
    const source = relation && relation.type === 'image' && context.pkg.imageSource(relation.target);
    if (!source) {
      target.append('［图片无法预览］');
      return;
    }
    const image = target.ownerDocument.createElement('img');
    image.alt = '文档内嵌图片';
    image.decoding = 'async';
    image.style.cssText = 'display:block;max-width:100%;height:auto;margin:0.5em 0';
    image.src = source;
    target.append(image);
  }

  function appendElement(target, tag) {
    const element = target.ownerDocument.createElement(tag);
    target.append(element);
    return element;
  }

  function renderWord(body, output, context) {
    const tags = { p: 'p', tbl: 'table', tr: 'tr', tc: 'td' };
    function visit(source, target) {
      if (is(source, drawing, 'blip')) {
        appendImage(target, source, context);
        return;
      }
      if (is(source, word, 't')) {
        target.append(source.textContent);
        return;
      }
      if (is(source, word, 'tab')) {
        target.append('\t');
        return;
      }
      if (is(source, word, 'br') || is(source, word, 'cr')) {
        appendElement(target, 'br');
        return;
      }
      const tag = Object.hasOwn(tags, source.localName) && is(source, word, source.localName) && tags[source.localName];
      const container = tag ? appendElement(target, tag) : target;
      if (tag === 'p') container.style.whiteSpace = 'pre-wrap';
      if (tag === 'td') container.style.cssText = 'border:1px solid currentColor;padding:0.25em';
      if (tag === 'table') container.style.borderCollapse = 'collapse';
      for (const element of source.children) visit(element, container);
    }
    visit(body, output);
  }

  function renderSlide(tree, output, context) {
    function visit(source, target) {
      if (is(source, drawing, 'blip')) {
        appendImage(target, source, context);
        return;
      }
      if (is(source, drawing, 't')) {
        target.append(source.textContent);
        return;
      }
      if (is(source, drawing, 'br')) {
        appendElement(target, 'br');
        return;
      }
      const isParagraph = is(source, drawing, 'p');
      const container = isParagraph ? target.ownerDocument.createElement('p') : target;
      for (const element of source.children) visit(element, container);
      if (isParagraph && container.hasChildNodes()) {
        container.style.whiteSpace = 'pre-wrap';
        target.append(container);
      }
    }
    visit(tree, output);
  }

  function render(kind, arrayBuffer, container) {
    const expected = String(kind).toLowerCase().replace(/^\./, '');
    if (!['docx', 'pptx', 'tmp'].includes(expected)) throw new Error('不支持的 Office 预览格式。');
    const fflate = window.fflate;
    if (!fflate) throw new Error('Office 预览缺少本地解压组件。');
    const pkg = openPackage(fflate, arrayBuffer);
    const main = Array.from(pkg.relationships('').values()).find((rel) => rel.type === 'officeDocument');
    if (!main) throw new Error('无法识别 Office 文件的主文档。');
    const document = pkg.xml(main.target);
    const output = container.ownerDocument.createElement('article');
    output.className = 'roboto-office';
    const notice = appendElement(output, 'p');
    notice.className = 'roboto-office-notice';
    const relationships = pkg.relationships(main.target);

    if (expected === 'pptx' && is(document, presentation, 'presentation')) {
      notice.textContent = '结构预览。文字和内嵌图片按文件顺序显示，原幻灯片的定位、主题、动画和备注省略。';
      const slides = child(document, presentation, 'sldIdLst');
      let index = 0;
      for (const id of slides?.children || []) {
        if (!is(id, presentation, 'sldId')) continue;
        const section = appendElement(output, 'section');
        section.className = 'roboto-office-slide';
        section.style.cssText = 'border-top:1px solid currentColor;padding:0.75em 0';
        appendElement(section, 'h2').textContent = `第 ${++index} 张幻灯片`;
        const relation = relationships.get(relationId(id, 'id'));
        if (!relation || relation.type !== 'slide') throw new Error(`第 ${index} 张幻灯片缺少包内关系。`);
        const slide = pkg.xml(relation.target);
        const content = child(slide, presentation, 'cSld');
        const tree = content && child(content, presentation, 'spTree');
        if (!tree) throw new Error(`第 ${index} 张幻灯片缺少内容。`);
        renderSlide(tree, section, { pkg, relationships: pkg.relationships(relation.target) });
      }
      if (index === 0) appendElement(output, 'p').textContent = '演示文稿没有幻灯片。';
    } else if (expected !== 'pptx' && is(document, word, 'document')) {
      notice.textContent = '结构预览。显示正文和内嵌图片，原分页、页眉页脚、字体和精确版式省略。';
      const body = child(document, word, 'body');
      if (!body) throw new Error('Word 文档缺少正文。');
      renderWord(body, output, { pkg, relationships });
    } else {
      throw new Error('Office 文件的包内格式与所选预览类型不符。');
    }
    container.replaceChildren(output);
  }

  window.RobotoOffice = { render };
})();
