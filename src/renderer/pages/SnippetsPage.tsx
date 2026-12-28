import React, { useEffect, useState } from 'react';
import { Plus, Copy, Trash2, Download, Upload } from 'lucide-react';
import { SnippetItem } from '@shared/types';
import { useApp } from '../store/useAppStore';

export function SnippetsPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<SnippetItem[]>([]);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [showNew, setShowNew] = useState(false);

  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<SnippetItem['kind']>('code');
  const [language, setLanguage] = useState('typescript');
  const [collection, setCollection] = useState('General');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');

  const load = async () => {
    const list = (await window.devos.snippets.list()) as SnippetItem[];
    setItems(list);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = items.filter((s) => {
    const matchKind = kindFilter === 'all' || s.kind === kindFilter;
    const q = search.trim().toLowerCase();
    const matchQ = !q || s.title.toLowerCase().includes(q) || s.content.toLowerCase().includes(q) || s.collection.toLowerCase().includes(q);
    return matchKind && matchQ;
  });

  const handleExport = async () => {
    const raw = (await window.devos.snippets.export()) as string;
    const blob = new Blob([raw], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'devos-snippets.json';
    a.click();
    toast('Exported snippets JSON', 'success');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = (await window.devos.snippets.import(text)) as number;
      toast(`Imported ${count} snippet(s)`, 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Import failed', 'error');
    }
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Snippets & Templates</h1>
          <p className="page-subtitle">Reusable code snippets, terminal commands, SQL queries, and config templates.</p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={handleExport}><Download size={14} /> Export</button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Import
            <input type="file" accept=".json" style={{ display: 'none' }} onChange={handleImport} />
          </label>
          <button type="button" className="btn btn-primary" onClick={() => setShowNew(true)}><Plus size={14} /> New Snippet</button>
        </div>
      </div>

      <div className="row">
        <input className="input" style={{ maxWidth: 320 }} placeholder="Search snippets..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" style={{ width: 170 }} value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
          <option value="all">All Types</option>
          <option value="code">Code</option>
          <option value="command">Command</option>
          <option value="sql">SQL</option>
          <option value="config">Config</option>
          <option value="template">Template</option>
        </select>
      </div>

      <div className="grid-2">
        {filtered.map((s) => (
          <div key={s.id} className="card col" style={{ gap: 8 }}>
            <div className="row-between">
              <strong>{s.title}</strong>
              <div className="row">
                <span className="badge badge-accent">{s.kind}</span>
                <span className="badge badge-neutral">{s.collection}</span>
              </div>
            </div>
            {s.description && <div className="secondary" style={{ fontSize: 12.5 }}>{s.description}</div>}
            <div className="code-box" style={{ maxHeight: 150 }}>{s.content}</div>
            <div className="row">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  navigator.clipboard.writeText(s.content);
                  toast('Copied to clipboard', 'success');
                }}
              >
                <Copy size={12} /> Copy
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await window.devos.snippets.delete(s.id); load(); }}>
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><strong>Create Reusable Snippet</strong></div>
            <div className="modal-body">
              <div><label className="label">Title</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
              <div className="grid-3">
                <div>
                  <label className="label">Type</label>
                  <select className="select" value={kind} onChange={(e) => setKind(e.target.value as SnippetItem['kind'])}>
                    <option value="code">Code</option>
                    <option value="command">Command</option>
                    <option value="sql">SQL</option>
                    <option value="config">Config</option>
                    <option value="template">Template</option>
                  </select>
                </div>
                <div><label className="label">Language</label><input className="input" value={language} onChange={(e) => setLanguage(e.target.value)} /></div>
                <div><label className="label">Collection</label><input className="input" value={collection} onChange={(e) => setCollection(e.target.value)} /></div>
              </div>
              <div><label className="label">Description</label><input className="input" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
              <div><label className="label">Content</label><textarea className="textarea" rows={6} value={content} onChange={(e) => setContent(e.target.value)} /></div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setShowNew(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  if (!title.trim() || !content.trim()) return;
                  await window.devos.snippets.save({ title, kind, language, collection, description, content, tags: [] });
                  setShowNew(false);
                  setTitle('');
                  setDescription('');
                  setContent('');
                  load();
                  toast('Saved snippet', 'success');
                }}
              >
                Save Snippet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
