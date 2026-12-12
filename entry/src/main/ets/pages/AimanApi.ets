import { http } from '@kit.NetworkKit';

const BASE = 'https://www.aiman.world/api';
const PAGE_SIZE = 20;

// The bridge accepts operations, never an arbitrary URL or private headers.
function publicRoute(operation: string, key: string, page: number, category: string, openOnly: boolean): string {
  if (operation === 'metadata') return '/robots/metadata';
  if (operation === 'list') {
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || key.length > 100 || category.length > 80) {
      throw new Error('查询条件无效');
    }
    let query = '/robots?page=' + page + '&pageSize=' + PAGE_SIZE;
    if (key.trim()) query += '&search=' + encodeURIComponent(key.trim());
    if (category) query += '&formCategory=' + encodeURIComponent(category);
    if (openOnly) query += '&isOpenSource=true';
    return query;
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(key)) throw new Error('无效的资料编号');
  const id = encodeURIComponent(key);
  if (operation === 'detail') return '/robots/' + id;
  if (operation === 'passport') return '/robots/' + id + '/passport';
  if (operation === 'docs') return '/official-docs/robot/' + id;
  throw new Error('未知的资料类型');
}

export class AimanApi {
  private active: Map<string, http.HttpRequest> = new Map();

  cancel(operation: string): void {
    const request = this.active.get(operation);
    if (!request) return;
    this.active.delete(operation);
    request.destroy();
  }

  cancelAll(): void {
    this.active.forEach((request: http.HttpRequest) => request.destroy());
    this.active.clear();
  }

  async read(operation: string, key: string, page: number, category: string, openOnly: boolean): Promise<string> {
    const path = publicRoute(operation, key, page, category, openOnly);
    this.cancel(operation);
    const request = http.createHttp();
    this.active.set(operation, request);
    try {
      const headers: Record<string, string> = { 'Accept': 'application/json' };
      const response = await request.request(BASE + path, {
        method: http.RequestMethod.GET, header: headers, usingCache: false,
        expectDataType: http.HttpDataType.STRING, connectTimeout: 8000, readTimeout: 15000,
        maxLimit: 4 * 1024 * 1024
      });
      if (response.responseCode === 404) throw new Error('这条资料已下架或暂不可用');
      if (response.responseCode !== 200) throw new Error('暂时无法读取资料（HTTP ' + response.responseCode + '）');
      if (typeof response.result !== 'string') throw new Error('资料格式异常');
      return response.result;
    } finally {
      if (this.active.get(operation) === request) this.cancel(operation);
    }
  }
}
