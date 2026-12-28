import { SnippetItem } from '../../shared/types';
import { BUILTIN_SNIPPETS } from '../../shared/constants';
import { execute, queryAll } from '../store/database';
import { nowIso, uid } from './utils';

interface SnippetRow {
  id: string;
  title: string;
  kind: SnippetItem['kind'];
  language: string;
  collection: string;
  content: string;
  description: string;
  tags_json: string;
  created_at: string;
  updated_at: string;
}

function mapSnippet(r: SnippetRow): SnippetItem {
  let tags: string[] = [];
  try { tags = JSON.parse(r.tags_json || '[]'); } catch { tags = []; }
  return {
    id: r.id,
    title: r.title,
    kind: r.kind,
    language: r.language,
    collection: r.collection,
    content: r.content,
    description: r.description,
    tags,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function ensureBuiltinSnippets(): void {
  const count = queryAll<{ c: number }>('SELECT COUNT(*) as c FROM snippets')[0]?.c || 0;
  if (count > 0) return;
  for (const s of BUILTIN_SNIPPETS) {
    saveSnippet(s);
  }
}

export function listSnippets(): SnippetItem[] {
  ensureBuiltinSnippets();
  return queryAll<SnippetRow>('SELECT * FROM snippets ORDER BY updated_at DESC').map(mapSnippet);
}

export function saveSnippet(input: Omit<SnippetItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): SnippetItem {
  const now = nowIso();
  const id = input.id || uid('snip');
  const item: SnippetItem = {
    id,
    title: input.title.trim(),
    kind: input.kind,
    language: input.language || 'text',
    collection: input.collection || 'General',
    content: input.content,
    description: input.description || '',
    tags: input.tags || [],
    createdAt: now,
    updatedAt: now,
  };
  execute(
    `INSERT INTO snippets (id, title, kind, language, collection, content, description, tags_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title, kind = excluded.kind, language = excluded.language,
       collection = excluded.collection, content = excluded.content, description = excluded.description,
       tags_json = excluded.tags_json, updated_at = excluded.updated_at`,
    [
      item.id, item.title, item.kind, item.language, item.collection,
      item.content, item.description, JSON.stringify(item.tags), item.createdAt, item.updatedAt,
    ]
  );
  return item;
}

export function deleteSnippet(id: string): void {
  execute('DELETE FROM snippets WHERE id = ?', [id]);
}

export function exportSnippetsJson(): string {
  return JSON.stringify(listSnippets(), null, 2);
}

export function importSnippetsJson(rawJson: string): number {
  const parsed = JSON.parse(rawJson);
  if (!Array.isArray(parsed)) throw new Error('Expected a JSON array of snippets.');
  let count = 0;
  for (const item of parsed) {
    if (!item?.title || !item?.content) continue;
    saveSnippet({
      title: String(item.title),
      kind: item.kind || 'code',
      language: String(item.language || 'text'),
      collection: String(item.collection || 'Imported'),
      content: String(item.content),
      description: String(item.description || ''),
      tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    });
    count += 1;
  }
  return count;
}
