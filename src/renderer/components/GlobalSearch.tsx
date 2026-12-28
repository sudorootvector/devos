import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { SearchResult } from '@shared/types';
import { useApp } from '../store/useAppStore';

export function GlobalSearch() {
  const { searchOpen, setSearchOpen, setSection, setActiveProjectId } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!searchOpen) return;
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    let cancelled = false;
    (async () => {
      const res = (await window.devos.search.global(query)) as SearchResult[];
      if (!cancelled) setResults(res);
    })();
    return () => { cancelled = true; };
  }, [searchOpen, query]);

  if (!searchOpen) return null;

  return (
    <div className="modal-backdrop" onClick={() => setSearchOpen(false)}>
      <div className="modal" style={{ maxWidth: 620, alignSelf: 'flex-start', marginTop: 72 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ padding: '10px 14px' }}>
          <div className="row" style={{ flex: 1 }}>
            <Search size={16} className="muted" />
            <input
              ref={inputRef}
              className="input"
              style={{ border: 'none', background: 'transparent', padding: '4px 6px' }}
              placeholder="Search projects, AI sessions, APIs, snippets, databases, docs..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <span className="kbd">ESC</span>
        </div>
        <div className="modal-body" style={{ padding: 10, gap: 4, maxHeight: 420 }}>
          {results.length === 0 ? (
            <div className="muted" style={{ padding: 22, textAlign: 'center' }}>No results found for "{query}".</div>
          ) : (
            results.map((r) => (
              <button
                key={`${r.category}-${r.id}`}
                type="button"
                className="nav-item"
                style={{ justifyContent: 'space-between' }}
                onClick={() => {
                  if (r.category === 'project' && r.targetId) setActiveProjectId(r.targetId);
                  setSection(r.targetSection);
                  setSearchOpen(false);
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{r.title}</div>
                  <div className="muted truncate" style={{ fontSize: 11.5 }}>{r.subtitle}</div>
                </div>
                <span className="badge badge-neutral">{r.category}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
