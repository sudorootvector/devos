import React, { useState } from 'react';
import { GraduationCap, CheckCircle2, Circle } from 'lucide-react';
import { GLOSSARY_TERMS, LEARNING_LESSONS } from '@shared/constants';
import { useApp } from '../store/useAppStore';

export function LearningPage() {
  const { settings, updateSettings, toast } = useApp();
  const [selectedId, setSelectedId] = useState(LEARNING_LESSONS[0].id);
  const [glossaryQ, setGlossaryQ] = useState('');

  const lesson = LEARNING_LESSONS.find((l) => l.id === selectedId) || LEARNING_LESSONS[0];
  const doneSet = new Set(settings.learningProgress);

  const toggleDone = async (id: string) => {
    const next = new Set(doneSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    await updateSettings({ learningProgress: Array.from(next) });
    toast(next.has(id) ? 'Lesson marked complete!' : 'Marked incomplete', 'success');
  };

  const pct = Math.round((doneSet.size / LEARNING_LESSONS.length) * 100);
  const terms = GLOSSARY_TERMS.filter((t) => {
    const q = glossaryQ.toLowerCase();
    return !q || t.term.toLowerCase().includes(q) || t.meaning.toLowerCase().includes(q);
  });

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Learning Centre</h1>
          <p className="page-subtitle">Short, practical lessons and a plain-English glossary to support your real projects.</p>
        </div>
        <span className="badge badge-accent">{doneSet.size} / {LEARNING_LESSONS.length} Completed ({pct}%)</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '290px 1fr', gap: 14, alignItems: 'start' }}>
        <div className="card col" style={{ gap: 6 }}>
          {LEARNING_LESSONS.map((l) => {
            const done = doneSet.has(l.id);
            return (
              <button
                key={l.id}
                type="button"
                className={`nav-item ${l.id === lesson.id ? 'active' : ''}`}
                style={{ justifyContent: 'space-between' }}
                onClick={() => setSelectedId(l.id)}
              >
                <div className="row" style={{ minWidth: 0 }}>
                  {done ? <CheckCircle2 size={14} color="var(--success)" /> : <Circle size={14} className="muted" />}
                  <span className="truncate">{l.title}</span>
                </div>
                <span className="muted" style={{ fontSize: 11 }}>{l.duration}</span>
              </button>
            );
          })}
        </div>

        <div className="card col" style={{ gap: 12 }}>
          <div className="row-between">
            <div className="row">
              <GraduationCap size={18} color="var(--accent)" />
              <h2 style={{ margin: 0, fontSize: 18 }}>{lesson.title}</h2>
            </div>
            <button type="button" className={`btn btn-sm ${doneSet.has(lesson.id) ? '' : 'btn-primary'}`} onClick={() => toggleDone(lesson.id)}>
              {doneSet.has(lesson.id) ? 'Completed' : 'Mark Complete'}
            </button>
          </div>
          <div className="secondary">{lesson.summary}</div>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {lesson.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          <div style={{ padding: 12, background: 'var(--accent-soft)', borderRadius: 8, fontSize: 12.5 }}>
            <strong>Tip:</strong> {lesson.tip}
          </div>
        </div>
      </div>

      <div className="card col" style={{ gap: 10 }}>
        <div className="row-between">
          <strong>Developer Glossary</strong>
          <input className="input" style={{ maxWidth: 260 }} placeholder="Filter terms..." value={glossaryQ} onChange={(e) => setGlossaryQ(e.target.value)} />
        </div>
        <div className="grid-2">
          {terms.map((t) => (
            <div key={t.term} style={{ padding: 10, background: 'var(--bg-input)', borderRadius: 8 }}>
              <div style={{ fontWeight: 600 }}>{t.term}</div>
              <div className="secondary" style={{ fontSize: 12.5 }}>{t.meaning}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
