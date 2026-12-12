// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (c) Azhu9701
// HarmonyOS viewer entry. Keep the window API in sync with the WebView bridge.
import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Sphere,
  TOUCH,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// Keep page state private and preserve lexical bindings when esbuild bundles the module.
(() => {
  // 页面控件、渲染器与视角
  var statusEl = document.getElementById("hint");
  var overlayEl = document.getElementById("overlay");
  var overlayTextEl = document.getElementById("overlayText");
  var sheetEl = document.getElementById("sheet");
  var sheetListEl = document.getElementById("sheetList");
  var sheetTitleEl = document.getElementById("sheetTitle");

  function showOverlay(text) {
    overlayTextEl.textContent = text;
    overlayEl.classList.add("on");
  }

  function hideOverlay() {
    overlayEl.classList.remove("on");
  }
  window.showPoster = (dataUrl) => {
    const poster = document.getElementById("poster");
    if (!poster) return;
    window.WorkspaceUI?.showViewer();
    poster.src = dataUrl;
    poster.style.display = "block";
  };

  function hidePoster() {
    const poster = document.getElementById("poster");
    if (poster) poster.style.display = "none";
  }
  window.setInsets = (top, bottom) => {
    document.documentElement.style.setProperty("--safe-top", Math.max(0, top || 0) + "px");
    document.documentElement.style.setProperty("--safe-bottom", Math.max(0, bottom || 0) + "px");
    resize();
  };
  window.Urdf3D = {
    Raycaster,
    Vector3,
    Group,
    Scene,
    Mesh,
    MeshStandardMaterial,
    BufferGeometry,
    BufferAttribute,
    OrthographicCamera,
    WebGLRenderer,
    OrbitControls,
    DirectionalLight,
    AmbientLight,
    Box3,
    DoubleSide,
    BoxGeometry,
  };
  var view = document.getElementById("view");
  var renderer = null;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch (error) {
    const statusNode = document.getElementById("hint") || document.getElementById("status");
    if (statusNode) statusNode.textContent = "这台设备的 WebView 不支持 WebGL，无法显示三维模型。";
    throw error;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const applyCanvasTheme = () => {
    const color = getComputedStyle(document.documentElement).getPropertyValue("--model-bg").trim();
    renderer.setClearColor(color || "#131e31", 1);
  };
  applyCanvasTheme();
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyCanvasTheme);
  window.setArmGrid = (visible) => renderer.setClearAlpha(visible ? 0 : 1);
  view.appendChild(renderer.domElement);
  var scene = new Scene();
  scene.add(new AmbientLight(16777215, 0.7));
  var key = new DirectionalLight(16777215, 1.15);
  key.position.set(1, 1.4, 1);
  scene.add(key);
  var camera = new PerspectiveCamera(45, 1, 0.01, 1e5);
  camera.position.set(80, 60, 80);
  var controls = new OrbitControls(camera, renderer.domElement);
  var lastBox = null;
  var userMoved = false;
  var fittedWidth = 0;
  var fittedHeight = 0;
  var frontDirection = [0, 0, 1];
  var modelDirection = [1, 0.7, 1];
  var defaultDirection = modelDirection;
  let selectedView = "";

  function markView(viewName) {
    selectedView = viewName;
    document.querySelectorAll("#viewcube [data-view], [data-arm-view]").forEach((button) => {
      button.setAttribute("aria-pressed", String((button.dataset.view || button.dataset.armView) === viewName));
    });
  }
  controls.addEventListener("start", () => {
    userMoved = true;
    markView("");
  });
  let coveredCamera;
  let cameraReadyAt = 0;
  window.syncWorkspaceCamera = (covered, screenChanged = false) => {
    if (covered && !coveredCamera) {
      coveredCamera = {
        position: controls.object.position.clone(),
        target: controls.target.clone(),
        zoom: controls.object.zoom,
        selectedView,
        userMoved,
      };
    }
    if (!covered && coveredCamera) {
      controls._sphericalDelta.set(0, 0, 0);
      controls._panOffset.set(0, 0, 0);
      controls.target.copy(coveredCamera.target);
      controls.object.position.copy(coveredCamera.position);
      controls.object.zoom = coveredCamera.zoom;
      controls.object.updateProjectionMatrix();
      userMoved = coveredCamera.userMoved;
      markView(coveredCamera.selectedView);
      coveredCamera = undefined;
      controls.update();
    }
    controls.enabled = !covered;
    if (screenChanged) cameraReadyAt = performance.now() + 300;
  };
  // Ignore touch sequences dispatched to the canvas during a posture change.
  const blockTransitionInput = (event) => {
    if (!coveredCamera && performance.now() >= cameraReadyAt) return;
    event.stopImmediatePropagation();
  };
  for (const type of ["pointerdown", "pointermove", "wheel", "touchstart", "touchend"]) {
    renderer.domElement.addEventListener(type, blockTransitionInput, { capture: true, passive: true });
  }
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.rotateSpeed = 0.8;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.9;
  controls.screenSpacePanning = true;
  controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
  var model = new Group();
  scene.add(model);

  function resize() {
    const width = view.clientWidth;
    const height = view.clientHeight;
    if (width === 0 || height === 0 || (width === fittedWidth && height === fittedHeight)) return;
    fittedWidth = width;
    fittedHeight = height;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (orthoCamera) setOrthoHeight(orthoCamera.top);
    renderer.setSize(width, height, false);
    if (!userMoved && lastBox) fit(lastBox);
  }
  window.addEventListener("resize", resize);

  function frame() {
    resize();
    if (!coveredCamera) controls.update();
    renderer.render(scene, currentCamera());
    if (armNotes?.length) updateArmNotes();
    requestAnimationFrame(frame);
  }
  frame();

  // 诊断信息与错误提示
  var diagnostics = [];

  function record(text) {
    const stamp = /* @__PURE__ */ new Date().toTimeString().slice(0, 8);
    diagnostics.push(stamp + " " + text);
    if (diagnostics.length > 60) diagnostics.shift();
  }
  window.diagnosticsText = () => diagnostics.join("\n");
  window.addEventListener("error", (event) => {
    const message = event.message || "页面异常";
    record("页面错误：" + message);
    showOverlay("出错：" + message);
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason && event.reason.message ? event.reason.message : "未处理的异常";
    record("未处理异常：" + reason);
    showOverlay("出错：" + reason);
  });

  function environmentReport() {
    const lines = [];
    lines.push("版本 " + (document.getElementById("appver").textContent || "?"));
    lines.push("UA " + navigator.userAgent);
    lines.push("WASM " + (typeof WebAssembly === "object" ? "支持" : "不支持"));
    lines.push("IndexedDB " + (typeof indexedDB === "object" ? "有" : "无"));
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      if (!gl) {
        lines.push("WebGL 不可用");
      } else {
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        const renderer2 = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        lines.push("WebGL " + (canvas.getContext("webgl2") ? "2" : "1") + " \xB7 " + renderer2);
      }
    } catch (error) {
      lines.push("WebGL 探测失败 " + (error.message || ""));
    }
    return lines;
  }
  window.showDiagnostics = () => {
    sheetTitleEl.textContent = "诊断信息";
    sheetListEl.innerHTML = "";
    const text = environmentReport().concat(["", "事件："], diagnostics).join("\n");
    const block = document.createElement("div");
    block.style.whiteSpace = "pre-wrap";
    block.style.fontSize = "12px";
    block.style.lineHeight = "1.5";
    block.textContent = text;
    sheetListEl.appendChild(block);
    sheetEl.classList.add("on");
  };
  document.getElementById("diag").onclick = () => window.showDiagnostics();
  document.getElementById("wire").onclick = () => window.toggleWireframe();
  document.getElementById("section").onclick = () => window.toggleSectionAxis("x");
  document.getElementById("sectionY").onclick = () => window.toggleSectionAxis("y");
  document.getElementById("sectionZ").onclick = () => window.toggleSectionAxis("z");
  document.getElementById("reset").onclick = () => window.resetView();
  document.getElementById("measure").onclick = () => window.toggleMeasure();
  document.getElementById("ortho").onclick = () => window.toggleProjection();
  document.getElementById("area").onclick = () => window.toggleAreaMeasure();
  document.getElementById("angle").onclick = () => window.toggleAngleMeasure();
  for (const button of document.querySelectorAll("#viewcube button")) {
    button.onclick = () => window.setView(button.dataset.view);
  }
  (() => {
    const params = new URLSearchParams(location.search);
    const meshParam = params.get("mesh");
    const partsParam = params.get("parts");
    const stepParam = params.get("step");
    if (meshParam && partsParam) {
      window.setTimeout(() => {
        openMesh(meshParam, "assembly")
          .then(() => {
            fetch(partsParam)
              .then((response) => response.text())
              .then((text) => {
                window.setParts(text);
                const explodeParam = params.get("explode");
                if (explodeParam) window.setExplode(Number(explodeParam));
                document.title = "PARTS OK";
              })
              .catch(() => {
                document.title = "PARTS ERROR";
              });
          })
          .catch(() => {
            document.title = "MESH ERROR";
          });
      }, 50);
    }
    return;
    if (stepParam) {
      window.setTimeout(() => {
        openStep(stepParam, "step")
          .then(() => {
            document.title = "STEP OK";
          })
          .catch((error) => {
            document.title = "STEP ERROR " + (error.message || "");
          });
      }, 50);
      return;
    }
    if (meshParam) {
      window.setTimeout(() => {
        const done = () => {
          const measure = params.get("measure");
          if (measure) {
            const values = measure.split(",").map(Number);
            const a = new Vector3(values[0], values[1], values[2]);
            const b = new Vector3(values[3], values[4], values[5]);
            document.title = "MEASURE " + Math.round(measureDistance(a, b) * 100) / 100;
          } else {
            document.title = "LOADED";
          }
        };
        openMesh(meshParam, "arm")
          .then(done)
          .catch((error) => {
            document.title = "ERROR " + (error.message || "");
            showStatus(error.message || "读取失败");
          });
      }, 50);
    }
  })();
  document.getElementById("open").onclick = () => {
    if (globalThis.Harmony && globalThis.Harmony.pickFile) {
      globalThis.Harmony.pickFile();
      return;
    }
    if (globalThis.Android) {
      Android.pickSolidWorks();
      return;
    }
    showStatus("这个版本需要在手机上选择文件。");
  };

  function showStatus(text) {
    record(text);
    statusEl.textContent = text;
    document.getElementById("arm-status").textContent = text.includes("个三角面") ? "拖动旋转装配" : text;
    if (text.startsWith("正在")) {
      showOverlay(text);
    } else {
      hideOverlay();
      hidePoster();
    }
  }
  window.showStatus = showStatus;
  var occtPromise = null;

  // 按需加载 OCCT。优先使用离线包中的 WASM。

  function getOcct() {
    if (!occtPromise) {
      const options = { locateFile: (file) => new URL(file, document.baseURI).toString() };
      if (globalThis.__OCCT_WASM_BASE64) {
        const binary = atob(globalThis.__OCCT_WASM_BASE64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        options.wasmBinary = bytes;
      }
      occtPromise = globalThis.occtimportjs(options);
    }
    return occtPromise;
  }
  window.readCadStep = async (bytes) => {
    const occt = await getOcct();
    return occt.ReadStepFile(bytes, {
      linearUnit: "millimeter",
      linearDeflectionType: "bounding_box_ratio",
      linearDeflection: 0.01,
      angularDeflection: 0.25,
    });
  };
  let featureTool,
    modelName = "",
    modelSignature,
    nativeFeatures = [],
    explodeValue = 0;
  const zeroShift = [0, 0, 0];

  // 模型标识与缓存
  // A compact content fingerprint prevents snapshots or cached meshes following
  // a reused file name. This is an identity check, not a security digest.

  function hashBuffer(array, seed = 2166136261) {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
    for (let i = 0; i < bytes.length; i++) seed = Math.imul(seed ^ bytes[i], 16777619);
    return seed >>> 0;
  }

  function clearModel(keepParts = false) {
    window.KantuModelLab?.close();
    featureTool?.restore(null);
    clearMeasurement();
    anglePicks = [];
    modelSignature = null;
    if (!keepParts) {
      activeGeometry = fullIndexArray = originalPositions = null;
      partGroups = [];
      partRanges = [];
      partVisibility = [];
      explodeValue = 0;
      nativeFeatures = [];
      for (const axis of Object.keys(sectionEnabled)) {
        sectionEnabled[axis] = false;
        sectionPlanes[axis].constant = 0;
      }
      document.getElementById("parts")?.remove();
    }
    armNoteDraft = null;
    clearPartHighlight();
    for (const note of armNotes.splice(0)) note.label.remove();
    while (model.children.length > 0) {
      const child = model.children.pop();
      if (child.userData?.kantuOwnedMaps) {
        for (const texture of child.userData.kantuOwnedMaps) texture.dispose();
      }
      if (child.geometry) child.geometry.dispose();
      const material = child.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else if (material) material.dispose();
    }
  }
  window.clearProjectModel = () => {
    window.KantuFiles?.remember(null);
    clearModel();
    lastBox = null;
    window.RobotoRepo?.resetAssembly();
  };

  function frameModel(box, direction = modelDirection, name = "") {
    modelName = String(name || "三维模型");
    const active = window.KantuFiles?.current();
    if (active && (!/[.](dwg|dxf)$/i.test(name) || active.name !== name)) window.KantuFiles.remember(null);
    applyDisplayMode();
    window.WorkspaceUI?.showViewer();
    window.RobotoRepo?.resetAssembly();
    markView("");
    lastBox = box;
    defaultDirection = direction;
    userMoved = false;
    resize();
    fit(box);
  }

  function fit(box, direction = defaultDirection) {
    lastBox = box;
    const sphere = box.getBoundingSphere(new Sphere());
    const radius = Math.max(sphere.radius, 1e-3);
    const fovV = (camera.fov * Math.PI) / 180;
    const fovH = 2 * Math.atan(Math.tan(fovV / 2) * Math.max(camera.aspect, 0.2));
    const limiting = Math.min(fovV, fovH);
    const distance = (radius / Math.sin(limiting / 2)) * 1.15;
    const offset = new Vector3(...direction).normalize().multiplyScalar(distance);
    camera.position.copy(sphere.center).add(offset);
    camera.near = Math.max(radius / 2e3, 0.01);
    camera.far = Math.max(radius * 200, 1e3);
    camera.updateProjectionMatrix();
    if (orthographic) {
      orthoCamera.position.copy(camera.position);
      orthoCamera.zoom = 1;
      orthoCamera.near = camera.near;
      orthoCamera.far = camera.far;
      setOrthoHeight((radius * 1.15) / Math.min(1, camera.aspect));
    }
    controls._sphericalDelta.set(0, 0, 0);
    controls._panOffset.set(0, 0, 0);
    controls.target.copy(sphere.center);
    controls.update();
  }

  function colorOf(value) {
    if (!value || value.length < 3) return new Color(9357507);
    const scale = value[0] > 1 || value[1] > 1 || value[2] > 1 ? 255 : 1;
    return new Color(value[0] / scale, value[1] / scale, value[2] / scale);
  }

  function flatIndex(value) {
    if (!value || value.length === 0) return null;
    if (Array.isArray(value[0])) return value.flat();
    return value;
  }
  var meshDbPromise = null;

  function openMeshDb() {
    if (!meshDbPromise) {
      meshDbPromise = new Promise((resolve, reject) => {
        try {
          const request = indexedDB.open("cadmesh", 1);
          request.onupgradeneeded = () => request.result.createObjectStore("mesh");
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        } catch (error) {
          reject(error);
        }
      });
    }
    return meshDbPromise;
  }

  function withTimeout(promise, ms, fallback) {
    return Promise.race([
      promise.catch(() => fallback),
      new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
    ]);
  }

  async function meshCacheGet(key2) {
    const db = await withTimeout(openMeshDb(), 1200, null);
    if (!db) return null;
    return withTimeout(
      new Promise((resolve, reject) => {
        const read = db.transaction("mesh", "readonly").objectStore("mesh").get(key2);
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      }),
      2500,
      null
    );
  }

  async function meshCachePut(key2, value) {
    const db = await withTimeout(openMeshDb(), 1200, null);
    if (!db) return;
    await withTimeout(
      new Promise((resolve, reject) => {
        const write = db.transaction("mesh", "readwrite").objectStore("mesh").put(value, key2);
        write.onsuccess = () => resolve();
        write.onerror = () => reject(write.error);
      }),
      4e3,
      void 0
    );
  }

  // STEP、网格和线框入口

  async function openStep(url, name, cacheKey) {
    window.KantuPMI?.clear();
    const started = performance.now();
    showStatus("正在读取 " + name);
    const response = await fetch(url);
    if (!response.ok) throw new Error("文件没有读到。");
    const bytes = new Uint8Array(await response.arrayBuffer());
    window.KantuPMI?.readStep(bytes, name);
    const key2 = "v3:" + (cacheKey || name) + ":" + bytes.length + ":" + hashBuffer(bytes);
    const cached = await meshCacheGet(key2);
    const cachedUsable =
      cached &&
      Array.isArray(cached.meshes) &&
      cached.meshes.length > 0 &&
      cached.meshes[0] &&
      cached.meshes[0].attributes &&
      cached.meshes[0].attributes.position;
    if (cachedUsable) {
      buildFromMeshes(cached.meshes, name, cached.features);
      const seconds = Math.round((performance.now() - started) / 100) / 10;
      showStatus(name + " \xB7 缓存载入 " + model.children.length + " 个网格 \xB7 " + seconds + " 秒");
      return;
    }
    const megabytes = Math.round(bytes.length / 1048576);
    await getOcct();
    showOverlay("正在解析 " + name + "（" + megabytes + " MB）");
    const watchdog = setTimeout(() => {
      showOverlay("解析超过两分钟仍未完成，可能是内存不足。换一个更小的文件试试。");
    }, 12e4);
    await new Promise((resolve) => setTimeout(resolve, 30));
    const parseStarted = performance.now();
    let result = null;
    try {
      result = await window.readCadStep(bytes);
    } catch (parseError) {
      hideOverlay();
      hidePoster();
      throw new Error("解析失败，可能是内存不足：" + (parseError.message || ""));
    }
    const meshes = result && result.meshes ? result.meshes : [];
    if (!result || !result.success || meshes.length === 0) throw new Error(name + " 没有读出可以显示的模型。");
    clearTimeout(watchdog);
    const parseSeconds = Math.round((performance.now() - parseStarted) / 100) / 10;
    const features = window.CadFeatureMeasure?.stepEvidence(bytes) || [];
    buildFromMeshes(meshes, name, features);
    try {
      await meshCachePut(key2, {
        features,
        meshes: meshes.map((mesh) => ({
          color: mesh.color || null,
          attributes: {
            position: { array: mesh.attributes.position.array },
            normal: mesh.attributes.normal ? { array: mesh.attributes.normal.array } : null,
          },
          index: mesh.index ? { array: mesh.index.array } : null,
        })),
      });
    } catch (ignored) {}
    hideOverlay();
    hidePoster();
    const stepBox = new Box3().setFromObject(model);
    const stepSize = stepBox.getSize(new Vector3());
    showStatus(
      name +
        " \xB7 解析 " +
        parseSeconds +
        " 秒 \xB7 " +
        model.children.length +
        " 个网格 \xB7 尺寸 " +
        Math.round(stepSize.x) +
        "\xD7" +
        Math.round(stepSize.y) +
        "\xD7" +
        Math.round(stepSize.z)
    );
  }

  async function openMesh(url, name, nativeMsValue) {
    window.KantuPMI?.clear();
    if (nativeMsValue !== void 0) nativeMs = Number(nativeMsValue) || 0;
    console.log("[openMesh] native=" + nativeMsValue + " -> " + nativeMs);
    const started = performance.now();
    showStatus("正在读取 " + name);
    const response = await fetch(url);
    if (!response.ok) throw new Error("网格没有读到。");
    const buffer = await response.arrayBuffer();
    const view2 = new DataView(buffer);
    if (buffer.byteLength < 8) throw new Error("网格文件不完整。");
    const magic = String.fromCharCode(view2.getUint8(0), view2.getUint8(1), view2.getUint8(2), view2.getUint8(3));
    if (magic !== "CVM1" && magic !== "CVM2" && magic !== "CVM3" && magic !== "CVM4")
      throw new Error("网格格式不对。");
    const triangles = view2.getUint32(4, true);
    let positions,
      normals = null,
      indices = null;
    let materialColor = 9357507;
    if (magic === "CVM3" || magic === "CVM4") {
      const vertexCount = view2.getUint32(8, true);
      const posStart = magic === "CVM4" ? 16 : 12;
      if (magic === "CVM4") materialColor = view2.getUint32(12, true) & 16777215;
      positions = new Float32Array(buffer, posStart, vertexCount * 3);
      const normalStart = posStart + vertexCount * 12;
      normals = new Float32Array(buffer, normalStart, vertexCount * 3);
      const indexStart = normalStart + vertexCount * 12;
      indices = new Uint32Array(buffer, indexStart, triangles * 3);
    } else {
      positions = new Float32Array(buffer, 8, triangles * 9);
      const hasNormals = magic === "CVM2" && buffer.byteLength >= 8 + triangles * 72;
      normals = hasNormals ? new Float32Array(buffer, 8 + triangles * 36, triangles * 9) : null;
    }
    clearModel();
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    if (normals) geometry.setAttribute("normal", new BufferAttribute(normals, 3));
    else geometry.computeVertexNormals();
    if (indices) geometry.setIndex(new BufferAttribute(indices, 1));
    activeGeometry = geometry;
    fullIndexArray = indices ? new Uint32Array(indices) : null;
    model.add(
      new Mesh(
        geometry,
        new MeshStandardMaterial({
          color: materialColor,
          metalness: 0.1,
          roughness: 0.5,
          side: DoubleSide,
        })
      )
    );
    const box = new Box3().setFromObject(model);
    frameModel(box, modelDirection, name);
    hideOverlay();
    hidePoster();
    const size = box.getSize(new Vector3());
    const loadMs = Math.round(performance.now() - started);
    showStatus(
      name +
        " \xB7 " +
        triangles +
        " 个三角面 \xB7 " +
        (nativeMs > 0 ? "解析 " + nativeMs + " 毫秒 + 载入 " : "") +
        loadMs +
        " 毫秒 \xB7 尺寸 " +
        Math.round(size.x) +
        "\xD7" +
        Math.round(size.y) +
        "\xD7" +
        Math.round(size.z)
    );
  }
  window.openMesh = openMesh;

  async function openLines(url, name) {
    window.KantuPMI?.clear();
    const started = performance.now();
    const response = await fetch(url);
    if (!response.ok) throw new Error("读取失败：" + response.status);
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength < 12) throw new Error("线框文件不完整。");
    const view2 = new DataView(buffer);
    const magic = String.fromCharCode(view2.getUint8(0), view2.getUint8(1), view2.getUint8(2), view2.getUint8(3));
    if (magic !== "CVM5") throw new Error("线框格式不对。");
    const segments = view2.getUint32(4, true);
    const color = view2.getUint32(8, true) & 16777215;
    if (segments === 0 || buffer.byteLength !== 12 + segments * 24) throw new Error("线框线段数量不匹配。");
    const positions = new Float32Array(buffer, 12, segments * 6);
    clearModel();
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    const lines = new LineSegments(geometry, new LineBasicMaterial({ color }));
    model.add(lines);
    activeGeometry = geometry;
    const box = new Box3().setFromObject(model);
    const size = box.getSize(new Vector3());
    const planarDxf = /\.dxf$/i.test(name) && size.z <= Math.max(size.x, size.y) * 1e-6;
    frameModel(box, planarDxf ? frontDirection : modelDirection, name);
    hideOverlay();
    hidePoster();
    showStatus(
      name +
        " \xB7 " +
        segments +
        " 条线段 \xB7 " +
        Math.round(performance.now() - started) +
        " 毫秒 \xB7 尺寸 " +
        size.x.toFixed(0) +
        "\xD7" +
        size.y.toFixed(0) +
        "\xD7" +
        size.z.toFixed(0)
    );
    window.currentFile = name;
    return true;
  }
  window.openLines = openLines;
  window.KantuScene = Object.freeze({
    THREE: { ...window.Urdf3D, Float32BufferAttribute, MeshBasicMaterial, LineSegments,
      LineBasicMaterial, Vector2, Vector3, Plane, Matrix4, Raycaster, Color, Box3, DoubleSide, PerspectiveCamera, SRGBColorSpace },
    getOcct, model, scene, renderer, camera: currentCamera, controls: () => controls,
    appendObjects: (objects) => {
      if (partRanges.length) throw Error("此装配保留原生分件，不可追加");
      const box = new Box3().setFromObject(model);
      for (const part of objects) box.expandByObject(part);
      if (!objects.length || box.isEmpty() || ![...box.min.toArray(),...box.max.toArray()].every(Number.isFinite)) throw Error("新模型没有可用边界");
      window.KantuModelLab?.close(); window.KantuPMI?.clear(); nativeFeatures = []; modelSignature=null;
      for (const part of objects) model.add(part);
      frameModel(box, modelDirection, "多模型场景");
    },
    loadObjects: (objects, name) => {
      const box = new Box3();
      if (!objects.length) throw Error("文件中没有可显示的数据");
      for (const item of objects) {
        const geometry = item.geometry;
        if (!geometry?.getAttribute("position")?.count) throw Error("缺少坐标数据");
        geometry.computeBoundingBox(); item.updateMatrixWorld(true);
        box.union(geometry.boundingBox.clone().applyMatrix4(item.matrixWorld));
      }
      if (box.isEmpty() || ![...box.min.toArray(), ...box.max.toArray()].every(Number.isFinite)) throw Error("模型边界无效");
      clearModel(); window.KantuPMI?.clear();
      for (const object of objects) model.add(object);
      frameModel(box, modelDirection, name);
    },
    refresh: () => renderer.render(scene, currentCamera()),
    meshes: () => partRanges.length && fullIndexArray && originalPositions
      ? partRanges.flatMap((part, i) => part.count ? [meshFor(null, i)] : []) : null,
    pick: pickArmHit, shift: i => partShift(i).toArray(), visibility, setVisibility,
    identity: cadIdentity, bounds: modelBounds, native: () => nativeFeatures,
    load: (files, name) => buildFromMeshes(files, name),
  });

  function buildFromMeshes(meshes, name, features = []) {
    clearModel();
    nativeFeatures = features;
    const box = new Box3();
    for (const mesh of meshes) {
      const position = mesh.attributes && mesh.attributes.position && mesh.attributes.position.array;
      const indices = flatIndex(mesh.index && mesh.index.array);
      if (!position || !indices) continue;
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
      const normal = mesh.attributes.normal && mesh.attributes.normal.array;
      if (normal) geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
      geometry.setIndex(ArrayBuffer.isView(indices) ? new BufferAttribute(indices, 1) : indices);
      if (!normal) geometry.computeVertexNormals();
      const object = new Mesh(
        geometry,
        new MeshStandardMaterial({
          color: colorOf(mesh.color),
          metalness: 0.05,
          roughness: 0.55,
          side: DoubleSide,
        })
      );
      if (mesh.name) object.name = String(mesh.name);
      model.add(object);
      geometry.computeBoundingBox();
      if (geometry.boundingBox) box.union(geometry.boundingBox);
    }
    if (model.children.length === 0 || box.isEmpty()) throw new Error("没有读出可以显示的模型。");
    frameModel(box, modelDirection, name);
  }

  function transformOf(values) {
    const matrix = new Matrix4();
    matrix.set(
      values[0],
      values[4],
      values[8],
      values[12] * 1e3,
      values[1],
      values[5],
      values[9],
      values[13] * 1e3,
      values[2],
      values[6],
      values[10],
      values[14] * 1e3,
      values[3],
      values[7],
      values[11],
      values[15]
    );
    return matrix;
  }

  // SolidWorks 装配导入

  async function openSolidWorks(url) {
    window.KantuPMI?.clear();
    showStatus("正在读取 SolidWorks");
    const response = await fetch(url);
    if (!response.ok) throw new Error("SolidWorks 结果没有读到。");
    const document2 = await response.json();
    const parts = document2.parts || [];
    if (parts.length === 0) throw new Error("没有识别到 SolidWorks 零件。");
    clearModel();
    const box = new Box3();
    let shown = 0;
    let failed = 0;
    const occt = await getOcct();
    for (const part of parts) {
      if (!part.step) {
        failed += 1;
        continue;
      }
      const result = occt.ReadStepFile(new TextEncoder().encode(part.step), {
        linearUnit: "millimeter",
        linearDeflectionType: "bounding_box_ratio",
        linearDeflection: 0.05,
        angularDeflection: 0.5,
      });
      const meshes = result && result.meshes ? result.meshes : [];
      if (!result || !result.success || meshes.length === 0) {
        failed += 1;
        continue;
      }
      const group = new Group();
      for (const mesh of meshes) {
        const position = mesh.attributes && mesh.attributes.position && mesh.attributes.position.array;
        const indices = flatIndex(mesh.index && mesh.index.array);
        if (!position || !indices) continue;
        const geometry = new BufferGeometry();
        geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
        const normal = mesh.attributes.normal && mesh.attributes.normal.array;
        if (normal) geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
        geometry.setIndex(indices);
        if (!normal) geometry.computeVertexNormals();
        group.add(
          new Mesh(
            geometry,
            new MeshStandardMaterial({
              color: colorOf(mesh.color),
              metalness: 0.05,
              roughness: 0.55,
              side: DoubleSide,
            })
          )
        );
      }
      if (group.children.length === 0) {
        failed += 1;
        continue;
      }
      group.matrixAutoUpdate = false;
      group.matrix.copy(transformOf(part.transform || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
      group.updateMatrixWorld(true);
      model.add(group);
      const bounds = new Box3().setFromObject(group);
      if (!bounds.isEmpty()) box.union(bounds);
      shown += 1;
    }
    if (shown === 0 || box.isEmpty()) throw new Error("SolidWorks 没有读出可以显示的模型。");
    frameModel(box, modelDirection, document2.name);
    showStatus(
      (document2.name || "SolidWorks") +
        " \xB7 " +
        shown +
        " 个零件" +
        (failed ? "，" + failed + " 个没显示" : "")
    );
  }
  window.openSolidWorks = (url) => {
    openSolidWorks(url).catch((error) =>
      showStatus(error && error.message ? error.message : "SolidWorks 读取失败。")
    );
  };
  window.openStep = (url, name, cacheKey) => {
    const loading = openStep(url, name, cacheKey);
    loading.catch((error) => showStatus(error && error.message ? error.message : "读取失败。"));
    return loading;
  };
  document.getElementById("pick").onclick = () => {
    if (globalThis.Android) Android.pick();
    else showStatus("文件选择只在安装后的应用里可用。");
  };
  document.getElementById("solid").onclick = () => {
    if (globalThis.Android) Android.pickSolidWorks();
    else showStatus("SolidWorks 选择只在安装后的应用里可用。");
  };
  window.showFileList = (payload) => {
    let items = [];
    try {
      items = JSON.parse(payload) || [];
    } catch (error) {
      items = [];
    }
    sheetListEl.innerHTML = "";
    sheetTitleEl.textContent = items.length ? "找到 " + items.length + " 个绘图文件" : "没有找到绘图文件";
    for (const item of items) {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "fileRow";
      const label = document.createElement("div");
      label.textContent = item.name;
      const ext = document.createElement("span");
      ext.className = "ext";
      const dot = item.name.lastIndexOf(".");
      ext.textContent = dot > 0 ? item.name.slice(dot + 1).toUpperCase() : "";
      row.appendChild(label);
      row.appendChild(ext);
      row.onclick = () => {
        sheetEl.classList.remove("on");
        if (globalThis.Android) Android.openDoc(item.uri);
      };
      sheetListEl.appendChild(row);
    }
    sheetEl.classList.add("on");
  };
  document.getElementById("sheetClose").onclick = () => sheetEl.classList.remove("on");

  // 视角、显示模式和剖切
  window.setView = (view2) => {
    userMoved = true;
    markView(view2);
    const activeCamera = currentCamera();
    const distance = activeCamera.position.distanceTo(controls.target);
    const directions = {
      front: frontDirection,
      back: [0, 0, -1],
      top: [0, 1, 1e-4],
      right: [1, 0, 0],
      left: [-1, 0, 0],
      iso: [1, 0.8, 1],
    };
    const direction = directions[view2] || directions.iso;
    const vector = new Vector3(direction[0], direction[1], direction[2]).normalize().multiplyScalar(distance);
    activeCamera.position.copy(controls.target).add(vector);
    activeCamera.lookAt(controls.target);
    controls.update();
    showStatus("视角 \xB7 " + view2);
  };
  var wireframeOn = false;
  var sectionPlanes = {
    x: new Plane(new Vector3(-1, 0, 0), 0),
    y: new Plane(new Vector3(0, -1, 0), 0),
    z: new Plane(new Vector3(0, 0, -1), 0),
  };
  var sectionEnabled = { x: false, y: false, z: false };
  renderer.localClippingEnabled = true;

  function activePlanes() {
    return Object.keys(sectionEnabled)
      .filter((k) => sectionEnabled[k])
      .map((k) => sectionPlanes[k]);
  }

  function applyDisplayMode() {
    const planes = activePlanes();
    model.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        material.wireframe = wireframeOn;
        material.clippingPlanes = planes.length > 0 ? planes : null;
        material.needsUpdate = true;
      }
    });
    if (partHighlight) partHighlight.material.clippingPlanes = planes;
  }

  function invalidatePicks() {
    resetPicks();
    featureTool?.reset();
  }
  window.toggleWireframe = () => {
    wireframeOn = !wireframeOn;
    applyDisplayMode();
    showStatus(wireframeOn ? "线框模式" : "着色模式");
  };
  window.toggleSection = () => {
    sectionEnabled.x = !sectionEnabled.x;
    invalidatePicks();
    applyDisplayMode();
    showStatus(sectionEnabled.x ? "剖切开启（X 方向）" : "剖切关闭");
  };
  window.toggleSectionAxis = (axis) => {
    const key2 = String(axis || "x").toLowerCase();
    if (!Object.hasOwn(sectionEnabled, key2)) return;
    sectionEnabled[key2] = !sectionEnabled[key2];
    invalidatePicks();
    applyDisplayMode();
    showStatus("剖切 " + key2.toUpperCase() + (sectionEnabled[key2] ? " 开启" : " 关闭"));
  };
  window.setSectionAxisOffset = (axis, value) => {
    const key2 = String(axis || "x").toLowerCase();
    if (!Object.hasOwn(sectionPlanes, key2) || !Number.isFinite(Number(value))) return;
    sectionPlanes[key2].constant = Number(value) || 0;
    invalidatePicks();
    applyDisplayMode();
  };
  window.setSectionOffset = (value) => {
    window.setSectionAxisOffset("x", value);
  };
  var measureMode = false;
  var measureFirst = null;
  var measureLine = null;
  var raycaster = new Raycaster();

  // 拾取、测量和标注

  function clearMeasurement() {
    if (measureLine) {
      scene.remove(measureLine);
      measureLine.geometry.dispose();
      measureLine.material.dispose();
      measureLine = null;
    }
    measureFirst = null;
  }

  function cast(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    const pointer = new Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    currentCamera().updateMatrixWorld();
    raycaster.setFromCamera(pointer, currentCamera());
    return raycaster.ray;
  }

  function retained(point) {
    return Object.keys(sectionEnabled).every(
      (k) => !sectionEnabled[k] || sectionPlanes[k].distanceToPoint(point) >= -1e-6
    );
  }

  function visibleBranch(obj) {
    for (let child = obj; child; child = child.parent) if (!child.visible) return false;
    return true;
  }

  function partShift(index) {
    return new Vector3().fromArray(partRanges[index]?.shift || zeroShift);
  }

  function pickArmHit(event) {
    cast(event);
    model.updateMatrixWorld(true);
    const hit = raycaster
      .intersectObjects(model.children, true)
      .find((h) => visibleBranch(h.object) && retained(h.point));
    if (!hit) return null;
    const part = partAt(hit);
    if (!part) return null;
    hit.partIndex = part.index;
    hit.triangle = part.triangle;
    hit.design = hit.point.clone().sub(partShift(part.index));
    return hit;
  }

  function resetPicks() {
    clearMeasurement();
    anglePicks = [];
    armNoteDraft = null;
    partPress = null;
    document.getElementById("arm-note-form").hidden = true;
  }

  function pickMode(mode) {
    featureTool?.close();
    resetPicks();
    measureMode = mode === "distance";
    angleMode = mode === "angle";
    areaMode = mode === "area";
    armNoteMode = mode === "note";
  }
  window.measureDistance = (a, b) => a.distanceTo(b);
  window.measureCoordinates = (x1, y1, z1, x2, y2, z2) => {
    const a = new Vector3(x1, y1, z1);
    const b = new Vector3(x2, y2, z2);
    return Math.round(a.distanceTo(b) * 100) / 100;
  };
  window.toggleMeasure = () => {
    pickMode(measureMode ? "rotate" : "distance");
    showStatus(measureMode ? "测距：点模型上两点" : "测距关闭");
  };

  function measureTap(hit) {
    if (!measureFirst) {
      clearMeasurement();
      measureFirst = hit;
      showStatus("已选起点，再点终点");
      return;
    }
    const distance = measureFirst.design.distanceTo(hit.design);
    const geometry = new BufferGeometry().setFromPoints([measureFirst.point, hit.point]);
    const material = new LineBasicMaterial({ color: 16765286, depthTest: false });
    measureLine = new Line(geometry, material);
    scene.add(measureLine);
    showStatus(`${explodeValue ? "装配原位" : ""}距离 ${Math.round(distance * 100) / 100} 毫米`);
    measureFirst = null;
  }
  var orthographic = false;
  var orthoCamera = null;

  function currentCamera() {
    return orthographic && orthoCamera ? orthoCamera : camera;
  }

  function setOrthoHeight(half) {
    orthoCamera.top = half;
    orthoCamera.bottom = -half;
    orthoCamera.right = half * camera.aspect;
    orthoCamera.left = -orthoCamera.right;
    orthoCamera.updateProjectionMatrix();
  }

  function setProjection(next) {
    if (orthographic === next) return;
    const source = currentCamera();
    if (!orthoCamera) orthoCamera = new OrthographicCamera(-1, 1, 1, -1, camera.near, camera.far);
    orthographic = next;
    const target = currentCamera();
    target.position.copy(source.position);
    target.up.copy(source.up);
    target.quaternion.copy(source.quaternion);
    target.near = source.near;
    target.far = source.far;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    if (next) {
      target.zoom = 1;
      setOrthoHeight((source.position.distanceTo(controls.target) * tan) / source.zoom);
    } else {
      target.position
        .sub(controls.target)
        .setLength(source.top / source.zoom / tan)
        .add(controls.target);
      target.zoom = 1;
    }
    controls.object = target;
    target.updateProjectionMatrix();
    controls.update();
  }
  window.toggleProjection = () => {
    setProjection(!orthographic);
    showStatus(orthographic ? "正交投影" : "透视投影");
  };
  var areaMode = false;
  var armNotes = [];
  var armNoteDraft = null;
  var armNoteMode = false;
  var angleMode = false;
  var anglePicks = [];
  window.cadToolActive = () => !!(featureTool?.active() || measureMode || areaMode || angleMode || armNoteMode);
  window.setArmTool = (tool) => {
    pickMode(tool);
    showStatus(
      {
        rotate: "拖动旋转装配",
        explode: "拖动滑块调整爆炸程度",
        distance: "测距：点模型上两点",
        area: "面积：点选零件，估算其网格表面积",
        note: "点选模型表面添加标注",
      }[tool]
    );
  };
  window.clearArmNoteDraft = () => {
    armNoteDraft = null;
  };

  function noteTap(hit) {
    armNoteDraft = { point: hit.design, partIndex: hit.partIndex };
    window.WorkspaceUI?.noteSelected();
  }

  function appendNote(text, draft) {
    const label = document.createElement("button");
    label.type = "button";
    label.className = "arm-note";
    label.textContent = text;
    label.setAttribute("aria-label", "删除标注：" + text);
    const note = { ...draft, label };
    label.onclick = () => {
      armNotes.splice(armNotes.indexOf(note), 1);
      label.remove();
    };
    renderer.domElement.parentElement.append(label);
    armNotes.push(note);
  }
  window.addArmNote = (text) => {
    if (!text || !armNoteDraft) return false;
    if (armNotes.length >= 20) {
      showStatus("最多添加 20 条标注，请先删除一条");
      return false;
    }
    appendNote(text, armNoteDraft);
    armNoteDraft = null;
    showStatus("标注已添加，点击标注可删除");
    return true;
  };

  function updateArmNotes() {
    for (const { point, partIndex, label } of armNotes) {
      const p = point.clone().add(partShift(partIndex));
      label.hidden =
        !(partRanges.length ? partVisibility[partIndex] : model.children[partIndex]?.visible) || !retained(p);
      if (label.hidden) continue;
      p.project(currentCamera());
      label.hidden = Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || Math.abs(p.z) > 1;
      if (!label.hidden) {
        label.style.left = `${(p.x + 1) * 50}%`;
        label.style.top = `${(1 - p.y) * 50}%`;
      }
    }
  }

  function geometryArea(hit) {
    const { positions, index, first, count, matrix } = meshFor(hit.object, hit.partIndex);
    const v = [new Vector3(), new Vector3(), new Vector3()];
    let total = 0;
    for (let i = first; i < first + count; i += 3) {
      for (let j = 0; j < 3; j++) {
        v[j].fromArray(positions, 3 * (index ? index[i + j] : i + j));
        if (matrix) v[j].applyMatrix4(hit.object.matrixWorld);
      }
      total += v[1].sub(v[0]).cross(v[2].sub(v[0])).length() * 0.5;
    }
    return total;
  }
  window.toggleAreaMeasure = () => {
    pickMode(areaMode ? "rotate" : "area");
    showStatus(areaMode ? "面积：点一个面" : "面积测量关闭");
  };
  window.toggleAngleMeasure = () => {
    pickMode(angleMode ? "rotate" : "angle");
    showStatus(angleMode ? "角度：依次点三点" : "角度测量关闭");
  };

  function angleTap(hit) {
    anglePicks.push(hit.design);
    if (anglePicks.length < 3) {
      showStatus("角度：已选 " + anglePicks.length + " 点，再点 " + (3 - anglePicks.length) + " 点");
      return;
    }
    const v1 = anglePicks[0].clone().sub(anglePicks[1]);
    const v2 = anglePicks[2].clone().sub(anglePicks[1]);
    if (!v1.lengthSq() || !v2.lengthSq()) {
      anglePicks = [];
      showStatus("测量点重合，请重选");
      return;
    }
    const deg = (v1.angleTo(v2) * 180) / Math.PI;
    showStatus("角度 " + Math.round(deg * 10) / 10 + " 度");
    anglePicks = [];
  }
  var partRanges = [];
  var fullIndexArray = null;
  var activeGeometry = null;
  var partVisibility = [];
  var originalPositions = null;
  var modelCenter = { x: 0, y: 0, z: 0 };
  var modelSize = 0;

  // 装配爆炸、零件高亮和可见性
  window.setExplode = (t, reframe = true) => {
    try {
      const value = Math.max(0, Math.min(1, Number(t) || 0));
      if (!activeGeometry || !originalPositions || partRanges.length === 0) return;
      if (value !== explodeValue) invalidatePicks();
      explodeValue = value;
      for (const el of document.querySelectorAll("#arm-explode,#parts input[type=range]"))
        el.value = String(value * 100);
      const pos = activeGeometry.getAttribute("position").array;
      const vertexTotal = pos.length / 3;
      for (let p = 0; p < partRanges.length; p++) {
        const part = partRanges[p];
        const start = Math.max(0, Math.min(part.vfirst, vertexTotal));
        const end = Math.max(start, Math.min(part.vfirst + part.vcount, vertexTotal));
        if (end - start <= 0) continue;
        if (!part.direction) {
          const center = new Vector3(),
            vtx = new Vector3();
          for (let v = start; v < end; v++) center.add(vtx.fromArray(originalPositions, v * 3));
          center.divideScalar(end - start).sub(modelCenter);
          if (center.length() < (modelSize || 1) * 0.02) center.set(0, 0, 1);
          part.direction = center.normalize();
        }
        part.shift = part.direction
          .clone()
          .multiplyScalar((modelSize || 1) * 0.9 * value)
          .toArray();
        const [dx, dy, dz] = part.shift;
        for (let v = start; v < end; v++) {
          pos[v * 3] = originalPositions[v * 3] + dx;
          pos[v * 3 + 1] = originalPositions[v * 3 + 1] + dy;
          pos[v * 3 + 2] = originalPositions[v * 3 + 2] + dz;
        }
      }
      activeGeometry.getAttribute("position").needsUpdate = true;
      for (const child of model.children) {
        child.geometry.boundingSphere = null;
        child.geometry.boundingBox = null;
      }
      activeGeometry.computeBoundingBox();
      lastBox = activeGeometry.boundingBox;
      if (reframe) fit(lastBox);
    } catch (error) {
      console.error("setExplode failed", error);
    }
  };

  function renderBom(target) {
    const bom = [];
    for (const part of partRanges) {
      if (part.bom === false) continue;
      const existing = bom.find((item) => item.name === part.name);
      if (existing) existing.count += 1;
      else bom.push({ name: part.name, count: 1 });
    }
    bom.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    target.innerHTML = "";
    const title = document.createElement("div");
    title.textContent = "BOM " + bom.length + " 项";
    title.style.cssText = "opacity:.7;margin:6px 0 4px;";
    target.appendChild(title);
    for (const item of bom) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;gap:6px;justify-content:space-between;";
      const name = document.createElement("span");
      name.textContent = item.name.length > 28 ? item.name.slice(0, 28) + "\u2026" : item.name;
      const count = document.createElement("span");
      count.textContent = "\xD7" + item.count;
      row.appendChild(name);
      row.appendChild(count);
      target.appendChild(row);
    }
  }

  function ensurePartsPanel() {
    let panel = document.getElementById("parts");
    if (panel) return panel;
    panel = document.createElement("div");
    panel.id = "parts";
    panel.style.cssText =
      "position:absolute;left:12px;bottom:12px;max-height:40%;overflow:auto;padding:8px 10px;border-radius:12px;background:var(--panel);border:1px solid var(--line);font-size:13px;color:var(--text);max-width:60%;";
    document.getElementById("stage").appendChild(panel);
    return panel;
  }
  var partGroups = [];
  var partHighlight = null;
  var partPress = null;

  function clearPartHighlight() {
    if (!partHighlight) return;
    partHighlight.removeFromParent();
    partHighlight.geometry.dispose();
    partHighlight.material.dispose();
    partHighlight = null;
  }
  window.highlightAssemblyParts = (indices) => {
    if (!activeGeometry || !fullIndexArray || !indices.length) return false;
    const spans = indices.filter((i) => partRanges[i]?.count > 0);
    if (!spans.length) return false;
    clearPartHighlight();
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", activeGeometry.getAttribute("position"));
    const triangles = [];
    const reveal = spans.some((i) => !partVisibility[i]);
    for (const i of spans) {
      partVisibility[i] = true;
      const part = partRanges[i];
      for (let at = part.first; at < part.first + part.count; at++) triangles.push(fullIndexArray[at]);
    }
    if (reveal) applyPartVisibility();
    geometry.setIndex(new BufferAttribute(new Uint32Array(triangles), 1));
    partHighlight = new Mesh(
      geometry,
      new MeshBasicMaterial({
        color: 0x45e5bb,
        side: DoubleSide,
        opacity: 0.72,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    partHighlight.frustumCulled = false;
    partHighlight.raycast = () => {};
    partHighlight.material.clippingPlanes = activePlanes();
    scene.add(partHighlight);
    return true;
  };
  window.assemblyPartDraft = (index) => {
    const part = partRanges[index];
    if (!part || !originalPositions || !fullIndexArray || !part.count || part.count > 120000) return null;
    const points = new Map(),
      edges = new Map();
    const axes = [0, 1, 2];
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    function point(id) {
      if (points.has(id)) return points.get(id);
      const p = axes.map((axis) => originalPositions[id * 3 + axis]);
      axes.forEach((axis) => {
        min[axis] = Math.min(min[axis], p[axis]);
        max[axis] = Math.max(max[axis], p[axis]);
      });
      const vertex = { p, key: p.map((value) => Math.round(value * 1000)).join(",") };
      points.set(id, vertex);
      return vertex;
    }
    for (let i = part.first; i < part.first + part.count; i += 3) {
      const corners = [0, 1, 2].map((offset) => point(fullIndexArray[i + offset]));
      const vectors = corners.map(({ p }) => new Vector3(...p));
      const normal = vectors[1].sub(vectors[0]).cross(vectors[2].sub(vectors[0])).normalize();
      for (const [start, end] of [
        [0, 1],
        [1, 2],
        [2, 0],
      ]) {
        const a = corners[start],
          b = corners[end];
        if (a.key === b.key) continue;
        const key = [a.key, b.key].sort().join("|");
        const edge = edges.get(key);
        if (edge) {
          edge.count++;
          edge.feature ||= normal.dot(edge.normal) < 0.97;
        } else edges.set(key, { a: a.p, b: b.p, normal, count: 1, feature: false });
      }
    }
    const lines = [...edges.values()].filter((edge) => edge.count === 1 || edge.feature);
    if (!lines.length || lines.length > 16000) return null;
    const extents = max.map((value, i) => value - min[i]);
    const scale = 140 / Math.max(1, ...extents);
    const paths = [
      [0, 2],
      [0, 1],
      [1, 2],
    ].map(([x, y]) => {
      const seen = new Set();
      function coordinates(p) {
        return `${(12 + (p[x] - min[x]) * scale).toFixed(1)} ${(152 - (p[y] - min[y]) * scale).toFixed(1)}`;
      }
      for (const { a, b } of lines) {
        const pair = [coordinates(a), coordinates(b)].sort();
        if (pair[0] !== pair[1]) seen.add(`M${pair[0]}L${pair[1]}`);
      }
      return [...seen].join("");
    });
    const vertices = [...points.values()].map(({ p }) => p);
    const anchors = [
      [0, 2],
      [2, 0],
      [1, 0],
    ].map(([axis, cross]) => {
      const ends = [min[axis], max[axis]];
      return ends.map((end) => vertices.find((p) => p[axis] === end)[cross] - min[cross]);
    });
    return { dimensions: extents.map((value) => value.toFixed(2)).join(" × "), extents, anchors, paths };
  };
  // Group indices contain only visible faces. Map back to the original range
  // once so selection, notes and every measurement agree on the owner.

  function partAt(hit) {
    if (!partRanges.length || !fullIndexArray) {
      let root = hit.object;
      while (root.parent && root.parent !== model) root = root.parent;
      const index = model.children.indexOf(root);
      return index < 0 ? null : { index, triangle: hit.faceIndex };
    }
    const group = partGroups.find((group) => group.geometry === hit.object.geometry);
    let corner = hit.faceIndex * 3;
    const indices = group?.parts ?? partRanges.keys();
    for (const index of indices) {
      if (!partVisibility[index]) continue;
      if (corner < partRanges[index].count) return { index, triangle: corner / 3 };
      corner -= partRanges[index].count;
    }
    return null;
  }
  renderer.domElement.addEventListener("pointerdown", (event) => {
    partPress = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null;
  });
  renderer.domElement.addEventListener("pointercancel", () => {
    partPress = null;
  });
  renderer.domElement.addEventListener("pointerup", (event) => {
    const start = partPress;
    partPress = null;
    if (
      !start ||
      !event.isPrimary ||
      Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 6 ||
      quickMenu
    )
      return;
    if (featureTool?.active()) return featureTool.tap(event);
    const tool = measureMode || areaMode || angleMode || armNoteMode;
    if (!tool && !window.RobotoRepo?.assemblyReady()) return;
    const hit = pickArmHit(event);
    if (!hit) {
      if (tool) showStatus("请点选可见的零件表面");
      return;
    }
    if (measureMode) return measureTap(hit);
    if (armNoteMode) return noteTap(hit);
    if (angleMode) return angleTap(hit);
    if (areaMode) {
      if (!hit.object.isMesh) return showStatus("线框没有可量测的表面积");
      return showStatus("零件表面积约 " + Math.round(geometryArea(hit) * 100) / 100 + " mm²");
    }
    if (partRanges[hit.partIndex]) window.RobotoRepo.selectPart(hit.partIndex);
  });

  function applyPartVisibility() {
    clearPartHighlight();
    invalidatePicks();
    const showAll = document.getElementById("cad-unhide");
    if (showAll) showAll.hidden = !partRanges.some((part, i) => part.count > 0 && !partVisibility[i]);
    partRanges.forEach((part, i) => {
      if (part.checkbox) part.checkbox.checked = partVisibility[i];
    });
    if (partGroups.length > 0) {
      for (const group of partGroups) {
        const kept2 = [];
        for (const index of group.parts) {
          if (!partVisibility[index]) continue;
          const part = partRanges[index];
          for (let i = part.first; i < part.first + part.count; i++) kept2.push(fullIndexArray[i]);
        }
        group.geometry.setIndex(new BufferAttribute(new Uint32Array(kept2), 1));
      }
      return;
    }
    if (model.children.length === partRanges.length) {
      for (let p = 0; p < model.children.length; p++) {
        model.children[p].visible = partVisibility[p];
      }
      return;
    }
    if (!activeGeometry || !fullIndexArray) return;
    const kept = [];
    for (let p = 0; p < partRanges.length; p++) {
      if (!partVisibility[p]) continue;
      const part = partRanges[p];
      for (let i = part.first; i < part.first + part.count; i++) kept.push(fullIndexArray[i]);
    }
    activeGeometry.setIndex(new BufferAttribute(new Uint32Array(kept), 1));
  }
  window.setParts = (payload) => {
    try {
      modelSignature = null;
      if (explodeValue) window.setExplode(0);
      const data = typeof payload === "string" ? JSON.parse(payload) : payload;
      partRanges = (data.parts || []).map((p) => ({
        name: p.name || "",
        first: Number(p.first) || 0,
        count: Number(p.count) || 0,
        vfirst: Number(p.vfirst) || 0,
        vcount: Number(p.vcount) || 0,
        color: Number(p.color) || 0,
        hidden: !!p.hidden,
        bom: p.bom !== false,
      }));
      partVisibility = partRanges.map((p) => !p.hidden);
      const colors = new Set(partRanges.map((p) => p.color || 13292014));
      const splitPerPart = colors.size > 1;
      partGroups = [];
      if (splitPerPart && activeGeometry && fullIndexArray) {
        const sharedPos = activeGeometry.getAttribute("position");
        const sharedNorm = activeGeometry.getAttribute("normal");
        clearModel(true);
        const byColor = /* @__PURE__ */ new Map();
        partRanges.forEach((part, index) => {
          const color = part.color || 13292014;
          if (!byColor.has(color)) byColor.set(color, []);
          byColor.get(color).push(index);
        });
        for (const [color, indices] of byColor) {
          const geometry = new BufferGeometry();
          geometry.setAttribute("position", sharedPos);
          if (sharedNorm) geometry.setAttribute("normal", sharedNorm);
          geometry.setIndex(new BufferAttribute(new Uint32Array(0), 1));
          const mesh = new Mesh(
            geometry,
            new MeshStandardMaterial({
              color,
              metalness: 0.1,
              roughness: 0.5,
              side: DoubleSide,
            })
          );
          model.add(mesh);
          partGroups.push({ parts: indices, geometry });
        }
        activeGeometry = model.children.length > 0 ? model.children[0].geometry : activeGeometry;
      }
      const panel = ensurePartsPanel();
      panel.innerHTML = "";
      const body = document.createElement("div");
      const title = document.createElement("button");
      title.textContent = "零件 " + partRanges.length + " 个 \u25BE";
      title.style.cssText =
        "opacity:.8;margin-bottom:4px;background:none;border:0;color:var(--text);font-size:13px;min-height:32px;width:100%;text-align:left;";
      title.onclick = () => {
        const hidden = body.style.display === "none";
        body.style.display = hidden ? "" : "none";
        title.textContent = "零件 " + partRanges.length + " 个 " + (hidden ? "\u25BE" : "\u25B8");
      };
      panel.appendChild(title);
      panel.appendChild(body);
      partRanges.forEach((part, index) => {
        const row = document.createElement("label");
        row.style.cssText = "display:flex;gap:6px;align-items:center;padding:2px 0;";
        const box = document.createElement("input");
        box.type = "checkbox";
        box.checked = partVisibility[index];
        part.checkbox = box;
        box.onchange = () => {
          partVisibility[index] = box.checked;
          applyPartVisibility();
        };
        const text = document.createElement("span");
        text.textContent = part.name + " \xB7 " + Math.round(part.count / 3) + " 面";
        row.appendChild(box);
        row.appendChild(text);
        if (window.RobotoRepo?.bindPart(part, row, index)) body.prepend(row);
        else body.appendChild(row);
      });
      applyPartVisibility();
      applyDisplayMode();
      if (activeGeometry) {
        const array = activeGeometry.getAttribute("position").array;
        originalPositions = Float32Array.from(array);
        modelCenter = { x: 0, y: 0, z: 0 };
        for (let v = 0; v < array.length; v += 3) {
          modelCenter.x += array[v];
          modelCenter.y += array[v + 1];
          modelCenter.z += array[v + 2];
        }
        const count = array.length / 3 || 1;
        modelCenter.x /= count;
        modelCenter.y /= count;
        modelCenter.z /= count;
        let minX = Infinity,
          maxX = -Infinity,
          minY = Infinity,
          maxY = -Infinity,
          minZ = Infinity,
          maxZ = -Infinity;
        for (let v = 0; v < array.length; v += 3) {
          minX = Math.min(minX, array[v]);
          maxX = Math.max(maxX, array[v]);
          minY = Math.min(minY, array[v + 1]);
          maxY = Math.max(maxY, array[v + 1]);
          minZ = Math.min(minZ, array[v + 2]);
          maxZ = Math.max(maxZ, array[v + 2]);
        }
        modelSize = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) || 1;
      }
      const sliderRow = document.createElement("div");
      sliderRow.style.cssText = "display:flex;gap:6px;align-items:center;margin-top:6px;";
      const label = document.createElement("span");
      label.textContent = "爆炸";
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "100";
      slider.value = "0";
      slider.style.flex = "1";
      slider.oninput = () => window.setExplode(Number(slider.value) / 100);
      sliderRow.appendChild(label);
      sliderRow.appendChild(slider);
      panel.appendChild(sliderRow);
      const bomBox = document.createElement("div");
      panel.appendChild(bomBox);
      renderBom(bomBox);
    } catch (error) {
      console.error("setParts failed", error);
    }
  };
  var longPressTimer = null;
  var quickMenu = null;
  var activeTouchCount = 0;

  // 特征测量与辅助线

  function meshFor(object, index) {
    const part = { index, name: partRanges[index]?.name || model.children[index]?.name || modelName,
      color: partRanges[index]?.color || object?.material?.color?.getHex?.() };
    const range = partRanges[index];
    if (range && fullIndexArray && originalPositions) {
      return {
        part,
        positions: originalPositions,
        index: fullIndexArray,
        first: range.first,
        count: range.count,
      };
    }
    const g = object.geometry,
      positions = g.getAttribute("position").array,
      ids = g.index?.array;
    return {
      part,
      positions,
      index: ids,
      first: 0,
      count: ids?.length ?? positions.length / 3,
      matrix: object.matrixWorld.elements,
    };
  }
  function* visibleMeshes() {
    if (partRanges.length && fullIndexArray && originalPositions) {
      for (let i = 0; i < partRanges.length; i++)
        if (partVisibility[i] && partRanges[i].count) yield meshFor(null, i);
      return;
    }
    model.updateMatrixWorld(true);
    for (const [i, root] of model.children.entries()) {
      const list = [];
      root.traverseVisible((obj) => {
        if (obj.isMesh) list.push(meshFor(obj, i));
      });
      yield* list;
    }
  }

  function cadIdentity() {
    if (!modelSignature) {
      let hash = 2166136261;
      if (originalPositions && fullIndexArray) {
        hash = hashBuffer(fullIndexArray, hashBuffer(originalPositions, hash));
        const parts = partRanges.map((p) => [p.name, p.first, p.count, p.vfirst, p.vcount]);
        hash = hashBuffer(new TextEncoder().encode(JSON.stringify(parts)), hash);
      } else {
        model.updateMatrixWorld(true);
        model.traverse((obj) => {
          if (!obj.geometry) return;
          const g = obj.geometry;
          hash = hashBuffer(g.getAttribute("position").array, hash);
          if (g.index) hash = hashBuffer(g.index.array, hash);
          hash = hashBuffer(new Float64Array(obj.matrixWorld.elements), hash);
        });
      }
      modelSignature = hash.toString(16).padStart(8, "0");
    }
    return { name: modelName, signature: modelSignature };
  }

  function pixelScale(p) {
    const cam = currentCamera();
    const half = orthographic
      ? orthoCamera.top
      : Math.abs(p.clone().applyMatrix4(cam.matrixWorldInverse).z) * Math.tan((camera.fov * Math.PI) / 360);
    return (2 * half) / (cam.zoom * Math.max(1, renderer.domElement.clientHeight));
  }
  let guides;

  function drawGuides(lines, anchors = []) {
    if (guides) {
      guides.removeFromParent();
      guides.geometry.dispose();
      guides.material.dispose();
      guides = null;
    }
    if (!lines.length && !anchors.length) return;
    const points = [];
    for (const [a, b] of lines) points.push(...a, ...b);
    for (const p of anchors) {
      const size = 6 * pixelScale(new Vector3().fromArray(p));
      for (let i = 0; i < 3; i++) {
        const left = p.slice(),
          right = p.slice();
        left[i] -= size;
        right[i] += size;
        points.push(...left, ...right);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(points, 3));
    guides = new LineSegments(
      g,
      new LineBasicMaterial({
        color: 0xffbf40,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        clippingPlanes: activePlanes(),
      })
    );
    guides.renderOrder = 100;
    scene.add(guides);
  }

  function drawPicks(picks, anchors = picks) {
    const lines = [],
      points = [];
    picks.forEach((p, i) => {
      const d = partShift(p.part.index);
      const shift = (a) => new Vector3().fromArray(a).add(d).toArray();
      for (const edge of p.lines) lines.push(edge.map(shift));
      points.push(shift(anchors[i].point));
    });
    if (points.length === 2) lines.push(points);
    drawGuides(lines, points);
  }

  function modelBounds(indices) {
    const box = new Box3(),
      p = new Vector3();
    if (!partRanges.length || !fullIndexArray) {
      for (const [index, obj] of model.children.entries())
        if (obj.visible && (!indices || indices.has(index))) box.expandByObject(obj);
    } else {
      const positions = activeGeometry.getAttribute("position").array;
      partRanges.forEach(({ first, count }, index) => {
        if (!partVisibility[index] || (indices && !indices.has(index))) return;
        for (let j = first; j < first + count; j++)
          box.expandByPoint(p.fromArray(positions, fullIndexArray[j] * 3));
      });
    }
    return box.isEmpty() ? null : box;
  }
  featureTool = window.CadFeatureMeasure?.mount({
    identity: cadIdentity,
    meshes: visibleMeshes,
    hasMesh: () => !visibleMeshes().next().done,
    status: showStatus,
    native: () => nativeFeatures,
    draw: drawGuides,
    drawPicks,
    prepare() {
      pickMode("rotate");
      hideQuickMenu();
    },
    pick(event) {
      const hit = pickArmHit(event);
      if (!hit?.object.isMesh) return null;
      const mesh = meshFor(hit.object, hit.partIndex),
        d = partShift(hit.partIndex);
      return {
        mesh,
        part: mesh.part,
        point: hit.design.toArray(),
        triangle: hit.triangle,
        tolerance: 18 * pixelScale(hit.point),
        visible: (p) => retained(new Vector3().fromArray(p).add(d)),
      };
    },
    collapse() {
      if (!explodeValue) return false;
      window.setExplode(0);
      return true;
    },
    bounds() {
      const box = modelBounds();
      return box && { min: box.min.toArray(), max: box.max.toArray() };
    },
    section() {
      const axis = Object.keys(sectionEnabled).find((k) => sectionEnabled[k]);
      return axis && { axis, offset: sectionPlanes[axis].constant };
    },
    clip(axis, offset) {
      for (const k of Object.keys(sectionEnabled)) sectionEnabled[k] = k === axis;
      if (axis) sectionPlanes[axis].constant = offset;
      applyDisplayMode();
    },
    cutHit(event, axis) {
      const ray = cast(event),
        plane = sectionPlanes[axis];
      if (Math.abs(ray.direction.dot(plane.normal)) < 0.01) return null;
      const p = ray.intersectPlane(plane, new Vector3());
      return p && { point: p.toArray(), tolerance: 20 * pixelScale(p) };
    },
  });

  function visibility() {
    return partRanges.length ? partVisibility.slice() : model.children.map((mesh) => mesh.visible);
  }

  function setVisibility(mask) {
    if (partRanges.length) {
      partVisibility = mask.slice();
      applyPartVisibility();
    } else {
      invalidatePicks();
      model.children.forEach((mesh, i) => {
        mesh.visible = mask[i];
      });
    }
  }

  function lockView(viewName) {
    const cam = currentCamera();
    controls._sphericalDelta.set(0, 0, 0);
    controls._panOffset.set(0, 0, 0);
    markView(viewName);
    userMoved = true;
    controls.update();
    cam.updateMatrixWorld();
    if (coveredCamera)
      coveredCamera = {
        position: cam.position.clone(),
        target: controls.target.clone(),
        zoom: cam.zoom,
        selectedView,
        userMoved,
      };
  }

  // 定位零件和保存视图
  window.focusCadParts = (indices, isolate = false) => {
    if (!Array.isArray(indices) || !model.children.length) return false;
    const mask = visibility(),
      selected = new Set(indices);
    for (const i of selected)
      if (!Number.isInteger(i) || i < 0 || i >= mask.length || (partRanges[i] && !partRanges[i].count))
        return false;
    setVisibility(mask.map((shown, i) => !selected.size || selected.has(i) || (!isolate && shown)));
    const box = modelBounds(selected.size ? selected : null);
    if (!box) return false;
    const dir = currentCamera().position.clone().sub(controls.target).normalize().toArray();
    fit(box, dir);
    lockView("");
    return true;
  };
  window.captureCadView = () => {
    if (!model.children.length) return null;
    const cam = currentCamera(),
      section = {};
    for (const k of Object.keys(sectionEnabled))
      section[k] = { enabled: sectionEnabled[k], offset: sectionPlanes[k].constant };
    return {
      version: 1,
      model: cadIdentity(),
      visibility: visibility(),
      explode: explodeValue,
      section,
      wireframe: wireframeOn,
      camera: {
        position: cam.position.toArray(),
        target: controls.target.toArray(),
        up: cam.up.toArray(),
        zoom: cam.zoom,
        near: cam.near,
        far: cam.far,
        orthographic,
        halfHeight: orthographic ? cam.top : null,
        view: selectedView,
      },
      notes: armNotes.map((n) => ({
        text: n.label.textContent,
        point: n.point.toArray(),
        partIndex: n.partIndex,
      })),
      feature: window.lastCadFeature?.() ?? null,
    };
  };

  function validView(s) {
    const point = (p) =>
      Array.isArray(p) && p.length === 3 && p.every((v) => Number.isFinite(v) && Math.abs(v) < 1e15);
    const bool = (v) => typeof v === "boolean";
    const c = s?.camera,
      n = visibility().length;
    if (
      !model.children.length ||
      s?.version !== 1 ||
      s.model?.signature !== cadIdentity().signature ||
      s.model.name !== modelName
    )
      return false;
    if (
      !c ||
      !point(c.position) ||
      !point(c.target) ||
      !point(c.up) ||
      !bool(c.orthographic) ||
      typeof c.view !== "string" ||
      !(Number.isFinite(c.zoom) && c.zoom > 0) ||
      !(Number.isFinite(c.near) && c.near > 0 && Number.isFinite(c.far) && c.far > c.near) ||
      (c.orthographic && !(Number.isFinite(c.halfHeight) && c.halfHeight > 0)) ||
      new Vector3(...c.position).distanceToSquared(new Vector3(...c.target)) < 1e-16 ||
      !new Vector3(...c.up).lengthSq()
    )
      return false;
    if (
      !Array.isArray(s.visibility) ||
      s.visibility.length !== n ||
      !s.visibility.every(bool) ||
      !bool(s.wireframe) ||
      !Number.isFinite(s.explode) ||
      s.explode < 0 ||
      s.explode > 1 ||
      (s.explode && !originalPositions)
    )
      return false;
    if (
      !Object.keys(sectionPlanes).every(
        (k) => bool(s.section?.[k]?.enabled) && Number.isFinite(s.section[k].offset)
      )
    )
      return false;
    if (
      !Array.isArray(s.notes) ||
      s.notes.length > 20 ||
      !s.notes.every(
        (a) =>
          typeof a?.text === "string" &&
          a.text &&
          point(a.point) &&
          Number.isInteger(a.partIndex) &&
          a.partIndex >= 0 &&
          a.partIndex < n
      )
    )
      return false;
    return (
      !s.feature ||
      (s.feature.model?.signature === s.model.signature &&
        typeof s.feature.text === "string" &&
        Array.isArray(s.feature.anchors) &&
        s.feature.anchors.every((a) => point(a?.point)))
    );
  }
  window.restoreCadView = (s) => {
    if (!validView(s)) return false;
    pickMode("rotate");
    setVisibility(s.visibility);
    if (s.explode !== explodeValue) window.setExplode(s.explode, false);
    wireframeOn = s.wireframe;
    for (const k of Object.keys(sectionPlanes)) {
      sectionEnabled[k] = s.section[k].enabled;
      sectionPlanes[k].constant = s.section[k].offset;
    }
    applyDisplayMode();
    const c = s.camera;
    setProjection(c.orthographic);
    const cam = currentCamera();
    cam.position.fromArray(c.position);
    cam.up.fromArray(c.up);
    controls.target.fromArray(c.target);
    cam.near = c.near;
    cam.far = c.far;
    cam.zoom = c.zoom;
    if (orthographic) setOrthoHeight(c.halfHeight);
    else cam.updateProjectionMatrix();
    lockView(c.view);
    for (const note of armNotes.splice(0)) note.label.remove();
    for (const note of s.notes)
      appendNote(note.text, { point: new Vector3(...note.point), partIndex: note.partIndex });
    updateArmNotes();
    featureTool?.restore(s.feature);
    return true;
  };

  // 触摸交互和快捷菜单

  function hideQuickMenu() {
    if (quickMenu) {
      quickMenu.remove();
      quickMenu = null;
    }
  }

  function showQuickMenu(x, y) {
    hideQuickMenu();
    const menu = document.createElement("div");
    menu.style.cssText =
      "position:fixed;z-index:20;padding:6px;border-radius:12px;background:var(--panel);border:1px solid var(--line);display:flex;flex-direction:column;gap:4px;box-shadow:0 8px 24px rgba(0,0,0,.45);left:" +
      Math.min(x, window.innerWidth - 140) +
      "px;top:" +
      Math.min(y, window.innerHeight - 220) +
      "px;";
    const actions = [
      ["线框", () => window.toggleWireframe()],
      ["剖切", () => window.toggleSectionAxis("x")],
      ["测距", () => window.toggleMeasure()],
      ["复位", () => window.resetView()],
    ];
    for (const [label, run] of actions) {
      const item = document.createElement("button");
      item.textContent = label;
      item.style.cssText =
        "min-height:44px;min-width:112px;border:0;border-radius:8px;background:var(--panel);color:var(--text);font-size:15px;";
      item.onclick = () => {
        hideQuickMenu();
        run();
      };
      menu.appendChild(item);
    }
    document.body.appendChild(menu);
    quickMenu = menu;
  }
  var longPressOrigin = { x: 0, y: 0 };
  renderer.domElement.addEventListener(
    "touchstart",
    (event) => {
      activeTouchCount = event.touches.length;
      if (activeTouchCount > 1) {
        if (longPressTimer) {
          clearTimeout(longPressTimer);
          longPressTimer = null;
        }
      }
    },
    { passive: true }
  );
  renderer.domElement.addEventListener(
    "touchend",
    (event) => {
      activeTouchCount = event.touches.length;
    },
    { passive: true }
  );
  renderer.domElement.addEventListener("pointerdown", (event) => {
    hideQuickMenu();
    if (!event.isPrimary || activeTouchCount > 1 || window.cadToolActive()) return;
    longPressOrigin = { x: event.clientX, y: event.clientY };
    longPressTimer = window.setTimeout(() => {
      longPressTimer = null;
      if (activeTouchCount > 1) return;
      showQuickMenu(longPressOrigin.x, longPressOrigin.y);
    }, 600);
  });
  renderer.domElement.addEventListener("pointermove", (event) => {
    if (!longPressTimer) return;
    const moved = Math.hypot(event.clientX - longPressOrigin.x, event.clientY - longPressOrigin.y);
    if (moved > 12) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  });
  renderer.domElement.addEventListener("pointerup", () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  });
  let tapPoint = null,
    tapStart = null;
  renderer.domElement.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) {
        tapPoint = tapStart = null;
        return;
      }
      const t = e.touches[0];
      tapStart = { x: t.clientX, y: t.clientY, time: Date.now() };
    },
    { passive: true }
  );
  renderer.domElement.addEventListener(
    "touchcancel",
    () => {
      activeTouchCount = 0;
      tapPoint = tapStart = null;
      clearTimeout(longPressTimer);
      longPressTimer = null;
    },
    { passive: true }
  );
  renderer.domElement.addEventListener(
    "touchend",
    (e) => {
      const start = tapStart;
      tapStart = null;
      if (
        !start ||
        e.touches.length ||
        e.changedTouches.length !== 1 ||
        window.cadToolActive() ||
        window.KantuPrefs?.get().doubleTap === false
      )
        return;
      const t = e.changedTouches[0],
        now = Date.now();
      if (now - start.time > 320 || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 8) {
        tapPoint = null;
        return;
      }
      if (
        tapPoint &&
        now - tapPoint.time < 300 &&
        Math.hypot(t.clientX - tapPoint.x, t.clientY - tapPoint.y) < 24
      ) {
        tapPoint = null;
        window.resetView();
      } else tapPoint = start;
    },
    { passive: true }
  );
  var touchLog = { starts: 0, starts2: 0, moves2: 0 };
  renderer.domElement.addEventListener(
    "touchstart",
    (event) => {
      touchLog.starts++;
      if (event.touches.length >= 2) touchLog.starts2++;
    },
    { passive: true }
  );
  renderer.domElement.addEventListener(
    "touchmove",
    (event) => {
      if (event.touches.length >= 2) touchLog.moves2++;
    },
    { passive: true }
  );
  var nativeMs = 0;

  // 原生桥接与页面操作
  window.setNativeMs = (ms) => {
    nativeMs = Number(ms) || 0;
  };
  window.__debugState = () => ({
    camera: camera.position.toArray().map((v) => Math.round(v * 1e3) / 1e3),
    status: (document.getElementById("hint") || {}).textContent || "",
    quickMenu: !!quickMenu,
    partCount: partRanges.length,
    meshes: model.children.length,
    touch: { ...touchLog },
    target: controls.target.toArray().map((v) => Math.round(v * 1e3) / 1e3),
  });
  window.resetView = () => {
    if (lastBox) {
      userMoved = false;
      fit(lastBox);
      showStatus("视角已复位");
    }
  };
  window.setVersion = (version) => {
    document.title = "看图 " + version;
    document.getElementById("appver").textContent = "v" + version;
  };
  document.getElementById("scan").onclick = () => {
    if (globalThis.Android) Android.scanDownloads();
    else showStatus("扫描只在安装后的应用里可用。");
  };
  document.getElementById("browse").onclick = () => {
    if (globalThis.Android) Android.pickFolder();
    else showStatus("文件夹浏览只在安装后的应用里可用。");
  };
  document.getElementById("arm").onclick = () => {
    if (globalThis.Android && Android.sample) {
      Android.sample();
      return;
    }
    if (globalThis.__SAMPLE_STEP_BASE64) {
      window.openStep("data:application/octet-stream;base64," + globalThis.__SAMPLE_STEP_BASE64, "示例模型");
      return;
    }
    showStatus("这个版本还没有内置示例。");
  };
  var sampleButton = document.getElementById("sample");
  if (sampleButton) {
    sampleButton.onclick = () => {
      if (globalThis.Android) Android.sample();
      else window.openStep(new URL("assets/review/r19.step", document.baseURI).toString(), "KT101.step");
    };
  }
})();
