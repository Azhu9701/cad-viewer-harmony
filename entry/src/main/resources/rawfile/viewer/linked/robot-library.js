(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const dialog = id('robot-library'), home = id('home-robots');
  const catalog = id('robot-catalog'), detail = id('robot-detail');
  const search = id('robot-search'), onlyOpen = id('robot-open-only'), clear = id('robot-clear');
  const filters = id('robot-filters'), scroller = id('robot-scroll');
  const grid = id('robot-grid'), notice = id('robot-notice'), pages = id('robot-pages');
  const next = id('robot-next'), prev = id('robot-prev'), backButton = id('robot-back');
  const pending = new Map();
  let sequence = 0, timer, toastTimer, composing = false;
  let category = '', currentPage = 1, scrollTop = 0, selected, categoriesLoaded = false;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function button(className, label, handler) {
    const result = node('button', className, label);
    result.type = 'button';
    result.addEventListener('click', handler);
    return result;
  }
  const clean = value => typeof value === 'string' ? value.trim() : '';
  const items = value => Array.isArray(value) ? value : [];

  // Keep one active request per endpoint. Back navigation also invalidates late replies.
  function cancel(op) {
    if (!pending.delete(op)) return;
    window.Harmony?.robotCancel?.(op);
  }
  function receive(token, text, error) {
    for (const [op, job] of pending) {
      if (job.token !== token) continue;
      pending.delete(op);
      let data;
      if (!error) {
        try { data = JSON.parse(text); } catch { error = '聚身之家返回的资料格式异常'; }
      }
      if (dialog.open) job.done(data, error);
      return;
    }
  }
  function request(op, key, done, page = 1) {
    cancel(op);
    const token = ++sequence;
    pending.set(op, { token, done });
    try {
      window.Harmony.robotRead(token, op, key, page, op === 'list' ? category : '', op === 'list' && onlyOpen.checked);
    } catch { receive(token, '', '暂时无法连接聚身之家'); }
  }

  function photo(robot, eager = false) {
    const box = node('span', 'rl-photo');
    const fallback = node('span', 'rl-placeholder', clean(robot.formCategoryLabel) || '暂无图片');
    box.append(fallback);
    const urls = [...new Set([robot.imageUrl, robot.imgUrl, ...items(robot.imageUrls)].map(clean))];
    for (const src of urls) {
      let url;
      try { url = new URL(src); } catch { continue; }
      if (url.protocol !== 'https:' || url.username || url.password || !['oss.aiman.world', 'www.aiman.world'].includes(url.host)) continue;
      const image = new Image();
      image.alt = ''; image.referrerPolicy = 'no-referrer';
      image.loading = eager ? 'eager' : 'lazy'; image.decoding = 'async';
      image.onload = () => { fallback.hidden = true; };
      image.onerror = () => image.remove();
      image.src = url.href; box.append(image); break;
    }
    return box;
  }
  function robotCard(robot) {
    const choice = button('rl-card', undefined, () => showRobot(robot, choice));
    choice.dataset.id = robot.id;
    const picture = photo(robot);
    if (robot.isOpenSource === true) picture.append(node('span', 'rl-open-tag', '开源'));
    const name = node('strong', '', clean(robot.name) || '未命名机型');
    const company = node('span', 'rl-company', clean(robot.company) || clean(robot.formCategoryLabel) || '暂无厂商信息');
    choice.append(picture, name, company);
    return choice;
  }

  function loadCategories() {
    request('metadata', '', (data, error) => {
      const categories = items(data?.classificationTerms).filter(term => term?.domain === 'form_category' && term.code && term.label);
      filters.querySelector('.rl-retry')?.remove();
      if (error || !categories.length) {
        filters.append(button('rl-retry', '重试分类', loadCategories));
        return;
      }
      categoriesLoaded = true;
      for (const term of categories) addCategory(term.code, term.label);
    });
  }
  function addCategory(code, label) {
    const chip = button('rl-category', label, () => {
      if (category === code) return;
      category = code;
      for (const option of filters.querySelectorAll('.rl-category')) option.setAttribute('aria-pressed', String(option === chip));
      chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      loadList();
    });
    chip.dataset.category = code;
    chip.setAttribute('aria-pressed', String(!code));
    filters.append(chip);
  }
  addCategory('', '全部');
  function resetQuery() {
    search.value = ''; clear.hidden = true; onlyOpen.checked = false; category = '';
    filters.scrollLeft = 0;
    for (const option of filters.querySelectorAll('.rl-category')) option.setAttribute('aria-pressed', String(!option.dataset.category));
    loadList();
  }
  function message(parent, label, action, onClick) {
    const block = node('div', 'rl-state');
    block.append(node('span', '', label));
    if (action) block.append(button('rl-retry', action, onClick));
    parent.replaceChildren(block);
  }
  function loadList(page = 1) {
    clearTimeout(timer);
    scroller.scrollTop = 0; grid.replaceChildren(); pages.hidden = true;
    message(notice, '正在读取机器人库…');
    request('list', search.value.trim(), (data, error) => {
      if (error || !Array.isArray(data?.robots) || !Number.isInteger(data.total) || data.total < 0 ||
          data.page !== page || !Number.isInteger(data.pageSize) || data.pageSize < 1) {
        message(notice, error || '列表数据异常', '重试', () => loadList(page));
        return;
      }
      currentPage = page;
      const last = Math.max(1, Math.ceil(data.total / data.pageSize));
      if (page > last) return loadList(last);
      const robots = data.robots.filter(robot => clean(robot?.id));
      if (!robots.length) {
        message(notice, '没有符合条件的机器人', '清除筛选', resetQuery);
        return;
      }
      notice.replaceChildren();
      grid.replaceChildren(...robots.map(robotCard));
      id('robot-total').textContent = `共 ${data.total} 款`;
      id('robot-page').textContent = `${page} / ${last}`;
      prev.disabled = page === 1; next.disabled = page === last; pages.hidden = false;
    }, page);
  }
  prev.onclick = () => loadList(currentPage - 1); next.onclick = () => loadList(currentPage + 1);
  onlyOpen.onchange = () => loadList();
  clear.onclick = () => { search.value = ''; clear.hidden = true; search.focus(); loadList(); };
  function queueSearch() {
    clear.hidden = !search.value;
    clearTimeout(timer);
    cancel('list');
    grid.replaceChildren(); pages.hidden = true;
    message(notice, '正在搜索…');
    if (composing) return;
    timer = setTimeout(loadList, 360);
  }
  search.oncompositionstart = () => { composing = true; clearTimeout(timer); cancel('list'); };
  search.oncompositionend = () => { composing = false; queueSearch(); };
  search.oninput = queueSearch;
  search.form.onsubmit = event => {
    event.preventDefault();
    if (composing) return;
    search.blur(); loadList();
  };

  function httpUrl(value) {
    try {
      const url = new URL(clean(value));
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > 2048) return null;
      return url;
    } catch { return null; }
  }
  function linkError() {
    const toast = id('robot-message');
    toast.textContent = '未能打开原文，请检查浏览器设置'; toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
  }
  function linkRow(url, title, label) {
    const row = button('rl-link', undefined, () => {
      try { window.Harmony.robotOpenLink(url.href); } catch { linkError(); }
    });
    const words = node('span');
    words.append(node('strong', '', title), node('small', '', [label, url.hostname].filter(Boolean).join(' · ')));
    const arrow = node('span', 'rl-link-arrow', '↗'); arrow.setAttribute('aria-hidden', 'true');
    row.setAttribute('aria-label', title + '，在浏览器打开');
    row.append(words, arrow);
    return row;
  }
  function section(title) {
    const panel = node('section', 'rl-section');
    panel.append(node('h3', '', title));
    return panel;
  }
  function displaySpecs(panel, robot, passport) {
    const rows = clean(robot.technicalSpecs).split('#').map(line => line.split('‡‡').map(clean))
      .filter(([label, value]) => label && value);
    if (!rows.length) {
      for (const item of items(passport?.specifications?.items)) {
        const value = clean(item?.valueText) || clean(item?.catalogValueText);
        if (clean(item?.displayLabel) && value) rows.push([item.displayLabel, value]);
      }
    }
    panel.replaceChildren(node('h3', '', '技术参数'));
    if (!rows.length) {
      panel.append(node('p', 'rl-muted', clean(robot.technicalSpecs) || '暂无公开参数')); return;
    }
    const list = node('dl', 'rl-specs');
    for (const [label, value, ...notes] of rows) {
      const cell = node('div'), content = node('dd', '', value);
      const note = notes.filter(Boolean).join(' ');
      if (note) content.append(node('small', '', note));
      cell.append(node('dt', '', label), content); list.append(cell);
    }
    panel.append(list);
  }
  function detailPanels(robot, identity) {
    const head = node('section', 'rl-profile');
    const summary = node('div', 'rl-summary');
    const form = clean(robot.formCategoryLabel) || clean(robot.formCategory) || clean(robot.primaryForm);
    const tags = node('div', 'rl-tags');
    if (form) tags.append(node('span', '', form));
    if (robot.isOpenSource === true) tags.append(node('span', '', '开源'));
    const title = node('h2', '', clean(robot.name) || '机器人详情');
    summary.append(tags, title);
    const maker = [clean(robot.company), clean(robot.originLabel) || clean(robot.origin)].filter(Boolean).join(' · ');
    if (maker) summary.append(node('p', 'rl-maker', maker));
    const intro = clean(robot.description) || clean(robot.fullIntroduction);
    if (intro) summary.append(node('p', 'rl-description', intro));
    const price = clean(robot.officialGuidePrice) || clean(robot.officialPrice);
    if (price && price !== '0') summary.append(node('p', 'rl-price', '官方参考价  ' + (/^[0-9]+(?:[.][0-9]+)?$/.test(price) ? '¥' + Number(price).toLocaleString('zh-CN') : price)));
    head.append(photo(robot, true), summary);
    const specs = section('技术参数'), sources = section('相关资料');
    const area = node('div', 'rl-detail-sections');
    area.append(specs, sources); detail.replaceChildren(head, area);
    displaySpecs(specs, robot);

    const sections = { passport: null, docs: null };
    function renderResources() {
      sources.replaceChildren(node('h3', '', '相关资料'));
      const seen = new Set();
      function add(value, title, label = '') {
        const url = httpUrl(value);
        if (!url) return;
        const key = url.href.replace(/\/$/, '');
        if (seen.has(key)) return;
        seen.add(key); sources.append(linkRow(url, clean(title) || url.hostname, label));
      }
      const passport = sections.passport?.data;
      const repository = httpUrl(robot.repoUrl) || httpUrl(passport?.openSource?.repoUrl);
      const product = httpUrl(robot.productUrl);
      const isRepo = url => url && ['github.com', 'gitee.com', 'gitlab.com'].includes(url.hostname) && /^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname);
      if (isRepo(repository)) add(repository.href, '项目仓库', repository.pathname.slice(1));
      if (product) add(product.href, isRepo(product) ? '项目仓库' : '产品官网', isRepo(product) ? product.pathname.slice(1) : '');
      if (repository && !isRepo(repository)) add(repository.href, '项目相关链接');
      for (const resource of items(passport?.openSource?.resources?.items)) {
        const relation = items(resource?.robotLinks).find(link => link?.robotId === robot.id);
        const group = { official: '官方', community: '社区' }[relation?.metadata?.group];
        const type = relation?.metadata?.type || { repository: '代码仓库', dataset: '数据集', 'project-page': '项目资料' }[resource?.kind];
        add(resource?.url, resource?.name, [group, type].filter(Boolean).join(' · '));
      }
      for (const space of items(sections.docs?.data?.spaces)) {
        for (const page of items(space?.pages)) {
          add(httpUrl(page?.url)?.href || page?.sourceUrl, page?.title, clean(space.name) || '官方文档');
        }
      }
      for (const op of ['passport', 'docs']) {
        const label = op === 'docs' ? '官方文档' : '关联资源';
        if (!sections[op]) sources.append(node('p', 'rl-muted', '正在读取' + label + '…'));
        else if (sections[op].error) sources.append(button('rl-retry', '重新加载' + label, () => loadSection(op)));
      }
      const archive = httpUrl(identity?.canonicalUrl);
      if (archive?.origin === 'https://www.aiman.world') add(archive.href, '聚身之家档案');
      if (sources.childElementCount === 1) sources.append(node('p', 'rl-muted', '暂无公开资料'));
    }
    function loadSection(op) {
      sections[op] = null; renderResources();
      request(op, robot.id, (body, error) => {
        const valid = op === 'passport' ? body?.robot?.identity?.canonicalId === robot.id : body?.robotId === robot.id && Array.isArray(body.spaces);
        const data = valid ? (op === 'passport' ? body.robot : body) : null;
        sections[op] = { data, error: error || !valid };
        if (data && op === 'passport' && !clean(robot.technicalSpecs)) displaySpecs(specs, robot, data);
        renderResources();
      });
    }
    loadSection('passport'); loadSection('docs');
  }

  function showRobot(summary, choice) {
    clearTimeout(timer);
    if (detail.hidden) {
      selected = choice; scrollTop = scroller.scrollTop;
      catalog.hidden = true; detail.hidden = false;
      id('robot-title').textContent = '机器人详情';
      backButton.setAttribute('aria-label', '返回机器人库');
    }
    detail.scrollTop = 0;
    message(detail, '正在读取' + clean(summary.name) + '…');
    backButton.focus({ preventScroll: true });
    request('detail', summary.id, (data, error) => {
      if (error || data?.identity?.canonicalId !== summary.id || data?.robot?.id !== summary.id || data.identity.ambiguous) {
        message(detail, error || '机型资料已变化，请重新查询', '重试', () => showRobot(summary, choice));
        return;
      }
      detailPanels(data.robot, data.identity);
    });
  }
  function back() {
    if (!dialog.open) return;
    const assistant = id('engineering-chat');
    if (assistant?.open) {
      assistant.dispatchEvent(new Event('cancel', { cancelable: true }));
      return;
    }
    id('robot-message').hidden = true;
    if (!detail.hidden) {
      ['detail', 'passport', 'docs'].forEach(cancel);
      detail.hidden = true; detail.replaceChildren(); catalog.hidden = false;
      id('robot-title').textContent = '机器人库';
      backButton.setAttribute('aria-label', '返回文件');
      scroller.scrollTop = scrollTop; selected?.focus({ preventScroll: true });
      return;
    }
    clearTimeout(timer); clearTimeout(toastTimer); composing = false;
    pending.clear(); window.Harmony?.robotLibraryVisible?.(false);
    dialog.close(); home.focus({ preventScroll: true });
  }
  dialog.addEventListener('cancel', event => { event.preventDefault(); back(); });
  backButton.onclick = back;
  home.onclick = () => {
    dialog.showModal(); window.Harmony?.robotLibraryVisible?.(true);
    if (!categoriesLoaded) loadCategories();
    loadList(1);
  };
  window.RobotLibrary = { receive, back, linkError };
})();
