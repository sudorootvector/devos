import React, { useEffect, useRef, useState } from 'react';
import { Command, ArrowRight } from 'lucide-react';
import { SearchResult } from '@shared/types';
import { useApp } from '../store/useAppStore';

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, setSection, setActiveProjectId } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    setQuery('');
    setSelectedIdx(0);
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [commandPaletteOpen]);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    let cancelled = false;
    (async () => {
      const res = (await window.devos.search.global(query)) as SearchResult[];
      if (!cancelled) {
        setResults(res);
        setSelectedIdx(0);
      }
    })();
    return () => { cancelled = true; };
  }, [commandPaletteOpen, query]);

  if (!commandPaletteOpen) return null;

  const choose = (item: SearchResult) => {
    if (item.category === 'project' && item.targetId) setActiveProjectId(item.targetId);
    setSection(item.targetSection);
    setCommandPaletteOpen(false);
  };

  return (
    <div className="modal-backdrop" onClick={() => setCommandPaletteOpen(false)}>
      <div className="modal" style={{ maxWidth: 540, alignSelf: 'flex-start', marginTop: 80 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ padding: '10px 14px' }}>
          <div className="row" style={{ flex: 1 }}>
            <Command size={15} className="muted" />
            <input
              ref={inputRef}
              className="input"
              style={{ border: 'none', background: 'transparent', padding: '4px 6px' }}
              placeholder="Type a command, module, project, or setting..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSelectedIdx((i) => Math.min(i + 1, results.length - 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSelectedIdx((i) => Math.max(i - 1, 0));
                } else if (e.key === 'Enter' && results[selectedIdx]) {
                  choose(results[selectedIdx]);
                }
              }}
            />
          </div>
          <span className="kbd">ESC</span>
        </div>
        <div className="modal-body" style={{ padding: 8, gap: 2, maxHeight: 380 }}>
          {results.length === 0 ? (
            <div className="muted" style={{ padding: 18, textAlign: 'center' }}>No matching commands found.</div>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.category}-${item.id}`}
                type="button"
                className="nav-item"
                style={{
                  background: idx === selectedIdx ? 'var(--accent-soft)' : undefined,
                  color: idx === selectedIdx ? 'var(--text)' : undefined,
                  justifyContent: 'space-between',
                }}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => choose(item)}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{item.title}</div>
                  <div className="muted truncate" style={{ fontSize: 11.5 }}>{item.subtitle}</div>
                </div>
                <div className="row">
                  <span className="badge badge-neutral">{item.category}</span>
                  <ArrowRight size={13} className="muted" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
