import React, { useEffect, useState } from 'react';
import {
  Code2,
  Play,
  Square,
  Terminal,
  FolderOpen,
  FileText,
  Folder,
  Save,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { FileNode, RunningProcess } from '@shared/types';
import { useApp } from '../store/useAppStore';
import { EmptyState } from '../components/EmptyState';

function FileTreeView({
  nodes,
  activeRel,
  onSelect,
  depth = 0,
}: {
  nodes: FileNode[];
  activeRel: string | null;
  onSelect: (n: FileNode) => void;
  depth?: number;
}) {
  return (
    <div>
      {nodes.map((node) => (
        <div key={node.path}>
          <button
            type="button"
            className={`nav-item ${node.relativePath === activeRel ? 'active' : ''}`}
            style={{ paddingLeft: 10 + depth * 14, paddingTop: 4, paddingBottom: 4, fontSize: 12.5 }}
            onClick={() => !node.isDirectory && onSelect(node)}
          >
            {node.isDirectory ? <Folder size={13} className="muted" /> : <FileText size={13} className="muted" />}
            <span className="truncate">{node.name}</span>
          </button>
          {node.isDirectory && node.children && (
            <FileTreeView nodes={node.children} activeRel={activeRel} onSelect={onSelect} depth={depth + 1} />
          )}
        </div>
      ))}
    </div>
  );
}

export function CodeStudioPage() {
  const { activeProject, setSection, toast } = useApp();
  const [tree, setTree] = useState<FileNode[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileNode | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [dirty, setDirty] = useState(false);
  const [processes, setProcesses] = useState<RunningProcess[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  const loadTree = async () => {
    if (!activeProject) return;
    const t = (await window.devos.studio.fileTree(activeProject.id)) as FileNode[];
    setTree(t);
  };

  const loadProcs = async () => {
    const p = (await window.devos.studio.listProcesses()) as RunningProcess[];
    setProcesses(p);
  };

  useEffect(() => {
    setSelectedFile(null);
    setFileContent('');
    setDirty(false);
    loadTree();
    loadProcs();
    const timer = setInterval(loadProcs, 2000);
    return () => clearInterval(timer);
  }, [activeProject?.id]);

  if (!activeProject) {
    return (
      <div className="page-inner">
        <EmptyState
          icon={<Code2 size={22} />}
          title="No active project selected"
          description="Create or select a project to browse files, launch VS Code, and run development servers."
          action={<button type="button" className="btn btn-primary" onClick={() => setSection('projects')}>Go to Projects</button>}
        />
      </div>
    );
  }

  const projectProcs = processes.filter((p) => p.projectId === activeProject.id);
  const latestRunning = projectProcs.find((p) => p.status === 'running') || projectProcs[0];

  const handleOpenFile = async (node: FileNode) => {
    try {
      const content = (await window.devos.studio.readFile(activeProject.id, node.relativePath)) as string;
      setSelectedFile(node);
      setFileContent(content);
      setDirty(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to open file', 'error');
    }
  };

  const handleSave = async () => {
    if (!selectedFile) return;
    try {
      await window.devos.studio.writeFile(activeProject.id, selectedFile.relativePath, fileContent);
      setDirty(false);
      toast(`Saved ${selectedFile.relativePath}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const handleRun = async () => {
    const cmd = activeProject.runCommand || 'node server.js';
    try {
      await window.devos.studio.startProcess({
        projectId: activeProject.id,
        label: activeProject.name,
        command: cmd,
        cwd: activeProject.path,
        port: activeProject.devPort,
      });
      toast(`Running: ${cmd}`, 'success');
      loadProcs();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to start process', 'error');
    }
  };

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Code Studio — {activeProject.name}</h1>
          <p className="page-subtitle">Integrated VS Code launcher, project files, terminal access, server runner & preview.</p>
        </div>
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              const res = (await window.devos.studio.openVSCode(activeProject.path, selectedFile?.path)) as { ok: boolean; message: string };
              toast(res.message, res.ok ? 'success' : 'warning');
            }}
          >
            <Code2 size={14} /> Open in VS Code
          </button>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const res = (await window.devos.studio.openTerminal(activeProject.path)) as { ok: boolean; message: string };
              toast(res.message, res.ok ? 'success' : 'warning');
            }}
          >
            <Terminal size={14} /> Terminal
          </button>
          <button type="button" className="btn" onClick={() => window.devos.studio.openExplorer(activeProject.path)}>
            <FolderOpen size={14} /> Folder
          </button>
          <button type="button" className="btn" onClick={handleRun}><Play size={14} /> Run Project</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '250px 1fr', gap: 14, minHeight: 400 }}>
        <div className="card" style={{ padding: 10, overflowY: 'auto', maxHeight: 460 }}>
          <div className="row-between" style={{ padding: '0 4px 8px' }}>
            <strong style={{ fontSize: 12 }}>Project Files</strong>
            <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 3 }} onClick={loadTree} title="Refresh tree"><RefreshCw size={13} /></button>
          </div>
          {tree.length === 0 ? (
            <div className="muted" style={{ fontSize: 12, padding: 8 }}>No files found.</div>
          ) : (
            <FileTreeView nodes={tree} activeRel={selectedFile?.relativePath || null} onSelect={handleOpenFile} />
          )}
        </div>

        <div className="card col" style={{ gap: 10 }}>
          <div className="row-between">
            <span className="mono" style={{ fontSize: 12.5 }}>
              {selectedFile ? selectedFile.relativePath : 'Select a file to view or edit quickly (use VS Code for full editing)'}
              {dirty ? ' •' : ''}
            </span>
            {selectedFile && (
              <div className="row">
                <button type="button" className="btn btn-primary btn-sm" disabled={!dirty} onClick={handleSave}><Save size={13} /> Save</button>
              </div>
            )}
          </div>
          <textarea
            className="textarea"
            style={{ flex: 1, minHeight: 330 }}
            value={fileContent}
            readOnly={!selectedFile}
            placeholder="Pick any text file on the left to inspect or make a quick edit."
            onChange={(e) => { setFileContent(e.target.value); setDirty(true); }}
          />
        </div>
      </div>

      <div className="card col">
        <div className="row-between">
          <div className="row">
            <strong>Runner Output & Local Server</strong>
            {latestRunning && (
              <span className={`badge ${latestRunning.status === 'running' ? 'badge-success' : latestRunning.status === 'error' ? 'badge-danger' : 'badge-neutral'}`}>
                {latestRunning.status}
              </span>
            )}
          </div>
          <div className="row">
            {latestRunning?.url && (
              <>
                <button type="button" className="btn btn-sm" onClick={() => setShowPreview((v) => !v)}>
                  {showPreview ? 'Hide Preview' : 'Show Preview'}
                </button>
                <button type="button" className="btn btn-sm" onClick={() => window.devos.app.openExternal(latestRunning.url!)}>
                  <ExternalLink size={13} /> Open Browser
                </button>
              </>
            )}
            {latestRunning?.status === 'running' && (
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { await window.devos.studio.stopProcess(latestRunning.id); loadProcs(); }}>
                <Square size={12} /> Stop
              </button>
            )}
          </div>
        </div>

        <div className="code-box" style={{ maxHeight: 190 }}>
          {latestRunning ? latestRunning.logs.join('\n') : 'No active logs yet. Click "Run Project" above to start your app.'}
        </div>

        {showPreview && latestRunning?.url && (
          <iframe
            title="Local Server Preview"
            src={latestRunning.url}
            sandbox="allow-scripts allow-same-origin"
            style={{ width: '100%', height: 340, border: '1px solid var(--border)', borderRadius: 8, background: '#fff' }}
          />
        )}
      </div>
    </div>
  );
}
