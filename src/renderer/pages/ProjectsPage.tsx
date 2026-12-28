import React, { useEffect, useState } from 'react';
import {
  Plus,
  FolderOpen,
  Copy,
  Archive,
  Trash2,
  GitBranch,
  Save,
  HardDriveDownload,
  Search,
  Code2,
  RotateCcw,
} from 'lucide-react';
import { Project, ProjectBackup, ProjectInspection } from '@shared/types';
import { PROJECT_TEMPLATES } from '@shared/constants';
import { useApp } from '../store/useAppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';

export function ProjectsPage() {
  const { projects, refreshProjects, activeProjectId, setActiveProjectId, setSection, toast, settings } = useApp();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTemplate, setNewTemplate] = useState('html-starter');
  const [creating, setCreating] = useState(false);

  const [tab, setTab] = useState<'overview' | 'env' | 'backups' | 'search' | 'notes'>('overview');
  const [inspection, setInspection] = useState<ProjectInspection | null>(null);
  const [envVars, setEnvVars] = useState<Array<{ key: string; value: string }>>([]);
  const [backups, setBackups] = useState<ProjectBackup[]>([]);
  const [notes, setNotes] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchHits, setSearchHits] = useState<Array<{ relativePath: string; line: number; preview: string }>>([]);
  const [confirmRemove, setConfirmRemove] = useState<Project | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const selected = projects.find((p) => p.id === activeProjectId) || null;
  const visibleProjects = showArchived ? projects : projects.filter((p) => !p.archived);

  useEffect(() => {
    if (!selected) {
      setInspection(null);
      return;
    }
    setNotes(selected.notes || '');
    (async () => {
      try {
        const [insp, envs, bkps] = await Promise.all([
          window.devos.projects.inspect(selected.path) as Promise<ProjectInspection>,
          window.devos.projects.readEnv(selected.id) as Promise<Array<{ key: string; value: string }>>,
          window.devos.projects.listBackups(selected.id) as Promise<ProjectBackup[]>,
        ]);
        setInspection(insp);
        setEnvVars(envs);
        setBackups(bkps);
      } catch {
        // non-fatal
      }
    })();
  }, [selected?.id, selected?.path]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const created = (await window.devos.projects.create({
        name: newName.trim(),
        description: newDesc.trim(),
        template: newTemplate,
      })) as Project;
      await refreshProjects();
      setActiveProjectId(created.id);
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      toast(`Created "${created.name}"`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create project', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleImport = async () => {
    const dir = await window.devos.app.selectDirectory();
    if (!dir) return;
    try {
      const imported = (await window.devos.projects.import(dir)) as Project;
      await refreshProjects();
      setActiveProjectId(imported.id);
      toast(`Imported "${imported.name}"`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Import failed', 'error');
    }
  };

  const handleBackup = async () => {
    if (!selected) return;
    try {
      const bkp = (await window.devos.projects.createBackup(selected.id)) as ProjectBackup;
      setBackups((prev) => [bkp, ...prev]);
      toast(`Backup created (${bkp.fileCount} files)`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Backup failed', 'error');
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !searchQ.trim()) return;
    const hits = (await window.devos.projects.search(selected.id, searchQ)) as Array<{ relativePath: string; line: number; preview: string }>;
    setSearchHits(hits);
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">Create, import, inspect, back up, and manage all your software projects.</p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={handleImport}><FolderOpen size={14} /> Import Folder</button>
          <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={14} /> New Project</button>
        </div>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderOpen size={22} />}
          title="No projects yet"
          description="Create your first project from a ready-made template or import an existing folder from your computer."
          action={<button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>Create First Project</button>}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '290px 1fr', gap: 16, alignItems: 'start' }}>
          <div className="card col" style={{ gap: 6 }}>
            <div className="row-between" style={{ marginBottom: 4 }}>
              <strong style={{ fontSize: 12.5 }}>Workspace ({visibleProjects.length})</strong>
              <label className="row muted" style={{ fontSize: 11.5, cursor: 'pointer' }}>
                <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
                Archived
              </label>
            </div>
            {visibleProjects.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`nav-item ${p.id === selected?.id ? 'active' : ''}`}
                style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '9px 10px' }}
                onClick={() => setActiveProjectId(p.id)}
              >
                <div className="row-between" style={{ width: '100%' }}>
                  <span style={{ fontWeight: 600 }} className="truncate">{p.name}</span>
                  {p.archived && <span className="badge badge-neutral">archived</span>}
                </div>
                <span className="muted" style={{ fontSize: 11.5 }}>{p.language} · {p.framework}</span>
              </button>
            ))}
          </div>

          {selected && (
            <div className="card col" style={{ gap: 14 }}>
              <div className="row-between" style={{ flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 18 }}>{selected.name}</h2>
                  <div className="muted mono" style={{ fontSize: 11.5 }}>{selected.path}</div>
                </div>
                <div className="row-wrap">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setSection('code-studio')}><Code2 size={13} /> Code Studio</button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={async () => {
                      const copy = (await window.devos.projects.duplicate(selected.id)) as Project;
                      await refreshProjects();
                      setActiveProjectId(copy.id);
                      toast('Project duplicated', 'success');
                    }}
                  >
                    <Copy size={13} /> Duplicate
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={async () => {
                      await window.devos.projects.update(selected.id, { archived: !selected.archived });
                      await refreshProjects();
                      toast(selected.archived ? 'Restored project' : 'Archived project', 'info');
                    }}
                  >
                    <Archive size={13} /> {selected.archived ? 'Unarchive' : 'Archive'}
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmRemove(selected)}>
                    <Trash2 size={13} /> Remove
                  </button>
                </div>
              </div>

              <div className="tabs">
                <button type="button" className={`tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>Overview</button>
                <button type="button" className={`tab ${tab === 'notes' ? 'active' : ''}`} onClick={() => setTab('notes')}>Notes & Commands</button>
                <button type="button" className={`tab ${tab === 'env' ? 'active' : ''}`} onClick={() => setTab('env')}>Environment (.env)</button>
                <button type="button" className={`tab ${tab === 'backups' ? 'active' : ''}`} onClick={() => setTab('backups')}>Backups ({backups.length})</button>
                <button type="button" className={`tab ${tab === 'search' ? 'active' : ''}`} onClick={() => setTab('search')}>Search Files</button>
              </div>

              {tab === 'overview' && (
                <div className="col" style={{ gap: 12 }}>
                  <div className="grid-4">
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)' }}>
                      <div className="muted" style={{ fontSize: 11.5 }}>Language</div>
                      <strong>{inspection?.language || selected.language}</strong>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)' }}>
                      <div className="muted" style={{ fontSize: 11.5 }}>Framework</div>
                      <strong>{inspection?.framework || selected.framework}</strong>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)' }}>
                      <div className="muted" style={{ fontSize: 11.5 }}>Files</div>
                      <strong>{inspection?.fileCount ?? '—'}</strong>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)' }}>
                      <div className="muted" style={{ fontSize: 11.5 }}>Dependencies</div>
                      <strong>{inspection?.dependencies.length ?? 0}</strong>
                    </div>
                  </div>

                  <div className="row" style={{ padding: 10, borderRadius: 8, background: 'var(--bg-input)', justifyContent: 'space-between' }}>
                    <div className="row">
                      <GitBranch size={15} className="muted" />
                      {inspection?.git.isRepo ? (
                        <span>Branch <strong>{inspection.git.branch}</strong> · {inspection.git.dirty ? `${inspection.git.modified.length + inspection.git.untracked.length} changes` : 'Clean working tree'}</span>
                      ) : (
                        <span className="muted">Git not initialized in this folder</span>
                      )}
                    </div>
                    {inspection?.git.lastCommit && <span className="muted mono" style={{ fontSize: 11.5 }}>{inspection.git.lastCommit}</span>}
                  </div>

                  {settings.mode === 'advanced' && inspection && inspection.dependencies.length > 0 && (
                    <div>
                      <div className="label">Dependencies ({inspection.dependencies.length})</div>
                      <div className="row-wrap">
                        {inspection.dependencies.slice(0, 20).map((d) => (
                          <span key={d.name} className="badge badge-neutral mono">{d.name}@{d.version}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {inspection?.recentFiles && inspection.recentFiles.length > 0 && (
                    <div>
                      <div className="label">Recent Files</div>
                      <div className="table-wrap">
                        <table>
                          <thead><tr><th>File</th><th>Size</th></tr></thead>
                          <tbody>
                            {inspection.recentFiles.slice(0, 8).map((f) => (
                              <tr key={f.path}><td className="mono">{f.relativePath}</td><td className="muted">{f.size} B</td></tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === 'notes' && (
                <div className="col">
                  <div className="grid-2">
                    <div>
                      <label className="label">Run Command</label>
                      <input
                        className="input mono"
                        defaultValue={selected.runCommand}
                        onBlur={async (e) => {
                          await window.devos.projects.update(selected.id, { runCommand: e.target.value });
                          refreshProjects();
                          toast('Updated run command', 'success');
                        }}
                      />
                    </div>
                    <div>
                      <label className="label">Test Command</label>
                      <input
                        className="input mono"
                        defaultValue={selected.testCommand}
                        onBlur={async (e) => {
                          await window.devos.projects.update(selected.id, { testCommand: e.target.value });
                          refreshProjects();
                          toast('Updated test command', 'success');
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label">Project Notes & Documentation</label>
                    <textarea className="textarea" rows={7} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Write architecture notes, reminders, or setup instructions..." />
                  </div>
                  <div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={async () => {
                        await window.devos.projects.update(selected.id, { notes });
                        await refreshProjects();
                        toast('Saved notes', 'success');
                      }}
                    >
                      <Save size={13} /> Save Notes
                    </button>
                  </div>
                </div>
              )}

              {tab === 'env' && (
                <div className="col">
                  <div className="muted" style={{ fontSize: 12 }}>Manage local <code>.env</code> variables. Never commit real secrets to Git.</div>
                  {envVars.map((v, idx) => (
                    <div key={idx} className="row">
                      <input className="input mono" placeholder="KEY" value={v.key} onChange={(e) => setEnvVars((arr) => arr.map((x, i) => (i === idx ? { ...x, key: e.target.value } : x)))} />
                      <input className="input mono" placeholder="value" value={v.value} onChange={(e) => setEnvVars((arr) => arr.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)))} />
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setEnvVars((arr) => arr.filter((_, i) => i !== idx))}>Remove</button>
                    </div>
                  ))}
                  <div className="row">
                    <button type="button" className="btn btn-sm" onClick={() => setEnvVars((arr) => [...arr, { key: '', value: '' }])}><Plus size={13} /> Add Variable</button>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={async () => {
                        await window.devos.projects.writeEnv(selected.id, envVars);
                        toast('Saved .env file', 'success');
                      }}
                    >
                      <Save size={13} /> Save .env
                    </button>
                  </div>
                </div>
              )}

              {tab === 'backups' && (
                <div className="col">
                  <div className="row-between">
                    <span className="secondary">Create safe snapshots before major edits.</span>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleBackup}><HardDriveDownload size={13} /> Create Backup</button>
                  </div>
                  {backups.length === 0 ? (
                    <div className="muted">No backups yet for this project.</div>
                  ) : (
                    <div className="col">
                      {backups.map((b) => (
                        <div key={b.id} className="row-between" style={{ padding: '8px 10px', background: 'var(--bg-input)', borderRadius: 8 }}>
                          <div>
                            <strong>{b.label}</strong>
                            <div className="muted" style={{ fontSize: 11.5 }}>{b.fileCount} files · {new Date(b.createdAt).toLocaleString()}</div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={async () => {
                              await window.devos.projects.restoreBackup(b.id);
                              toast('Project restored from backup', 'success');
                            }}
                          >
                            <RotateCcw size={13} /> Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'search' && (
                <div className="col">
                  <form onSubmit={handleSearch} className="row">
                    <input className="input" placeholder="Search text inside project files..." value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
                    <button type="submit" className="btn btn-primary"><Search size={14} /> Search</button>
                  </form>
                  {searchHits.length > 0 && (
                    <div className="table-wrap">
                      <table>
                        <thead><tr><th>File</th><th>Line</th><th>Match</th></tr></thead>
                        <tbody>
                          {searchHits.map((h, i) => (
                            <tr key={i}><td className="mono">{h.relativePath}</td><td>{h.line}</td><td className="mono muted">{h.preview}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleCreate}>
            <div className="modal-header">
              <strong>Create New Project</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}>Close</button>
            </div>
            <div className="modal-body">
              <div>
                <label className="label">Project Name</label>
                <input className="input" required autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. My Awesome Website" />
              </div>
              <div>
                <label className="label">Description (optional)</label>
                <input className="input" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="What are you building?" />
              </div>
              <div>
                <label className="label">Template</label>
                <div className="grid-2">
                  {PROJECT_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="card"
                      style={{
                        textAlign: 'left',
                        cursor: 'pointer',
                        borderColor: newTemplate === t.id ? 'var(--accent)' : 'var(--border)',
                        background: newTemplate === t.id ? 'var(--accent-soft)' : 'var(--bg-input)',
                        padding: 12,
                      }}
                      onClick={() => setNewTemplate(t.id)}
                    >
                      <div style={{ fontWeight: 600 }}>{t.name}</div>
                      <div className="muted" style={{ fontSize: 11.5 }}>{t.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setShowCreate(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={creating}>{creating ? 'Creating...' : 'Create Project'}</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmRemove}
        title="Remove Project from DevOS?"
        message={`"${confirmRemove?.name}" will be removed from the DevOS project list. Your actual files on disk will NOT be deleted.`}
        confirmLabel="Remove"
        danger
        onCancel={() => setConfirmRemove(null)}
        onConfirm={async () => {
          if (!confirmRemove) return;
          await window.devos.projects.remove(confirmRemove.id);
          setConfirmRemove(null);
          await refreshProjects();
          toast('Project removed from DevOS list', 'info');
        }}
      />
    </div>
  );
}
