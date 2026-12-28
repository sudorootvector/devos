import fs from 'fs';
import path from 'path';
import { DeploymentRecord } from '../../shared/types';
import { execute, queryAll } from '../store/database';
import { getProject } from './projects';
import { checkToolExists } from './codeStudio';
import { logActivity } from './activity';
import { nowIso, runShellString, uid } from './utils';

interface DeployRow {
  id: string;
  project_id: string;
  provider: DeploymentRecord['provider'];
  environment: DeploymentRecord['environment'];
  command: string;
  status: DeploymentRecord['status'];
  duration_ms: number;
  logs: string;
  note: string;
  created_at: string;
}

function mapRow(r: DeployRow): DeploymentRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    provider: r.provider,
    environment: r.environment,
    command: r.command,
    status: r.status,
    durationMs: r.duration_ms,
    logs: r.logs,
    note: r.note,
    createdAt: r.created_at,
  };
}

export async function checkDeploymentReadiness(projectId: string): Promise<{
  checks: Array<{ label: string; ok: boolean; detail: string }>;
}> {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  const hasDir = fs.existsSync(proj.path);
  const hasDockerfile = hasDir && fs.existsSync(path.join(proj.path, 'Dockerfile'));
  const hasWorkflows = hasDir && fs.existsSync(path.join(proj.path, '.github', 'workflows'));
  const hasGit = hasDir && fs.existsSync(path.join(proj.path, '.git'));
  const hasEnv = hasDir && fs.existsSync(path.join(proj.path, '.env'));
  const [dockerBin, ghBin] = await Promise.all([checkToolExists('docker'), checkToolExists('gh')]);

  return {
    checks: [
      { label: 'Project folder exists', ok: hasDir, detail: proj.path },
      { label: 'Build command configured', ok: !!proj.buildCommand, detail: proj.buildCommand || 'Set a build command in Projects' },
      { label: 'Git repository initialized', ok: hasGit, detail: hasGit ? 'Ready for CI/CD workflows' : 'Run git init to enable GitHub Actions' },
      { label: 'Dockerfile present', ok: hasDockerfile, detail: hasDockerfile ? 'Container build ready' : 'Optional for Docker deployments' },
      { label: 'Docker CLI installed', ok: !!dockerBin, detail: dockerBin || 'Install Docker Desktop to build containers' },
      { label: 'GitHub Actions workflows', ok: hasWorkflows, detail: hasWorkflows ? 'Found .github/workflows' : 'Optional — add a workflow template' },
      { label: 'GitHub CLI (gh) installed', ok: !!ghBin, detail: ghBin || 'Install gh to inspect Actions runs' },
      { label: 'Environment (.env) file', ok: hasEnv, detail: hasEnv ? '.env detected (verify secrets are not committed)' : 'No .env file found' },
    ],
  };
}

export async function runDeploymentBuild(input: {
  projectId: string;
  provider: DeploymentRecord['provider'];
  environment: DeploymentRecord['environment'];
  command?: string;
  note?: string;
}): Promise<DeploymentRecord> {
  const proj = getProject(input.projectId);
  if (!proj) throw new Error('Project not found.');
  const command = input.command?.trim() || proj.buildCommand || 'echo Build command not configured';
  const res = await runShellString(command, proj.path, 90000);
  const status: DeploymentRecord['status'] = res.timedOut
    ? 'failed'
    : res.exitCode === 0
      ? input.provider === 'local-build' ? 'succeeded' : 'unverified'
      : 'failed';
  const logs = [res.stdout, res.stderr].filter(Boolean).join('\n').trim() || '(no output)';
  const record: DeploymentRecord = {
    id: uid('dep'),
    projectId: input.projectId,
    provider: input.provider,
    environment: input.environment,
    command,
    status,
    durationMs: res.durationMs,
    logs: logs.slice(0, 60000),
    note: input.note || (status === 'unverified' ? 'Command finished; verify live status with your provider.' : ''),
    createdAt: nowIso(),
  };

  execute(
    `INSERT INTO deployments (id, project_id, provider, environment, command, status, duration_ms, logs, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id, record.projectId, record.provider, record.environment,
      record.command, record.status, record.durationMs, record.logs,
      record.note, record.createdAt,
    ]
  );

  logActivity(
    'deployment',
    status === 'failed' ? 'error' : 'info',
    `Build ${status} (${input.environment}) — ${proj.name}`,
    command,
    input.projectId
  );

  return record;
}

export function listDeployments(projectId?: string): DeploymentRecord[] {
  const rows = projectId
    ? queryAll<DeployRow>('SELECT * FROM deployments WHERE project_id = ? ORDER BY created_at DESC LIMIT 50', [projectId])
    : queryAll<DeployRow>('SELECT * FROM deployments ORDER BY created_at DESC LIMIT 50');
  return rows.map(mapRow);
}
