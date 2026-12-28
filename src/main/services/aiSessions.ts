import fs from 'fs';
import path from 'path';
import { AIMessage, AISession, ProposedFileChange } from '../../shared/types';
import { execute, queryAll, queryOne } from '../store/database';
import { getProject, inspectProjectDir } from './projects';
import { checkToolExists } from './codeStudio';
import { getSettings } from './settings';
import { logActivity } from './activity';
import { nowIso, runExec, safeResolveInside, uid } from './utils';

interface SessionRow {
  id: string;
  project_id: string | null;
  title: string;
  provider: 'opencode' | 'local-assistant';
  model: string;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  proposed_changes_json: string | null;
  suggested_command: string | null;
  created_at: string;
}

function mapSession(r: SessionRow): AISession {
  return {
    id: r.id,
    projectId: r.project_id,
    title: r.title,
    provider: r.provider,
    model: r.model,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapMessage(r: MessageRow): AIMessage {
  let proposedChanges: ProposedFileChange[] | undefined;
  if (r.proposed_changes_json) {
    try { proposedChanges = JSON.parse(r.proposed_changes_json); } catch { /* ignore */ }
  }
  return {
    id: r.id,
    sessionId: r.session_id,
    role: r.role,
    content: r.content,
    proposedChanges,
    suggestedCommand: r.suggested_command || undefined,
    createdAt: r.created_at,
  };
}

export async function getOpenCodeStatus(): Promise<{ installed: boolean; path: string | null; version: string | null }> {
  const settings = getSettings();
  let binPath = settings.opencodePath && fs.existsSync(settings.opencodePath) ? settings.opencodePath : null;
  if (!binPath) binPath = await checkToolExists('opencode');
  if (!binPath) return { installed: false, path: null, version: null };
  const res = await runExec(binPath, ['--version'], { timeoutMs: 4000, shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(binPath) });
  return {
    installed: true,
    path: binPath,
    version: res.stdout.trim() || res.stderr.trim() || 'installed',
  };
}

export function listAISessions(projectId?: string | null): AISession[] {
  const rows = projectId
    ? queryAll<SessionRow>('SELECT * FROM ai_sessions WHERE project_id = ? ORDER BY updated_at DESC', [projectId])
    : queryAll<SessionRow>('SELECT * FROM ai_sessions ORDER BY updated_at DESC');
  return rows.map(mapSession);
}

export function createAISession(input: { projectId: string | null; title: string; model?: string }): AISession {
  const now = nowIso();
  const session: AISession = {
    id: uid('ai'),
    projectId: input.projectId,
    title: input.title.trim() || 'New Coding Session',
    provider: 'opencode',
    model: input.model || 'default',
    createdAt: now,
    updatedAt: now,
  };
  execute(
    `INSERT INTO ai_sessions (id, project_id, title, provider, model, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [session.id, session.projectId, session.title, session.provider, session.model, session.createdAt, session.updatedAt]
  );
  logActivity('ai', 'info', `Started AI session "${session.title}"`, 'OpenCode session ready.', session.projectId);
  return session;
}

export function deleteAISession(sessionId: string): void {
  execute('DELETE FROM ai_messages WHERE session_id = ?', [sessionId]);
  execute('DELETE FROM ai_sessions WHERE id = ?', [sessionId]);
}

export function getSessionMessages(sessionId: string): AIMessage[] {
  const rows = queryAll<MessageRow>(
    'SELECT * FROM ai_messages WHERE session_id = ? ORDER BY created_at ASC',
    [sessionId]
  );
  return rows.map(mapMessage);
}

function saveMessage(msg: AIMessage): void {
  execute(
    `INSERT INTO ai_messages (id, session_id, role, content, proposed_changes_json, suggested_command, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      msg.id,
      msg.sessionId,
      msg.role,
      msg.content,
      msg.proposedChanges ? JSON.stringify(msg.proposedChanges) : null,
      msg.suggestedCommand ?? null,
      msg.createdAt,
    ]
  );
  execute('UPDATE ai_sessions SET updated_at = ? WHERE id = ?', [msg.createdAt, msg.sessionId]);
}

export async function sendAIMessage(sessionId: string, userPrompt: string): Promise<{ userMessage: AIMessage; assistantMessage: AIMessage }> {
  const sessionRow = queryOne<SessionRow>('SELECT * FROM ai_sessions WHERE id = ?', [sessionId]);
  if (!sessionRow) throw new Error('AI session not found.');
  const session = mapSession(sessionRow);

  const userMessage: AIMessage = {
    id: uid('msg'),
    sessionId,
    role: 'user',
    content: userPrompt.trim(),
    createdAt: nowIso(),
  };
  saveMessage(userMessage);

  const project = session.projectId ? getProject(session.projectId) : null;
  const openCode = await getOpenCodeStatus();
  let assistantText = '';
  let suggestedCommand: string | undefined;

  if (openCode.installed && openCode.path) {
    const contextPrefix = project
      ? `Project: ${project.name} (${project.language}/${project.framework}) at ${project.path}\n\n`
      : '';
    const res = await runExec(openCode.path, ['run', `${contextPrefix}${userPrompt}`], {
      cwd: project?.path || process.cwd(),
      timeoutMs: 30000,
      shell: process.platform === 'win32' && /\.(cmd|bat)$/i.test(openCode.path),
    });
    if (res.exitCode === 0 && res.stdout.trim()) {
      assistantText = res.stdout.trim();
    } else {
      assistantText = [
        `OpenCode CLI was found (${openCode.version}), but returned an error or needs authentication:`,
        res.stderr.trim() || res.stdout.trim() || `Exit code ${res.exitCode}`,
        '',
        'To connect OpenCode:',
        '1. Open a terminal and run `opencode auth login`',
        '2. Re-try your prompt here.',
      ].join('\n');
    }
  } else {
    // Honest, genuinely useful local project-aware analysis when OpenCode CLI is not yet installed
    if (project && fs.existsSync(project.path)) {
      const inspection = await inspectProjectDir(project.path);
      const lower = userPrompt.toLowerCase();
      if (lower.includes('summar') || lower.includes('overview') || lower.includes('explain project')) {
        assistantText = [
          `**Project Summary — ${project.name}**`,
          `- Language / Framework: ${inspection.language} (${inspection.framework})`,
          `- Files detected: ${inspection.fileCount}`,
          `- Dependencies: ${inspection.dependencies.length} (${inspection.dependencies.slice(0, 6).map((d) => d.name).join(', ') || 'none'})`,
          `- Git: ${inspection.git.isRepo ? `branch \`${inspection.git.branch}\`, ${inspection.git.dirty ? 'uncommitted changes' : 'clean'}` : 'not initialized'}`,
          `- Suggested run command: \`${project.runCommand || inspection.suggestedRunCommand || 'configure in Project settings'}\``,
          '',
          '_Note: OpenCode CLI is not installed yet on this PC, so this response was generated from local project inspection. Install OpenCode (`npm install -g opencode-ai`) and run `opencode auth login` for full AI code generation._',
        ].join('\n');
        suggestedCommand = project.runCommand || inspection.suggestedRunCommand || undefined;
      } else if (lower.includes('test') || lower.includes('debug')) {
        assistantText = [
          `**Testing & Debugging Guidance for ${project.name}**`,
          `- Detected test command: \`${project.testCommand || inspection.suggestedTestCommand || 'none configured'}\``,
          '- Open **Testing Lab** to run tests and view structured failure explanations.',
          '- Check recent files: ' + (inspection.recentFiles.slice(0, 5).map((f) => `\`${f.relativePath}\``).join(', ') || 'none'),
          '',
          '_OpenCode CLI is not installed yet. Install it to enable live AI debugging and automated code diffs._',
        ].join('\n');
        suggestedCommand = project.testCommand || inspection.suggestedTestCommand || undefined;
      } else {
        assistantText = [
          `OpenCode CLI is **not currently installed** on this machine, so DevOS cannot run a live AI model yet.`,
          '',
          '**How to connect OpenCode:**',
          '1. Install it via terminal: `npm install -g opencode-ai`',
          '2. Authenticate: `opencode auth login`',
          '3. Return to **Integrations** and click **Re-check Health**.',
          '',
          `**Local Context Available for "${project.name}":**`,
          `- Language: ${inspection.language} / ${inspection.framework}`,
          `- Run command: \`${project.runCommand || 'not set'}\``,
          `- Test command: \`${project.testCommand || 'not set'}\``,
          `- Files: ${inspection.fileCount}`,
        ].join('\n');
      }
    } else {
      assistantText = [
        'OpenCode CLI is **not installed** on this system yet.',
        '',
        'Install OpenCode to enable live AI coding, refactoring, diff previews, and test generation:',
        '- `npm install -g opencode-ai`',
        '- `opencode auth login`',
        '',
        'Tip: Select a project for this session to unlock local project summaries even while offline.',
      ].join('\n');
    }
  }

  const assistantMessage: AIMessage = {
    id: uid('msg'),
    sessionId,
    role: 'assistant',
    content: assistantText,
    suggestedCommand,
    createdAt: nowIso(),
  };
  saveMessage(assistantMessage);
  return { userMessage, assistantMessage };
}

export function applyProposedChange(messageId: string, changeId: string, decision: 'accepted' | 'rejected'): AIMessage {
  const row = queryOne<MessageRow>('SELECT * FROM ai_messages WHERE id = ?', [messageId]);
  if (!row) throw new Error('Message not found.');
  const msg = mapMessage(row);
  if (!msg.proposedChanges) throw new Error('No proposed changes on this message.');
  const change = msg.proposedChanges.find((c) => c.id === changeId);
  if (!change) throw new Error('Proposed change not found.');

  if (decision === 'accepted') {
    const sessionRow = queryOne<SessionRow>('SELECT * FROM ai_sessions WHERE id = ?', [msg.sessionId]);
    const proj = sessionRow?.project_id ? getProject(sessionRow.project_id) : null;
    if (!proj) throw new Error('No project linked to this session.');
    const safeTarget = safeResolveInside(proj.path, change.relativePath);
    fs.mkdirSync(path.dirname(safeTarget), { recursive: true });
    fs.writeFileSync(safeTarget, change.newContent, 'utf8');
    logActivity('ai', 'success', `Accepted AI edit: ${change.relativePath}`, change.description, proj.id);
  }
  change.status = decision;
  execute('UPDATE ai_messages SET proposed_changes_json = ? WHERE id = ?', [
    JSON.stringify(msg.proposedChanges),
    messageId,
  ]);
  return msg;
}
