(() => {
  'use strict';

  // URDF uses metres and radians. Conversion only happens at the controls.
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const number = (node, key, fallback) => {
    const raw = node?.getAttribute(key)?.trim();
    return raw && Number.isFinite(Number(raw)) ? Number(raw) : fallback;
  };
  function triple(raw, fallback) {
    if (raw == null) return fallback;
    const v = raw.trim().split(/\s+/).map(Number);
    return v.length === 3 && v.every(Number.isFinite) ? v : null;
  }

  function originOf(node, child, T) {
    const origin = child(node, 'origin');
    const xyz = triple(origin?.getAttribute('xyz'), [0, 0, 0]);
    const rpy = triple(origin?.getAttribute('rpy'), [0, 0, 0]);
    if (!xyz || !rpy) throw new Error('关节或网格的原点格式无效');
    const frame = new T.Group();
    frame.position.fromArray(xyz);
    // Fixed-axis roll, pitch, yaw means Rz(yaw) Ry(pitch) Rx(roll).
    frame.rotation.set(...rpy, 'ZYX');
    return frame;
  }

  function buildRobot(visit, child, T) {
    const robot = new T.Group();
    const byName = new Map();
    const editable = [];
    const motion = [];
    let skipped = 0;
    // A duplicate joint name cannot identify a driver, even if only one is movable.
    for (const link of visit) {
      const name = link.joint?.getAttribute('name');
      if (name) byName.set(name, byName.has(name) ? null : link);
    }
    for (const link of visit) {
      const joint = link.joint;
      link.frame = new T.Group();
      link.frame.name = link.name;
      if (!joint) { robot.add(link.frame); continue; }
      const origin = originOf(joint, child, T);
      link.parent.frame.add(origin);
      origin.add(link.frame);
      const type = joint.getAttribute('type');
      if (type === 'fixed') continue;
      const name = joint.getAttribute('name');
      const limit = child(joint, 'limit');
      const continuous = type === 'continuous';
      const linear = type === 'prismatic';
      const lo = continuous ? -Infinity : number(limit, 'lower', NaN);
      const hi = continuous ? Infinity : number(limit, 'upper', NaN);
      const axis = triple(child(joint, 'axis')?.getAttribute('xyz'), [1, 0, 0]);
      if (!name || !byName.get(name) || !(continuous || linear || type === 'revolute') ||
          !axis || !Math.hypot(...axis) || !(lo <= hi)) {
        link.issue = byName.get(name) === null ? '关节重名' : '类型、名称、轴向或限位无效';
        skipped++;
        continue;
      }
      const mimic = child(joint, 'mimic');
      const spec = link.spec = { name, link, linear, continuous, lo, hi, axis: new T.Vector3(...axis).normalize(),
        velocity: number(limit, 'velocity', 0), mimic, scale: linear ? 1000 : 180 / Math.PI, unit: linear ? 'mm' : '°' };
      if (!mimic && lo !== hi) spec.index = editable.push(spec) - 1;
    }
    // Resolve mimic dependencies independently of the link tree and XML order.
    function order(j) {
      if (!j || j.visiting) return false;
      if (j.ready) return true;
      j.visiting = true;
      if (j.mimic) {
        j.source = byName.get(j.mimic.getAttribute('joint'))?.spec;
        if (!order(j.source) || j.source.linear !== j.linear) return false;
        j.multiplier = number(j.mimic, 'multiplier', j.mimic.hasAttribute('multiplier') ? NaN : 1);
        j.offset = number(j.mimic, 'offset', j.mimic.hasAttribute('offset') ? NaN : 0);
        if (!Number.isFinite(j.multiplier) || !Number.isFinite(j.offset)) return false;
      }
      // Reuse the same drive chain for forward kinematics, picking and manual selection.
      if (j.lo !== j.hi && j.multiplier !== 0) j.driver = j.source ? j.source.driver : j;
      motion.push(j);
      j.visiting = false;
      j.ready = true;
      return true;
    }
    for (const link of visit) {
      if (link.spec && !order(link.spec)) {
        link.issue = '联动关系无效';
        skipped++;
      }
    }
    function forward(values) {
      for (const j of motion) {
        const value = j.source ? j.source.value * j.multiplier + j.offset : (values[j.index] ?? j.lo);
        j.value = clamp(value, j.lo, j.hi);
        const frame = j.link.frame;
        if (j.linear) frame.position.copy(j.axis).multiplyScalar(j.value);
        else frame.quaternion.setFromAxisAngle(j.axis, j.value);
      }
      robot.updateMatrixWorld(true);
    }
    return { robot, editable, forward, skipped };
  }

  // Keep poses with the URDF content. Local project IDs are reassigned on import.
  function storageKey(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return `urdf-poses:v1:${text.length}:${hash >>> 0}`;
  }

  function createView(stage, visit, robot, child, loadMesh, T, onPick) {
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-label', '机器人三维姿态，轻点连杆选关节，拖动旋转、双指缩放');
    stage.prepend(canvas);
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 100);
    camera.up.set(0, 0, 1);
    const controls = new T.OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minZoom = 0.4;
    controls.maxZoom = 12;
    const key = new T.DirectionalLight(0xffffff, 2.6);
    key.position.set(3, -2, 4);
    scene.add(robot, key, new T.AmbientLight(0xffffff, 1.4));
    const unit = new T.BoxGeometry(1, 1, 1);
    const up = new T.Vector3(0, 0, 1);
    const size = new T.Vector3();
    const center = new T.Vector3();
    const bounds = new T.Box3();
    const loaded = new Map();
    const abort = new AbortController();
    const hint = stage.querySelector('span');
    let defaultHint = hint.textContent;
    const baseColor = getComputedStyle(stage).getPropertyValue('--muted').trim() || '#c2cecc';
    let highlighted;
    const draw = () => renderer.render(scene, camera);
    let disposed = false;
    for (const link of visit) {
      link.material = new T.MeshStandardMaterial({ color: baseColor, side: T.DoubleSide, roughness: 0.72 });
      link.marker = new T.Mesh(unit, link.material);
      link.frame.add(link.marker);
      if (link.parent) {
        link.bone = new T.Mesh(unit, link.material);
        robot.add(link.bone);
      }
    }
    function positionBones() {
      for (const link of visit) {
        if (!link.bone?.visible) continue;
        const end = link.frame.getWorldPosition(new T.Vector3());
        const start = link.parent.frame.getWorldPosition(new T.Vector3());
        link.bone.position.lerpVectors(start, end, 0.5);
        const direction = end.sub(start);
        link.bone.scale.z = direction.length();
        link.bone.quaternion.setFromUnitVectors(up, direction.normalize());
      }
    }
    function fit() {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h || disposed) return;
      hint.textContent = defaultHint;
      renderer.setSize(w, h, false);
      robot.updateMatrixWorld(true);
      bounds.makeEmpty();
      for (const link of visit) {
        bounds.expandByPoint(link.frame.getWorldPosition(new T.Vector3()));
        for (const mesh of link.parts || []) bounds.expandByObject(mesh);
      }
      bounds.getCenter(center);
      bounds.getSize(size);
      const span = Math.max(size.z + size.x * 0.15, Math.hypot(size.x, size.y) * h / w, 0.02) * 1.22;
      const radius = span * 0.009;
      for (const link of visit) {
        link.marker.scale.setScalar(radius * 2.4);
        if (link.bone) link.bone.scale.x = link.bone.scale.y = radius;
      }
      positionBones();
      camera.zoom = 1;
      camera.left = -(camera.right = span * w / h / 2);
      camera.bottom = -(camera.top = span / 2);
      camera.far = span * 12;
      camera.position.copy(center).addScaledVector(new T.Vector3(3, 1.9, 0.55), span);
      camera.updateProjectionMatrix();
      controls.target.copy(center);
      controls.update();
      draw();
    }
    function show(selected) {
      if (highlighted !== selected) {
        highlighted?.material.color.set(baseColor);
        selected.material.color.setHex(0x12bba0);
        highlighted = selected;
      }
      positionBones();
      draw();
    }
    // OrbitControls already owns pointer capture. Only a short, single-pointer tap can pick.
    const caster = T.Raycaster && new T.Raycaster();
    let press, lastTap;
    const distance = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const cancelTap = () => { press = lastTap = null; };
    const events = { signal: abort.signal };
    window.addEventListener('kantu-preferences', cancelTap, events);
    canvas.addEventListener('pointerdown', event => {
      if (event.isPrimary && event.button === 0) press = event;
      else cancelTap();
    }, events);
    canvas.addEventListener('pointermove', event => {
      if (press && distance(press, event) > 6) cancelTap();
    }, events);
    canvas.addEventListener('pointercancel', cancelTap, events);
    canvas.addEventListener('pointerup', event => {
      const start = press;
      press = null;
      if (start?.pointerId !== event.pointerId || distance(start, event) > 6 || event.timeStamp - start.timeStamp > 500) return;
      if (!caster) { hint.textContent = '请从列表选择关节'; return; }
      const rect = canvas.getBoundingClientRect();
      caster.setFromCamera({ x: (event.clientX - rect.left) * 2 / rect.width - 1,
        y: 1 - (event.clientY - rect.top) * 2 / rect.height }, camera);
      let picked, tied = false, nearest = Infinity;
      for (const link of visit) {
        // Hidden skeletons must never steal a hit from a real STL, including shared geometry.
        const targets = link.marker.visible ? [link.marker, link.bone].filter(Boolean) : link.parts;
        const hit = caster.intersectObjects(targets, false)[0];
        if (!hit) continue;
        if (Math.abs(hit.distance - nearest) < 1e-8) tied = true;
        else if (hit.distance < nearest) { picked = link; nearest = hit.distance; tied = false; }
      }
      if (tied) {
        hint.textContent = '连杆重叠，请转动或从列表选择';
        lastTap = null;
        return;
      }
      // The dialog may move when a read-only description wraps. Adjacent links are distinct taps.
      if (lastTap && lastTap.link === picked && event.timeStamp - lastTap.event.timeStamp <= 300 &&
          distance(lastTap.event, event) < 16 && window.KantuPrefs?.get()?.doubleTap !== false) {
        lastTap = null;
        fit();
        return;
      }
      lastTap = { link: picked, event };
      if (picked) onPick(picked);
      else hint.textContent = '未点中，请放大或从列表选择';
    }, events);

    // Hold one decoded geometry per referenced STL. Never open a second CAD document.
    async function geometryFor(entry) {
      if (!loadMesh || entry?.kind !== 'stl') return null;
      if (loaded.has(entry)) return loaded.get(entry);
      const bytes = await loadMesh(entry, abort.signal);
      if (disposed) return null;
      const mesh = window.RobotoStructure.stlToMesh(bytes);
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(mesh, 8), 3));
      geometry.computeVertexNormals();
      loaded.set(entry, geometry);
      return geometry;
    }
    async function assemble() {
      let shown = 0, missing = 0;
      for (const link of visit) {
        link.parts = [];
        for (const { part, shape, reference } of link.visuals) {
          try {
            const box = shape.localName === 'box';
            const scale = box ? triple(shape.getAttribute('size')) : triple(shape.getAttribute('scale'), [1, 1, 1]);
            const geometry = box ? unit : await geometryFor(reference?.entry);
            if (disposed) return;
            if (!scale || !geometry) { missing++; continue; }
            const mesh = new T.Mesh(geometry, link.material);
            mesh.scale.fromArray(scale);
            const origin = originOf(part, child, T);
            origin.add(mesh);
            link.frame.add(origin);
            link.parts.push(mesh);
            shown++;
          } catch { if (disposed) return; missing++; }
        }
        link.marker.visible = !link.parts.length;
        if (link.bone) link.bone.visible = !link.parts.length;
        hint.textContent = `装配中 · ${shown} 个外形`;
      }
      const preview = shown ? `${shown} 个外形` : '连杆骨架';
      defaultHint = missing ? `${preview} · ${missing} 个未载入` :
        `${preview}\n${caster ? '点连杆选关节' : '请从列表选择'}`;
      fit();
    }
    const resize = new ResizeObserver(fit);
    resize.observe(stage);
    stage.querySelector('button').onclick = fit;
    controls.addEventListener('change', draw);
    fit();
    const ready = assemble().catch(() => { hint.textContent = '部分外形未能显示'; });
    function clearHint() { hint.textContent = defaultHint; }
    return { ready, show, clearHint, dispose() {
      disposed = true;
      abort.abort();
      resize.disconnect();
      controls.dispose();
      unit.dispose();
      for (const geo of loaded.values()) geo.dispose();
      for (const link of visit) link.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    } };
  }

  function mount(host, { visit, text, loadMesh, child, element }) {
    const T = window.Urdf3D;
    const { robot, editable, forward, skipped } = buildRobot(visit, child, T);
    const rest = editable.map(j => clamp(0, j.lo, j.hi));
    const key = storageKey(text);
    let frames = [], warning = '';
    try {
      const data = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(data) || !data.every(row => Array.isArray(row) && row.length === rest.length && row.every(Number.isFinite))) {
        throw new Error();
      }
      frames = data.map(row => row.map((value, i) => clamp(value, editable[i].lo, editable[i].hi)));
    } catch { warning = '无法读取已存姿态'; }
    let values = (frames.at(-1) || rest).slice();
    let selected = (editable.find(j => values[j.index] !== rest[j.index]) || editable[0])?.link || visit[0];
    let animation = 0;
    forward(values);

    const stage = element('div');
    stage.className = 'urdf-stage';
    const action = (label) => {
      const button = element('button', label);
      button.type = 'button';
      button.className = 'chip';
      return button;
    };
    stage.append(element('span', '连杆骨架'), action('适配'));
    const panel = element('div');
    panel.className = 'urdf-panel';
    host.append(stage, panel);
    const view = createView(stage, visit, robot, child, loadMesh, T, choose);
    const removal = new MutationObserver(() => {
      if (host.isConnected) return;
      removal.disconnect();
      cancelAnimationFrame(animation);
      view.dispose();
    });
    // LinkedDocs removes its section on close and when navigating to another file.
    for (const node of [host.parentNode, host.parentNode?.parentNode]) {
      if (node) removal.observe(node, { childList: true });
    }

    const field = (tag, label) => {
      const control = element(tag);
      control.setAttribute('aria-label', label);
      return control;
    };
    const joint = field('select', '选择关节');
    for (const j of editable) joint.add(new Option(j.name, j.name));
    const manual = new Option('选择可调关节', '');
    manual.disabled = manual.hidden = true;
    joint.add(manual);
    const zero = action('本轴回零');
    const jointRow = element('div');
    jointRow.className = 'urdf-driver';
    jointRow.append(joint, zero);
    const relation = element('p');
    relation.className = 'urdf-relation';
    const range = field('input', '调节关节');
    range.type = 'range';
    range.step = 'any';
    const numeric = field('input', '关节数值');
    numeric.type = 'number';
    numeric.step = 'any';
    const limits = element('span');
    const inputRow = element('div');
    inputRow.className = 'urdf-inputs';
    inputRow.append(limits, numeric);
    const reset = action('全部回零');
    const save = action('保存姿态');
    const play = action('播放动作');
    const buttons = element('div');
    buttons.className = 'urdf-actions';
    buttons.append(reset, save, play);
    const saved = field('select', '恢复姿态');
    const remove = action('删除姿态');
    const frameRow = element('div');
    frameRow.className = 'urdf-frames';
    frameRow.append(saved, remove);
    const status = element('p');
    status.setAttribute('role', 'status');
    let sliding = false;
    panel.append(jointRow, relation, inputRow, range, buttons, frameRow, status);
    jointRow.hidden = buttons.hidden = !editable.length;
    if (skipped) panel.append(element('p', `${skipped} 个关节无法调节，请查阅下方原始结构。`));

    const display = (j, value) => Number((value * j.scale).toFixed(4));
    const boundsText = j => j.continuous ? '连续旋转（°）· 无位置限位' :
      `${j.linear ? '位移' : '角度'}（${j.unit}） ${Number((j.lo * j.scale).toFixed(2))} 至 ${Number((j.hi * j.scale).toFixed(2))}`;
    function describe(link) {
      const { joint, spec, issue, name } = link;
      const id = `URDF · ${name}`;
      if (!joint) return `${id} · 根连杆，无父关节`;
      const label = joint.getAttribute('name') || '未命名关节';
      if (issue) return `${id} · ${label} ${issue}，仅供查看`;
      if (!spec) return `${id} · ${label} 固定，不能单独调节`;
      if (spec.source) {
        return `${id} · ${label} 联动 ${display(spec, spec.value)} ${spec.unit}（${boundsText(spec)}）· 跟随 ${spec.source.name}`;
      }
      if (!spec.driver) return `${id} · ${label} 锁定在 ${display(spec, spec.value)} ${spec.unit}`;
      return id;
    }
    function choose(link) {
      view.clearHint();
      selected = link;
      sliding = false;
      const driver = link.spec?.driver;
      joint.selectedIndex = driver?.index ?? editable.length;
      inputRow.hidden = range.hidden = zero.disabled = !driver;
      if (driver) {
        limits.textContent = boundsText(driver);
        if (!driver.continuous) {
          range.min = driver.lo * driver.scale;
          range.max = driver.hi * driver.scale;
        }
      }
      if (!link.spec?.source) relation.textContent = describe(link);
      refresh(false);
    }
    function refresh(recompute = true) {
      if (recompute) forward(values);
      view.show(selected);
      if (selected.spec?.source) relation.textContent = describe(selected);
      remove.disabled = saved.value === '';
      const driver = selected.spec?.driver;
      if (!driver) return;
      const { index, scale, unit, continuous } = driver;
      const value = values[index] * scale;
      if (continuous && !sliding) {
        // A continuous joint has no URDF stops. Recenter after a drag to allow further turns.
        range.min = value - 180;
        range.max = value + 180;
      }
      range.value = value;
      numeric.value = display(driver, values[index]);
      range.setAttribute('aria-valuetext', `${numeric.value} ${unit}`);
    }
    function updateFrames() {
      saved.replaceChildren(new Option('当前姿态', ''));
      frames.forEach((_, i) => saved.add(new Option(`姿态 ${i + 1}`, i)));
      saved.value = frames.length ? String(frames.length - 1) : '';
      frameRow.hidden = !frames.length;
      play.disabled = !frames.length;
    }
    function stop() {
      if (!animation) return;
      cancelAnimationFrame(animation);
      animation = 0;
      play.textContent = '播放动作';
      status.textContent = '已停止';
    }
    function change(value, message) {
      const driver = selected.spec?.driver;
      if (!driver) return;
      stop();
      if (!Number.isFinite(value)) { refresh(false); return; }
      const { index, lo, hi, scale } = driver;
      values[index] = clamp(value / scale, lo, hi);
      saved.value = '';
      status.textContent = message || (value <= lo * scale ? '已到下限' : value >= hi * scale ? '已到上限' : '当前姿态尚未保存');
      refresh();
    }
    function persist(next, message) {
      stop();
      try { localStorage.setItem(key, JSON.stringify(next)); }
      catch { status.textContent = '本机存储不可用，未能保存更改'; return; }
      frames = next;
      values = (frames.at(-1) || rest).slice();
      status.textContent = message;
      updateFrames();
      refresh();
    }
    joint.onchange = () => choose(editable[joint.selectedIndex].link);
    numeric.onchange = () => change(numeric.valueAsNumber);
    range.oninput = () => { sliding = true; change(range.valueAsNumber); };
    range.onchange = range.onpointercancel = () => { sliding = false; refresh(false); };
    zero.onclick = () => {
      const j = selected.spec.driver;
      const value = rest[j.index];
      change(0, value ? `零位超出行程，已到最近限位 ${display(j, value)} ${j.unit}` : '当前关节已回零');
    };
    reset.onclick = () => {
      stop();
      values = rest.slice();
      saved.value = '';
      const limited = rest.filter(Boolean).length;
      status.textContent = limited ? `已复位 · ${limited} 个关节零位超出行程，停在最近限位` : '所有可调关节已回零';
      refresh();
    };
    save.onclick = () => persist([...frames, values.slice()], `已保存姿态 ${frames.length + 1} · 按保存顺序播放`);
    saved.onchange = () => {
      stop();
      if (saved.value !== '') {
        values = frames[Number(saved.value)].slice();
        status.textContent = `已恢复姿态 ${saved.selectedIndex}`;
      }
      refresh();
    };
    remove.onclick = () => {
      if (saved.value !== '') persist(frames.filter((_, i) => i !== Number(saved.value)), '已删除选中姿态');
    };
    play.onclick = () => {
      if (animation) { stop(); return; }
      if (!frames.length) return;
      play.textContent = '停止';
      saved.value = '';
      let from = rest, i = 0, previous, elapsed, duration;
      function tick(now) {
        if (!host.isConnected) { stop(); return; }
        const target = frames[i];
        if (previous === undefined) {
          previous = now;
          elapsed = 0;
          duration = 1000;
          for (const j of editable) {
            const distance = Math.abs(target[j.index] - from[j.index]);
            if (j.velocity > 0) duration = Math.max(duration, distance / j.velocity * 1000);
          }
          status.textContent = `播放中 · 姿态 ${i + 1} / ${frames.length}`;
        }
        // A slow GPU or resuming from the background must not skip a whole pose.
        elapsed += Math.min(125, now - previous);
        previous = now;
        const t = Math.min(1, elapsed / duration);
        values = target.map((q, k) => t === 1 ? q : from[k] + (q - from[k]) * t);
        if (t === 1) {
          from = target;
          previous = undefined;
          if (++i === frames.length) {
            stop();
            saved.value = String(i - 1);
            status.textContent = `播放完成 · ${i} 个姿态`;
            refresh();
            return;
          }
        }
        refresh();
        animation = requestAnimationFrame(tick);
      }
      animation = requestAnimationFrame(tick);
    };
    status.textContent = warning || (!editable.length ? '没有可调关节。' : frames.length ? `已恢复姿态 ${frames.length} · 按保存顺序播放` : '调节并保存姿态，即可从初始位置播放');
    updateFrames();
    choose(selected);
    return view.ready;
  }

  window.UrdfPose = { mount };
})();
