import React, { useEffect, useState } from 'react';
import {
  FolderPlus,
  FolderOpen,
  Sparkles,
  Play,
  Terminal,
  Plug,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  CheckCircle2,
  Activity,
  GraduationCap,
} from 'lucide-react';
import { DashboardSummary, HomeWidgetConfig, RunningProcess } from '@shared/types';
import { useApp } from '../store/useAppStore';

export function HomePage() {
  const { setSection, settings, updateSettings, activeProject, setActiveProjectId, toast } = useApp();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [processes, setProcesses] = useState<RunningProcess[]>([]);
  const [customizing, setCustomizing] = useState(false);

  const load = async () => {
    try {
      const [s, p] = await Promise.all([
        window.devos.dashboard.getSummary() as Promise<DashboardSummary>,
        window.devos.studio.listProcesses() as Promise<RunningProcess[]>,
      ]);
      setSummary(s);
      setProcesses(p.filter((x) => x.status === 'running'));
    } catch {
      // keep UI resilient
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  const widgets = [...settings.homeWidgets].sort((a, b) => a.order - b.order);

  const saveWidgets = async (next: HomeWidgetConfig[]) => {
    const normalized = next.map((w, i) => ({ ...w, order: i }));
    await updateSettings({ homeWidgets: normalized });
  };

  const toggleWidget = (id: string) => {
    saveWidgets(widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    saveWidgets(copy);
  };

  const handleOpenTerminal = async () => {
    if (!activeProject) {
      toast('Select a project first.', 'warning');
      return;
    }
    const res = (await window.devos.studio.openTerminal(activeProject.path)) as { ok: boolean; message: string };
    toast(res.message, res.ok ? 'success' : 'warning');
  };

  const handleRunProject = async () => {
    if (!activeProject) {
      setSection('projects');
      return;
    }
    try {
      await window.devos.studio.startProcess({
        projectId: activeProject.id,
        label: activeProject.name,
        command: activeProject.runCommand || 'node server.js',
        cwd: activeProject.path,
        port: activeProject.devPort,
      });
      toast(`Started ${activeProject.name}`, 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to run', 'error');
    }
  };

  const renderWidget = (w: HomeWidgetConfig) => {
    if (!w.visible) return null;

    if (w.id === 'quick-actions') {
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title">Quick Actions</h2>
            <span className="muted" style={{ fontSize: 12 }}>One-click workflows</span>
          </div>
          <div className="row-wrap">
            <button type="button" className="btn btn-primary" onClick={() => setSection('projects')}><FolderPlus size={14} /> New Project</button>
            <button type="button" className="btn" onClick={() => setSection('projects')}><FolderOpen size={14} /> Open Project</button>
            <button type="button" className="btn" onClick={() => setSection('ai-sessions')}><Sparkles size={14} /> Ask AI</button>
            <button type="button" className="btn" onClick={handleRunProject}><Play size={14} /> Run Project</button>
            <button type="button" className="btn" onClick={handleOpenTerminal}><Terminal size={14} /> Open Terminal</button>
            <button type="button" className="btn" onClick={() => setSection('integrations')}><Plug size={14} /> Connect Integration</button>
          </div>
        </section>
      );
    }

    if (w.id === 'recent-projects') {
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Projects</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSection('projects')}>View all</button>
          </div>
          {!summary?.recentProjects.length ? (
            <div className="muted">No projects yet. Create one to get started!</div>
          ) : (
            <div className="col">
              {summary.recentProjects.map((p) => (
                <div key={p.id} className="row-between" style={{ padding: '6px 8px', borderRadius: 8, background: 'var(--bg-input)' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div className="muted truncate" style={{ fontSize: 11.5 }}>{p.language} · {p.framework}</div>
                  </div>
                  <div className="row">
                    <button type="button" className="btn btn-sm" onClick={() => { setActiveProjectId(p.id); setSection('code-studio'); }}>Open</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (w.id === 'running-servers') {
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title">Running Development Servers</h2>
            <span className="badge badge-neutral">{processes.length} active</span>
          </div>
          {processes.length === 0 ? (
            <div className="muted">No servers running. Click "Run Project" to start your app.</div>
          ) : (
            <div className="col">
              {processes.map((proc) => (
                <div key={proc.id} className="row-between" style={{ padding: '6px 8px', borderRadius: 8, background: 'var(--bg-input)' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{proc.label}</div>
                    <div className="muted mono" style={{ fontSize: 11.5 }}>{proc.url || proc.command}</div>
                  </div>
                  <div className="row">
                    {proc.url && (
                      <button type="button" className="btn btn-sm" onClick={() => window.devos.app.openExternal(proc.url!)}>Preview</button>
                    )}
                    <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await window.devos.studio.stopProcess(proc.id); load(); }}>Stop</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (w.id === 'ai-sessions') {
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title"><Sparkles size={15} /> Recent AI Sessions</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSection('ai-sessions')}>Open</button>
          </div>
          {!summary?.recentSessions.length ? (
            <div className="muted">No AI sessions yet. Ask OpenCode to explain or review your code.</div>
          ) : (
            <div className="col">
              {summary.recentSessions.map((s) => (
                <button key={s.id} type="button" className="nav-item" style={{ background: 'var(--bg-input)' }} onClick={() => setSection('ai-sessions')}>
                  <Sparkles size={14} className="muted" />
                  <span className="truncate">{s.title}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (w.id === 'project-health') {
      const status = summary?.healthSummary.lastTestStatus || 'none';
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title"><CheckCircle2 size={15} /> Project Health</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSection('testing-lab')}>Testing Lab</button>
          </div>
          <div className="grid-3">
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)' }}>
              <div className="muted" style={{ fontSize: 11.5 }}>Active Projects</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{summary?.projectsCount ?? 0}</div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)' }}>
              <div className="muted" style={{ fontSize: 11.5 }}>Integrations Ready</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{summary?.connectedIntegrationsCount ?? 0}</div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)' }}>
              <div className="muted" style={{ fontSize: 11.5 }}>Last Test Run</div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>
                <span className={`badge ${status === 'passed' ? 'badge-success' : status === 'failed' ? 'badge-danger' : 'badge-neutral'}`}>
                  {status === 'none' ? 'Not run yet' : status}
                </span>
              </div>
            </div>
          </div>
        </section>
      );
    }

    if (w.id === 'integrations-status') {
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title"><Plug size={15} /> Integration Status</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSection('integrations')}>Manage</button>
          </div>
          <div className="row-wrap">
            {(summary?.integrationsSummary || []).map((i) => (
              <span key={i.id} className={`badge ${i.status === 'connected' ? 'badge-success' : i.status === 'installed' ? 'badge-accent' : 'badge-neutral'}`}>
                {i.name}: {i.status}
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (w.id === 'recent-activity') {
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title"><Activity size={15} /> Recent Activity</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSection('activity')}>All logs</button>
          </div>
          {!summary?.recentActivity.length ? (
            <div className="muted">Quiet so far. Actions appear here as you work.</div>
          ) : (
            <div className="col">
              {summary.recentActivity.map((a) => (
                <div key={a.id} className="row-between" style={{ fontSize: 12.5 }}>
                  <span className="truncate">{a.title}</span>
                  <span className={`badge ${a.level === 'error' ? 'badge-danger' : a.level === 'success' ? 'badge-success' : 'badge-neutral'}`}>{a.category}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    if (w.id === 'learning-progress') {
      const done = summary?.learningCompleted ?? 0;
      const total = summary?.learningTotal ?? 6;
      const pct = Math.round((done / Math.max(total, 1)) * 100);
      return (
        <section key={w.id} className="card">
          <div className="card-header">
            <h2 className="card-title"><GraduationCap size={15} /> Learning Progress</h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSection('learning')}>Continue</button>
          </div>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <span className="secondary">{done} of {total} short lessons completed</span>
            <span className="badge badge-accent">{pct}%</span>
          </div>
          <div style={{ height: 8, background: 'var(--bg-input)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)', transition: 'width 0.3s' }} />
          </div>
        </section>
      );
    }

    return null;
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome to DevOS</h1>
          <p className="page-subtitle">
            {activeProject
              ? `Working on "${activeProject.name}" (${activeProject.language} · ${activeProject.framework})`
              : 'Your unified command centre for projects, AI, APIs, databases, and testing.'}
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setCustomizing((v) => !v)}>
          <SlidersHorizontal size={14} /> {customizing ? 'Done Customising' : 'Customise Dashboard'}
        </button>
      </div>

      {customizing && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Customise & Reorder Widgets</h2>
            <span className="muted" style={{ fontSize: 12 }}>Changes save automatically</span>
          </div>
          <div className="col">
            {widgets.map((w, idx) => (
              <div key={w.id} className="row-between" style={{ padding: '6px 10px', background: 'var(--bg-input)', borderRadius: 8 }}>
                <span style={{ fontWeight: 500, opacity: w.visible ? 1 : 0.5 }}>{w.label}</span>
                <div className="row">
                  <button type="button" className="btn btn-sm" disabled={idx === 0} onClick={() => moveWidget(idx, -1)}><ArrowUp size={13} /></button>
                  <button type="button" className="btn btn-sm" disabled={idx === widgets.length - 1} onClick={() => moveWidget(idx, 1)}><ArrowDown size={13} /></button>
                  <button type="button" className="btn btn-sm" onClick={() => toggleWidget(w.id)}>
                    {w.visible ? <><Eye size={13} /> Visible</> : <><EyeOff size={13} /> Hidden</>}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="col" style={{ gap: 14 }}>
        {widgets.map(renderWidget)}
      </div>
    </div>
  );
}
