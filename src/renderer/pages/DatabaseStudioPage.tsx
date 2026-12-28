import React, { useEffect, useState } from 'react';
import { Database, Plus, Play, Trash2, Download, Table2, Save } from 'lucide-react';
import { DBConnection, DBQueryResult, DBSavedQuery } from '@shared/types';
import { useApp } from '../store/useAppStore';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function DatabaseStudioPage() {
  const { settings, toast } = useApp();
  const [connections, setConnections] = useState<DBConnection[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tables, setTables] = useState<string[]>([]);
  const [sql, setSql] = useState("SELECT name, type FROM sqlite_master WHERE type='table' ORDER BY name;");
  const [result, setResult] = useState<DBQueryResult | null>(null);
  const [savedQueries, setSavedQueries] = useState<DBSavedQuery[]>([]);
  const [confirmSql, setConfirmSql] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'sqlite' | 'postgres' | 'mysql'>('sqlite');
  const [newFile, setNewFile] = useState('');
  const [newHost, setNewHost] = useState('127.0.0.1');
  const [newPort, setNewPort] = useState(5432);
  const [newDb, setNewDb] = useState('');
  const [newUser, setNewUser] = useState('');
  const [newPass, setNewPass] = useState('');

  const load = async () => {
    const [conns, saved] = await Promise.all([
      window.devos.db.listConnections() as Promise<DBConnection[]>,
      window.devos.db.listSavedQueries() as Promise<DBSavedQuery[]>,
    ]);
    setConnections(conns);
    setSavedQueries(saved);
    setActiveId((curr) => (curr && conns.some((c) => c.id === curr) ? curr : conns[0]?.id ?? null));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!activeId) return;
    (async () => {
      try {
        const tbls = (await window.devos.db.listTables(activeId)) as string[];
        setTables(tbls);
      } catch {
        setTables([]);
      }
    })();
  }, [activeId]);

  const executeQuery = async () => {
    if (!activeId) return;
    setConfirmSql(false);
    try {
      const res = (await window.devos.db.runQuery(activeId, sql)) as DBQueryResult;
      setResult(res);
      toast(`Returned ${res.rowCount} rows (${res.durationMs}ms)`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Query failed', 'error');
    }
  };

  const handleRunClick = async () => {
    if (!activeId || !sql.trim()) return;
    const destructive = (await window.devos.db.isDestructive(sql)) as boolean;
    if (destructive && settings.confirmDestructiveSql) {
      setConfirmSql(true);
    } else {
      executeQuery();
    }
  };

  const handleExportCsv = async () => {
    if (!result || result.columns.length === 0) return;
    const csv = (await window.devos.db.exportCsv(result.columns, result.rows)) as string;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'devos-query-results.csv';
    a.click();
    toast('Exported CSV', 'success');
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Database Studio</h1>
          <p className="page-subtitle">Browse SQLite, PostgreSQL, and MySQL tables with beginner-friendly SQL explanations.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowAdd(true)}><Plus size={14} /> Add Connection</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 14, alignItems: 'start' }}>
        <div className="col" style={{ gap: 12 }}>
          <div className="card col" style={{ gap: 6 }}>
            <strong style={{ fontSize: 12.5 }}>Connections ({connections.length})</strong>
            {connections.map((c) => (
              <div key={c.id} className="row-between" style={{ background: c.id === activeId ? 'var(--accent-soft)' : 'transparent', borderRadius: 8 }}>
                <button type="button" className={`nav-item ${c.id === activeId ? 'active' : ''}`} style={{ flex: 1, background: 'transparent' }} onClick={() => setActiveId(c.id)}>
                  <Database size={13} />
                  <div style={{ minWidth: 0 }}>
                    <div className="truncate" style={{ fontSize: 12.5 }}>{c.name}</div>
                    <div className="muted" style={{ fontSize: 10.5 }}>{c.type.toUpperCase()}</div>
                  </div>
                </button>
                {c.id !== 'conn_devos_internal' && (
                  <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 4 }} onClick={async () => { await window.devos.db.deleteConnection(c.id); load(); }}>
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="card col" style={{ gap: 4 }}>
            <strong style={{ fontSize: 12.5 }}>Tables ({tables.length})</strong>
            {tables.length === 0 ? (
              <div className="muted" style={{ fontSize: 12 }}>No tables loaded.</div>
            ) : (
              tables.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="nav-item"
                  style={{ fontSize: 12.5, padding: '5px 8px' }}
                  onClick={() => setSql(`SELECT * FROM "${t}" LIMIT 50;`)}
                >
                  <Table2 size={13} className="muted" />
                  <span className="mono truncate">{t}</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="card col" style={{ gap: 12 }}>
          <div className="row-between">
            <strong>SQL Query Editor</strong>
            <div className="row">
              <button
                type="button"
                className="btn btn-sm"
                onClick={async () => {
                  const name = `Saved Query ${savedQueries.length + 1}`;
                  await window.devos.db.saveQuery({ connectionId: activeId, name, sql });
                  toast(`Saved "${name}"`, 'success');
                  load();
                }}
              >
                <Save size={13} /> Save
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleRunClick}><Play size={13} /> Run Query</button>
            </div>
          </div>

          <textarea className="textarea" rows={5} value={sql} onChange={(e) => setSql(e.target.value)} />

          {result && (
            <div className="col" style={{ gap: 8 }}>
              <div className="row-between">
                <div className="row">
                  <span className="badge badge-success">{result.rowCount} rows</span>
                  <span className="muted" style={{ fontSize: 12 }}>{result.durationMs} ms</span>
                  {result.explanation && <span className="secondary" style={{ fontSize: 12 }}>{result.explanation}</span>}
                </div>
                {result.columns.length > 0 && (
                  <button type="button" className="btn btn-sm" onClick={handleExportCsv}><Download size={12} /> Export CSV</button>
                )}
              </div>
              {result.columns.length > 0 ? (
                <div className="table-wrap" style={{ maxHeight: 340 }}>
                  <table>
                    <thead>
                      <tr>{result.columns.map((c) => <th key={c}>{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {result.rows.map((r, idx) => (
                        <tr key={idx}>
                          {result.columns.map((c) => (
                            <td key={c} className="mono" style={{ fontSize: 12, maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {r[c] === null || r[c] === undefined ? <span className="muted">NULL</span> : String(r[c])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="muted">{result.message || 'Done.'}</div>
              )}
            </div>
          )}

          {savedQueries.length > 0 && (
            <div>
              <div className="label">Saved Queries</div>
              <div className="row-wrap">
                {savedQueries.map((q) => (
                  <button key={q.id} type="button" className="btn btn-sm" onClick={() => setSql(q.sql)}>{q.name}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><strong>Add Database Connection</strong></div>
            <div className="modal-body">
              <div>
                <label className="label">Connection Name</label>
                <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Local App DB" />
              </div>
              <div>
                <label className="label">Database Engine</label>
                <select className="select" value={newType} onChange={(e) => {
                  const t = e.target.value as 'sqlite' | 'postgres' | 'mysql';
                  setNewType(t);
                  setNewPort(t === 'mysql' ? 3306 : 5432);
                }}>
                  <option value="sqlite">SQLite (local file)</option>
                  <option value="postgres">PostgreSQL</option>
                  <option value="mysql">MySQL</option>
                </select>
              </div>
              {newType === 'sqlite' ? (
                <div>
                  <label className="label">SQLite File Path</label>
                  <div className="row">
                    <input className="input mono" value={newFile} onChange={(e) => setNewFile(e.target.value)} placeholder="C:\path\to\app.sqlite" />
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        const f = await window.devos.app.selectFile([{ name: 'SQLite', extensions: ['sqlite', 'db', 'sqlite3'] }]);
                        if (f) setNewFile(f);
                      }}
                    >
                      Browse
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid-2">
                    <div><label className="label">Host</label><input className="input" value={newHost} onChange={(e) => setNewHost(e.target.value)} /></div>
                    <div><label className="label">Port</label><input className="input" type="number" value={newPort} onChange={(e) => setNewPort(Number(e.target.value))} /></div>
                  </div>
                  <div className="grid-2">
                    <div><label className="label">Database</label><input className="input" value={newDb} onChange={(e) => setNewDb(e.target.value)} /></div>
                    <div><label className="label">Username</label><input className="input" value={newUser} onChange={(e) => setNewUser(e.target.value)} /></div>
                  </div>
                  <div><label className="label">Password (stored securely with DPAPI)</label><input className="input" type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} /></div>
                </>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setShowAdd(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  if (!newName.trim()) return;
                  await window.devos.db.createConnection({
                    name: newName,
                    type: newType,
                    filePath: newFile || undefined,
                    host: newHost || undefined,
                    port: newPort,
                    database: newDb || undefined,
                    username: newUser || undefined,
                    password: newPass || undefined,
                  });
                  setShowAdd(false);
                  setNewName('');
                  setNewPass('');
                  await load();
                  toast('Database connection added', 'success');
                }}
              >
                Save Connection
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmSql}
        title="Confirm Potentially Destructive SQL"
        message="This query appears to modify or delete data/schema (UPDATE, DELETE, DROP, ALTER, or TRUNCATE). Make sure you have a backup before continuing."
        confirmLabel="Run Anyway"
        danger
        onCancel={() => setConfirmSql(false)}
        onConfirm={executeQuery}
      />
    </div>
  );
}
