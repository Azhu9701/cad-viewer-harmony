// ArkTS adaptation of Sign in with New API (MIT). See docs/SIWNA-LICENSE.
import { common } from '@kit.AbilityKit';
import { http, socket } from '@kit.NetworkKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { asset } from '@kit.AssetStoreKit';
import { util, url } from '@kit.ArkTS';

const SITE = 'https://ai.caileme.top';
export const CAILEME_API_BASE = SITE + '/v1';
export const CAILEME_MANAGE = SITE + '/keys';
const RETURN_TO_APP = 'kantu-preview://siwna/authorized';
const ALIAS = new util.TextEncoder().encodeInto('kantu.siwna.key.v1');

interface Discovery {
  issuer: string;
  api_base: string;
  authorization_endpoint: string;
  token_endpoint: string;
  token_info_endpoint: string;
  profiles_supported: string[];
  code_challenge_methods_supported: string[];
  transports_supported: string[];
}

interface TokenResponse { api_key?: string; }
interface TokenInfo { status?: string; revoked?: boolean; expires_at?: number; remaining_quota?: number; quota_limit?: number; currency?: string; }
interface LoginAttempt { state: string; verifier: string; redirect: string; until: number; }

export function bytesSha256(bytes: Uint8Array): Uint8Array {
  const hash = cryptoFramework.createMd('SHA256');
  hash.updateSync({ data: bytes });
  return hash.digestSync().data;
}

function base64Url(bytes: Uint8Array): string {
  return new util.Base64Helper().encodeToStringSync(bytes, util.Type.BASIC_URL_SAFE).replace(/=+$/, '');
}

async function request(url: string, method: http.RequestMethod, body: string = '', key: string = ''): Promise<http.HttpResponse> {
  const connection = http.createHttp();
  const headers: Record<string, string> = { 'Accept': 'application/json', 'Cache-Control': 'no-store' };
  if (body) headers['Content-Type'] = 'application/json';
  if (key) headers['Authorization'] = 'Bearer ' + key;
  try {
    return await connection.request(url, {
      method, header: headers, extraData: body || undefined,
      expectDataType: http.HttpDataType.STRING, connectTimeout: 12000, readTimeout: 18000, usingCache: false,
    });
  } finally {
    connection.destroy();
  }
}

class SiwnaAuth {
  private pending?: LoginAttempt;
  private status: string = '';
  private listener?: socket.TCPSocketServer;
  private expiry: number = 0;

  private notify(message: string): void {
    this.status = message;
    AppStorage.setOrCreate<number>('kantuSiwnaRevision', Date.now());
  }

  message(): string { return this.status; }

  private closeCallback(): void {
    if (this.expiry) clearTimeout(this.expiry);
    this.expiry = 0;
    const listener = this.listener;
    this.listener = undefined;
    listener?.close().catch(() => {});
  }

  private async openCallback(): Promise<string> {
    this.closeCallback();
    const server = socket.constructTCPSocketServerInstance();
    await server.listen({ address: '127.0.0.1', port: 0, family: 1 });
    this.listener = server;
    const port = (await server.getLocalAddress()).port;
    if (!port) throw new Error('无法绑定授权回环端口');
    const redirect = `http://127.0.0.1:${port}/callback`;
    server.on('connect', (client: socket.TCPSocketConnection) => {
      let input = '';
      const expires = setTimeout(() => { client.close().catch(() => {}); }, 6000);
      client.on('close', () => clearTimeout(expires));
      client.on('message', (chunk: socket.SocketMessageInfo) => {
        input += new util.TextDecoder('utf-8').decodeToString(new Uint8Array(chunk.message as ArrayBuffer));
        if (input.length > 8192) { client.close().catch(() => {}); return; }
        const end = input.indexOf(String.fromCharCode(13, 10));
        if (end < 0) return;
        client.off('message');
        clearTimeout(expires);
        const line = input.slice(0, end).split(' ');
        const target = line[1] || '';
        const url = line[0] === 'GET' && target.startsWith('/callback?') ? `http://127.0.0.1:${port}${target}` : '';
        this.handleCallback(client, url);
      });
    });
    this.expiry = setTimeout(() => {
      this.pending = undefined;
      this.closeCallback();
      this.notify('采了么授权等待超时，请重试');
    }, 10 * 60 * 1000);
    return redirect;
  }

  private async handleCallback(client: socket.TCPSocketConnection, callbackUrl: string): Promise<void> {
    let accepted = false;
    try {
      accepted = await this.receive(callbackUrl);
      const body = '<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer">' +
        '<meta name="viewport" content="width=device-width"><title>看图授权</title><p>' +
        (accepted ? '授权完成。' : '授权未完成，请返回看图查看状态。') +
        '</p><p><a href="' + RETURN_TO_APP + '">返回看图</a></p>';
      const size = new util.TextEncoder().encodeInto(body).byteLength;
      const newline = String.fromCharCode(13, 10);
      await client.send({ data: ['HTTP/1.1 200 OK','Content-Type: text/html; charset=utf-8','Content-Length: ' + size,
        'Cache-Control: no-store','Referrer-Policy: no-referrer','Connection: close','',''].join(newline) + body, encoding: 'UTF-8' });
    } finally {
      await client.close().catch(() => {});
      if (!this.pending) this.closeCallback();
    }
  }

