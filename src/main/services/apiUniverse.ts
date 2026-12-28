import dns from 'dns/promises';
import net from 'net';
import { APICollectionItem, APIEndpoint, APIEntry, APIRequestResult } from '../../shared/types';
import { BUILTIN_API_CATALOG } from '../../shared/constants';
import { execute, queryAll, queryOne } from '../store/database';
import { getSettings } from './settings';
import { getSecret, setSecret } from '../store/secrets';
import { logActivity } from './activity';
import { nowIso, uid } from './utils';

const PRIVATE_IPV4_RANGES = [
  /^10\./,
  /^127\./,
  /^0\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

function isPrivateIp(ip: string): boolean {
  if (ip === '::1' || ip === '::' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80')) {
    return true;
  }
  return PRIVATE_IPV4_RANGES.some((re) => re.test(ip));
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP and HTTPS protocols are permitted.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Blocked by SSRF protection: local/internal hostnames are not allowed in API Universe.');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Blocked by SSRF protection: private/loopback IP addresses are not allowed.');
    }
    return parsed;
  }
  try {
    const resolved = await dns.lookup(host, { all: true });
    for (const addr of resolved) {
      if (isPrivateIp(addr.address)) {
        throw new Error('Blocked by SSRF protection: hostname resolved to a private/internal IP address.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('SSRF')) throw err;
    throw new Error(`Could not resolve hostname "${host}". Check your internet connection.`);
  }
  return parsed;
}

export function listAPICatalog(): APIEntry[] {
  const row = queryOne<{ payload_json: string }>('SELECT payload_json FROM api_catalog_cache WHERE id = ?', ['apis_guru']);
  let cached: APIEntry[] = [];
  if (row) {
    try { cached = JSON.parse(row.payload_json) as APIEntry[]; } catch { cached = []; }
  }
  const merged = new Map<string, APIEntry>();
  for (const item of BUILTIN_API_CATALOG) merged.set(item.id, item);
  for (const item of cached) {
    if (!merged.has(item.id)) merged.set(item.id, item);
  }
  return Array.from(merged.values());
}

export async function refreshCatalogFromApisGuru(): Promise<{ added: number; total: number; message: string }> {
  const url = 'https://api.apis.guru/v2/list.json';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`APIs.guru returned HTTP ${res.status}`);
    const data = (await res.json()) as Record<string, {
      preferred: string;
      versions: Record<string, {
        swaggerUrl: string;
        info: {
          title?: string;
          description?: string;
          version?: string;
          'x-apisguru-categories'?: string[];
          license?: { name?: string };
        };
        openapiVer?: string;
      }>;
    }>;

    const entries: APIEntry[] = [];
    const keys = Object.keys(data).slice(0, 120);
    for (const providerKey of keys) {
      const item = data[providerKey];
      const ver = item?.versions?.[item.preferred];
      if (!ver?.info) continue;
      const category = ver.info['x-apisguru-categories']?.[0] || 'General';
      entries.push({
        id: `apisguru:${providerKey}`,
        title: ver.info.title || providerKey,
        provider: providerKey,
        category,
        description: (ver.info.description || '').replace(/<[^>]*>/g, '').slice(0, 260),
        version: ver.info.version || item.preferred,
        openApiVersion: ver.openapiVer || '3.0',
        baseUrl: `https://${providerKey.split(':')[0]}`,
        specUrl: ver.swaggerUrl || '',
        docsUrl: ver.swaggerUrl || 'https://apis.guru/',
        authType: 'unknown',
        pricingNote: 'Check provider documentation for pricing.',
        rateLimitNote: 'Check provider documentation for rate limits.',
        license: ver.info.license?.name || 'See provider terms',
        source: 'APIs.guru',
        operationalNote: 'Catalogue entry fetched from APIs.guru; not automatically authenticated.',
      });
    }

    execute(
      `INSERT INTO api_catalog_cache (id, payload_json, updated_at)
       VALUES ('apis_guru', ?, ?)
       ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`,
      [JSON.stringify(entries), nowIso()]
    );
    logActivity('integration', 'success', 'Refreshed APIs.guru catalogue', `Cached ${entries.length} OpenAPI entries.`, null);
    return { added: entries.length, total: listAPICatalog().length, message: `Loaded ${entries.length} entries from APIs.guru.` };
  } catch (err) {
    return {
      added: 0,
      total: listAPICatalog().length,
      message: `Could not reach APIs.guru (${err instanceof Error ? err.message : String(err)}). Showing built-in curated catalogue.`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function parseOpenApiSpecFromUrl(specUrl: string): Promise<{ title: string; version: string; baseUrl: string; endpoints: APIEndpoint[] }> {
  await assertSafePublicUrl(specUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(specUrl, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > 5 * 1024 * 1024) throw new Error('Specification exceeds 5 MB safe parsing limit.');
    const spec = JSON.parse(text) as {
      openapi?: string;
      swagger?: string;
      info?: { title?: string; version?: string };
      servers?: Array<{ url?: string }>;
      host?: string;
      basePath?: string;
      paths?: Record<string, Record<string, {
        summary?: string;
        description?: string;
        parameters?: Array<{ name: string; in: string; required?: boolean; description?: string; schema?: { type?: string }; type?: string }>;
        responses?: Record<string, { description?: string }>;
      }>>;
    };

    const baseUrl = spec.servers?.[0]?.url || (spec.host ? `https://${spec.host}${spec.basePath || ''}` : '');
    const endpoints: APIEndpoint[] = [];
    for (const [route, methods] of Object.entries(spec.paths || {})) {
      for (const [method, op] of Object.entries(methods || {})) {
        if (!['get', 'post', 'put', 'patch', 'delete', 'head'].includes(method.toLowerCase())) continue;
        endpoints.push({
          method: method.toUpperCase(),
          path: route,
          summary: op.summary || '',
          description: (op.description || '').replace(/<[^>]*>/g, '').slice(0, 240),
          parameters: (op.parameters || []).slice(0, 12).map((p) => ({
            name: p.name,
            in: p.in,
            required: !!p.required,
            description: (p.description || '').slice(0, 120),
            type: p.schema?.type || p.type || 'string',
          })),
          responses: Object.entries(op.responses || {}).slice(0, 6).map(([code, r]) => ({
            code,
            description: (r.description || '').slice(0, 120),
          })),
        });
        if (endpoints.length >= 100) break;
      }
      if (endpoints.length >= 100) break;
    }

    return {
      title: spec.info?.title || 'OpenAPI Specification',
      version: spec.info?.version || spec.openapi || spec.swagger || 'unknown',
      baseUrl,
      endpoints,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function executeSafeApiRequest(input: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
  authSecretKey?: string;
  authType?: 'none' | 'bearer' | 'apiKey';
  allowLocalTesting?: boolean;
}): Promise<APIRequestResult> {
  const settings = getSettings();
  const started = Date.now();
  try {
    if (!input.allowLocalTesting) {
      await assertSafePublicUrl(input.url);
    } else {
      const u = new URL(input.url);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Only HTTP/HTTPS allowed.');
    }

    const headers: Record<string, string> = { ...(input.headers || {}) };
    if (input.authSecretKey && input.authType && input.authType !== 'none') {
      const secret = getSecret(input.authSecretKey);
      if (secret) {
        if (input.authType === 'bearer') headers['Authorization'] = `Bearer ${secret}`;
        else headers['X-API-Key'] = secret;
      }
    }

    const method = input.method.toUpperCase();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), settings.apiTimeoutMs || 12000);

    try {
      const res = await fetch(input.url, {
        method,
        headers,
        body: ['GET', 'HEAD'].includes(method) ? undefined : input.body || undefined,
        signal: controller.signal,
        redirect: 'manual',
      });

      const resHeaders: Record<string, string> = {};
      res.headers.forEach((v, k) => { resHeaders[k] = v; });
      const rawBuffer = Buffer.from(await res.arrayBuffer());
      const maxBytes = settings.apiMaxResponseBytes || 2 * 1024 * 1024;
      const truncated = rawBuffer.length > maxBytes;
      const bodyText = rawBuffer.subarray(0, maxBytes).toString('utf8');

      return {
        ok: res.ok,
        status: res.status,
        statusText: res.statusText,
        durationMs: Date.now() - started,
        headers: resHeaders,
        body: bodyText,
        truncated,
        sizeBytes: rawBuffer.length,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      statusText: 'Request Blocked / Failed',
      durationMs: Date.now() - started,
      headers: {},
      body: '',
      truncated: false,
      sizeBytes: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function saveApiCredential(apiId: string, token: string): void {
  setSecret(`api:${apiId}`, token);
}

export function listApiCollections(): APICollectionItem[] {
  const rows = queryAll<{
    id: string; collection_name: string; project_id: string | null; name: string;
    method: string; url: string; headers_json: string; body: string; auth_type: string; created_at: string;
  }>('SELECT * FROM api_collections ORDER BY created_at DESC');
  return rows.map((r) => {
    let headers: Record<string, string> = {};
    try { headers = JSON.parse(r.headers_json || '{}'); } catch { headers = {}; }
    return {
      id: r.id,
      collectionName: r.collection_name,
      projectId: r.project_id,
      name: r.name,
      method: r.method,
      url: r.url,
      headers,
      body: r.body,
      authType: (r.auth_type as APICollectionItem['authType']) || 'none',
      createdAt: r.created_at,
    };
  });
}

export function saveApiCollectionItem(item: Omit<APICollectionItem, 'id' | 'createdAt'>): APICollectionItem {
  const saved: APICollectionItem = {
    ...item,
    id: uid('req'),
    createdAt: nowIso(),
  };
  execute(
    `INSERT INTO api_collections (id, collection_name, project_id, name, method, url, headers_json, body, auth_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      saved.id, saved.collectionName, saved.projectId, saved.name, saved.method,
      saved.url, JSON.stringify(saved.headers), saved.body, saved.authType, saved.createdAt,
    ]
  );
  return saved;
}

export function deleteApiCollectionItem(id: string): void {
  execute('DELETE FROM api_collections WHERE id = ?', [id]);
}
