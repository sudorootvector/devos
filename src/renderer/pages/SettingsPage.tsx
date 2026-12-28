import React, { useEffect, useState } from 'react';
import { ShieldCheck, Info } from 'lucide-react';
import { useApp } from '../store/useAppStore';

export function SettingsPage() {
  const { settings, updateSettings, setOnboardingOpen, toast } = useApp();
  const [appInfo, setAppInfo] = useState<{
    version: string; platform: string; arch: string; electronVersion: string;
    nodeVersion: string; userDataPath: string; dbPath: string;
  } | null>(null);

  useEffect(() => {
    window.devos.app.getInfo().then(setAppInfo).catch(() => undefined);
  }, []);

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Personalise appearance, experience mode, security confirmations, and tool paths.</p>
        </div>
        <button type="button" className="btn" onClick={() => setOnboardingOpen(true)}>Replay 5-Min Guide</button>
      </div>

      <div className="card col" style={{ gap: 12 }}>
        <strong>Experience & Appearance</strong>
        <div className="grid-3">
          <div>
            <label className="label">Theme</label>
            <select className="select" value={settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as 'dark' | 'light' })}>
              <option value="dark">Dark (Default)</option>
              <option value="light">Light</option>
            </select>
          </div>
          <div>
            <label className="label">Interface Mode</label>
            <select className="select" value={settings.mode} onChange={(e) => updateSettings({ mode: e.target.value as 'beginner' | 'advanced' })}>
              <option value="beginner">Beginner Mode (Essential controls)</option>
              <option value="advanced">Advanced Mode (Full controls)</option>
            </select>
          </div>
          <div>
            <label className="label">Default Terminal</label>
            <select className="select" value={settings.defaultTerminal} onChange={(e) => updateSettings({ defaultTerminal: e.target.value as 'powershell' | 'cmd' | 'git-bash' | 'wsl' })}>
              <option value="powershell">PowerShell</option>
              <option value="cmd">Command Prompt (CMD)</option>
              <option value="git-bash">Git Bash</option>
              <option value="wsl">WSL</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card col" style={{ gap: 12 }}>
        <div className="row">
          <ShieldCheck size={16} color="var(--success)" />
          <strong>Security & Confirmation Rules</strong>
        </div>
        <label className="row" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={settings.confirmApiRequests} onChange={(e) => updateSettings({ confirmApiRequests: e.target.checked })} />
          <span>Require confirmation before sending external API Universe requests</span>
        </label>
        <label className="row" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={settings.confirmDestructiveSql} onChange={(e) => updateSettings({ confirmDestructiveSql: e.target.checked })} />
          <span>Require confirmation before destructive SQL (UPDATE, DELETE, DROP, ALTER)</span>
        </label>
        <label className="row" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={settings.confirmAiFileChanges} onChange={(e) => updateSettings({ confirmAiFileChanges: e.target.checked })} />
          <span>Require approval before applying AI file modifications</span>
        </label>
        <label className="row" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={settings.confirmAiCommands} onChange={(e) => updateSettings({ confirmAiCommands: e.target.checked })} />
          <span>Require approval before AI command execution</span>
        </label>
      </div>

      <div className="card col" style={{ gap: 10 }}>
        <strong>Tool Paths & Directories</strong>
        <div>
          <label className="label">Default Projects Folder</label>
          <div className="row">
            <input className="input mono" value={settings.defaultProjectsDir} onChange={(e) => updateSettings({ defaultProjectsDir: e.target.value })} />
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const dir = await window.devos.app.selectDirectory();
                if (dir) {
                  await updateSettings({ defaultProjectsDir: dir });
                  toast('Updated default projects folder', 'success');
                }
              }}
            >
              Browse
            </button>
          </div>
        </div>
        <div className="grid-2">
          <div>
            <label className="label">Custom VS Code Executable (optional)</label>
            <input className="input mono" placeholder="Auto-detected from PATH" defaultValue={settings.vscodePath} onBlur={(e) => updateSettings({ vscodePath: e.target.value })} />
          </div>
          <div>
            <label className="label">Custom OpenCode Executable (optional)</label>
            <input className="input mono" placeholder="Auto-detected from PATH" defaultValue={settings.opencodePath} onBlur={(e) => updateSettings({ opencodePath: e.target.value })} />
          </div>
        </div>
      </div>

      {appInfo && (
        <div className="card col" style={{ gap: 6 }}>
          <div className="row">
            <Info size={15} className="muted" />
            <strong>About DevOS</strong>
          </div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            Version {appInfo.version} · Electron {appInfo.electronVersion} · Node {appInfo.nodeVersion} · {appInfo.platform}/{appInfo.arch}
          </div>
          <div className="muted mono" style={{ fontSize: 11.5 }}>Data Folder: {appInfo.userDataPath}</div>
          <div className="muted mono" style={{ fontSize: 11.5 }}>SQLite Database: {appInfo.dbPath}</div>
        </div>
      )}
    </div>
  );
}
