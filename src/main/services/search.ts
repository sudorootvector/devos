import { SearchResult } from '../../shared/types';
import { GLOSSARY_TERMS, LEARNING_LESSONS } from '../../shared/constants';
import { listProjects } from './projects';
import { listAISessions } from './aiSessions';
import { listAPICatalog } from './apiUniverse';
import { listDBConnections } from './databaseStudio';
import { listSnippets } from './snippets';

const STATIC_COMMANDS: Array<{ id: string; title: string; subtitle: string; section: SearchResult['targetSection'] }> = [
  { id: 'nav-home', title: 'Go to Home', subtitle: 'Open the DevOS command centre', section: 'home' },
  { id: 'nav-projects', title: 'Go to Projects', subtitle: 'Create, import, and manage projects', section: 'projects' },
  { id: 'nav-code', title: 'Go to Code Studio', subtitle: 'Open files, launch VS Code, run dev servers', section: 'code-studio' },
  { id: 'nav-ai', title: 'Go to AI Sessions', subtitle: 'Ask OpenCode for assistance', section: 'ai-sessions' },
  { id: 'nav-integrations', title: 'Go to Integrations', subtitle: 'Detect and connect developer tools', section: 'integrations' },
  { id: 'nav-api', title: 'Go to API Universe', subtitle: 'Explore OpenAPI specifications and test endpoints', section: 'api-universe' },
  { id: 'nav-db', title: 'Go to Database Studio', subtitle: 'Browse tables and run SQL safely', section: 'database-studio' },
  { id: 'nav-test', title: 'Go to Testing Lab', subtitle: 'Run tests, audits, and API smoke checks', section: 'testing-lab' },
  { id: 'nav-deploy', title: 'Go to Deployments', subtitle: 'Run builds and check deployment readiness', section: 'deployments' },
  { id: 'nav-auto', title: 'Go to Automations', subtitle: 'Create and run visual workflows', section: 'automations' },
  { id: 'nav-snippets', title: 'Go to Snippets & Templates', subtitle: 'Reusable code, commands, and SQL', section: 'snippets' },
  { id: 'nav-activity', title: 'Go to Activity', subtitle: 'View logs and notifications', section: 'activity' },
  { id: 'nav-learning', title: 'Go to Learning Centre', subtitle: '5-minute guide, lessons, and glossary', section: 'learning' },
  { id: 'nav-settings', title: 'Go to Settings', subtitle: 'Theme, Beginner/Advanced mode, security', section: 'settings' },
];

export function globalSearch(query: string): SearchResult[] {
  const q = query.trim().toLowerCase();
  const results: SearchResult[] = [];

  for (const cmd of STATIC_COMMANDS) {
    if (!q || cmd.title.toLowerCase().includes(q) || cmd.subtitle.toLowerCase().includes(q)) {
      results.push({ id: cmd.id, category: 'command', title: cmd.title, subtitle: cmd.subtitle, targetSection: cmd.section });
    }
  }
  if (!q) return results.slice(0, 12);

  for (const p of listProjects(true)) {
    if (p.name.toLowerCase().includes(q) || p.language.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) {
      results.push({ id: p.id, category: 'project', title: p.name, subtitle: `${p.language} · ${p.framework}`, targetSection: 'projects', targetId: p.id });
    }
  }

  for (const s of listAISessions()) {
    if (s.title.toLowerCase().includes(q)) {
      results.push({ id: s.id, category: 'session', title: s.title, subtitle: 'AI Session', targetSection: 'ai-sessions', targetId: s.id });
    }
  }

  for (const api of listAPICatalog()) {
    if (api.title.toLowerCase().includes(q) || api.provider.toLowerCase().includes(q) || api.category.toLowerCase().includes(q)) {
      results.push({ id: api.id, category: 'api', title: api.title, subtitle: `${api.category} · ${api.authType}`, targetSection: 'api-universe', targetId: api.id });
    }
  }

  for (const db of listDBConnections()) {
    if (db.name.toLowerCase().includes(q) || db.type.toLowerCase().includes(q)) {
      results.push({ id: db.id, category: 'database', title: db.name, subtitle: db.type.toUpperCase(), targetSection: 'database-studio', targetId: db.id });
    }
  }

  for (const snip of listSnippets()) {
    if (snip.title.toLowerCase().includes(q) || snip.collection.toLowerCase().includes(q) || snip.tags.some((t) => t.toLowerCase().includes(q))) {
      results.push({ id: snip.id, category: 'snippet', title: snip.title, subtitle: `${snip.kind} · ${snip.collection}`, targetSection: 'snippets', targetId: snip.id });
    }
  }

  for (const l of LEARNING_LESSONS) {
    if (l.title.toLowerCase().includes(q) || l.summary.toLowerCase().includes(q)) {
      results.push({ id: l.id, category: 'doc', title: l.title, subtitle: `Learning · ${l.duration}`, targetSection: 'learning', targetId: l.id });
    }
  }

  for (const g of GLOSSARY_TERMS) {
    if (g.term.toLowerCase().includes(q) || g.meaning.toLowerCase().includes(q)) {
      results.push({ id: `term-${g.term}`, category: 'doc', title: g.term, subtitle: g.meaning, targetSection: 'learning' });
    }
  }

  return results.slice(0, 35);
}
