import React from 'react';
import {
  Home,
  FolderKanban,
  Code2,
  Sparkles,
  Plug,
  Globe,
  Database,
  FlaskConical,
  Rocket,
  Workflow,
  BookMarked,
  Bell,
  Settings,
  GraduationCap,
  Sun,
  Moon,
  type LucideIcon,
} from 'lucide-react';
import { NavSection } from '@shared/types';
import { useApp } from '../store/useAppStore';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: LucideIcon }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'code-studio', label: 'Code Studio', icon: Code2 },
  { id: 'ai-sessions', label: 'AI Sessions', icon: Sparkles },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'api-universe', label: 'API Universe', icon: Globe },
  { id: 'database-studio', label: 'Database Studio', icon: Database },
  { id: 'testing-lab', label: 'Testing Lab', icon: FlaskConical },
  { id: 'deployments', label: 'Deployments', icon: Rocket },
  { id: 'automations', label: 'Automations', icon: Workflow },
  { id: 'snippets', label: 'Snippets & Templates', icon: BookMarked },
  { id: 'activity', label: 'Activity', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { section, setSection, settings, updateSettings } = useApp();

  return (
    <aside className="sidebar" aria-label="Primary Navigation">
      <div className="brand">
        <div className="brand-mark">D</div>
        <div>
          <div className="brand-name">DevOS</div>
          <div className="brand-sub">Unified Dev Environment</div>
        </div>
      </div>

      <nav className="nav-scroll">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={() => setSection(item.id)}
              title={item.label}
            >
              <Icon size={16} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className={`nav-item ${section === 'learning' ? 'active' : ''}`}
          onClick={() => setSection('learning')}
        >
          <GraduationCap size={16} />
          <span>Learning Centre</span>
        </button>

        <div className="mode-switch" role="group" aria-label="Experience Mode">
          <button
            type="button"
            className={settings.mode === 'beginner' ? 'active' : ''}
            onClick={() => updateSettings({ mode: 'beginner' })}
            title="Show essential beginner-friendly controls"
          >
            Beginner
          </button>
          <button
            type="button"
            className={settings.mode === 'advanced' ? 'active' : ''}
            onClick={() => updateSettings({ mode: 'advanced' })}
            title="Show all advanced developer controls"
          >
            Advanced
          </button>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          style={{ width: '100%' }}
          onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
        >
          {settings.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          <span>{settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </div>
    </aside>
  );
}
