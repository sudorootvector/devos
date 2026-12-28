import path from 'path';
import os from 'os';
import { AppSettings } from '../../shared/types';
import { DEFAULT_HOME_WIDGETS, DEFAULT_SETTINGS } from '../../shared/constants';
import { execute, queryAll } from '../store/database';

export function getDefaultProjectsDir(): string {
  return path.join(os.homedir(), 'DevOSProjects');
}

export function getSettings(): AppSettings {
  const rows = queryAll<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const raw = map.get('app_settings');
  if (!raw) {
    return {
      ...DEFAULT_SETTINGS,
      defaultProjectsDir: getDefaultProjectsDir(),
      homeWidgets: DEFAULT_HOME_WIDGETS,
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      defaultProjectsDir: parsed.defaultProjectsDir || getDefaultProjectsDir(),
      homeWidgets:
        Array.isArray(parsed.homeWidgets) && parsed.homeWidgets.length > 0
          ? parsed.homeWidgets
          : DEFAULT_HOME_WIDGETS,
      learningProgress: Array.isArray(parsed.learningProgress) ? parsed.learningProgress : [],
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      defaultProjectsDir: getDefaultProjectsDir(),
      homeWidgets: DEFAULT_HOME_WIDGETS,
    };
  }
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const current = getSettings();
  const next: AppSettings = {
    ...current,
    ...patch,
    defaultProjectsDir: patch.defaultProjectsDir !== undefined
      ? patch.defaultProjectsDir || getDefaultProjectsDir()
      : current.defaultProjectsDir,
  };
  execute(
    `INSERT INTO settings (key, value) VALUES ('app_settings', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [JSON.stringify(next)]
  );
  return next;
}
