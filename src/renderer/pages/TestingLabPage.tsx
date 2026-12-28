import React, { useEffect, useState } from 'react';
import { FlaskConical, Play, ShieldAlert, Globe } from 'lucide-react';
import { TestRun } from '@shared/types';
import { useApp } from '../store/useAppStore';
import { EmptyState } from '../components/EmptyState';

export function TestingLabPage() {
  const { activeProject, setSection, toast } = useApp();
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [running, setRunning] = useState(false);
  const [customCmd, setCustomCmd] = useState('');
  const [apiUrl, setApiUrl] = useState('http://localhost:3456');

  const load = async () => {
    const list = (await window.devos.tests.list(activeProject?.id)) as TestRun[];
    setRuns(list);
  };

  useEffect(() => {
    setCustomCmd(activeProject?.testCommand || 'node --test');
    load();
  }, [activeProject?.id]);

  if (!activeProject) {
    return (
      <div className="page-inner">
        <EmptyState
          icon={<FlaskConical size={22} />}
          title="No project selected"
          description="Select a project to run tests, security audits, and API smoke checks."
          action={<button type="button" className="btn btn-primary" onClick={() => setSection('projects')}>Open Projects</button>}
        />
      </div>
    );
  }

  const run = async (kind: 'unit' | 'audit', cmd?: string) => {
    setRunning(true);
    try {
      const r = (await window.devos.tests.run(activeProject.id, cmd, kind)) as TestRun;
      setRuns((prev) => [r, ...prev]);
      toast(`${kind === 'audit' ? 'Audit' : 'Tests'} ${r.status}`, r.status === 'passed' ? 'success' : 'warning');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Test run failed', 'error');
    } finally {
      setRunning(false);
    }
  };

  const latest = runs[0];

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Testing Lab — {activeProject.name}</h1>
          <p className="page-subtitle">Run project tests, explain failures, audit dependencies, and verify API endpoints.</p>
        </div>
        <div className="row">
          <button type="button" className="btn" disabled={running} onClick={() => run('audit', 'npm audit --omit=dev')}>
            <ShieldAlert size={14} /> Dependency Audit
          </button>
          <button type="button" className="btn btn-primary" disabled={running} onClick={() => run('unit', customCmd)}>
            <Play size={14} /> {running ? 'Running...' : 'Run Tests'}
          </button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card col">
          <label className="label">Test Command</label>
          <div className="row">
            <input className="input mono" value={customCmd} onChange={(e) => setCustomCmd(e.target.value)} />
            <button type="button" className="btn btn-primary" disabled={running} onClick={() => run('unit', customCmd)}>Run</button>
          </div>
        </div>
        <div className="card col">
          <label className="label">Quick API Endpoint Smoke Check</label>
          <div className="row">
            <input className="input mono" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} />
            <button
              type="button"
              className="btn"
              disabled={running}
              onClick={async () => {
                setRunning(true);
                try {
                  const r = (await window.devos.tests.apiSmoke(activeProject.id, apiUrl)) as TestRun;
                  setRuns((prev) => [r, ...prev]);
                  toast(r.explanation, r.status === 'passed' ? 'success' : 'warning');
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Smoke test failed', 'error');
                } finally {
                  setRunning(false);
                }
              }}
            >
              <Globe size={14} /> Check
            </button>
          </div>
        </div>
      </div>

      {latest && (
        <div className="card col" style={{ gap: 10 }}>
          <div className="row-between">
            <div className="row">
              <strong>Latest Result</strong>
              <span className={`badge ${latest.status === 'passed' ? 'badge-success' : 'badge-danger'}`}>{latest.status}</span>
              <span className="muted" style={{ fontSize: 12 }}>{latest.durationMs} ms · Pass {latest.passedCount} / Fail {latest.failedCount}</span>
            </div>
            <span className="mono muted" style={{ fontSize: 11.5 }}>{latest.command}</span>
          </div>
          <div className="secondary" style={{ fontSize: 13 }}>{latest.explanation}</div>
          <div className="code-box" style={{ maxHeight: 240 }}>{latest.output}</div>
        </div>
      )}

      <div className="card col" style={{ gap: 8 }}>
        <strong>Test History ({runs.length})</strong>
        {runs.length === 0 ? (
          <div className="muted">No test runs yet. Click "Run Tests" above to start!</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Status</th><th>Kind</th><th>Command</th><th>Pass / Fail</th><th>Duration</th><th>When</th></tr></thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td><span className={`badge ${r.status === 'passed' ? 'badge-success' : 'badge-danger'}`}>{r.status}</span></td>
                    <td>{r.kind}</td>
                    <td className="mono">{r.command}</td>
                    <td>{r.passedCount} / {r.failedCount}</td>
                    <td>{r.durationMs} ms</td>
                    <td className="muted">{new Date(r.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
