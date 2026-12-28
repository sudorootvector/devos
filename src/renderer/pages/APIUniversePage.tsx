import React, { useEffect, useState } from 'react';
import { Globe, RefreshCw, Send, ExternalLink, BookmarkPlus, Trash2, ShieldCheck } from 'lucide-react';
import { APICollectionItem, APIEndpoint, APIEntry, APIRequestResult } from '@shared/types';
import { useApp } from '../store/useAppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function APIUniversePage() {
  const { settings, activeProject, toast } = useApp();
  const [catalog, setCatalog] = useState<APIEntry[]>([]);
  const [collections, setCollections] = useState<APICollectionItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<APIEntry | null>(null);
  const [endpoints, setEndpoints] = useState<APIEndpoint[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Playground state
  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/posts/1');
  const [headersJson, setHeadersJson] = useState('{\n  "Accept": "application/json"\n}');
  const [body, setBody] = useState('');
  const [result, setResult] = useState<APIRequestResult | null>(null);
  const [sending, setSending] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const [apiToken, setApiToken] = useState('');

  const load = async () => {
    const [cat, cols] = await Promise.all([
      window.devos.api.listCatalog() as Promise<APIEntry[]>,
      window.devos.api.listCollections() as Promise<APICollectionItem[]>,
    ]);
    setCatalog(cat);
    setCollections(cols);
  };

  useEffect(() => {
    load();
  }, []);

  const categories = ['All', ...Array.from(new Set(catalog.map((c) => c.category)))];
  const filtered = catalog.filter((api) => {
    const matchCat = category === 'All' || api.category === category;
    const q = search.trim().toLowerCase();
    const matchQ = !q || api.title.toLowerCase().includes(q) || api.provider.toLowerCase().includes(q) || api.description.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const selectApi = async (api: APIEntry) => {
    setSelected(api);
    setEndpoints(api.endpoints || []);
    if (api.endpoints?.[0]) {
      setMethod(api.endpoints[0].method);
      setUrl(`${api.baseUrl.replace(/\/$/, '')}${api.endpoints[0].path}`);
    } else {
      setUrl(api.baseUrl);
    }
    if (!api.endpoints?.length && api.specUrl && api.specUrl.endsWith('.json')) {
      try {
        const parsed = (await window.devos.api.parseSpec(api.specUrl)) as { endpoints: APIEndpoint[] };
        setEndpoints(parsed.endpoints);
      } catch {
        // non-fatal offline fallback
      }
    }
  };

  const executeRequest = async () => {
    setConfirmSend(false);
    let parsedHeaders: Record<string, string> = {};
    try {
      parsedHeaders = JSON.parse(headersJson || '{}');
    } catch {
      toast('Headers must be valid JSON', 'error');
      return;
    }
    setSending(true);
    try {
      const res = (await window.devos.api.sendRequest({
        method,
        url,
        headers: parsedHeaders,
        body,
        authSecretKey: selected ? `api:${selected.id}` : undefined,
        authType: selected?.authType === 'bearer' ? 'bearer' : selected?.authType === 'apiKey' ? 'apiKey' : 'none',
      })) as APIRequestResult;
      setResult(res);
      toast(res.error ? `Blocked/Failed: ${res.error}` : `HTTP ${res.status} (${res.durationMs}ms)`, res.ok ? 'success' : 'warning');
    } finally {
      setSending(false);
    }
  };

  const handleSaveToCollection = async () => {
    await window.devos.api.saveCollectionItem({
      collectionName: selected?.title || 'Saved Requests',
      projectId: activeProject?.id || null,
      name: `${method} ${new URL(url).pathname}`,
      method,
      url,
      headers: {},
      body,
      authType: 'none',
    });
    toast('Saved request to collection', 'success');
    load();
  };

  const codeSnippet = `fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},\n  headers: ${headersJson.replace(/\n/g, '\n  ')}\n}).then(r => r.json()).then(console.log);`;

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">API Universe</h1>
          <p className="page-subtitle">Discover public OpenAPI specs, inspect endpoints, and test safely with SSRF protection.</p>
        </div>
        <div className="row">
          <span className="badge badge-success"><ShieldCheck size={12} /> SSRF Protected</span>
          <button
            type="button"
            className="btn"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true);
              const res = (await window.devos.api.refreshApisGuru()) as { message: string };
              toast(res.message, 'info');
              await load();
              setRefreshing(false);
            }}
          >
            <RefreshCw size={14} /> {refreshing ? 'Refreshing...' : 'Refresh from APIs.guru'}
          </button>
        </div>
      </div>

      <div className="row">
        <input className="input" style={{ maxWidth: 320 }} placeholder="Search APIs (GitHub, Weather, AI, Cloud)..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" style={{ width: 200 }} value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 14, alignItems: 'start' }}>
        <div className="card col" style={{ gap: 6, maxHeight: 620, overflowY: 'auto' }}>
          <strong style={{ fontSize: 12.5 }}>Catalogue ({filtered.length})</strong>
          {filtered.map((api) => (
            <button
              key={api.id}
              type="button"
              className={`nav-item ${selected?.id === api.id ? 'active' : ''}`}
              style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '8px 10px' }}
              onClick={() => selectApi(api)}
            >
              <div className="row-between" style={{ width: '100%' }}>
                <strong className="truncate">{api.title}</strong>
                <span className={`badge ${api.authType === 'none' ? 'badge-success' : 'badge-warning'}`}>{api.authType}</span>
              </div>
              <span className="muted truncate" style={{ fontSize: 11.5 }}>{api.provider} · {api.source}</span>
            </button>
          ))}
        </div>

        <div className="col" style={{ gap: 14 }}>
          {selected && (
            <div className="card col" style={{ gap: 10 }}>
              <div className="row-between">
                <div>
                  <h2 style={{ margin: 0, fontSize: 17 }}>{selected.title}</h2>
                  <div className="muted" style={{ fontSize: 12 }}>{selected.provider} · v{selected.version} · OpenAPI {selected.openApiVersion} · {selected.license}</div>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => window.devos.app.openExternal(selected.docsUrl)}><ExternalLink size={12} /> Docs</button>
              </div>
              <div className="secondary">{selected.description}</div>
              <div className="row-wrap" style={{ fontSize: 12 }}>
                <span className="badge badge-neutral">Pricing: {selected.pricingNote}</span>
                <span className="badge badge-neutral">Limits: {selected.rateLimitNote}</span>
              </div>
              <div className="muted" style={{ fontSize: 12 }}>{selected.operationalNote}</div>

              {selected.authType !== 'none' && (
                <div className="row">
                  <input className="input" type="password" placeholder="Store API key / token securely in Windows DPAPI vault..." value={apiToken} onChange={(e) => setApiToken(e.target.value)} />
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={async () => {
                      if (!apiToken.trim()) return;
                      await window.devos.api.saveCredential(selected.id, apiToken.trim());
                      setApiToken('');
                      toast('Credential encrypted & saved', 'success');
                    }}
                  >
                    Save Key
                  </button>
                </div>
              )}

              {endpoints.length > 0 && (
                <div className="col" style={{ gap: 4 }}>
                  <div className="label">Endpoints ({endpoints.length})</div>
                  {endpoints.slice(0, 10).map((ep, i) => (
                    <button
                      key={i}
                      type="button"
                      className="nav-item"
                      style={{ background: 'var(--bg-input)', justifyContent: 'space-between' }}
                      onClick={() => {
                        setMethod(ep.method);
                        setUrl(`${selected.baseUrl.replace(/\/$/, '')}${ep.path}`);
                      }}
                    >
                      <div className="row">
                        <span className="badge badge-accent mono">{ep.method}</span>
                        <span className="mono" style={{ fontSize: 12 }}>{ep.path}</span>
                      </div>
                      <span className="muted truncate" style={{ fontSize: 11.5 }}>{ep.summary}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="card col" style={{ gap: 10 }}>
            <div className="row-between">
              <strong>API Playground</strong>
              <button type="button" className="btn btn-sm" onClick={handleSaveToCollection}><BookmarkPlus size={13} /> Save Request</button>
            </div>
            <div className="row">
              <select className="select mono" style={{ width: 105 }} value={method} onChange={(e) => setMethod(e.target.value)}>
                {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => <option key={m}>{m}</option>)}
              </select>
              <input className="input mono" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
              <button
                type="button"
                className="btn btn-primary"
                disabled={sending}
                onClick={() => (settings.confirmApiRequests ? setConfirmSend(true) : executeRequest())}
              >
                <Send size={13} /> {sending ? 'Sending...' : 'Send'}
              </button>
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Headers (JSON)</label>
                <textarea className="textarea" rows={4} value={headersJson} onChange={(e) => setHeadersJson(e.target.value)} />
              </div>
              <div>
                <label className="label">Request Body (for POST/PUT/PATCH)</label>
                <textarea className="textarea" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder='{"hello":"world"}' />
              </div>
            </div>

            {result && (
              <div className="col" style={{ gap: 6 }}>
                <div className="row">
                  <span className={`badge ${result.ok ? 'badge-success' : 'badge-danger'}`}>
                    {result.status ? `HTTP ${result.status} ${result.statusText}` : 'Blocked / Error'}
                  </span>
                  <span className="muted" style={{ fontSize: 12 }}>{result.durationMs} ms · {result.sizeBytes} B</span>
                </div>
                <div className="code-box" style={{ maxHeight: 220 }}>{result.error || result.body || '(empty response)'}</div>
              </div>
            )}

            <div>
              <label className="label">Generated JavaScript Code</label>
              <div className="code-box" style={{ maxHeight: 130 }}>{codeSnippet}</div>
            </div>
          </div>

          {collections.length > 0 && (
            <div className="card col" style={{ gap: 6 }}>
              <strong>Saved Requests ({collections.length})</strong>
              {collections.map((c) => (
                <div key={c.id} className="row-between" style={{ padding: '6px 8px', background: 'var(--bg-input)', borderRadius: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => { setMethod(c.method); setUrl(c.url); setBody(c.body); }}
                  >
                    <span className="badge badge-accent mono">{c.method}</span>
                    <span className="mono">{c.url}</span>
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await window.devos.api.deleteCollectionItem(c.id); load(); }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmSend}
        title="Send External API Request?"
        message={`Send ${method} request to ${url}? DevOS enforces SSRF protection, timeouts, and response-size limits.`}
        confirmLabel="Send Request"
        onCancel={() => setConfirmSend(false)}
        onConfirm={executeRequest}
      />
    </div>
  );
}
