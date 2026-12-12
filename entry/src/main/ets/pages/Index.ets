import { webview } from '@kit.ArkWeb';
import { picker, fileIo, fileUri } from '@kit.CoreFileKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { convertToStep, convertToMesh, convertToPreview, extractDisplayMesh, loadAssembly, convertToLines } from 'libcadconvert.so';
import { McpServer } from '../mcp/McpServer';
import { componentSnapshot } from '@kit.ArkUI';
import { util } from '@kit.ArkTS';
import { image } from '@kit.ImageKit';
import { pdfService } from '@kit.PDFKit';
import { LocalProject } from './LocalProject';
import { StudioFiles } from './StudioFiles';
import { AimanApi } from './AimanApi';
import { bundleManager, common } from '@kit.AbilityKit';
import { handleAboutAction } from './About';
import { pasteboard } from '@kit.BasicServicesKit';
import { cailemeAuth, bytesSha256, CAILEME_API_BASE, CAILEME_MANAGE } from './SiwnaAuth';
import { generatePreviewPlugin, requestReviewAdvice, requestEngineeringReply, EngineeringMessage } from './PreviewPluginGenerator';
import { ReviewSample, saveReviewRecord, validateAdvice, reviewReferencePack, findReviewReferences, searchEngineeringReferences } from './ReviewHarness';

const LOCAL_HOST = 'https://cadviewer.local';
const IMAGE_SUFFIXES: string[] = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg', '.tif', '.tiff', '.heic', '.heif'];

interface RobotoAsset {
  name: string;
  sha: string;
}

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

