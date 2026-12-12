import { fileIo, fileUri } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { importProjectZip } from 'libcadconvert.so';

interface LocalEntry {
  id: number;
  path: string;
  kind: string;
  size: number;
}

interface ProjectChoice {
  id: string;
  name: string;
}

interface ProjectManifest {
  name: string;
  files: LocalEntry[];
  snapshot?: string;
  history?: ProjectChoice[];
}

interface ProjectSnapshot {
  directory: string;
  manifest: ProjectManifest;
}

interface ProjectState extends ProjectSnapshot {
  history?: ProjectSnapshot[];
}

function relativePath(name: string): string {
  const path = name.startsWith('/') ? name.slice(1) : name;
  if (path.includes(String.fromCharCode(92)) || path.includes(String.fromCharCode(0)) ||
    path.split('/').some((part: string) => part.length === 0 || part === '.' || part === '..')) {
    throw new Error('项目包含无效路径');
  }
  return path;
}

function encodedPath(path: string): string {
  return path.split('/').map((part: string) => encodeURIComponent(part)).join('/');
}

function removeSnapshot(path: string): void {
  if (!path) return;
  try {
    if (fileIo.accessSync(path)) fileIo.rmdirSync(path);
  } catch (error) {
    console.warn('Unable to remove local project snapshot');
  }
}

export class LocalProject {
  private directory: string = '';
  private manifest: ProjectManifest | undefined;
  private entries: Map<number, LocalEntry> = new Map();
  private nextId: number = 1;
  private sequence: number = 0;

  private history: ProjectSnapshot[] = [];

  private validateSnapshot(filesDir: string, item: ProjectSnapshot): Map<number, LocalEntry> {
    if (!/^local-project-[0-9]+-[0-9]+$/.test(item.directory) ||
        !fileIo.statSync(filesDir + '/' + item.directory).isDirectory()) throw new Error('工程快照不可用');
    const entries = new Map<number, LocalEntry>();
    for (const entry of item.manifest.files) {
      if (!Number.isSafeInteger(entry.id) || entry.id < 1 || entry.path !== relativePath(entry.path) || entries.has(entry.id)) throw new Error('工程索引无效');
      entries.set(entry.id, entry);
    }
    return entries;
  }

  private listing(): ProjectManifest | undefined {
    if (!this.manifest) return undefined;
    const id = this.directory.substring(this.directory.lastIndexOf('/') + 1);
    const choices = this.history.map((item: ProjectSnapshot): ProjectChoice => {
      return { id: item.directory, name: item.manifest.name };
    });
    return { name: this.manifest.name, files: this.manifest.files, snapshot: id, history: choices };
  }

  restore(filesDir: string): ProjectManifest | undefined {
    if (this.manifest) return this.listing();
    try {
      const saved = JSON.parse(fileIo.readTextSync(filesDir + '/local-project.json')) as ProjectState;
      const entries = this.validateSnapshot(filesDir, saved);
      this.history = saved.history || [];
      // A delayed request from an inactive snapshot must never resolve to a newly imported file.
      for (const prior of this.history) {
        for (const file of prior.manifest.files) {
          if (Number.isSafeInteger(file.id)) this.nextId = Math.max(this.nextId, file.id + 1);
        }
      }
      this.setCurrent(filesDir + '/' + saved.directory, saved.manifest, entries);
      return this.listing();
    } catch (error) {
      return undefined;
    }
  }

  private activate(filesDir: string, next: ProjectSnapshot, entries: Map<number, LocalEntry>): ProjectManifest {
    const history = this.history.filter((item: ProjectSnapshot) => item.directory !== next.directory);
    if (this.manifest && this.directory) {
      history.unshift({ directory: this.directory.substring(this.directory.lastIndexOf('/') + 1), manifest: this.manifest });
    }
    const saved: ProjectState = { directory: next.directory, manifest: next.manifest, history };
    const journal = filesDir + '/local-project.next';
    const writer = fileIo.openSync(journal, fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC);
    try {
      const output = new util.TextEncoder().encodeInto(JSON.stringify(saved));
      if (fileIo.writeSync(writer.fd, output.buffer) !== output.byteLength) throw new Error('写入索引不完整');
      fileIo.fsyncSync(writer.fd);
    } finally { fileIo.closeSync(writer); }
    fileIo.renameSync(journal, filesDir + '/local-project.json');
    this.history = history;
    this.setCurrent(filesDir + '/' + next.directory, next.manifest, entries);
    return this.listing() as ProjectManifest;
  }

