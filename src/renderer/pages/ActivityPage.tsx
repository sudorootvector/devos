import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { ActivityEvent } from '@shared/types';
import { useApp } from '../store/useAppStore';

export function ActivityPage() {
  const { toast } = useApp();
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const load = async () => {
    const list = (await window.devos.activity.list(150)) as ActivityEvent[];
    setEvents(list);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = events.filter((e) => {
    const matchCat = filter === 'all' || e.category === filter;
    const q = search.trim().toLowerCase();
    const matchQ = !q || e.title.toLowerCase().includes(q) || e.message.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Activity & Notifications</h1>
          <p className="page-subtitle">Unified timeline of project changes, builds, tests, AI tasks, and integrations.</p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={async () => { await window.devos.activity.markRead(); load(); toast('Marked all as read', 'info'); }}>
            <CheckCheck size={14} /> Mark All Read
          </button>
          <button type="button" className="btn btn-danger" onClick={async () => { await window.devos.activity.clear(); load(); toast('Cleared activity log', 'info'); }}>
            <Trash2 size={14} /> Clear
          </button>
        </div>
      </div>

      <div className="row">
        <input className="input" style={{ maxWidth: 300 }} placeholder="Search activity..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" style={{ width: 170 }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All Categories</option>
          {['project', 'ai', 'build', 'test', 'integration', 'automation', 'deployment', 'system'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="card col" style={{ gap: 8 }}>
        {filtered.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>
            <Bell size={20} />
            <div>No matching activity events.</div>
          </div>
        ) : (
          filtered.map((ev) => (
            <div key={ev.id} className="row-between" style={{ padding: '8px 10px', background: 'var(--bg-input)', borderRadius: 8 }}>
              <div style={{ minWidth: 0 }}>
                <div className="row">
                  <span className={`badge ${ev.level === 'error' ? 'badge-danger' : ev.level === 'success' ? 'badge-success' : ev.level === 'warning' ? 'badge-warning' : 'badge-neutral'}`}>{ev.category}</span>
                  <strong style={{ fontWeight: ev.read ? 500 : 700 }}>{ev.title}</strong>
                </div>
                <div className="muted truncate" style={{ fontSize: 12, marginTop: 2 }}>{ev.message}</div>
              </div>
              <span className="muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>{new Date(ev.createdAt).toLocaleString()}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