  async start(context: common.UIAbilityContext): Promise<void> {
    try {
      const res = await request(SITE + '/.well-known/newapi-auth.json', http.RequestMethod.GET);
      if (res.responseCode !== 200) throw new Error('无法读取采了么授权发现文档');
      const doc = JSON.parse(res.result as string) as Discovery;
      if (doc.issuer !== SITE || doc.api_base !== CAILEME_API_BASE ||
        doc.authorization_endpoint !== SITE + '/authorize' || doc.token_endpoint !== SITE + '/siwna/token' ||
        doc.token_info_endpoint !== SITE + '/siwna/token-info' || !doc.profiles_supported.includes('pkce') ||
        !doc.code_challenge_methods_supported.includes('S256') || !doc.transports_supported.includes('loopback')) {
        throw new Error('采了么未返回可用的鸿蒙授权配置');
      }
      const random = cryptoFramework.createRandom();
      const verifier = base64Url(random.generateRandomSync(32).data);
      const challenge = base64Url(bytesSha256(new util.TextEncoder().encodeInto(verifier)));
      const state = base64Url(random.generateRandomSync(24).data);
      const redirect = await this.openCallback();
      this.pending = { state, verifier, redirect, until: Date.now() + 10 * 60 * 1000 };
      this.notify('等待在浏览器确认采了么授权');
      await context.openLink(doc.authorization_endpoint + '?app_name=' + encodeURIComponent('看图鸿蒙') +
        '&redirect_uri=' + encodeURIComponent(redirect) + '&profile=pkce&state=' + encodeURIComponent(state) +
        '&code_challenge_method=S256&code_challenge=' + encodeURIComponent(challenge));
    } catch (error) {
      this.pending = undefined;
      this.closeCallback();
      this.notify('无法开始采了么授权，请检查网络后重试');
    }
  }

  private async receive(uri: string): Promise<boolean> {
    const attempt = this.pending;
    if (!attempt || !uri.startsWith(attempt.redirect + '?')) return false;
    const query = new url.URLSearchParams(uri.slice(attempt.redirect.length + 1));
    if (query.getAll('state').length !== 1 || query.get('state') !== attempt.state || Date.now() > attempt.until) return false;
    this.pending = undefined;
    if (query.get('error')) { this.notify('采了么授权未完成'); return false; }
    const code = query.get('code');
    if (!code || query.getAll('code').length !== 1) { this.notify('授权回调缺少授权码'); return false; }
    try {
      const response = await request(SITE + '/siwna/token', http.RequestMethod.POST, JSON.stringify({
        grant_type: 'authorization_code', code, code_verifier: attempt.verifier, redirect_uri: attempt.redirect,
      }));
      if (response.responseCode !== 200) throw new Error('换码失败');
      const token = (JSON.parse(response.result as string) as TokenResponse).api_key;
      if (!token || token.length > 2048) throw new Error('未返回可用授权');
      const info = await this.check(token);
      const values: asset.AssetMap = new Map();
      values.set(asset.Tag.ALIAS, ALIAS);
      values.set(asset.Tag.SECRET, new util.TextEncoder().encodeInto(token));
      values.set(asset.Tag.CONFLICT_RESOLUTION, asset.ConflictResolution.OVERWRITE);
      await asset.add(values);
      const remaining = info.remaining_quota === undefined ? '' : ` · 剩余 ${info.remaining_quota} ${info.currency || 'CNY'}`;
      const expiration = info.expires_at ? ' · 到期 ' + new Date(info.expires_at * 1000).toISOString().slice(0, 10) : '';
      this.notify('采了么授权成功' + remaining + expiration);
      return true;
    } catch (error) { this.notify('采了么授权未完成，请重试'); return false; }
  }

  private async savedKey(): Promise<string> {
    const query: asset.AssetMap = new Map();
    query.set(asset.Tag.ALIAS, ALIAS);
    query.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ALL);
    try {
      const list = await asset.query(query);
      const value = list[0]?.get(asset.Tag.SECRET) as Uint8Array | undefined;
      return value ? new util.TextDecoder('utf-8').decodeToString(value) : '';
    } catch (error) { return ''; }
  }

  private async check(token: string): Promise<TokenInfo> {
    const result = await request(SITE + '/siwna/token-info', http.RequestMethod.GET, '', token);
    if (result.responseCode === 401 || result.responseCode === 403) throw new Error('采了么授权已失效，请重新登录');
    if (result.responseCode !== 200) throw new Error('无法核对采了么授权状态');
    const info = JSON.parse(result.result as string) as TokenInfo;
    if (info.revoked || (info.expires_at && info.expires_at * 1000 <= Date.now())) throw new Error('采了么授权已失效，请重新登录');
    if (info.remaining_quota !== undefined && info.remaining_quota <= 0) throw new Error('采了么授权额度不足');
    return info;
  }

  async authorizedKey(): Promise<string> {
    const token = await this.savedKey();
    if (!token) throw new Error('请先登录采了么');
    await this.check(token);
    return token;
  }

  async connected(): Promise<boolean> { return Boolean(await this.savedKey()); }
}

export const cailemeAuth = new SiwnaAuth();
