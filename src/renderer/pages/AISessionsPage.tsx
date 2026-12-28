import React, { useEffect, useState } from 'react';
import { Sparkles, Plus, Send, Trash2, Check, X } from 'lucide-react';
import { AIMessage, AISession } from '@shared/types';
import { useApp } from '../store/useAppStore';

const QUICK_PROMPTS = [
  'Summarize this project and explain how to run it',
  'Suggest unit tests for the main features',
  'Help me debug errors in this project',
  'List useful refactoring improvements',
];

export function AISessionsPage() {
  const { activeProject, toast, setSection } = useApp();
  const [status, setStatus] = useState<{ installed: boolean; path: string | null; version: string | null } | null>(null);
  const [sessions, setSessions] = useState<AISession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);

  const refresh = async () => {
    const [st, list] = await Promise.all([
      window.devos.ai.opencodeStatus() as Promise<{ installed: boolean; path: string | null; version: string | null }>,
      window.devos.ai.listSessions() as Promise<AISession[]>,
    ]);
    setStatus(st);
    setSessions(list);
    setActiveId((curr) => (curr && list.some((s) => s.id === curr) ? curr : list[0]?.id ?? null));
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    (async () => {
      const msgs = (await window.devos.ai.getMessages(activeId)) as AIMessage[];
      setMessages(msgs);
    })();
  }, [activeId]);

  const handleNewSession = async () => {
    const created = (await window.devos.ai.createSession({
      projectId: activeProject?.id || null,
      title: activeProject ? `${activeProject.name} Assistant` : 'General AI Session',
    })) as AISession;
    await refresh();
    setActiveId(created.id);
    toast('Created AI session', 'success');
  };

  const handleSend = async (text?: string) => {
    const content = (text ?? prompt).trim();
    if (!content) return;
    let targetId = activeId;
    if (!targetId) {
      const created = (await window.devos.ai.createSession({
        projectId: activeProject?.id || null,
        title: content.slice(0, 42),
      })) as AISession;
      targetId = created.id;
      setActiveId(created.id);
    }
    setSending(true);
    setPrompt('');
    try {
      const res = (await window.devos.ai.sendMessage(targetId, content)) as { userMessage: AIMessage; assistantMessage: AIMessage };
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Sessions — OpenCode</h1>
          <p className="page-subtitle">Project-aware AI coding assistance with permission-gated file changes.</p>
        </div>
        <div className="row">
          <span className={`badge ${status?.installed ? 'badge-success' : 'badge-warning'}`}>
            {status?.installed ? `OpenCode: ${status.version || 'Installed'}` : 'OpenCode CLI not installed'}
          </span>
          {!status?.installed && (
            <button type="button" className="btn btn-sm" onClick={() => setSection('integrations')}>Setup Guide</button>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={handleNewSession}><Plus size={13} /> New Session</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '250px 1fr', gap: 14, minHeight: 500 }}>
        <div className="card col" style={{ gap: 6 }}>
          <strong style={{ fontSize: 12.5 }}>Sessions ({sessions.length})</strong>
          {sessions.length === 0 ? (
            <div className="muted" style={{ fontSize: 12 }}>Click "New Session" or type a question below to begin.</div>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="row-between" style={{ background: s.id === activeId ? 'var(--accent-soft)' : 'transparent', borderRadius: 8, paddingRight: 4 }}>
                <button type="button" className={`nav-item ${s.id === activeId ? 'active' : ''}`} style={{ flex: 1, background: 'transparent' }} onClick={() => setActiveId(s.id)}>
                  <Sparkles size={13} />
                  <span className="truncate">{s.title}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ padding: 4 }}
                  onClick={async () => {
                    await window.devos.ai.deleteSession(s.id);
                    refresh();
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="card col" style={{ gap: 12, justifyContent: 'space-between' }}>
          <div style={{ flex: 1, overflowY: 'auto', maxHeight: 420, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.length === 0 ? (
              <div className="empty-state" style={{ padding: 30 }}>
                <Sparkles size={26} color="var(--accent)" />
                <strong>Ask OpenCode about your project</strong>
                <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 8 }}>
                  {QUICK_PROMPTS.map((qp) => (
                    <button key={qp} type="button" className="btn btn-sm" onClick={() => handleSend(qp)}>{qp}</button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                    maxWidth: '86%',
                    padding: '10px 14px',
                    borderRadius: 10,
                    background: m.role === 'user' ? 'var(--accent-soft)' : 'var(--bg-input)',
                    border: '1px solid var(--border)',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  <div className="muted" style={{ fontSize: 10.5, marginBottom: 4, fontWeight: 600 }}>
                    {m.role === 'user' ? 'YOU' : 'OPENCODE ASSISTANT'}
                  </div>
                  <div style={{ fontSize: 13 }}>{m.content}</div>
                  {m.proposedChanges?.map((chg) => (
                    <div key={chg.id} className="card" style={{ marginTop: 8, padding: 10, background: 'var(--bg-card)' }}>
                      <div className="row-between">
                        <span className="mono" style={{ fontSize: 12 }}>{chg.relativePath}</span>
                        <span className={`badge ${chg.status === 'accepted' ? 'badge-success' : chg.status === 'rejected' ? 'badge-danger' : 'badge-warning'}`}>{chg.status}</span>
                      </div>
                      {chg.status === 'pending' && (
                        <div className="row" style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              await window.devos.ai.applyChange(m.id, chg.id, 'accepted');
                              const updated = (await window.devos.ai.getMessages(activeId!)) as AIMessage[];
                              setMessages(updated);
                              toast(`Accepted ${chg.relativePath}`, 'success');
                            }}
                          >
                            <Check size={12} /> Accept
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={async () => {
                              await window.devos.ai.applyChange(m.id, chg.id, 'rejected');
                              const updated = (await window.devos.ai.getMessages(activeId!)) as AIMessage[];
                              setMessages(updated);
                            }}
                          >
                            <X size={12} /> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>

          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              className="input"
              placeholder={activeProject ? `Ask about "${activeProject.name}"...` : 'Ask OpenCode a coding question...'}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={sending || !prompt.trim()}>
              <Send size={14} /> {sending ? 'Thinking...' : 'Send'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
