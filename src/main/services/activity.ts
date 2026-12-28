import { ActivityEvent } from '../../shared/types';
import { execute, queryAll } from '../store/database';
import { nowIso, uid } from './utils';

interface ActivityRow {
  id: string;
  category: ActivityEvent['category'];
  level: ActivityEvent['level'];
  title: string;
  message: string;
  project_id: string | null;
  read: number;
  created_at: string;
}

function mapRow(r: ActivityRow): ActivityEvent {
  return {
    id: r.id,
    category: r.category,
    level: r.level,
    title: r.title,
    message: r.message,
    projectId: r.project_id,
    read: r.read === 1,
    createdAt: r.created_at,
  };
}

export function logActivity(
  category: ActivityEvent['category'],
  level: ActivityEvent['level'],
  title: string,
  message: string,
  projectId: string | null = null
): ActivityEvent {
  const event: ActivityEvent = {
    id: uid('act'),
    category,
    level,
    title,
    message,
    projectId,
    read: false,
    createdAt: nowIso(),
  };
  execute(
    `INSERT INTO activity_events (id, category, level, title, message, project_id, read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
    [event.id, event.category, event.level, event.title, event.message, event.projectId, event.createdAt]
  );
  return event;
}

export function listActivity(limit = 100): ActivityEvent[] {
  const rows = queryAll<ActivityRow>(
    'SELECT * FROM activity_events ORDER BY created_at DESC LIMIT ?',
    [limit]
  );
  return rows.map(mapRow);
}

export function markActivityRead(id?: string): void {
  if (id) {
    execute('UPDATE activity_events SET read = 1 WHERE id = ?', [id]);
  } else {
    execute('UPDATE activity_events SET read = 1');
  }
}

export function clearActivity(): void {
  execute('DELETE FROM activity_events');
}
