import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppSettings, NavSection, Project } from '@shared/types';
import { DEFAULT_SETTINGS } from '@shared/constants';

export interface ToastMessage {
  id: string;
  level: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

interface AppContextValue {
  section: NavSection;
  setSection: (s: NavSection) => void;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  projects: Project[];
  refreshProjects: () => Promise<void>;
  activeProjectId: string | null;
  setActiveProjectId: (id: string | null) => void;
  activeProject: Project | null;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  toast: (text: string, level?: ToastMessage['level']) => void;
  dismissToast: (id: string) => void;
  ready: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [section, setSection] = useState<NavSection>('home');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [ready, setReady] = useState(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((text: string, level: ToastMessage['level'] = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-4), { id, level, text }]);
    setTimeout(() => dismissToast(id), 4200);
  }, [dismissToast]);

  const refreshProjects = useCallback(async () => {
    const list = (await window.devos.projects.list(true)) as Project[];
    setProjects(list);
    setActiveProjectId((curr) => {
      if (curr && list.some((p) => p.id === curr)) return curr;
      const firstActive = list.find((p) => !p.archived) || list[0];
      return firstActive?.id ?? null;
    });
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const next = (await window.devos.settings.update(patch as Record<string, unknown>)) as AppSettings;
    setSettings(next);
    document.documentElement.setAttribute('data-theme', next.theme);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const s = (await window.devos.settings.get()) as AppSettings;
        setSettings(s);
        document.documentElement.setAttribute('data-theme', s.theme);
        if (!s.onboardingCompleted) {
          setOnboardingOpen(true);
        }
        await refreshProjects();
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to initialize DevOS', 'error');
      } finally {
        setReady(true);
      }
    })();
  }, [refreshProjects, toast]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId) || null;

  return (
    <AppContext.Provider
      value={{
        section,
        setSection,
        settings,
        updateSettings,
        projects,
        refreshProjects,
        activeProjectId,
        setActiveProjectId,
        activeProject,
        commandPaletteOpen,
        setCommandPaletteOpen,
        searchOpen,
        setSearchOpen,
        onboardingOpen,
        setOnboardingOpen,
        toasts,
        toast,
        dismissToast,
        ready,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
