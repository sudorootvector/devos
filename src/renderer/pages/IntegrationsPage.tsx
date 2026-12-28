import React, { useEffect, useState } from 'react';
import { RefreshCw, ExternalLink, Plug, Unplug, CheckCircle2, AlertCircle } from 'lucide-react';
import { IntegrationInfo } from '@shared/types';
import { useApp } from '../store/useAppStore';

const CATEGORY_LABELS: Record<IntegrationInfo['category'], string> = {
  'dev-tools': 'Development Tools',
  terminals: 'Terminal Ecosystem',
  javascript: 'JavaScript Ecosystem',
  python: 'Python Ecosystem',
  databases: 'Database Tools',
  other: 'Other Integrations',
};

export function IntegrationsPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<IntegrationInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<'all' | IntegrationInfo['category']>('all');
  const [selected, setSelected] = useState<IntegrationInfo | null>(null);

  const detect = async () => {
    setLoading(true);
    try {
      const list = (await window.devos.integrations.detectAll()) as IntegrationInfo[];
      setItems(list);
      setSelected((curr) => (curr ? list.find((i) => i.id === curr.id) || null : null));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Detection failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    detect();
  }, []);

  const visible = filterCat === 'all' ? items : items.filter((i) => i.category === filterCat);

  const toggle = async (item: IntegrationInfo) => {
    try {
      const updated = (await window.devos.integrations.setConnected(item.id, !item.connected)) as IntegrationInfo | null;
      if (updated) {
        setItems((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
        setSelected(updated);
        toast(`${updated.connected ? 'Connected' : 'Disconnected'} ${updated.name}`, updated.connected ? 'success' : 'info');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'warning');
    }
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Integrations Hub</h1>
          <p className="page-subtitle">Real local detection for editors, AI agents, terminals, runtimes, and databases.</p>
        </div>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={detect}>
          <RefreshCw size={14} /> {loading ? 'Checking...' : 'Re-check Health'}
        </button>
      </div>

      <div className="tabs">
        <button type="button" className={`tab ${filterCat === 'all' ? 'active' : ''}`} onClick={() => setFilterCat('all')}>All ({items.length})</button>
        {(Object.keys(CATEGORY_LABELS) as IntegrationInfo['category'][]).map((cat) => (
          <button key={cat} type="button" className={`tab ${filterCat === cat ? 'active' : ''}`} onClick={() => setFilterCat(cat)}>
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      <div className="grid-3">
        {visible.map((item) => (
          <div
            key={item.id}
            className="card col"
            style={{
              gap: 10,
              cursor: 'pointer',
              borderColor: selected?.id === item.id ? 'var(--accent)' : 'var(--border)',
            }}
            onClick={() => setSelected(item)}
          >
            <div className="row-between">
              <strong style={{ fontSize: 14 }}>{item.name}</strong>
              <span
                className={`badge ${
                  item.status === 'connected'
                    ? 'badge-success'
                    : item.status === 'installed'
                    ? 'badge-accent'
                    : 'badge-neutral'
                }`}
              >
                {item.status === 'connected' && <CheckCircle2 size={11} />}
                {item.status === 'unavailable' && <AlertCircle size={11} />}
                {item.status}
              </span>
            </div>
            <div className="secondary" style={{ fontSize: 12.5 }}>{item.description}</div>
            <div className="muted mono truncate" style={{ fontSize: 11.5 }}>
              {item.version || (item.status === 'unavailable' ? 'Not detected on this PC' : 'Detected')}
            </div>
            <div className="row" style={{ marginTop: 'auto' }}>
              <button
                type="button"
                className={`btn btn-sm ${item.connected ? 'btn-danger' : 'btn-primary'}`}
                disabled={item.status === 'unavailable'}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(item);
                }}
              >
                {item.connected ? <><Unplug size={12} /> Disconnect</> : <><Plug size={12} /> Connect</>}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={(e) => {
                  e.stopPropagation();
                  window.devos.app.openExternal(item.docsUrl);
                }}
              >
                <ExternalLink size={12} /> Docs
              </button>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div className="card col">
          <div className="row-between">
            <h2 className="card-title">{selected.name} — Setup & Details</h2>
            <span className="muted" style={{ fontSize: 11.5 }}>Last checked: {new Date(selected.lastCheckedAt).toLocaleTimeString()}</span>
          </div>
          {selected.executablePath && (
            <div className="mono muted" style={{ fontSize: 12 }}>Executable: {selected.executablePath}</div>
          )}
          <div className="secondary" style={{ fontSize: 12.5 }}>{selected.configHint}</div>
          <div>
            <div className="label">Setup Steps</div>
            <ol style={{ margin: '4px 0 0', paddingLeft: 20, color: 'var(--text-secondary)' }}>
              {selected.setupSteps.map((st, idx) => <li key={idx}>{st}</li>)}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
