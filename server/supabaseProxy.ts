import type { IncomingMessage } from 'node:http';

const ALLOWED_PREFIXES = ['/auth/v1/', '/rest/v1/', '/storage/v1/', '/functions/v1/', '/realtime/v1/'];

const REQUEST_HEADERS = [
  'accept',
  'accept-profile',
  'apikey',
  'authorization',
  'content-profile',
  'content-type',
  'prefer',
  'range',
  'x-client-info',
  'x-supabase-api-version',
  'x-upsert',
];

const RESPONSE_HEADERS = [
  'content-location',
  'content-range',
  'content-type',
  'location',
  'preference-applied',
  'retry-after',
  'x-supabase-api-version',
];

const BODY_LIMIT = 1_000_000;

export class PayloadTooLarge extends Error {
  constructor() {
    super('Payload too large.');
    this.name = 'PayloadTooLarge';
  }
}

type HeaderSource = Headers | IncomingMessage['headers'];

export interface ProxyResult {
  status: number;
  headers: [string, string][];
  body: Buffer;
}

export function supabaseBase(): URL | null {
  const raw = (process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co')) return null;
    return url;
  } catch {
    return null;
  }
}

export function pathAndQuery(rawUrl: string | undefined, routePath?: string | string[]): string | null {
  const explicit = explicitPath(rawUrl);
  if (explicit && allowedPath(explicit)) return explicit;
  const fromUrl = rawUrl ? extractPath(rawUrl) : null;
  if (fromUrl && allowedPath(fromUrl)) return fromUrl;
  if (!routePath) return fromUrl;
  const parts = (Array.isArray(routePath) ? routePath : [routePath]).filter((part) => part.length > 0);
  if (parts.length === 0 || parts.some((part) => part === '..' || part.includes('/') || part.includes('\\'))) return fromUrl;
  const search = rawUrl?.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '';
  return `/${parts.join('/')}${search}`;
}

export function targetFromPath(pathAndQueryValue: string): URL | null {
  const base = supabaseBase();
  if (!base || !allowedPath(pathAndQueryValue)) return null;
  let target: URL;
  try {
    target = new URL(pathAndQueryValue, base.origin);
  } catch {
    return null;
  }
  if (target.origin !== base.origin) return null;
  if (target.pathname.startsWith('/auth/v1/admin')) return null;
  return target;
}

export function pickRequestHeaders(source: HeaderSource): Headers {
  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = headerValue(source, name);
    if (value) headers.set(name, value);
  }
  return headers;
}

export async function readIncomingBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body !== undefined && req.body !== null && req.body !== '') return req.body;
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > BODY_LIMIT) throw new PayloadTooLarge();
    chunks.push(buffer);
  }
  if (chunks.length === 0) return undefined;
  return Buffer.concat(chunks);
}

export async function proxySupabase(input: {
  method: string;
  pathAndQuery: string;
  headers: Headers;
  body?: unknown;
}): Promise<ProxyResult> {
  const method = input.method.toUpperCase();
  if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].includes(method)) {
    return jsonResult(405, { message: 'Method not allowed.' });
  }
  const target = targetFromPath(input.pathAndQuery);
  if (!target) {
    const configured = supabaseBase() !== null;
    return jsonResult(configured ? 404 : 503, {
      message: configured ? 'Unknown uplink path.' : 'Supabase is not configured.',
    });
  }
  try {
    const response = await fetch(target, {
      method,
      headers: input.headers,
      body: encodeBody(method, input.body),
      redirect: 'manual',
    });
    const headers: [string, string][] = [];
    for (const name of RESPONSE_HEADERS) {
      const value = response.headers.get(name);
      if (value) headers.push([name, value]);
    }
    return { status: response.status, headers, body: Buffer.from(await response.arrayBuffer()) };
  } catch {
    return jsonResult(502, { message: 'The uplink could not reach Supabase.' });
  }
}

export function writeProxyResult(
  res: { statusCode: number; setHeader: (name: string, value: string | number) => void; end: (body?: string) => void },
  result: ProxyResult,
): void {
  const text = result.body.length > 0 ? result.body.toString('utf8') : JSON.stringify({ message: 'Empty uplink response.' });
  const status = result.body.length > 0 ? result.status : result.status >= 200 && result.status < 300 ? 502 : result.status;
  res.statusCode = status;
  const headers = result.body.length > 0 ? result.headers : [['content-type', 'application/json; charset=utf-8'] as [string, string]];
  for (const [key, value] of headers) {
    if (key.toLowerCase() !== 'content-length') res.setHeader(key, value);
  }
  if (!headers.some(([key]) => key.toLowerCase() === 'content-type')) {
    res.setHeader('content-type', 'application/json; charset=utf-8');
  }
  res.setHeader('content-length', Buffer.byteLength(text));
  res.end(text);
}

function explicitPath(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? new URL(rawUrl) : new URL(rawUrl, 'http://localhost');
    const value = parsed.searchParams.get('path');
    return value?.startsWith('/') ? value : null;
  } catch {
    return null;
  }
}

function extractPath(rawUrl: string): string | null {
  if (rawUrl.includes('..') || rawUrl.includes('\\')) return null;
  try {
    const parsed = rawUrl.startsWith('http://') || rawUrl.startsWith('https://') ? new URL(rawUrl) : new URL(rawUrl, 'http://localhost');
    let path = parsed.pathname;
    const marker = '/api/supabase';
    const index = path.indexOf(marker);
    if (index !== -1) path = path.slice(index + marker.length);
    if (!path.startsWith('/')) path = `/${path}`;
    return `${path}${parsed.search}`;
  } catch {
    return null;
  }
}

function allowedPath(pathAndQueryValue: string): boolean {
  const pathname = pathAndQueryValue.split('?')[0] ?? '';
  if (pathname.includes('\\') || pathname.split('/').includes('..')) return false;
  return ALLOWED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function headerValue(source: HeaderSource, name: string): string | null {
  if (source instanceof Headers) return source.get(name);
  const value = source[name];
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.join(', ');
  return null;
}

function encodeBody(method: string, body: unknown): string | Uint8Array | undefined {
  if (method === 'GET' || method === 'HEAD' || body === undefined || body === null || body === '') return undefined;
  if (typeof body === 'string') return body;
  if (Buffer.isBuffer(body)) return new Uint8Array(body);
  if (body instanceof Uint8Array) return body;
  return JSON.stringify(body);
}

function jsonResult(status: number, payload: { message: string }): ProxyResult {
  return {
    status,
    headers: [['content-type', 'application/json; charset=utf-8']],
    body: Buffer.from(JSON.stringify(payload)),
  };
}
