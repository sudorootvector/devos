import React, { useEffect, useState } from 'react';
import { Rocket, CheckCircle2, XCircle, Play } from 'lucide-react';
import { DeploymentRecord } from '@shared/types';
import { useApp } from '../store/useAppStore';
import { EmptyState } from '../components/EmptyState';

export function DeploymentsPage() {
  const { activeProject, setSection, toast } = useApp();
  const [checks, setChecks] = useState<Array<{ label: string; ok: boolean; detail: string }>>([]);
  const [history, setHistory] = useState<DeploymentRecord[]>([]);
  const [provider, setProvider] = useState<DeploymentRecord['provider']>('local-build');
  const [environment, setEnvironment] = useState<DeploymentRecord['environment']>('development');
  const [command, setCommand] = useState('');
  const [running, setRunning] = useState(false);

  const load = async () => {
    if (!activeProject) return;
    const [r, h] = await Promise.all([
      window.devos.deploy.checkReadiness(activeProject.id) as Promise<{ checks: Array<{ label: string; ok: boolean; detail: string }> }>,
      window.devos.deploy.list(activeProject.id) as Promise<DeploymentRecord[]>,
    ]);
    setChecks(r.checks);
    setHistory(h);
  };

  useEffect(() => {
    setCommand(activeProject?.buildCommand || '');
    load();
  }, [activeProject?.id]);

  if (!activeProject) {
    return (
      <div className="page-inner">
        <EmptyState
          icon={<Rocket size={22} />}
          title="No project selected"
          description="Select a project to inspect deployment readiness, run builds, and view deployment logs."
          action={<button type="button" className="btn btn-primary" onClick={() => setSection('projects')}>Open Projects</button>}
        />
      </div>
    );
  }

  const handleRunBuild = async () => {
    setRunning(true);
    try {
      const rec = (await window.devos.deploy.runBuild({
        projectId: activeProject.id,
        provider,
        environment,
        command,
      })) as DeploymentRecord;
      setHistory((prev) => [rec, ...prev]);
      toast(`Build status: ${rec.status}`, rec.status === 'failed' ? 'error' : 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Build failed', 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Deployment Centre — {activeProject.name}</h1>
          <p className="page-subtitle">Readiness checks, build logs, Docker & GitHub Actions integration.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card col" style={{ gap: 8 }}>
          <strong>Readiness Checklist</strong>
          {checks.map((c) => (
            <div key={c.label} className="row-between" style={{ padding: '6px 8px', background: 'var(--bg-input)', borderRadius: 8 }}>
              <div className="row">
                {c.ok ? <CheckCircle2 size={15} color="var(--success)" /> : <XCircle size={15} color="var(--text-muted)" />}
                <div>
                  <div style={{ fontWeight: 500, fontSize: 12.5 }}>{c.label}</div>
                  <div className="muted truncate" style={{ fontSize: 11 }}>{c.detail}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="card col" style={{ gap: 10 }}>
          <strong>Run Build / Deployment Step</strong>
          <div className="grid-2">
            <div>
              <label className="label">Provider</label>
              <select className="select" value={provider} onChange={(e) => setProvider(e.target.value as DeploymentRecord['provider'])}>
                <option value="local-build">Local Build Verification</option>
                <option value="docker">Docker</option>
                <option value="github-actions">GitHub Actions</option>
                <option value="custom">Custom CLI</option>
              </select>
            </div>
            <div>
              <label className="label">Environment</label>
              <select className="select" value={environment} onChange={(e) => setEnvironment(e.target.value as DeploymentRecord['environment'])}>
                <option value="development">Development</option>
                <option value="staging">Staging</option>
                <option value="production">Production</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Command</label>
            <input className="input mono" value={command} onChange={(e) => setCommand(e.target.value)} placeholder="npm run build" />
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Remote provider deployments are marked <strong>unverified</strong> until confirmed directly with the provider API/CLI.
          </div>
          <button type="button" className="btn btn-primary" disabled={running} onClick={handleRunBuild}>
            <Play size={14} /> {running ? 'Running Build...' : 'Execute Build'}
          </button>
        </div>
      </div>

      <div className="card col" style={{ gap: 10 }}>
        <strong>Deployment & Build History ({history.length})</strong>
        {history.length === 0 ? (
          <div className="muted">No builds recorded yet.</div>
        ) : (
          history.map((rec) => (
            <div key={rec.id} className="col" style={{ padding: 10, background: 'var(--bg-input)', borderRadius: 8 }}>
              <div className="row-between">
                <div className="row">
                  <span className={`badge ${rec.status === 'succeeded' ? 'badge-success' : rec.status === 'failed' ? 'badge-danger' : 'badge-warning'}`}>{rec.status}</span>
                  <strong>{rec.provider}</strong>
                  <span className="badge badge-neutral">{rec.environment}</span>
                </div>
                <span className="muted" style={{ fontSize: 11.5 }}>{rec.durationMs} ms · {new Date(rec.createdAt).toLocaleString()}</span>
              </div>
              <div className="mono muted" style={{ fontSize: 12 }}>{rec.command}</div>
              <div className="code-box" style={{ maxHeight: 140 }}>{rec.logs}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
