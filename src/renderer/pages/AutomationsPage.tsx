import React, { useEffect, useState } from 'react';
import { Workflow, Plus, Play, Trash2 } from 'lucide-react';
import { AutomationLog, AutomationRule } from '@shared/types';
import { useApp } from '../store/useAppStore';

export function AutomationsPage() {
  const { activeProject, toast } = useApp();
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [logs, setLogs] = useState<AutomationLog[]>([]);
  const [showNew, setShowNew] = useState(false);

  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState<AutomationRule['triggerType']>('manual');
  const [actionType, setActionType] = useState<AutomationRule['actionType']>('backup-project');
  const [actionConfig, setActionConfig] = useState('');

  const load = async () => {
    const [r, l] = await Promise.all([
      window.devos.auto.list() as Promise<AutomationRule[]>,
      window.devos.auto.logs() as Promise<AutomationLog[]>,
    ]);
    setRules(r);
    setLogs(l);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Automations</h1>
          <p className="page-subtitle">Build simple trigger → action workflows for backups, tests, docs, and maintenance.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowNew(true)}><Plus size={14} /> New Automation</button>
      </div>

      <div className="grid-2">
        {rules.length === 0 ? (
          <div className="card muted" style={{ gridColumn: '1 / -1' }}>
            No automations yet. Click "New Automation" to create a one-click backup, test runner, or documentation generator.
          </div>
        ) : (
          rules.map((r) => (
            <div key={r.id} className="card col" style={{ gap: 10 }}>
              <div className="row-between">
                <div className="row">
                  <Workflow size={15} color="var(--accent)" />
                  <strong>{r.name}</strong>
                </div>
                <span className={`badge ${r.enabled ? 'badge-success' : 'badge-neutral'}`}>{r.enabled ? 'enabled' : 'disabled'}</span>
              </div>
              <div className="row-wrap">
                <span className="badge badge-neutral">Trigger: {r.triggerType}</span>
                <span className="badge badge-accent">Action: {r.actionType}</span>
                <span className={`badge ${r.lastStatus === 'succeeded' ? 'badge-success' : r.lastStatus === 'failed' ? 'badge-danger' : 'badge-neutral'}`}>
                  Last: {r.lastStatus}
                </span>
              </div>
              {r.actionConfig && <div className="mono muted" style={{ fontSize: 12 }}>{r.actionConfig}</div>}
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={async () => {
                    const res = (await window.devos.auto.run(r.id)) as AutomationLog;
                    toast(`Automation ${res.status}`, res.status === 'succeeded' ? 'success' : 'error');
                    load();
                  }}
                >
                  <Play size={12} /> Run Now
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={async () => {
                    await window.devos.auto.toggle(r.id, !r.enabled);
                    load();
                  }}
                >
                  {r.enabled ? 'Disable' : 'Enable'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={async () => {
                    await window.devos.auto.delete(r.id);
                    load();
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {logs.length > 0 && (
        <div className="card col" style={{ gap: 8 }}>
          <strong>Execution History</strong>
          {logs.slice(0, 10).map((l) => (
            <div key={l.id} style={{ padding: 8, background: 'var(--bg-input)', borderRadius: 8 }}>
              <div className="row-between">
                <span className={`badge ${l.status === 'succeeded' ? 'badge-success' : 'badge-danger'}`}>{l.status}</span>
                <span className="muted" style={{ fontSize: 11.5 }}>{l.durationMs} ms · {new Date(l.createdAt).toLocaleString()}</span>
              </div>
              <div className="mono secondary" style={{ fontSize: 12, marginTop: 4, whiteSpace: 'pre-wrap' }}>{l.output}</div>
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header"><strong>Create Automation Workflow</strong></div>
            <div className="modal-body">
              <div>
                <label className="label">Workflow Name</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Snapshot Active Project" />
              </div>
              <div className="grid-2">
                <div>
                  <label className="label">Trigger</label>
                  <select className="select" value={triggerType} onChange={(e) => setTriggerType(e.target.value as AutomationRule['triggerType'])}>
                    <option value="manual">Manual (On Demand)</option>
                    <option value="file-change">On File Change</option>
                    <option value="schedule">Schedule</option>
                  </select>
                </div>
                <div>
                  <label className="label">Action</label>
                  <select className="select" value={actionType} onChange={(e) => setActionType(e.target.value as AutomationRule['actionType'])}>
                    <option value="backup-project">Backup Project</option>
                    <option value="run-tests">Run Tests</option>
                    <option value="generate-docs">Generate Docs (DEVOS_OVERVIEW.md)</option>
                    <option value="check-deps">Check Dependencies</option>
                    <option value="run-command">Run Shell Command</option>
                  </select>
                </div>
              </div>
              {actionType === 'run-command' && (
                <div>
                  <label className="label">Command</label>
                  <input className="input mono" value={actionConfig} onChange={(e) => setActionConfig(e.target.value)} placeholder="npm run build" />
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setShowNew(false)}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  if (!name.trim()) return;
                  await window.devos.auto.create({
                    name,
                    projectId: activeProject?.id || null,
                    triggerType,
                    actionType,
                    actionConfig,
                  });
                  setShowNew(false);
                  setName('');
                  setActionConfig('');
                  load();
                  toast('Automation created', 'success');
                }}
              >
                Create Workflow
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
