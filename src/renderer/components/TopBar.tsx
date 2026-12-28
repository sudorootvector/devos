import React from 'react';
import { Search, Command, Play, HelpCircle } from 'lucide-react';
import { useApp } from '../store/useAppStore';

export function TopBar() {
  const {
    projects,
    activeProjectId,
    setActiveProjectId,
    activeProject,
    setCommandPaletteOpen,
    setSearchOpen,
    setOnboardingOpen,
    setSection,
    toast,
  } = useApp();

  const handleQuickRun = async () => {
    if (!activeProject) {
      toast('Select or create a project first.', 'warning');
      setSection('projects');
      return;
    }
    if (!activeProject.runCommand) {
      toast('No run command configured yet. Opening Code Studio.', 'info');
      setSection('code-studio');
      return;
    }
    try {
      await window.devos.studio.startProcess({
        projectId: activeProject.id,
        label: activeProject.name,
        command: activeProject.runCommand,
        cwd: activeProject.path,
        port: activeProject.devPort,
      });
      toast(`Started "${activeProject.name}"`, 'success');
      setSection('code-studio');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to start project', 'error');
    }
  };

  return (
    <header className="topbar">
      <button type="button" className="topbar-search" onClick={() => setSearchOpen(true)}>
        <Search size={14} />
        <span style={{ flex: 1, textAlign: 'left' }}>Search projects, tools, APIs, docs...</span>
        <span className="kbd">Ctrl+K</span>
      </button>

      <div className="topbar-actions">
        {projects.length > 0 && (
          <select
            className="select"
            style={{ width: 190, padding: '5px 8px', fontSize: 12.5 }}
            value={activeProjectId || ''}
            onChange={(e) => setActiveProjectId(e.target.value || null)}
            aria-label="Active project"
          >
            {projects.filter((p) => !p.archived).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}

        <button type="button" className="btn btn-primary btn-sm" onClick={handleQuickRun} title="Run active project">
          <Play size={13} /> Run
        </button>

        <button type="button" className="btn btn-sm" onClick={() => setCommandPaletteOpen(true)} title="Open Command Palette">
          <Command size={13} />
          <span className="kbd">Ctrl+Shift+P</span>
        </button>

        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOnboardingOpen(true)} title="5-Minute Getting Started Guide">
          <HelpCircle size={15} />
        </button>
      </div>
    </header>
  );
}