  switchTo(filesDir: string, id: string): ProjectManifest {
    const next = this.history.find((item: ProjectSnapshot) => item.directory === id);
    if (!next) throw new Error('找不到已导入工程');
    return this.activate(filesDir, next, this.validateSnapshot(filesDir, next));
  }

  private setCurrent(folder: string, manifest: ProjectManifest, entries: Map<number, LocalEntry>): void {
    this.directory = folder;
    this.manifest = manifest;
    this.entries = entries;
    entries.forEach((entry: LocalEntry) => { this.nextId = Math.max(this.nextId, entry.id + 1); });
  }

  private async copyDirectory(uri: string, destination: string): Promise<void> {
    const source = new fileUri.FileUri(uri);
    const path = source.path.replace(/\/$/, '');
    const prefix = uri.replace(/\/$/, '');
    let files: string[];
    try {
      files = await fileIo.listFile(prefix, { recursion: true });
    } catch (error) {
      files = await fileIo.listFile(path, { recursion: true });
    }
    for (const raw of files) {
      const relative = relativePath(raw);
      const output = destination + '/' + relative;
      let input = prefix + '/' + encodedPath(relative);
      let stat: fileIo.Stat;
      try {
        stat = fileIo.lstatSync(input);
      } catch (error) {
        input = path + '/' + relative;
        stat = fileIo.lstatSync(input);
      }
      if (stat.isSymbolicLink()) throw new Error('项目包含符号链接：' + relative);
      if (stat.isDirectory()) continue;
      if (!stat.isFile()) throw new Error('无法导入此项目文件：' + relative);
      const parent = output.substring(0, output.lastIndexOf('/'));
      if (!fileIo.accessSync(parent)) fileIo.mkdirSync(parent, true);
      const file = fileIo.openSync(input, fileIo.OpenMode.READ_ONLY);
      try {
        await fileIo.copyFile(file.fd, output);
      } finally {
        fileIo.closeSync(file);
      }
    }
  }

  async import(uri: string, mode: string, filesDir: string): Promise<ProjectManifest> {
    this.restore(filesDir);
    const name = new fileUri.FileUri(uri).name;
    const candidate = 'local-project-' + Date.now() + '-' + (++this.sequence);
    const folder = filesDir + '/' + candidate;
    const zip = folder + '.zip';
    const journal = filesDir + '/local-project.next';
    fileIo.mkdirSync(folder);
    try {
      if (mode === 'folder') {
        await this.copyDirectory(uri, folder);
      } else {
        const source = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
        try {
          await fileIo.copyFile(source.fd, zip);
        } finally {
          fileIo.closeSync(source);
        }
        importProjectZip(zip, folder);
      }
      const paths = (await fileIo.listFile(folder, { recursion: true })).sort();
      const manifest: ProjectManifest = { name: name || '本地工程', files: [] };
      const entries = new Map<number, LocalEntry>();
      for (const raw of paths) {
        const path = relativePath(raw);
        const stat = fileIo.lstatSync(folder + '/' + path);
        if (!stat.isFile()) continue;
        const basename = path.substring(path.lastIndexOf('/') + 1);
        const dot = basename.lastIndexOf('.');
        const kind = dot > 0 ? basename.substring(dot + 1).toLowerCase() : '';
        const entry: LocalEntry = { id: this.nextId++, path, size: stat.size, kind };
        entries.set(entry.id, entry);
        manifest.files.push(entry);
      }
      if (manifest.files.length === 0) throw new Error('项目没有可索引的文件');
      return this.activate(filesDir, { directory: candidate, manifest }, entries);
    } catch (error) {
      removeSnapshot(folder);
      throw new Error((error as Error).message || '项目导入失败');
    } finally {
      try { if (fileIo.accessSync(zip)) fileIo.unlinkSync(zip); } catch (error) { console.warn('Unable to remove local ZIP'); }
      try { if (fileIo.accessSync(journal)) fileIo.unlinkSync(journal); } catch (error) { console.warn('Unable to remove import journal'); }
    }
  }

  path(id: number): string {
    const entry = this.entries.get(id);
    if (!entry) throw new Error('本地原件不存在，请从当前索引打开');
    return this.directory + '/' + entry.path;
  }
}

