import { socket } from '@kit.NetworkKit';
import { util } from '@kit.ArkTS';

export type ToolHandler = (name: string, args: Map<string, string>) => Promise<string>;

interface JsonRpcRequest {
  id?: number | string;
  method?: string;
  params?: CallParams;
}

interface CallParams {
  name?: string;
  arguments?: Record<string, string>;
}

interface ServerInfo {
  name: string;
  version: string;
}

interface InitializeResult {
  protocolVersion: string;
  serverInfo: ServerInfo;
}

interface SchemaProperty {
  type: string;
}

interface ToolInputSchema {
  type: string;
  properties: Record<string, SchemaProperty>;
  required?: string[];
}

interface ToolDescriptor {
  name: string;
  description: string;
  inputSchema: ToolInputSchema;
}

interface ToolsResult {
  tools: ToolDescriptor[];
}

interface TextContent {
  type: string;
  text: string;
}

interface CallResult {
  content: TextContent[];
}

interface RpcError {
  code: number;
  message: string;
}

interface RpcEnvelope {
  jsonrpc: string;
  id: string;
  result?: InitializeResult | ToolsResult | CallResult;
  error?: RpcError;
}

const EMPTY_PROPERTIES: Record<string, SchemaProperty> = {};

const TOOLS_JSON: string = '[{"name":"viewer_status","description":"Report the current file, mesh count and version.","inputSchema":{"type":"object","properties":{}}},{"name":"viewer_open","description":"Open a file inside the app sandbox and render it.","inputSchema":{"type":"object","properties":{"path":{"type":"string"}},"required":["path"]}},{"name":"viewer_set_view","description":"Switch camera to front, top, right or iso.","inputSchema":{"type":"object","properties":{"view":{"type":"string"}},"required":["view"]}},{"name":"viewer_wireframe","description":"Toggle wireframe display.","inputSchema":{"type":"object","properties":{}}},{"name":"viewer_section","description":"Toggle the X clipping plane; pass offset in mm to move it.","inputSchema":{"type":"object","properties":{"offset":{"type":"number"}}}}},{"name":"viewer_reset_view","description":"Reset the camera to fit the model.","inputSchema":{"type":"object","properties":{}}},{"name":"viewer_measure","description":"Distance between two model-space points in millimetres.","inputSchema":{"type":"object","properties":{"x1":{"type":"number"},"y1":{"type":"number"},"z1":{"type":"number"},"x2":{"type":"number"},"y2":{"type":"number"},"z2":{"type":"number"}},"required":["x1","y1","z1","x2","y2","z2"]}},{"name":"viewer_screenshot","description":"Capture the current viewport as base64 JPEG.","inputSchema":{"type":"object","properties":{}}}]';
export const TOOLS: ToolDescriptor[] = JSON.parse(TOOLS_JSON) as ToolDescriptor[];

export class McpServer {
  private server: socket.TCPSocketServer | null = null;
  private handler: ToolHandler;
  private port: number;

  constructor(port: number, handler: ToolHandler) {
    this.port = port;
    this.handler = handler;
  }

  async start(): Promise<number> {
    const server: socket.TCPSocketServer = socket.constructTCPSocketServerInstance();
    await server.listen({ address: '127.0.0.1', port: this.port, family: 1 });
    server.on('connect', (client: socket.TCPSocketConnection) => {
      console.info('mcp: connect');
      let buffer: string = '';
      client.on('message', (value: socket.SocketMessageInfo) => {
        const decoder = util.TextDecoder.create('utf-8');
        const chunk = decoder.decodeWithStream(new Uint8Array(value.message as ArrayBuffer), { stream: true });
        console.info('mcp: message chunk ' + chunk.length);
        buffer += chunk;
        const body: string | null = this.takeBody(buffer);
        if (body === null) {
          return;
        }
        this.dispatch(body).then((payload: string) => {
          const response = this.httpResponse(payload);
          console.info('mcp: reply ' + response.length);
          client.send({ data: response, encoding: 'UTF-8' });
          client.close();
        }).catch(() => {
          client.close();
        });
      });
    });
    this.server = server;
    return this.port;
  }

  stop(): void {
    if (this.server !== null) {
      this.server.off('connect');
      this.server = null;
    }
  }

  private takeBody(buffer: string): string | null {
    const headerEnd: number = buffer.indexOf('\r\n\r\n');
    if (headerEnd < 0) {
      return null;
    }
    const head: string = buffer.substring(0, headerEnd);
    const body: string = buffer.substring(headerEnd + 4);
    const match: RegExpMatchArray | null = head.match(/content-length:\s*(\d+)/i);
    const needed: number = match === null ? 0 : Number.parseInt(match[1]);
    if (body.length < needed) {
      return null;
    }
    return body.substring(0, needed);
  }

  private async dispatch(body: string): Promise<string> {
    let request: JsonRpcRequest;
    try {
      request = JSON.parse(body) as JsonRpcRequest;
    } catch (error) {
      return this.errorEnvelope('0', -32700, 'invalid JSON');
    }
    const id: string = request.id === undefined ? '0' : String(request.id);
    const method: string = request.method === undefined ? '' : request.method;
    if (method === 'initialize') {
      const infoJson: string = '{"protocolVersion":"2024-11-05","capabilities":{},"serverInfo":{"name":"cadviewer","version":"0.1.0"}}';
      const info: InitializeResult = JSON.parse(infoJson) as InitializeResult;
      const envelope: RpcEnvelope = { jsonrpc: '2.0', id: id, result: info };
      return JSON.stringify(envelope);
    }
    if (method === 'tools/list') {
      const result: ToolsResult = { tools: TOOLS };
      const envelope: RpcEnvelope = { jsonrpc: '2.0', id: id, result: result };
      return JSON.stringify(envelope);
    }
    if (method === 'tools/call') {
      const params: CallParams = request.params === undefined ? JSON.parse('{}') as CallParams : request.params;
      const name: string = params.name === undefined ? '' : params.name;
      const args: Map<string, string> = new Map<string, string>();
      const raw: Record<string, string> | undefined = params.arguments;
      if (raw !== undefined) {
        for (const key of Object.keys(raw)) {
          args.set(key, String(raw[key]));
        }
      }
      const text: string = await this.handler(name, args);
      const content: TextContent = { type: 'text', text: text };
      const result: CallResult = { content: [content] };
      const envelope: RpcEnvelope = { jsonrpc: '2.0', id: id, result: result };
      return JSON.stringify(envelope);
    }
    return this.errorEnvelope(id, -32601, `unknown method ${method}`);
  }

  private errorEnvelope(id: string, code: number, message: string): string {
    const error: RpcError = { code: code, message: message };
    const envelope: RpcEnvelope = { jsonrpc: '2.0', id: id, error: error };
    return JSON.stringify(envelope);
  }

  private httpResponse(body: string): string {
    return 'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ' +
      body.length + '\r\nConnection: close\r\n\r\n' + body;
  }
}
