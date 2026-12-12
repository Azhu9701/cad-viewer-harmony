// SPDX-License-Identifier: GPL-3.0-or-later
import print from '@ohos.print';
import { systemShare } from '@kit.ShareKit';
import { common, abilityAccessCtrl } from '@kit.AbilityKit';
import { camera, cameraPicker } from '@kit.CameraKit';
import { picker, fileIo, fileUri } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { convertToLines } from 'libcadconvert.so';

const LIMIT = 128 * 1024 * 1024;
const CHUNK = 96 * 1024;
interface Picked { path: string; name: string }
type Reply = (request: number, name: string, size: number, error: string) => void;

// A single file transfer is scoped to the active request. The page never supplies a path.
export class StudioFiles {
  visible: boolean = false;
  private active: number = 0;
  private input: fileIo.File | null = null;
  private upload: fileIo.File | null = null;
  private source: Picked | null = null;
  private cache: string = '';
  private result: string = '';
  private pickerOpen: boolean = false;
  private count: number = 0;
  private expected: number = 0;
  private base64: util.Base64Helper = new util.Base64Helper();

  private audioWindow: number = 0;
  private audioBusy: boolean = false;

  async audioPrompt(context: common.UIAbilityContext, req: PermissionRequest): Promise<void> {
    const types = req.getAccessibleResource();
    const origin = req.getOrigin();
    const local = origin === 'resource://rawfile' || origin === 'file://' || origin === 'resource://' || origin.startsWith('resource://rawfile/');
    if (!this.visible || this.audioBusy || !local || types.length !== 1 || types[0] !== 'TYPE_AUDIO_CAPTURE' || Date.now() > this.audioWindow) {
      req.deny(); return;
    }
    this.audioWindow = 0; this.audioBusy = true;
    try {
      const manager = abilityAccessCtrl.createAtManager();
      const result = await manager.requestPermissionsFromUser(context, ['ohos.permission.MICROPHONE']);
      if (this.visible && result.authResults[0] === abilityAccessCtrl.GrantStatus.PERMISSION_GRANTED) req.grant(types);
      else req.deny();
    } catch (_) { req.deny(); } finally { this.audioBusy = false; }
  }

  remember(path: string, name: string): void { this.source = { path, name }; }

  release(): void {
    if (this.input) { fileIo.closeSync(this.input); this.input = null; }
    if (this.upload) { fileIo.closeSync(this.upload); this.upload = null; }
    for (let p of [this.cache, this.result]) {
      if (p.length > 0) { try { if (fileIo.accessSync(p)) fileIo.unlinkSync(p); } catch (_) {} }
    }
    this.active = 0;
    this.cache = ''; this.result = ''; this.count = 0; this.expected = 0;
  }

  private readFile(id: number, item: Picked, done: Reply): void {
    this.input = fileIo.openSync(item.path, fileIo.OpenMode.READ_ONLY);
    const total = fileIo.statSync(this.input.fd).size;
    if (total > LIMIT) throw new Error('图纸过大，请分割成不超过 128 MiB 的文件');
    this.count = 0; this.expected = total;
    done(id, item.name, total, '');
  }

  // All methods are called by the packaged application, never by an embedded remote page.
  chunk(context: common.UIAbilityContext, id: number, command: string, payload: string): string {
    if (!Number.isSafeInteger(id) || id < 1 || this.pickerOpen) return '!busy';
    try {
      if (command === 'audio' && this.visible && !this.active) { this.audioWindow = Date.now() + 5000; return 'ok'; }
      if (command === 'begin' && !this.active) {
        const length = Number(payload);
        if (!Number.isSafeInteger(length) || length < 0 || length > LIMIT) return '!size';
        this.active = id; this.expected = length; this.count = 0;
        const uniquePath = context.cacheDir + '/drawing-' + util.generateRandomUUID(true);
        if (fileIo.accessSync(uniquePath)) throw new Error('缓存文件重名，请重试');
        this.upload = fileIo.openSync(uniquePath, fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.CREATE);
        this.cache = uniquePath;
        return 'ok';
      }
      if (this.active !== id) return '!request';
      if (command === 'close') { this.release(); return 'ok'; }
      if (command === 'read' && this.input) {
        const buffer = new ArrayBuffer(Math.min(CHUNK, this.expected - this.count));
        if (!buffer.byteLength) return '';
        const n = fileIo.readSync(this.input.fd, buffer);
        if (n <= 0) throw new Error('读取未完成');
        this.count += n;
        return this.base64.encodeToStringSync(new Uint8Array(buffer, 0, n));
      }
      if (command === 'write' && this.upload && payload.length <= CHUNK * 4 / 3) {
        const bytes = this.base64.decodeSync(payload);
        const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        if (this.count + bytes.byteLength > this.expected || fileIo.writeSync(this.upload.fd, data) !== data.byteLength) {
          throw new Error('不完整的数据');
        }
        this.count += bytes.byteLength;
        return 'ok';
      }
    } catch (_) { this.release(); return '!io'; }
    return '!invalid';
  }

