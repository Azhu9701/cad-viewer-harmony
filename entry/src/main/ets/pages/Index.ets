import { webview } from '@kit.ArkWeb';
import { picker, fileIo } from '@kit.CoreFileKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { convertToStep, convertToMesh, convertToPreview, extractDisplayMesh, loadAssembly } from 'libcadconvert.so';
import { McpServer } from '../mcp/McpServer';
import { componentSnapshot } from '@kit.ArkUI';
import { util } from '@kit.ArkTS';
import { image } from '@kit.ImageKit';

const LOCAL_HOST = 'https://cadviewer.local';

interface MeshReport {
  ok: boolean;
  faces: number;
  skipped: number;
  triangles: number;
  error: string;
}

interface ConversionReport {
  ok: boolean;
  faces: number;
  missingSurfaces: number;
  missingCurves: number;
  error: string;
}

@Entry
@Component
struct Index {
  controller: webview.WebviewController = new webview.WebviewController();
  @State status: string = '';
  private mcp: McpServer | null = null;
  private mcpPort: number = 18080;
  private lastFile: string = '';
  private lastMeshes: number = 0;
  private lastCacheNote: string = '';

  aboutToAppear(): void {
    this.startMcp();
  }

  private startMcp(): void {
    const server = new McpServer(this.mcpPort, (name: string, args: Map<string, string>) => {
      return this.handleTool(name, args);
    });
    server.start().then((port: number) => {
      this.runJs(`showStatus('MCP 已开启，端口 ' + ${port})`);
    }).catch((error: Error) => {
      console.error('mcp start failed: ' + error.message);
    });
    this.mcp = server;
  }