interface EngineeringDraft { request: number; question: string; excerpt: string; expires: number }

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
  private pickingFile: boolean = false;
  private generatingPlugin: boolean = false;
  private generatingDrawing: boolean = false;
  private reviewTicket: number = 0;
  private reviewRequest: number = 0;
  private reviewSample: ReviewSample | null = null;
  private reviewBusy: boolean = false;
  private reviewExpiry: number = 0;
  private reviewQuestion: string = "";
  private engineeringHistory: EngineeringMessage[] = [];
  private engineeringBusy: boolean = false;
  private lastEngineeringTurn: EngineeringDraft | null = null;
  private lastEngineeringSucceeded: boolean = false;
  private engineeringTicket: number = 0;
  private engineeringDraft: EngineeringDraft | null = null;
  private drawingContextId: number = 0;
  private drawingContext: string = "";
  @StorageProp('kantuSiwnaRevision') @Watch('onCailemeRevision') private cailemeRevision: number = 0;

  private onCailemeRevision(): void { this.updateCailemeStatus(); }
  private localProject: LocalProject = new LocalProject();
  private studio: StudioFiles = new StudioFiles();

  private aboutPageVisible: boolean = false;
  private aboutBusy: boolean = false;
  private robotLibraryVisible: boolean = false;
  private robotApi: AimanApi = new AimanApi();

  onBackPress(): boolean {
    if (this.studio.visible) {
      this.runJs('window.KantuStudio?.back()');
      return true;
    }
    if (this.aboutPageVisible) {
      this.runJs('window.KantuAbout.back()');
      return true;
    }
    if (!this.robotLibraryVisible) return false;
    this.runJs('window.RobotLibrary.back()');
    return true;
  }

  aboutToDisappear(): void {
    this.studio.release();
    this.robotApi.cancelAll();
  }

  private setAboutVisible(visible: boolean): string {
    this.aboutPageVisible = visible;
    if (!visible) return '';
    try {
      return bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_DEFAULT).versionName;
    } catch (_) { return ''; }
  }

  private async aboutAction(id: number, action: string): Promise<void> {
    if (!this.aboutPageVisible || !Number.isSafeInteger(id)) return;
    if (this.aboutBusy) {
      this.runJs(`window.KantuAbout.result(${id}, "请等上一次操作完成")`);
      return;
    }
    this.aboutBusy = true;
    let message = '';
    try {
      const host = this.getUIContext().getHostContext() as common.UIAbilityContext;
      message = await handleAboutAction(host, action);
    } catch (_) {
      message = action === 'save' ? '保存失败，请重试' : action === 'copy' ? '请长按主页地址复制' : '无法打开链接';
    } finally { this.aboutBusy = false; }
    if (this.aboutPageVisible) this.runJs(`window.KantuAbout.result(${id}, ${JSON.stringify(message)})`);
  }

  private setRobotLibraryVisible(visible: boolean): void {
    this.robotLibraryVisible = visible;
    if (!visible) this.robotApi.cancelAll();
  }

  private async readRobot(requestId: number, operation: string, key: string, page: number, category: string,
    openOnly: boolean): Promise<void> {
    if (!this.robotLibraryVisible || !Number.isSafeInteger(requestId)) return;
    let result = '';
    let warning = '';
    try {
      result = await this.robotApi.read(operation, key, page, category, openOnly);
    } catch (error) {
      const message = (error as Error).message || "";
      warning = /^(暂时无法读取|这条资料|资料格式|查询条件|无效的资料)/.test(message) ? message : '连接聚身之家失败，请检查网络后重试';
    }
    if (this.robotLibraryVisible) {
      this.runJs(`window.RobotLibrary.receive(${requestId},${JSON.stringify(result)},${JSON.stringify(warning)})`);
    }
  }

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

  // Packaged examples are read independently of the active local project and its cache.
  private async selfTest(linkedRequest: number = 0): Promise<void> {
    if (linkedRequest === 0) {
      this.runJs('window.RobotoRepo.openArm()');
      return;
    }
    const url = JSON.stringify(LOCAL_HOST + '/roboto/arm-01.cvm');
    this.runJs(`openMesh(${url}, "ARM-01 示例连杆")
      .then(() => LinkedDocs.sampleReady(${linkedRequest}, true))
      .catch(error => { LinkedDocs.sampleReady(${linkedRequest}, false); showStatus(error.message); })`);
  }

  private async openLinkedSample(request: number): Promise<void> {
    try {
      await this.selfTest(request);
    } catch (error) {
      this.runJs(`LinkedDocs.sampleReady(${request}, false); showStatus('联查示例的模型无法打开')`);
    }
  }

  private async copyRobotoRaw(raw: string, path: string): Promise<void> {
    const content = await getContext(this).resourceManager.getRawFileContent(raw);
    const file = fileIo.openSync(path, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
    try {
      fileIo.writeSync(file.fd, content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength) as ArrayBuffer);
    } finally {
      fileIo.closeSync(file);
    }
  }


  private isRobotoHash(hash: string): boolean {
    return /^[a-f0-9]{40}$/.test(hash);
  }

  private safeRobotoFilename(name: string): boolean {
    return name.length > 0 && name.length < 240 && name !== '.' && name !== '..' &&
      !name.includes('/') && !name.includes(String.fromCharCode(92));
  }

  private async saveRobotoOriginal(hash: string, name: string): Promise<void> {
    if (!this.isRobotoHash(hash) || !this.safeRobotoFilename(name)) return;
    try {
      const selector = new picker.DocumentViewPicker(getContext(this));
      const destinations = await selector.save({ newFileNames: [name] });
      if (destinations.length > 0) await this.copyRobotoRaw('roboto/files/' + hash, destinations[0]);
    } catch (error) {
      this.runJs(`showStatus('无法另存原件')`);
    }
  }

  private async renderRobotoSwDrawing(hash: string, request: number, localId: number = 0): Promise<void> {
    if ((!localId && !this.isRobotoHash(hash)) || !Number.isSafeInteger(request)) return;
    try {
      const dir = getContext(this).filesDir;
      const source = localId ? this.localProject.path(localId) : dir + '/' + hash + '.slddrw';
      const preview = dir + '/' + (localId ? 'local-drawing-' + localId : hash) + '.png';
      if (!localId) await this.copyRobotoRaw('roboto/files/' + hash, source);
      const count = convertToPreview(source, preview) as number;
      if (count <= 0) throw new Error('无可读的内嵌预览');
      const bytes = new ArrayBuffer(count);
      const file = fileIo.openSync(preview, fileIo.OpenMode.READ_ONLY);
      try {
        fileIo.readSync(file.fd, bytes);
      } finally {
        fileIo.closeSync(file);
      }
      const base64 = new util.Base64Helper().encodeToStringSync(new Uint8Array(bytes));
      this.runJs(`RobotoPreview.showNativePreview(${request}, 'data:image/png;base64,${base64}')`);
    } catch (error) {
      this.runJs(`RobotoPreview.showNativePreview(${request}, '')`);
    }
  }

  private convertPart(path: string, mesh: string): void {
    let count = extractDisplayMesh(path, mesh) as number;
    if (count <= 0) {
      const report = JSON.parse(convertToMesh(path, mesh) as string) as MeshReport;
      count = report.ok ? report.triangles : 0;
    }
    if (count <= 0) throw new Error('零件没有可显示的几何');
  }

  private showRobotoPart(path: string, name: string): void {
    const mesh = getContext(this).filesDir + '/display.mesh';
    const started = Date.now();
    this.convertPart(path, mesh);
    this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, ${JSON.stringify(name)}, ${Date.now() - started})` +
      `.catch(error => showStatus(error.message))`);
  }

  private async openRobotoPart(hash: string, name: string): Promise<void> {
    if (!this.isRobotoHash(hash) || !this.safeRobotoFilename(name)) return;
    try {
      const file = getContext(this).filesDir + '/' + hash + '.sldprt';
      await this.copyRobotoRaw('roboto/files/' + hash, file);
      this.showRobotoPart(file, name);
    } catch (error) {
      this.runJs(`showStatus(${JSON.stringify((error as BusinessError).message || '零件无法打开')})`);
    }
  }

  private async openRobotoAssembly(hash: string, name: string, memberJson: string): Promise<void> {
    if (!this.isRobotoHash(hash) || !this.safeRobotoFilename(name)) return;
    try {
      const directory = getContext(this).filesDir + '/roboto-assembly-' + hash;
      if (!fileIo.accessSync(directory)) fileIo.mkdirSync(directory);
      const members = JSON.parse(memberJson) as RobotoAsset[];
      if (members.length > 160) throw new Error('装配文件超出当前索引范围');
      for (const member of members) {
        if (!this.isRobotoHash(member.sha) || !this.safeRobotoFilename(member.name)) throw new Error('装配路径无效');
        const file = directory + '/' + member.name;
        if (!fileIo.accessSync(file)) await this.copyRobotoRaw('roboto/files/' + member.sha, file);
      }
      const started = Date.now();
      const mesh = getContext(this).filesDir + '/display.mesh';
      const report = loadAssembly(directory + '/' + name, mesh) as string;
      if ((JSON.parse(report) as MeshReport).triangles <= 0) throw new Error('装配没有可显示的几何');
      this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, ${JSON.stringify(name)}, ${Date.now() - started})` +
        `.then(() => setParts(${JSON.stringify(report)})).catch(error => showStatus(error.message))`);
    } catch (error) {
      this.runJs(`showStatus(${JSON.stringify((error as BusinessError).message || '装配无法打开')})`);
    }
  }

  private openRobotoZipPart(name: string, base64: string): void {
    if (!this.safeRobotoFilename(name) || base64.length > 1400000) return;
    try {
      const source = getContext(this).filesDir + '/roboto-archive-part.sldprt';
      const bytes = new util.Base64Helper().decodeSync(base64);
      const file = fileIo.openSync(source, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      try {
        fileIo.writeSync(file.fd, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
      } finally {
        fileIo.closeSync(file);
      }
      this.showRobotoPart(source, name);
    } catch (error) {
      this.runJs(`showStatus('压缩包中的零件无法打开')`);
    }
  }

  private async importReviewKnowledge(): Promise<void> {
    if (this.pickingFile || this.reviewBusy) return;
    this.pickingFile = true;
    try {
      const context = getContext(this);
      const selector = new picker.DocumentViewPicker(context);
      const options = new picker.DocumentSelectOptions();
      options.maxSelectNumber = 1;
      const locations = await selector.select(options);
      if (!locations.length) return;
      const input = fileIo.openSync(locations[0], fileIo.OpenMode.READ_ONLY);
      let raw: string;
      try {
        const size = fileIo.statSync(input.fd).size;
        if (size < 1 || size > 2 * 1024 * 1024) throw new Error("资料包需小于 2 MiB");
        const bytes = new ArrayBuffer(size);
        if (fileIo.readSync(input.fd, bytes) !== size) throw new Error("资料包未完整读取");
        raw = util.TextDecoder.create("utf-8").decodeWithStream(new Uint8Array(bytes));
      } finally { fileIo.closeSync(input); }
      const items = reviewReferencePack(raw);
      const filename = context.filesDir + "/review-knowledge.json";
      const file = fileIo.openSync(filename + ".tmp", fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC | fileIo.OpenMode.WRITE_ONLY);
      try {
        const data = new util.TextEncoder().encodeInto(JSON.stringify(items));
        if (fileIo.writeSync(file.fd, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer) !== data.byteLength) {
          throw new Error("资料包未完整保存");
        }
      } finally { fileIo.closeSync(file); }
      fileIo.renameSync(filename + ".tmp", filename);
      this.runJs(`NativeReview.knowledge(${JSON.stringify("已导入 " + items.length + " 条本地参考资料")})`);
    } catch (error) {
      this.runJs(`NativeReview.knowledge(${JSON.stringify((error as Error).message || "导入失败")})`);
    } finally { this.pickingFile = false; }
  }

  private readReview(request: number, key: string, question: string): void {
    if (!Number.isSafeInteger(request) || request <= 0) return;
    if (this.reviewBusy || (key !== "r19" && key !== "pin")) {
      this.runJs(`NativeReview.prepared(${request}, 0, "", "只允许读取当前审图样件")`);
      return;
    }
    try {
      const raw = getContext(this).resourceManager.getRawFileContentSync("viewer/linked/review/" + key + ".json");
      const sample = JSON.parse(util.TextDecoder.create("utf-8").decodeWithStream(raw)) as ReviewSample;
      if (sample.key !== key) throw new Error("样件证据不匹配");
      try {
        const references = fileIo.readTextSync(getContext(this).filesDir + "/review-knowledge.json");
        sample.evidence += findReviewReferences(references, sample);
      } catch (_error) { /* The sample can be reviewed without a local reference pack. */ }
      this.reviewSample = sample;
      this.reviewRequest = request;
      this.reviewQuestion = question.trim().slice(0, 400);
      this.reviewExpiry = Date.now() + 300000;
      const ticket = ++this.reviewTicket;
      this.runJs(`NativeReview.prepared(${request}, ${ticket}, ${JSON.stringify(sample.evidence)}, "")`);
    } catch (error) {
      this.runJs(`NativeReview.prepared(${request}, 0, "", "样件证据无法读取")`);
    }
  }

  private confirmReview(request: number, ticket: number): void {
    const sample = this.reviewSample;
    if (!Number.isSafeInteger(request) || request <= 0) return;
    if (!sample || this.reviewBusy || request !== this.reviewRequest || ticket !== this.reviewTicket || Date.now() > this.reviewExpiry) {
      this.runJs(`NativeReview.done(${request}, "", "", "确认编号已失效，请重新读取证据")`);
      return;
    }
    const question = this.reviewQuestion;
    this.reviewSample = null;
    this.runConfirmedReview(request, sample, question);
  }

  private async runConfirmedReview(request: number, sample: ReviewSample, question: string): Promise<void> {
    if (this.reviewBusy) return;
    this.reviewBusy = true;
    let trace = "read · " + sample.key + " · 通过";
    try {
      const token = await cailemeAuth.authorizedKey();
      const bytes = getContext(this).resourceManager.getRawFileContentSync("viewer/linked/review/review-ui.prompt");
      const instructions = util.TextDecoder.create("utf-8").decodeWithStream(bytes);
      const nl = String.fromCharCode(10);
      const prompt = instructions + nl + "请用自然中文。返回单行 root = ReviewAdvice，三项各不超过 55 字。只解释下列证据；实体编号由看图附上，无需复述编号。" + nl + sample.evidence + (question ? nl + "现场问题：" + question : "");
      let answer = "";
      let attempts = 0;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const retry = attempt === 2 ? nl + "上次回复未通过，请只输出完整的 OpenUI 表达式。" : "";
          answer = validateAdvice(await requestReviewAdvice(token, CAILEME_API_BASE, prompt + retry), sample);
          attempts = attempt;
          trace += nl + "第 " + attempt + " 次 · 通过";
          break;
        } catch (error) {
          trace += nl + "第 " + attempt + " 次 · " + ((error as Error).message || "请求失败");
        }
      }
      if (!answer) throw new Error("两次尝试均未通过，原判定和记录已保留");
      saveReviewRecord(getContext(this).filesDir, sample, answer, attempts);
      trace += nl + "write · " + sample.key + " · 已保存";
      this.runJs(`NativeReview.done(${request}, ${JSON.stringify(answer)}, ${JSON.stringify(trace)}, "")`);
    } catch (error) {
      this.runJs(`NativeReview.done(${request}, "", ${JSON.stringify(trace)}, ${JSON.stringify((error as Error).message || "审图调用失败")})`);
    } finally { this.reviewBusy = false; }
  }

  private engineeringReferences(query: string): string {
    const context = getContext(this);
    const results: string[] = [];
    try {
      const raw = fileIo.readTextSync(context.filesDir + "/review-knowledge.json");
      const local = searchEngineeringReferences(raw, query);
      if (local) results.push(local);
    } catch (_error) {}
    try {
      const bytes = context.resourceManager.getRawFileContentSync("viewer/linked/review/github-knowledge.json");
      const builtIn = searchEngineeringReferences(util.TextDecoder.create("utf-8").decodeWithStream(bytes), query);
      if (builtIn) results.push(builtIn);
    } catch (_error) {}
    return results.join(String.fromCharCode(10));
  }

  private engineeringSearch(request: number, query: string): void {
    if (!Number.isSafeInteger(request) || request <= 0 || query.length > 160) return;
    const found = this.engineeringReferences(query);
    this.runJs(`EngineeringChat.references(${request}, ${JSON.stringify(found)})`);
  }

  private engineeringAsk(request: number, question: string, useReferences: boolean, drawing: number): void {
    if (!Number.isSafeInteger(request) || request <= 0) return;
    const text = question.trim();
    if (this.engineeringBusy || this.reviewBusy || !text || text.length > 800) {
      this.runJs(`EngineeringChat.done(${request}, "", "请输入 800 字以内的问题，或等待当前审图完成")`);
      return;
    }
    if (drawing && drawing !== this.drawingContextId) {
      this.runJs(`EngineeringChat.done(${request}, "", "当前页已切换或尚未载入，请重新选定图纸")`);
      return;
    }
    const references = useReferences ? this.engineeringReferences(text.slice(0,160)) : "";
    const nl = String.fromCharCode(10);
    const excerpt = [drawing ? this.drawingContext : "", references ? "本地参考摘录：" + nl + references : ""]
      .filter((value: string) => value.length > 0).join(nl + nl);
    if (!excerpt) {
      this.engineeringBusy = true;
      this.runEngineeringTurn(request, text, "");
      return;
    }
    const ticket = ++this.engineeringTicket;
    this.engineeringDraft = { request, question: text, excerpt, expires: Date.now() + 300000 };
    this.runJs(`EngineeringChat.prepared(${request}, ${ticket}, ${JSON.stringify(excerpt)})`);
  }

  private confirmEngineering(request: number, ticket: number, send: boolean): void {
    const draft = this.engineeringDraft;
    if (!Number.isSafeInteger(request) || request <= 0) return;
    if (!draft || this.engineeringBusy || this.reviewBusy || draft.request !== request || ticket !== this.engineeringTicket || Date.now() > draft.expires) {
      this.runJs(`EngineeringChat.done(${request}, "", "确认已失效，请重新准备内容")`);
      return;
    }
    this.engineeringDraft = null;
    if (!send) { this.runJs(`EngineeringChat.done(${request}, "", "已取消发送")`); return; }
    this.engineeringBusy = true;
    this.runEngineeringTurn(request, draft.question, draft.excerpt);
  }

  private engineeringRetry(request: number, prior: number): void {
    const previous = this.lastEngineeringTurn;
    if (!Number.isSafeInteger(request) || request <= 0) return;
    if (this.engineeringBusy || this.reviewBusy || !previous || previous.request !== prior) {
      this.runJs(`EngineeringChat.done(${request}, "", "只能重新生成最近一轮问答")`);
      return;
    }
    this.engineeringBusy = true;
    this.runEngineeringTurn(request, previous.question, previous.excerpt, this.lastEngineeringSucceeded);
  }

  private async engineeringCopy(text: string): Promise<void> {
    if (text.length > 16000) return;
    try {
      await pasteboard.getSystemPasteboard().setData(pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, text));
      this.runJs(`EngineeringChat.notice("已复制")`);
    } catch (_error) { this.runJs(`EngineeringChat.notice("复制失败")`); }
  }

  private async engineeringOpen(url: string, robot: boolean = false): Promise<void> {
    if (url.length > 2048 || !/^https?:\/\/[^\s]+$/i.test(url)) return;
    try {
      await (getContext(this) as common.UIAbilityContext).startAbility({ action: "ohos.want.action.viewData", uri: url, entities: ["entity.system.browsable"] });
    } catch (_error) {
      this.runJs(robot ? 'window.RobotLibrary.linkError()' : 'EngineeringChat.notice("无法打开链接")');
    }
  }

  private async runEngineeringTurn(request: number, question: string, references: string, replaceLast: boolean = false): Promise<void> {
    const base = replaceLast ? this.engineeringHistory.slice(0, -2) : this.engineeringHistory;
    this.lastEngineeringTurn = { request, question, excerpt: references, expires: 0 };
    this.lastEngineeringSucceeded = replaceLast;
    try {
      const token = await cailemeAuth.authorizedKey();
      const questionMessage: EngineeringMessage = { role: "user", content: question };
      const outbound: EngineeringMessage = { role: "user", content: references ?
        question + String.fromCharCode(10) + "本轮已确认参考资料：" + references : question };
      const answer = await requestEngineeringReply(token, CAILEME_API_BASE, [...base, outbound], (delta: string) => {
        this.runJs(`EngineeringChat.delta(${request}, ${JSON.stringify(delta)})`);
      });
      const reply: EngineeringMessage = { role: "assistant", content: answer };
      this.engineeringHistory = base.concat([questionMessage, reply]).slice(-10);
      this.lastEngineeringSucceeded = true;
      this.runJs(`EngineeringChat.done(${request}, ${JSON.stringify(answer)}, "")`);
    } catch (error) {
      this.runJs(`EngineeringChat.done(${request}, "", ${JSON.stringify((error as Error).message || "助手请求失败")})`);
    } finally { this.engineeringBusy = false; }
  }

  private async updateCailemeStatus(): Promise<void> {
    const connected = await cailemeAuth.connected();
    this.runJs(`window.NativeReview?.auth(${connected}); window.EngineeringChat?.auth(${connected});`);
    this.runJs(`LocalPreviewPlugins.auth(${connected}, ${JSON.stringify(cailemeAuth.message() || (connected ? '已保存采了么授权' : '尚未登录采了么'))})`);
  }

  private async generatePartDrawing(request: number, label: string, dimensions: string): Promise<void> {
    if (!Number.isSafeInteger(request) || request <= 0) return;
    if (this.generatingDrawing || !label.trim() || label.length > 160 || !/^[0-9. ×]{1,64}$/.test(dimensions)) {
      this.runJs(`PartDrafts.done(${request}, "", "无法开始此出图请求")`);
      return;
    }
    this.generatingDrawing = true;
    try {
      const token = await cailemeAuth.authorizedKey();
      const question = "为以下零件三视图草稿写一条简洁的中文复核提示。仅说明需要复核的项目，不添加公差、材料、孔径、工艺结论或其他几何数据。零件名称：" + label + "。模型包络（mm）：" + dimensions;
      const note = await requestEngineeringReply(token, CAILEME_API_BASE, [{ role: "user", content: question }], () => {});
      this.runJs(`PartDrafts.done(${request}, ${JSON.stringify(note.slice(0, 640))}, "")`);
    } catch (error) {
      this.runJs(`PartDrafts.done(${request}, "", ${JSON.stringify((error as Error).message || "AI 草稿生成失败")})`);
    } finally { this.generatingDrawing = false; }
  }

  private async generatePlugin(request: number, extension: string, summary: string): Promise<void> {
    if (!Number.isSafeInteger(request) || request <= 0 || this.generatingPlugin) return;
    this.generatingPlugin = true;
    try {
      const token = await cailemeAuth.authorizedKey();
      const raw = await generatePreviewPlugin(token, CAILEME_API_BASE, extension, summary);
      const bytes = new util.TextEncoder().encodeInto(raw);
      if (bytes.byteLength > 32768) throw new Error('生成的插件包超过 32 KiB');
      const digest = Array.from(bytesSha256(bytes)).map((byte: number) => byte.toString(16).padStart(2, '0')).join('');
      this.runJs(`LocalPreviewPlugins.generated(${request}, ${JSON.stringify(raw)}, ${JSON.stringify(extension + '-preview.kpreview')}, '${digest}', '')`);
    } catch (error) {
      const message = (error as Error).message || '生成失败，请检查授权和网络后重试';
      this.runJs(`LocalPreviewPlugins.generated(${request}, '', '', '', ${JSON.stringify(message)})`);
    } finally { this.generatingPlugin = false; }
  }

  private async saveGeneratedPlugin(name: string, raw: string): Promise<void> {
    if (this.pickingFile || !/^[a-z][a-z0-9-]{1,19}-preview[.]kpreview$/.test(name)) return;
    const bytes = new util.TextEncoder().encodeInto(raw);
    if (bytes.byteLength > 32768) return;
    this.pickingFile = true;
    try {
      const selector = new picker.DocumentViewPicker(getContext(this));
      const targets = await selector.save({ newFileNames: [name] });
      if (!targets.length) return;
      const file = fileIo.openSync(targets[0], fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
      try {
        const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        if (fileIo.writeSync(file.fd, data) !== bytes.byteLength) throw new Error('插件包写入不完整');
      } finally { fileIo.closeSync(file); }
      this.runJs(`LocalPreviewPlugins.feedback('已另存 .kpreview 插件包')`);
    } catch (error) { this.runJs(`LocalPreviewPlugins.feedback('无法另存生成的插件包')`); }
    finally { this.pickingFile = false; }
  }

  private async pickPreviewSample(): Promise<void> {
    if (this.pickingFile) return;
    this.pickingFile = true;
    try {
      const selector = new picker.DocumentViewPicker(getContext(this));
      const result = await selector.select({ maxSelectNumber: 1 });
      if (!result.length) return;
      const name = new fileUri.FileUri(result[0]).name;
      const extension = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
      if (!name.includes(".") || !/^[a-z][a-z0-9-]{1,19}$/.test(extension)) throw new Error("请选择带扩展名的数据原件");
      const file = fileIo.openSync(result[0], fileIo.OpenMode.READ_ONLY);
      try {
        const size = fileIo.statSync(file.fd).size;
        if (size < 1 || size > 256 * 1024) throw new Error("请选择不超过 256 KiB 的数据原件");
        const bytes = new ArrayBuffer(size);
        if (fileIo.readSync(file.fd, bytes) !== size) throw new Error("原件读取不完整");
        const raw = new util.TextDecoder("utf-8").decodeToString(new Uint8Array(bytes));
        this.runJs(`LocalPreviewPlugins.pickedSample(${JSON.stringify(extension)}, ${JSON.stringify(raw)})`);
      } finally { fileIo.closeSync(file); }
    } catch (error) {
      this.runJs(`LocalPreviewPlugins.error(${JSON.stringify((error as Error).message || "无法打开结构样件")})`);
    } finally { this.pickingFile = false; }
  }

  private async pickPreviewPlugin(): Promise<void> {
    if (this.pickingFile) return;
    this.pickingFile = true;
    try {
      const selector = new picker.DocumentViewPicker(getContext(this));
      const result = await selector.select({ maxSelectNumber: 1, fileSuffixFilters: ['看图插件|.kpreview'] });
      if (result.length === 0) return;
      const name = new fileUri.FileUri(result[0]).name;
      if (!name.toLowerCase().endsWith('.kpreview')) throw new Error('请选择 .kpreview 插件包');
      const file = fileIo.openSync(result[0], fileIo.OpenMode.READ_ONLY);
      let bytes: ArrayBuffer;
      try {
        const size = fileIo.statSync(file.fd).size;
        if (size < 1 || size > 32768) throw new Error('插件包大小须在 1 到 32768 字节之间');
        bytes = new ArrayBuffer(size);
        if (fileIo.readSync(file.fd, bytes) !== size) throw new Error('插件包读取不完整');
      } finally {
        fileIo.closeSync(file);
      }
      const buffer = new Uint8Array(bytes);
      const sha = cryptoFramework.createMd('SHA256');
      sha.updateSync({ data: buffer });
      const digest = Array.from(sha.digestSync().data).map((byte: number) => byte.toString(16).padStart(2, '0')).join('');
      const raw = new util.TextDecoder('utf-8').decodeToString(buffer);
      this.runJs(`LocalPreviewPlugins.picked(${JSON.stringify(raw)}, ${JSON.stringify(name)}, ${JSON.stringify(digest)})`);
    } catch (error) {
      this.runJs(`LocalPreviewPlugins.error(${JSON.stringify((error as BusinessError).message || '无法读取插件包')})`);
    } finally {
      this.pickingFile = false;
    }
  }

  private switchLocalProject(key: string): void {
    try {
      if (this.pickingFile) throw new Error('正在处理其他文件，请稍后重试');
      const project = this.localProject.switchTo(getContext(this).filesDir, key);
      this.runJs(`ProjectLibrary.loaded(${JSON.stringify(project)})`);
    } catch (error) { this.runJs(`ProjectLibrary.error(${JSON.stringify((error as Error).message || '无法切换工程')})`); }
  }

  private async exportCad(request: number, name: string, text: string): Promise<void> {
    if (!Number.isSafeInteger(request)) return;
    if (this.pickingFile || !/^[^\/\\\x00-\x1f]{1,128}\.(json|svg)$/.test(name) || text.length > 6 * 1024 * 1024) {
      this.runJs(`CadExport.done(${request}, false, '无法保存，请检查文件名、大小或其他保存任务')`);
      return;
    }
    this.pickingFile = true;
    let saved = false;
    let message = '';
    try {
      const bytes = new util.TextEncoder().encodeInto(text);
      const pickerView = new picker.DocumentViewPicker(getContext(this));
      const targets = await pickerView.save({ newFileNames: [name] });
      if (targets.length > 0) {
        const file = fileIo.openSync(targets[0], fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
        try {
          const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
          if (fileIo.writeSync(file.fd, data) !== bytes.byteLength) throw new Error('导出不完整');
          saved = true;
        } finally { fileIo.closeSync(file); }
      }
    } catch (error) { message = (error as Error).message || '保存失败'; }
    finally { this.pickingFile = false; }
    this.runJs(`CadExport.done(${request}, ${saved}, ${JSON.stringify(message)})`);
  }

  private comparisonMesh(id: number): string {
    const path = this.localProject.path(id);
    const target = getContext(this).cacheDir + '/comparison.mesh';
    if (/\.sldasm$/i.test(path)) {
      const report = JSON.parse(loadAssembly(path, target) as string) as MeshReport;
      if (!(report.triangles > 0)) throw new Error('装配网格不完整');
    } else if (/\.sldprt$/i.test(path)) {
      this.convertPart(path, target);
    } else throw new Error('不支持的比较格式');
    return target;
  }

  private restoreLocalProject(): void {
    const manifest = this.localProject.restore(getContext(this).filesDir);
    if (manifest) this.runJs(`ProjectLibrary.loaded(${JSON.stringify(manifest)})`);
  }

  private async requestLocalProject(mode: string): Promise<void> {
    if (this.pickingFile || (mode !== 'folder' && mode !== 'zip')) {
      this.runJs(`ProjectLibrary.error('文件选择器正在使用')`);
      return;
    }
    this.pickingFile = true;
    try {
      const context = getContext(this);
      const selector = new picker.DocumentViewPicker(context);
      const options: picker.DocumentSelectOptions = {
        maxSelectNumber: 1,
        selectMode: mode === 'folder' ? picker.DocumentSelectMode.FOLDER : picker.DocumentSelectMode.FILE
      };
      if (mode === 'zip') options.fileSuffixFilters = ['ZIP 压缩包|.zip'];
      const selected = await selector.select(options);
      if (selected.length === 0) {
        this.runJs(`ProjectLibrary.error('')`);
        return;
      }
      const manifest = await this.localProject.import(selected[0], mode, context.filesDir);
      this.runJs(`ProjectLibrary.loaded(${JSON.stringify(manifest)})`);
    } catch (error) {
      const message = (error as BusinessError).message || '无法读取所选项目';
      console.error('local project import: ' + message);
      this.runJs(`ProjectLibrary.error(${JSON.stringify(message)})`);
    } finally {
      this.pickingFile = false;
    }
  }

  private async saveLocalOriginal(id: number): Promise<void> {
    try {
      const path = this.localProject.path(id);
      const name = path.substring(path.lastIndexOf('/') + 1);
      const selector = new picker.DocumentViewPicker(getContext(this));
      const result = await selector.save({ newFileNames: [name] });
      if (result.length === 0) return;
      const output = fileIo.openSync(result[0], fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
      try {
        await fileIo.copyFile(path, output.fd);
      } finally {
        fileIo.closeSync(output);
      }
    } catch (error) {
      this.runJs(`showStatus('无法另存本地原件')`);
    }
  }

  private studioInput(path: string, name: string): void {
    this.studio.remember(path, name);
    this.runJs(`window.KantuFiles.selected(${JSON.stringify(name)})` +
      `;window.KantuFiles.readCurrent().then(file => KantuStudio.openFile(file)).catch(err => KantuUI.report(err))`);
  }

  private async openLocalCad(id: number): Promise<void> {
    try {
      const path = this.localProject.path(id);
      const name = path.substring(path.lastIndexOf('/') + 1);
      const extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
      if (['obj', 'glb', 'igs', 'iges', 'brep', 'ply', 'xyz', 'off', 'coff', '3mf', 'amf', 'vtk', 'vtp', 'gltf', 'dae', '3ds', 'fbx', 'wrl', 'vrml', 'stpz', 'stepz', 'kantureview', 'bin', 'kkf', 'dwf', 'pdf', 'dwfx', 'dws', 'dwt', 'lin', 'pat', 'zip', '7z', 'rar', 'docx', 'docm', 'xlsx', 'xlsm', 'pptx', 'pptm', 'doc', 'xls', 'ppt'].includes(extension)) {
        this.studioInput(path, name); return;
      }
      const started = Date.now();
      if (extension === 'sldprt') {
        this.showRobotoPart(path, name);
      } else if (extension === 'sldasm') {
        const mesh = getContext(this).filesDir + '/display.mesh';
        const report = loadAssembly(path, mesh) as string;
        if ((JSON.parse(report) as MeshReport).triangles <= 0) throw new Error('装配没有可显示的几何，请检查关联零件');
        this.runJs(`openMesh(${JSON.stringify(LOCAL_HOST + '/display.mesh')}, ${JSON.stringify(name)}, ${Date.now() - started})` +
          `.then(() => RobotoRepo.ready(${JSON.stringify(report)}, ${id})).catch(error => showStatus(error.message))`);
      } else if (extension === 'dxf' || extension === 'dwg') {
        await convertToLines(path, getContext(this).filesDir + '/drawing.cvm5', extension);
        this.studio.remember(path, name);
        this.runJs(`window.KantuFiles?.selected(${JSON.stringify(name)})`);
        this.runJs(`openLines(${JSON.stringify(LOCAL_HOST + '/drawing.cvm5')}, ${JSON.stringify(name)})` +
          `.catch(error => showStatus(error.message))`);
      }
    } catch (error) {
      this.runJs(`showStatus(${JSON.stringify((error as BusinessError).message || '无法打开本地 CAD 原件')})`);
    }
  }

  private async renderLinkedDrawing(pageNumber: number, request: number, roboto: boolean = false, hash: string = '', localId: number = 0): Promise<void> {
    if (!Number.isSafeInteger(request) || !Number.isSafeInteger(pageNumber) || pageNumber < 1) return;
    this.drawingContextId = 0;
    const doc = new pdfService.PdfDocument();
    let loaded = false;
    try {
      const context = getContext(this);
      if (hash && !this.isRobotoHash(hash)) throw new Error('图纸来源无效');
      const raw = hash ? 'roboto/files/' + hash : (roboto ? 'roboto/arm-drawing.pdf' : 'viewer/linked/arm-drawing.pdf');
      const path = localId ? this.localProject.path(localId) :
        context.filesDir + (hash ? '/' + hash + '.pdf' : (roboto ? '/kt01-kt006-drawing.pdf' : '/linked-demo-drawing.pdf'));
      if (!localId) await this.copyRobotoRaw(raw, path);
      loaded = doc.loadDocument(path) === pdfService.ParseResult.PARSE_SUCCESS;
      if (!loaded) throw new Error('图纸页无法打开');
      const pages = doc.getPageCount();
      if (pageNumber > pages) throw new Error('图纸页无法打开');
      const page = doc.getPage(pageNumber - 1);
      try {
        // Render local drawings at a bounded resolution so small tolerances survive rasterization.
        let bitmap: image.PixelMap;
        if (localId) {
          try {
            const width = page.getWidth();
            const height = page.getHeight();
            if (!(width > 0 && height > 0)) throw new Error('无效图纸尺寸');
            const scale = 2572 / Math.max(width, height);
            const bounds = new pdfService.PdfMatrix();
            bounds.x = 0;
            bounds.y = 0;
            bounds.rotate = 0;
            bounds.width = Math.max(1, Math.round(width * scale));
            bounds.height = Math.max(1, Math.round(height * scale));
            bitmap = page.getCustomPagePixelMap(bounds, false, true);
          } catch (_) {
            bitmap = page.getPagePixelMap();
          }
        } else {
          bitmap = page.getPagePixelMap();
        }
        const packer = image.createImagePacker();
        try {
          const bytes = await packer.packToData(bitmap, { format: 'image/png', quality: 100 });
          const base64 = new util.Base64Helper().encodeToStringSync(new Uint8Array(bytes));
          let excerpt = "";
          try { excerpt = page.getTextContent().trim().slice(0, 1200); } catch (_error) {}
          this.drawingContextId = request;
          this.drawingContext = "PDF 当前第 " + pageNumber + " 页" + (excerpt ? "文字摘录：" + String.fromCharCode(10) + excerpt : "（无可提取文字）");
          this.runJs(`LinkedDocs.showDrawing(${request}, 'data:image/png;base64,${base64}', '', ${pages})`);
        } finally {
          await packer.release();
          await bitmap.release();
        }
      } finally {
        page.release();
      }
    } catch (error) {
      console.error('linked drawing: ' + JSON.stringify(error));
      this.runJs(`LinkedDocs.showDrawing(${request}, '', '图纸页无法打开')`);
    } finally {
      if (loaded) doc.releaseDocument();
    }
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
      this.runJs('window.LinkedDocs?.clear()');
      await this.selfTest();
      return 'KT-01 example requested';
    }
    if (name === 'viewer_open') {
      const target = args.get('path') ?? '';
      if (target.length === 0) {
        return 'missing path';
      }
      if (!fileIo.accessSync(target)) {
        return `not found: ${target}`;
      }
      this.runJs('window.LinkedDocs?.clear()');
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

  private async decodeHeif(localId: number, request: number): Promise<void> {
    if (!Number.isSafeInteger(localId) || localId < 0 || !Number.isSafeInteger(request) || request < 1) return;
    let file: fileIo.File | undefined;
    let source: image.ImageSource | undefined;
    let bitmap: image.PixelMap | undefined;
    let packer: image.ImagePacker | undefined;
    try {
      const path = localId ? this.localProject.path(localId) : getContext(this).filesDir + '/picked-image';
      file = fileIo.openSync(path, fileIo.OpenMode.READ_ONLY);
      source = image.createImageSource(file.fd);
      const details = await source.getImageInfo();
      const scale = Math.min(1, 2400 / Math.max(details.size.width, details.size.height));
      const width = Math.max(1, Math.round(details.size.width * scale));
      const height = Math.max(1, Math.round(details.size.height * scale));
      bitmap = await source.createPixelMap({ desiredSize: { width, height } });
      packer = image.createImagePacker();
      const data = await packer.packToData(bitmap, { format: 'image/png', quality: 100 });
      const encoded = new util.Base64Helper().encodeToStringSync(new Uint8Array(data));
      this.runJs(`ImagePreview.decoded(${request}, '${encoded}')`);
    } catch (error) {
      this.runJs(`ImagePreview.decoded(${request}, '')`);
    } finally {
      if (packer) await packer.release();
      if (bitmap) await bitmap.release();
      if (source) await source.release();
      if (file) fileIo.closeSync(file);
    }
  }

  @StorageProp('kantuIncomingDocument') @Watch('offerIncoming') private incoming: string = '';
  private documentReady: boolean = false;
  private incomingTicket: number = 0;

  private offerIncoming(): void {
    if (!this.documentReady || !this.incoming) return;
    const serial = ++this.incomingTicket;
    const name = new fileUri.FileUri(this.incoming).name;
    this.runJs(`window.KantuStudio?.offer(${serial},${JSON.stringify(name)})`);
  }

  private answerIncoming(id: number, allowed: boolean): void {
    if (this.incomingTicket !== id || !this.incoming) return;
    const uri = this.incoming;
    AppStorage.setOrCreate<string>('kantuIncomingDocument', '');
    ++this.incomingTicket;
    if (allowed) this.pickAndConvert(uri);
  }

  async pickAndConvert(provided: string = ''): Promise<void> {
    if (this.pickingFile) {
      return;
    }
    this.pickingFile = true;
    try {
      const documentPicker = new picker.DocumentViewPicker(getContext(this));
      const uris: string[] = provided ? [provided] : await documentPicker.select({
        // Assemblies need their part files, so several files can be selected.
        maxSelectNumber: 64,
        fileSuffixFilters: ['.sldprt', '.sldasm', '.step', '.stp', '.stl', '.dxf', '.dwg', '.obj', '.glb', '.igs', '.iges', '.brep', '.ply', '.xyz', '.off', '.coff', '.3mf', '.amf', '.vtk', '.vtp', '.gltf', '.dae', '.3ds', '.fbx', '.wrl', '.vrml', '.stpz', '.stepz', '.kantureview', '.bin', '.kkf', '.dwf', '.pdf', '.dwfx', '.dws', '.dwt', '.lin', '.pat', '.zip', '.7z', '.rar', '.docx', '.docm', '.xlsx', '.xlsm', '.pptx', '.pptm', '.doc', '.xls', '.ppt', ...IMAGE_SUFFIXES],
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
      const name = new fileUri.FileUri(uri).name;
      const lower = name.toLowerCase();
      const suffix = lower.slice(lower.lastIndexOf('.'));
      if (IMAGE_SUFFIXES.includes(suffix)) {
        const file = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
        try {
          if (fileIo.statSync(file.fd).size > 64 * 1024 * 1024) throw new Error('图片文件超过 64 MiB');
          await fileIo.copyFile(file.fd, getContext(this).filesDir + '/picked-image');
        } finally { fileIo.closeSync(file); }
        this.runJs(`ImagePreview.open(${JSON.stringify(name)}, ${JSON.stringify(suffix.slice(1))})`);
        return;
      }
      this.runJs(`showStatus('正在读取 ' + ${JSON.stringify(name)})`);
      const sandboxInput = getContext(this).filesDir + '/input_' + name;
      const inputFile = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
      const outputFile = fileIo.openSync(sandboxInput, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      fileIo.copyFileSync(inputFile.fd, outputFile.fd);
      fileIo.closeSync(inputFile);
      fileIo.closeSync(outputFile);

      if (['.obj', '.glb', '.igs', '.iges', '.brep', '.ply', '.xyz', '.off', '.coff', '.3mf', '.amf', '.vtk', '.vtp', '.gltf', '.dae', '.3ds', '.fbx', '.wrl', '.vrml', '.stpz', '.stepz', '.kantureview', '.bin', '.kkf', '.dwf', '.pdf', '.dwfx', '.dws', '.dwt', '.lin', '.pat', '.zip', '.7z', '.rar', '.docx', '.docm', '.xlsx', '.xlsm', '.pptx', '.pptm', '.doc', '.xls', '.ppt'].includes(suffix)) {
        this.studioInput(sandboxInput, name); return;
      }
      if (lower.endsWith('.dxf') || lower.endsWith('.dwg')) {
        const format = lower.endsWith('.dxf') ? 'dxf' : 'dwg';
        await convertToLines(sandboxInput, getContext(this).filesDir + '/drawing.cvm5', format);
        this.studio.remember(sandboxInput, name);
        this.runJs(`window.KantuFiles?.selected(${JSON.stringify(name)})`);
        const url = JSON.stringify(LOCAL_HOST + '/drawing.cvm5');
        this.runJs(`openLines(${url}, ${JSON.stringify(name)}).catch(error => showStatus(error.message))`);
        return;
      }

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
    } finally {
      this.pickingFile = false;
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
        .darkMode(WebDarkMode.Auto)
        .forceDarkAccess(false)
        .backgroundColor(Color.Transparent)
        .javaScriptProxy({
          object: {
            incomingAnswer: (id: number, allowed: boolean): void => { this.answerIncoming(id, allowed); },
            studioVisible: (active: boolean): void => { this.studio.visible = active; },
            studioChunk: (id: number, action: string, value: string): string => {
              return this.studio.chunk(getContext(this) as common.UIAbilityContext, id, action, value);
            },
            studioRequest: (id: number, action: string, value: string): void => {
              this.studio.request(getContext(this) as common.UIAbilityContext, id, action, value,
                (key: number, file: string, bytes: number, error: string): void => {
                  this.runJs(`window.KantuFiles?.receive(${key},${JSON.stringify(file)},${bytes},${JSON.stringify(error)})`);
                });
            },
            aboutVisible: (visible: boolean): string => this.setAboutVisible(visible),
            aboutAction: (id: number, action: string) => { this.aboutAction(id, action); },
            robotLibraryVisible: (visible: boolean) => { this.setRobotLibraryVisible(visible); },
            robotRead: (id: number, op: string, key: string, page: number, category: string, open: boolean) => {
              this.readRobot(id, op, key, page, category, open);
            },
            robotCancel: (op: string) => { this.robotApi.cancel(op); },
            robotOpenLink: (url: string) => { this.engineeringOpen(url, true); },
            pickFile: () => {
              this.pickAndConvert();
            },
            openLinkedSample: (request: number) => {
              this.openLinkedSample(request);
            },
            renderLinkedDrawing: (page: number, request: number) => {
              this.renderLinkedDrawing(page, request);
            },
            openRobotoArm: () => { this.runJs('window.RobotoRepo.openArm()'); },
            renderRobotoDrawing: (page: number, request: number) => { this.renderLinkedDrawing(page, request, true); },
            renderRobotoPdf: (hash: string, page: number, request: number) => { this.renderLinkedDrawing(page, request, false, hash); },
            renderRobotoSwDrawing: (hash: string, request: number) => { this.renderRobotoSwDrawing(hash, request); },
            saveRobotoOriginal: (hash: string, name: string) => { this.saveRobotoOriginal(hash, name); },
            openRobotoPart: (hash: string, name: string) => { this.openRobotoPart(hash, name); },
            openRobotoAssembly: (hash: string, name: string, members: string) => { this.openRobotoAssembly(hash, name, members); },
            openRobotoZipPart: (name: string, data: string) => { this.openRobotoZipPart(name, data); },
            pickPreviewPlugin: () => { this.pickPreviewPlugin(); },
            pickPreviewSample: () => { this.pickPreviewSample(); },
            loginCaileme: () => { cailemeAuth.start(getContext(this) as common.UIAbilityContext); },
            manageCaileme: () => { (getContext(this) as common.UIAbilityContext).openLink(CAILEME_MANAGE); },
            cailemeStatus: () => { this.updateCailemeStatus(); },
            reviewImportKnowledge: () => { this.importReviewKnowledge(); },
            reviewRead: (id: number, sample: string, question: string) => { this.readReview(id, sample, question); },
            engineeringAsk: (id: number, question: string, useReferences: boolean, drawing: number) => { this.engineeringAsk(id, question, useReferences, drawing); },
            engineeringConfirm: (id: number, ticket: number, send: boolean) => { this.confirmEngineering(id, ticket, send); },
            engineeringRetry: (id: number, prior: number) => { this.engineeringRetry(id, prior); },
            engineeringCopy: (text: string) => { this.engineeringCopy(text); },
            engineeringOpen: (url: string) => { this.engineeringOpen(url); },
            engineeringSearch: (id: number, query: string) => { this.engineeringSearch(id, query); },
            reviewConfirm: (id: number, ticket: number) => { this.confirmReview(id, ticket); },
            generatePreviewPlugin: (id: number, extension: string, summary: string) => { this.generatePlugin(id, extension, summary); },
            saveGeneratedPlugin: (name: string, raw: string) => { this.saveGeneratedPlugin(name, raw); },
            generatePartDrawing: (id: number, label: string, dims: string) => { this.generatePartDrawing(id, label, dims); },
            restoreLocalProject: () => { this.restoreLocalProject(); },
            switchLocalProject: (key: string) => { this.switchLocalProject(key); },
            exportCad: (request: number, name: string, text: string) => { this.exportCad(request, name, text); },
            importLocalProject: (mode: string) => { this.requestLocalProject(mode); },
            saveLocalOriginal: (id: number) => { this.saveLocalOriginal(id); },
            openLocalCad: (id: number) => { this.openLocalCad(id); },
            decodeHeif: (id: number, request: number) => { this.decodeHeif(id, request); },
            renderLocalPdf: (id: number, page: number, request: number) => { this.renderLinkedDrawing(page, request, false, '', id); },
            renderLocalSwDrawing: (id: number, request: number) => { this.renderRobotoSwDrawing('', request, id); }
          },
          name: 'Harmony',
          methodList: ['incomingAnswer', 'studioVisible', 'studioChunk', 'studioRequest', 'aboutVisible', 'aboutAction', 'robotLibraryVisible', 'robotRead', 'robotCancel', 'robotOpenLink',
            'pickFile', 'openLinkedSample', 'renderLinkedDrawing', 'openRobotoArm', 'renderRobotoDrawing',
            'renderRobotoPdf', 'renderRobotoSwDrawing', 'saveRobotoOriginal', 'openRobotoPart', 'openRobotoAssembly', 'openRobotoZipPart',
            'switchLocalProject', 'exportCad',
            'restoreLocalProject', 'importLocalProject', 'saveLocalOriginal', 'openLocalCad', 'renderLocalPdf', 'renderLocalSwDrawing', 'pickPreviewPlugin', 'pickPreviewSample',
            'loginCaileme', 'manageCaileme', 'cailemeStatus', 'generatePreviewPlugin', 'saveGeneratedPlugin', 'generatePartDrawing', 'decodeHeif', 'reviewRead', 'reviewConfirm', 'reviewImportKnowledge', 'engineeringAsk', 'engineeringSearch', 'engineeringConfirm', 'engineeringRetry', 'engineeringCopy', 'engineeringOpen'],
          controller: this.controller
        })
        .onPageEnd(() => { this.documentReady = true; this.offerIncoming(); })
        .onPermissionRequest((event) => {
          this.studio.audioPrompt(getContext(this) as common.UIAbilityContext, event.request);
        })
        .onLoadIntercept((event) => {
          const request = event.data;
          if (!request.isMainFrame()) return false;
          // Keep the native file bridge in the bundled viewer. Network transfers use fetch.
          const url = request.getRequestUrl().split('#')[0].split('?')[0];
          return !((url.startsWith('resource://') || url.startsWith('file://')) &&
            url.endsWith('/viewer/index.html'));
        })
        .onInterceptRequest((event) => {
          if (event.request.getRequestUrl().startsWith(LOCAL_HOST + '/')) {
            const response = new WebResourceResponse();
            try {
              const url = event.request.getRequestUrl();
              let rawPath = '';
              if (url === LOCAL_HOST + '/linked/parts.xlsx') rawPath = 'viewer/linked/parts.xlsx';
              if (url === LOCAL_HOST + '/roboto/index.json') rawPath = 'viewer/linked/roboto-v2-index.json';
              if (url === LOCAL_HOST + '/roboto/kt01.cvm') rawPath = 'demo/kt01.cvm';
              if (url === LOCAL_HOST + '/roboto/kt01.json') rawPath = 'demo/kt01.json';
              if (url === LOCAL_HOST + '/roboto/arm-01.cvm') rawPath = 'demo/arm-01.cvm';
              if (url === LOCAL_HOST + '/roboto/cnc-bom.xlsx') rawPath = 'roboto/cnc-bom.xlsx';
              const assetPrefix = LOCAL_HOST + '/roboto/file/';
              if (url.startsWith(assetPrefix)) {
                const hash = url.slice(assetPrefix.length);
                if (!this.isRobotoHash(hash)) throw new Error('来源无效');
                rawPath = 'roboto/files/' + hash;
              }
              const gerberPrefix = LOCAL_HOST + '/roboto/gerber/';
              if (url.startsWith(gerberPrefix)) {
                const fileName = url.slice(gerberPrefix.length);
                if (!/^[A-Za-z0-9_-]+[.](svg|json)$/.test(fileName)) throw new Error('来源无效');
                rawPath = 'roboto/gerber/' + fileName;
              }
              if (rawPath) {
                const bytes = getContext(this).resourceManager.getRawFileContentSync(rawPath);
                response.setResponseMimeType(rawPath.endsWith('.json') ? 'application/json' :
                  (rawPath.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream'));
                response.setResponseCode(200);
                response.setResponseHeader([{ headerKey: 'Access-Control-Allow-Origin', headerValue: '*' }]);
                response.setResponseData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
                return response;
              }
              const wantsDisplay = url.endsWith('/display.mesh');
              const wantsMesh = !wantsDisplay && url.endsWith('.mesh');
              let path = this.currentFile();
              const projectPrefix = LOCAL_HOST + '/project/file/';
              const comparisonPrefix = LOCAL_HOST + '/project/compare/';
              if (url.startsWith(comparisonPrefix)) {
                const fileId = url.slice(comparisonPrefix.length);
                if (!/^[1-9][0-9]*$/.test(fileId)) throw new Error('无效原件');
                path = this.comparisonMesh(Number(fileId));
              } else if (url.startsWith(projectPrefix)) {
                const fileId = url.slice(projectPrefix.length);
                if (!/^[1-9][0-9]*$/.test(fileId)) throw new Error('来源无效');
                path = this.localProject.path(Number(fileId));
              } else if (url === LOCAL_HOST + '/picked-image') {
                path = getContext(this).filesDir + '/picked-image';
              } else if (url === LOCAL_HOST + '/drawing.cvm5') {
                path = getContext(this).filesDir + '/drawing.cvm5';
              } else if (wantsDisplay) {
                path = getContext(this).filesDir + '/display.mesh';
              } else if (wantsMesh) {
                path = this.currentMesh();
              }
              const file = fileIo.openSync(path, fileIo.OpenMode.READ_ONLY);
              const stat = fileIo.statSync(path);
              const buffer = new ArrayBuffer(stat.size);
              try {
                if (stat.size > 0 && fileIo.readSync(file.fd, buffer) !== stat.size) throw new Error('文件读取不完整');
              } finally {
                fileIo.closeSync(file);
              }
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
