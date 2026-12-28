import fs from 'fs';
import { AutomationLog, AutomationRule } from '../../shared/types';
import { execute, queryAll, queryOne } from '../store/database';
import { createProjectBackup, getProject, inspectProjectDir } from './projects';
import { runProjectTest } from './testingLab';
import { logActivity } from './activity';
import { nowIso, runShellString, uid } from './utils';

interface AutoRow {
  id: string;
  name: string;
  description: string;
  project_id: string | null;
  enabled: number;
  trigger_type: AutomationRule['triggerType'];
  trigger_config: string;
  action_type: AutomationRule['actionType'];
  action_config: string;
  last_run_at: string | null;
  last_status: AutomationRule['lastStatus'];
  created_at: string;
}

function mapRule(r: AutoRow): AutomationRule {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    projectId: r.project_id,
    enabled: r.enabled === 1,
    triggerType: r.trigger_type,
    triggerConfig: r.trigger_config,
    actionType: r.action_type,
    actionConfig: r.action_config,
    lastRunAt: r.last_run_at,
    lastStatus: r.last_status,
    createdAt: r.created_at,
  };
}

export function listAutomations(): AutomationRule[] {
  return queryAll<AutoRow>('SELECT * FROM automations ORDER BY created_at DESC').map(mapRule);
}

export function createAutomation(input: {
  name: string;
  description?: string;
  projectId: string | null;
  triggerType: AutomationRule['triggerType'];
  triggerConfig?: string;
  actionType: AutomationRule['actionType'];
  actionConfig?: string;
}): AutomationRule {
  const rule: AutomationRule = {
    id: uid('auto'),
    name: input.name.trim(),
    description: input.description?.trim() || '',
    projectId: input.projectId,
    enabled: true,
    triggerType: input.triggerType,
    triggerConfig: input.triggerConfig || '',
    actionType: input.actionType,
    actionConfig: input.actionConfig || '',
    lastRunAt: null,
    lastStatus: 'never',
    createdAt: nowIso(),
  };
  execute(
    `INSERT INTO automations (id, name, description, project_id, enabled, trigger_type, trigger_config, action_type, action_config, last_run_at, last_status, created_at)
     VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, NULL, 'never', ?)`,
    [
      rule.id, rule.name, rule.description, rule.projectId, rule.triggerType,
      rule.triggerConfig, rule.actionType, rule.actionConfig, rule.createdAt,
    ]
  );
  logActivity('automation', 'info', `Created automation "${rule.name}"`, `${rule.triggerType} → ${rule.actionType}`, rule.projectId);
  return rule;
}

export function toggleAutomation(id: string, enabled: boolean): void {
  execute('UPDATE automations SET enabled = ? WHERE id = ?', [enabled ? 1 : 0, id]);
}

export function deleteAutomation(id: string): void {
  execute('DELETE FROM automation_logs WHERE automation_id = ?', [id]);
  execute('DELETE FROM automations WHERE id = ?', [id]);
}

export async function runAutomation(id: string, backupRootDir: string): Promise<AutomationLog> {
  const row = queryOne<AutoRow>('SELECT * FROM automations WHERE id = ?', [id]);
  if (!row) throw new Error('Automation not found.');
  const rule = mapRule(row);
  const started = Date.now();
  let status: 'succeeded' | 'failed' = 'succeeded';
  let output = '';

  try {
    if (rule.actionType === 'backup-project') {
      if (!rule.projectId) throw new Error('Select a project to back up.');
      const bkp = createProjectBackup(rule.projectId, backupRootDir, `Auto: ${rule.name}`);
      output = `Created backup "${bkp.label}" (${bkp.fileCount} files, ${bkp.sizeBytes} bytes).`;
    } else if (rule.actionType === 'run-tests') {
      if (!rule.projectId) throw new Error('Select a project to run tests.');
      const run = await runProjectTest(rule.projectId, rule.actionConfig || undefined, 'unit');
      status = run.status === 'passed' ? 'succeeded' : 'failed';
      output = `${run.explanation}\n\n${run.output.slice(0, 2000)}`;
    } else if (rule.actionType === 'check-deps') {
      if (!rule.projectId) throw new Error('Select a project to check dependencies.');
      const proj = getProject(rule.projectId);
      if (!proj) throw new Error('Project not found.');
      const info = await inspectProjectDir(proj.path);
      output = `Found ${info.dependencies.length} dependencies in ${proj.name} (${info.packageManager}).`;
    } else if (rule.actionType === 'generate-docs') {
      if (!rule.projectId) throw new Error('Select a project to generate docs.');
      const proj = getProject(rule.projectId);
      if (!proj) throw new Error('Project not found.');
      const info = await inspectProjectDir(proj.path);
      const md = [
        `# ${proj.name}`,
        '',
        proj.description,
        '',
        `- **Language:** ${info.language}`,
        `- **Framework:** ${info.framework}`,
        `- **Files:** ${info.fileCount}`,
        `- **Run Command:** \`${proj.runCommand || info.suggestedRunCommand || 'n/a'}\``,
        `- **Test Command:** \`${proj.testCommand || info.suggestedTestCommand || 'n/a'}\``,
        '',
        `_Generated automatically by DevOS at ${new Date().toLocaleString()}_`,
      ].join('\n');
      fs.writeFileSync(`${proj.path}\\DEVOS_OVERVIEW.md`, md, 'utf8');
      output = `Generated DEVOS_OVERVIEW.md in ${proj.path}`;
    } else {
      const proj = rule.projectId ? getProject(rule.projectId) : null;
      const cwd = proj?.path || process.cwd();
      const cmd = rule.actionConfig.trim() || 'echo Automation completed';
      const res = await runShellString(cmd, cwd, 60000);
      status = res.exitCode === 0 ? 'succeeded' : 'failed';
      output = [res.stdout, res.stderr].filter(Boolean).join('\n').trim() || `Exit code ${res.exitCode}`;
    }
  } catch (err) {
    status = 'failed';
    output = err instanceof Error ? err.message : String(err);
  }

  const log: AutomationLog = {
    id: uid('alog'),
    automationId: id,
    status,
    output: output.slice(0, 10000),
    durationMs: Date.now() - started,
    createdAt: nowIso(),
  };

  execute(
    'INSERT INTO automation_logs (id, automation_id, status, output, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [log.id, log.automationId, log.status, log.output, log.durationMs, log.createdAt]
  );
  execute('UPDATE automations SET last_run_at = ?, last_status = ? WHERE id = ?', [log.createdAt, status, id]);
  logActivity('automation', status === 'succeeded' ? 'success' : 'error', `Automation "${rule.name}" ${status}`, output.slice(0, 140), rule.projectId);
  return log;
}

export function listAutomationLogs(automationId?: string): AutomationLog[] {
  const rows = automationId
    ? queryAll<{ id: string; automation_id: string; status: 'succeeded' | 'failed'; output: string; duration_ms: number; created_at: string }>(
        'SELECT * FROM automation_logs WHERE automation_id = ? ORDER BY created_at DESC LIMIT 30',
        [automationId]
      )
    : queryAll<{ id: string; automation_id: string; status: 'succeeded' | 'failed'; output: string; duration_ms: number; created_at: string }>(
        'SELECT * FROM automation_logs ORDER BY created_at DESC LIMIT 50'
      );
  return rows.map((r) => ({
    id: r.id,
    automationId: r.automation_id,
    status: r.status,
    output: r.output,
    durationMs: r.duration_ms,
    createdAt: r.created_at,
  }));
}