  // End-to-end check without the document picker: run the bundled sample
  // through the native converter and render the result.
  async selfTest(): Promise<void> {
    const sandboxPath = getContext(this).filesDir + '/selftest_example.sldprt';
    const content = await getContext(this).resourceManager.getRawFileContent('samples/example.sldprt');
    const target = fileIo.openSync(sandboxPath, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
    fileIo.writeSync(target.fd, content.buffer as ArrayBuffer);
    fileIo.closeSync(target);
    // Same order as a real open: SolidWorks display mesh first.
    const displayMeshPath = getContext(this).filesDir + '/display.mesh';
    const cachedDisplay = this.cachedDisplayMeshFor(sandboxPath);
    if (fileIo.accessSync(cachedDisplay)) {
      fileIo.copyFileSync(cachedDisplay, displayMeshPath);
      this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, 'example.sldprt (缓存)')`);
      return;
    }
    const startedAt = Date.now();
    const displayTriangles: number = extractDisplayMesh(sandboxPath, displayMeshPath) as number;
    const nativeMs = Date.now() - startedAt;
    if (displayTriangles > 0) {
      fileIo.copyFileSync(displayMeshPath, cachedDisplay);
      this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, 'example.sldprt', ${nativeMs})`);
      return;
    }
    const cachedStep = this.cachedStepFor(sandboxPath);
    if (fileIo.accessSync(cachedStep)) {
      fileIo.copyFileSync(cachedStep, this.currentFile());
      if (!fileIo.accessSync(this.currentMesh())) {
        this.buildMesh(sandboxPath);
      }
      this.openCurrent('example.sldprt (缓存)');
      return;
    }
    const started = Date.now();
    const report: string = convertToStep(sandboxPath, this.currentFile()) as string;
    const seconds = Math.round((Date.now() - started) / 100) / 10;
    const parsed: ConversionReport = JSON.parse(report) as ConversionReport;
    if (parsed.ok !== true) {
      this.runJs(`showStatus('自检转换失败：' + ${JSON.stringify(parsed.error)})`);
      return;
    }
    fileIo.copyFileSync(this.currentFile(), cachedStep);
    if (this.useMeshDisplay) this.buildMesh(sandboxPath);
    this.lastMeshes = 0;
    this.runJs(`showStatus('自检：转换 ' + ${seconds} + ' 秒，面 ' + ${parsed.faces})`);
    this.openCurrent('example.sldprt');
  }

  private async handleTool(name: string, args: Map<string, string>): Promise<string> {
    if (name === 'viewer_status') {
      return JSON.stringify({
        file: this.lastFile,
        meshes: this.lastMeshes,
        port: this.mcpPort,
        cache: this.lastCacheNote
      });
    }
    if (name === 'viewer_selftest') {
      await this.selfTest();
      return 'self test done';
    }
    if (name === 'viewer_open') {
      const target = args.get('path') ?? '';
      if (target.length === 0) {
        return 'missing path';
      }
      if (!fileIo.accessSync(target)) {
        return `not found: ${target}`;
      }
      fileIo.copyFileSync(target, this.currentFile());
      this.lastFile = target;
      this.openCurrent(target);
      return `opened ${target}`;
    }
    if (name === 'viewer_set_view') {
      const view = args.get('view') ?? 'iso';
      this.runJs(`setView(${JSON.stringify(view)})`);
      return `view ${view}`;
    }
    if (name === 'viewer_wireframe') {
      await this.evalJs('toggleWireframe()');
      return 'wireframe toggled';
    }
    if (name === 'viewer_section') {
      const offset = args.get('offset');
      if (offset !== undefined) {
        await this.evalJs(`setSectionOffset(${Number(offset)})`);
        return `section offset ${offset}`;
      }
      await this.evalJs('toggleSection()');
      return 'section toggled';
    }
    if (name === 'viewer_reset_view') {
      await this.evalJs('resetView()');
      return 'view reset';
    }
    if (name === 'viewer_measure') {
      const values = ['x1', 'y1', 'z1', 'x2', 'y2', 'z2'].map((key) => Number(args.get(key) ?? '0'));
      const distance = await this.evalJs(
        `measureCoordinates(${values[0]},${values[1]},${values[2]},${values[3]},${values[4]},${values[5]})`
      );
      return `distance ${distance} mm`;
    }
    if (name === 'viewer_screenshot') {
      const snapshot = await componentSnapshot.get('web');
      const packer = image.createImagePacker();
      const buffer = await packer.packToData(snapshot, { format: 'image/jpeg', quality: 80 });
      const bytes = new Uint8Array(buffer);
      const helper = new util.Base64Helper();
      return helper.encodeToStringSync(bytes);
    }
    return `unknown tool ${name}`;
  }

  showPreviewPoster(inputPath: string): void {
    try {
      const previewPath = getContext(this).filesDir + '/preview.png';
      const bytes: number = convertToPreview(inputPath, previewPath) as number;
      if (bytes <= 0) return;
      const file = fileIo.openSync(previewPath, fileIo.OpenMode.READ_ONLY);
      const buffer = new ArrayBuffer(bytes);
      fileIo.readSync(file.fd, buffer);
      fileIo.closeSync(file);
      const helper = new util.Base64Helper();
      const encoded = helper.encodeToStringSync(new Uint8Array(buffer));
      this.runJs(`showPoster('data:image/png;base64,${encoded}')`);
    } catch (error) {
      console.error('preview failed');
    }
  }

  currentFile(): string {
    return getContext(this).filesDir + '/current.step';
  }

  // One cached STEP per source file, keyed by name+size+mtime so a repeat open
  // skips the conversion entirely.
  cachedDisplayMeshFor(path: string): string {
    let stat: fileIo.Stat | null = null;
    try {
      stat = fileIo.statSync(path);
    } catch (error) {
      return getContext(this).filesDir + '/display_cache_missing.mesh';
    }
    // Bump the version when the extraction changes so old caches are rebuilt.
    return getContext(this).filesDir + '/display_v3_' + stat.size + '_' + stat.mtime + '.mesh';
  }

  cachedStepFor(path: string): string {
    const stat = fileIo.statSync(path);
    const key = `${path}_${stat.size}_${stat.mtime}`;
    let hash = 5381;
    for (let i = 0; i < key.length; i++) {
      hash = ((hash << 5) + hash + key.charCodeAt(i)) | 0;
    }
    return getContext(this).filesDir + '/conv_' + Math.abs(hash) + '.step';
  }

  // Copies the assembly and its part files into the sandbox, then merges their
  // display meshes using the assembly's component tree.
  openAssembly(uris: string[], assemblyUri: string): void {
    try {
      const folder = getContext(this).filesDir + '/asm';
      if (fileIo.accessSync(folder)) {
        fileIo.rmdirSync(folder);
      }
      fileIo.mkdirSync(folder);
      let assemblyPath = '';
      for (const item of uris) {
        const fileName = item.substring(item.lastIndexOf('/') + 1);
        const target = folder + '/' + fileName;
        const source = fileIo.openSync(item, fileIo.OpenMode.READ_ONLY);
        const targetFile = fileIo.openSync(target, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
        fileIo.copyFileSync(source.fd, targetFile.fd);
        fileIo.closeSync(source);
        fileIo.closeSync(targetFile);
        if (item === assemblyUri) {
          assemblyPath = target;
        }
      }
      const name = assemblyUri.substring(assemblyUri.lastIndexOf('/') + 1);
      this.runJs(`showStatus('正在装配 ' + ${JSON.stringify(name)})`);
      const meshPath = getContext(this).filesDir + '/display.mesh';
      const report: string = loadAssembly(assemblyPath, meshPath) as string;
      // Without the part files the assembly has no geometry; say so plainly
      // instead of showing an empty viewport.
      if (report.indexOf('\"triangles\":0') >= 0) {
        this.runJs(`showStatus('这个装配没有解析出几何：请把它的零件文件一起选中（同一文件夹里的 .sldprt）')`);
        return;
      }
      this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, ${JSON.stringify(name)})`);
      this.runJs(`setParts(${JSON.stringify(report)})`);
    } catch (error) {
      const message = (error as BusinessError).message || '装配失败';
      this.runJs(`showStatus(${JSON.stringify(message)})`);
    }
  }

  async pickAndConvert(): Promise<void> {
    try {
      const documentPicker = new picker.DocumentViewPicker(getContext(this));
      const uris = await documentPicker.select({
        // Assemblies need their part files, so several files can be selected.
        maxSelectNumber: 64,
        fileSuffixFilters: ['.sldprt', '.sldasm', '.step', '.stp', '.stl'],
        defaultFilePathUri: '',
        selectMode: picker.DocumentSelectMode.FILE
      });
      if (!uris || uris.length === 0) {
        return;
      }
      const assemblyUri = uris.find((item) => item.toLowerCase().endsWith('.sldasm'));
      if (assemblyUri) {
        this.openAssembly(uris, assemblyUri);
        return;
      }
      const uri = uris[0];
      const name = uri.substring(uri.lastIndexOf('/') + 1);
      const lower = name.toLowerCase();
      this.runJs(`showStatus('正在读取 ' + ${JSON.stringify(name)})`);
      const sandboxInput = getContext(this).filesDir + '/input_' + name;
      const inputFile = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
      const outputFile = fileIo.openSync(sandboxInput, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      fileIo.copyFileSync(inputFile.fd, outputFile.fd);
      fileIo.closeSync(inputFile);
      fileIo.closeSync(outputFile);

      if (lower.endsWith('.sldprt')) {
        // Show the file's own SolidWorks preview while conversion runs.
        this.showPreviewPoster(sandboxInput);
        // Preferred path: the mesh SolidWorks itself displays (DisplayLists).
        const displayMeshPath = getContext(this).filesDir + '/display.mesh';
        const cachedDisplay = this.cachedDisplayMeshFor(sandboxInput);
        if (fileIo.accessSync(cachedDisplay)) {
          fileIo.copyFileSync(cachedDisplay, displayMeshPath);
          this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, ${JSON.stringify(name)})`);
          return;
        }
        this.runJs(`showStatus('正在解析显示网格 ' + ${JSON.stringify(name)})`);
        const triangleCount: number = extractDisplayMesh(sandboxInput, displayMeshPath) as number;
        if (triangleCount > 0) {
          fileIo.copyFileSync(displayMeshPath, cachedDisplay);
          this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, ${JSON.stringify(name)})`);
          return;
        }
        const cachedStep = this.cachedStepFor(sandboxInput);
        if (fileIo.accessSync(cachedStep)) {
          fileIo.copyFileSync(cachedStep, this.currentFile());
          this.runJs(`showStatus(${JSON.stringify(name)} + ' · 命中转换缓存')`);
          this.openCurrent(name);
          return;
        }
        this.runJs(`showStatus('正在转换 ' + ${JSON.stringify(name)})`);
        const started = Date.now();
        const report: string = convertToStep(sandboxInput, this.currentFile()) as string;
        const seconds = Math.round((Date.now() - started) / 100) / 10;
        const parsed: ConversionReport = JSON.parse(report) as ConversionReport;
        if (parsed.ok !== true) {
          this.runJs(`showStatus('转换失败：' + ${JSON.stringify(parsed.error)})`);
          return;
        }
        fileIo.copyFileSync(this.currentFile(), cachedStep);
        if (this.useMeshDisplay) this.buildMesh(sandboxInput);
        this.runJs(`showStatus(${JSON.stringify(name)} + ' 转换 ' + ${seconds} + ' 秒，面 ' + ${parsed.faces})`);
        this.openCurrent(name);
        return;
      }
      fileIo.copyFileSync(sandboxInput, this.currentFile());
      this.openCurrent(name);
    } catch (error) {
      const message = (error as BusinessError).message || '打开文件失败';
      this.runJs(`showStatus(${JSON.stringify(message)})`);
    }
  }

  // Produces the fast display mesh; STEP stays for export.
  buildMesh(input: string): void {
    try {
      const meshReport: string = convertToMesh(input, this.currentMesh()) as string;
      const parsed: MeshReport = JSON.parse(meshReport) as MeshReport;
      console.info('mesh: ' + meshReport);
      if (parsed.ok !== true) {
        console.error('mesh failed: ' + parsed.error);
      }
    } catch (error) {
      console.error('mesh exception');
    }
  }

  currentMesh(): string {
    return getContext(this).filesDir + '/current_v3.mesh';
  }

  // The fast mesh path is still geometrically rough; the STEP path is slow on
  // first open but correct, so it stays the default until the tessellator is
  // trustworthy.
  private useMeshDisplay: boolean = false;

  openCurrent(name: string): void {
    if (this.useMeshDisplay && fileIo.accessSync(this.currentMesh())) {
      const meshUrl = LOCAL_HOST + '/current_v3.mesh';
      this.runJs(`openMesh(${JSON.stringify(meshUrl)}, ${JSON.stringify(name)})`);
      return;
    }
    const url = LOCAL_HOST + '/current.step';
    this.runJs(`openStep(${JSON.stringify(url)}, ${JSON.stringify(name)})`);
  }

  // Returns the script's value so MCP tools can answer with real numbers.
  private evalJs(script: string): Promise<string> {
    return new Promise<string>((resolve) => {
      try {
        this.controller.runJavaScript(script, (error, result) => {
          if (error && error.code !== 0) {
            resolve('');
            return;
          }
          resolve(result === undefined || result === null ? '' : String(result));
        });
      } catch (inner) {
        resolve('');
      }
    });
  }

  runJs(script: string): void {
    try {
      this.controller.runJavaScript(script);
    } catch (error) {
      console.error('runJavaScript failed: ' + JSON.stringify(error));
    }
  }

  build() {
    Column() {
      Web({ src: $rawfile('viewer/index.html'), controller: this.controller })
        .id('web')
        .width('100%')
        .height('100%')
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(true)
        .backgroundColor('#14171C')
        .javaScriptProxy({
          object: {
            pickFile: () => {
              this.pickAndConvert();
            }
          },
          name: 'Harmony',
          methodList: ['pickFile'],
          controller: this.controller
        })
        .onInterceptRequest((event) => {
          if (event.request.getRequestUrl().indexOf(LOCAL_HOST) === 0) {
            const response = new WebResourceResponse();
            try {
              const url = event.request.getRequestUrl();
              const wantsDisplay = url.endsWith('/display.mesh');
              const wantsMesh = !wantsDisplay && url.endsWith('.mesh');
              const path = wantsDisplay ? (getContext(this).filesDir + '/display.mesh')
                          : (wantsMesh ? this.currentMesh() : this.currentFile());
              const file = fileIo.openSync(path, fileIo.OpenMode.READ_ONLY);
              const stat = fileIo.statSync(path);
              const buffer = new ArrayBuffer(stat.size);
              fileIo.readSync(file.fd, buffer);
              fileIo.closeSync(file);
              response.setResponseMimeType(wantsMesh ? 'application/octet-stream' : 'application/octet-stream');
              response.setResponseEncoding('utf-8');
              response.setResponseCode(200);
              const headers: Array<Header> = [
                { headerKey: 'Access-Control-Allow-Origin', headerValue: '*' },
                { headerKey: 'Cache-Control', headerValue: 'no-store' }
              ];
              response.setResponseHeader(headers);
              response.setResponseData(buffer);
            } catch (error) {
              console.error('intercept failed: ' + JSON.stringify(error));
              response.setResponseCode(404);
              response.setResponseData('missing');
            }
            return response;
          }
          return null;
        })
        .onConsole((event) => {
          console.info('webconsole: ' + event.message.getMessage());
          return false;
        })
    }
    .width('100%')
    .height('100%')
  }
}