  async request(context: common.UIAbilityContext, id: number, action: string, value: string, done: Reply): Promise<void> {
    if (!Number.isSafeInteger(id) || id < 1 || this.pickerOpen || (this.active && this.active !== id)) {
      done(id, '', 0, '文件正被使用'); return;
    }
    this.pickerOpen = true;
    const selector = new picker.DocumentViewPicker(context);
    try {
      if (action === 'camera') {
        if (this.active) throw new Error('请等待文件读写结束');
        this.active = id;
        this.cache = context.cacheDir + '/photo-' + util.generateRandomUUID(true) + '.jpg';
        const capture = await cameraPicker.pick(context, [cameraPicker.PickerMediaType.PHOTO], {
          cameraPosition: camera.CameraPosition.CAMERA_POSITION_BACK, saveUri: fileUri.getUriFromPath(this.cache)
        });
        if (capture.resultCode !== 0 || !capture.resultUri) { this.release(); done(id, '', 0, ''); return; }
        this.readFile(id, { path: capture.resultUri, name: '现场照片.jpg' }, done); return;
      }
      if (action === 'pick' || action === 'source') {
        if (this.active) throw new Error('请等待上次读写完成');
        this.active = id;
        if (action === 'source') {
          if (!this.source) throw new Error('请先打开图纸');
          this.readFile(id, this.source, done); return;
        }
        const suffixes = value.split(',').filter((ext: string) => /^[a-z0-9]{1,12}$/.test(ext)).slice(0, 30)
          .map((ext: string) => '.' + ext);
        const options = new picker.DocumentSelectOptions();
        options.maxSelectNumber = 1;
        if (suffixes.length) options.fileSuffixFilters = suffixes;
        const selected = await selector.select(options);
        if (!selected.length) { this.release(); done(id, '', 0, ''); return; }
        this.readFile(id, { path: selected[0], name: new fileUri.FileUri(selected[0]).name }, done);
        return;
      }
      if (!this.upload || this.count !== this.expected || this.active !== id) throw new Error('传输未完成');
      fileIo.closeSync(this.upload); this.upload = null;
      if (action === 'dwg' || action === 'dxf') {
        const target = action === 'dwg' ? 'dwg' : 'dxf';
        this.result = this.cache + '.' + target;
        await convertToLines(this.cache, this.result, target === 'dwg' ? 'dxf-dwg' : 'dwg-dxf');
        this.readFile(id, { name: 'drawing.' + target, path: this.result }, done); return;
      }
      if (action === 'share') {
        const suffix = value.toLowerCase().match(/[.][a-z0-9]{1,15}$/);
        const path = this.cache + (suffix ? suffix[0] : '.bin');
        fileIo.renameSync(this.cache, path);
        this.cache = path;
        const item = new systemShare.SharedData({
          utd: 'general.file', uri: fileUri.getUriFromPath(path), title: value
        });
        const panel = new systemShare.ShareController(item);
        await panel.show(context, { selectionMode: systemShare.SelectionMode.SINGLE });
        this.cache = '';
        // The receiving app needs the URI after the chooser closes. Keep it in private cache briefly.
        setTimeout(() => {
          try { if (fileIo.accessSync(path)) fileIo.unlinkSync(path); } catch (_) {}
        }, 10 * 60 * 1000);
        this.release(); done(id, value, 0, ''); return;
      }
      if (action === 'print') {
        const path = this.cache + '.pdf';
        fileIo.renameSync(this.cache, path);
        this.cache = path;
        const task = await print.print([fileUri.getUriFromPath(path)], context);
        const cleanup = (): void => {
          try { if (fileIo.accessSync(path)) fileIo.unlinkSync(path); } catch (_) {}
        };
        task.on('succeed', cleanup);
        task.on('fail', cleanup);
        task.on('cancel', cleanup);
        this.cache = '';
        this.release(); done(id, value, 0, ''); return;
      }
      if (action !== 'save' || !value || value.length > 180 || /[\\/\x00-\x1f]/.test(value)) throw new Error('文件名无效');
      const locations = await selector.save({ newFileNames: [value] });
      if (!locations.length) { this.release(); done(id, '', 0, ''); return; }
      const out = fileIo.openSync(locations[0], fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
      try {
        fileIo.copyFileSync(this.cache, out.fd);
        if (fileIo.statSync(out.fd).size !== this.expected) throw new Error('导出文件不完整');
      } finally { fileIo.closeSync(out); }
      this.release(); done(id, value, 0, '');
    } catch (error) {
      this.release();
      done(id, '', 0, (error as Error).message || '未能读写图纸');
    } finally { this.pickerOpen = false; }
  }
}
