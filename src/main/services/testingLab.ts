import { TestRun } from '../../shared/types';
import { execute, queryAll } from '../store/database';
import { getProject } from './projects';
import { executeSafeApiRequest } from './apiUniverse';
import { logActivity } from './activity';
import { nowIso, runShellString, uid } from './utils';

interface TestRunRow {
  id: string;
  project_id: string;
  command: string;
  kind: TestRun['kind'];
  status: TestRun['status'];
  passed_count: number;
  failed_count: number;
  skipped_count: number;
  duration_ms: number;
  output: string;
  explanation: string;
  created_at: string;
}

function mapRun(r: TestRunRow): TestRun {
  return {
    id: r.id,
    projectId: r.project_id,
    command: r.command,
    kind: r.kind,
    status: r.status,
    passedCount: r.passed_count,
    failedCount: r.failed_count,
    skippedCount: r.skipped_count,
    durationMs: r.duration_ms,
    output: r.output,
    explanation: r.explanation,
    createdAt: r.created_at,
  };
}

function parseTestOutput(output: string, exitCode: number | null): { passed: number; failed: number; skipped: number; explanation: string } {
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  // Node --test format
  const nodePass = output.match(/# pass (\d+)/i);
  const nodeFail = output.match(/# fail (\d+)/i);
  const nodeSkip = output.match(/# skipped (\d+)/i);
  if (nodePass || nodeFail) {
    passed = nodePass ? Number(nodePass[1]) : 0;
    failed = nodeFail ? Number(nodeFail[1]) : 0;
    skipped = nodeSkip ? Number(nodeSkip[1]) : 0;
  } else {
    // unittest / pytest fallback
    const ranMatch = output.match(/Ran (\d+) test/i);
    const failMatch = output.match(/failures=(\d+)/i);
    const errMatch = output.match(/errors=(\d+)/i);
    if (ranMatch) {
      const total = Number(ranMatch[1]);
      failed = (failMatch ? Number(failMatch[1]) : 0) + (errMatch ? Number(errMatch[1]) : 0);
      passed = Math.max(0, total - failed);
    }
  }

  let explanation = 'All checks completed cleanly with zero errors.';
  if (exitCode !== 0 || failed > 0) {
    if (/ENOENT|not recognized|cannot find/i.test(output)) {
      explanation = 'A required tool or file was not found. Check Integrations or verify the command path.';
    } else if (/SyntaxError/i.test(output)) {
      explanation = 'A syntax error prevented the code from running. Look at the line number in the output above.';
    } else if (/AssertionError|FAIL|AssertionError/i.test(output)) {
      explanation = 'One or more test assertions failed — actual output did not match what the test expected.';
    } else if (/vulnerabilit/i.test(output)) {
      explanation = 'Dependency audit found known security advisories. Review package versions and consider upgrading.';
    } else {
      explanation = `Command exited with code ${exitCode}. Inspect the final lines of the output for the root cause.`;
    }
  }
  return { passed, failed, skipped, explanation };
}

export async function runProjectTest(projectId: string, commandOverride?: string, kind: TestRun['kind'] = 'unit'): Promise<TestRun> {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  const command = commandOverride?.trim() || (kind === 'audit' ? 'npm audit --json' : proj.testCommand || 'node --test');

  const res = await runShellString(command, proj.path, 60000);
  const combined = [res.stdout, res.stderr].filter(Boolean).join('\n').trim() || '(no output)';
  const parsed = parseTestOutput(combined, res.exitCode);
  const status: TestRun['status'] = res.timedOut ? 'error' : res.exitCode === 0 ? 'passed' : 'failed';

  const run: TestRun = {
    id: uid('tst'),
    projectId,
    command,
    kind,
    status,
    passedCount: parsed.passed,
    failedCount: parsed.failed,
    skippedCount: parsed.skipped,
    durationMs: res.durationMs,
    output: combined.slice(0, 60000),
    explanation: res.timedOut ? 'Test run timed out after 60 seconds.' : parsed.explanation,
    createdAt: nowIso(),
  };

  execute(
    `INSERT INTO test_runs (id, project_id, command, kind, status, passed_count, failed_count, skipped_count, duration_ms, output, explanation, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      run.id, run.projectId, run.command, run.kind, run.status,
      run.passedCount, run.failedCount, run.skippedCount, run.durationMs,
      run.output, run.explanation, run.createdAt,
    ]
  );

  logActivity(
    'test',
    status === 'passed' ? 'success' : 'error',
    `${kind === 'audit' ? 'Dependency audit' : 'Tests'} ${status} — ${proj.name}`,
    run.explanation,
    projectId
  );

  return run;
}

export async function runQuickApiSmokeTest(projectId: string, url: string): Promise<TestRun> {
  const res = await executeSafeApiRequest({ method: 'GET', url, allowLocalTesting: true });
  const status: TestRun['status'] = res.ok ? 'passed' : 'failed';
  const run: TestRun = {
    id: uid('tst'),
    projectId,
    command: `GET ${url}`,
    kind: 'api',
    status,
    passedCount: res.ok ? 1 : 0,
    failedCount: res.ok ? 0 : 1,
    skippedCount: 0,
    durationMs: res.durationMs,
    output: res.error || `HTTP ${res.status} ${res.statusText}\n\n${res.body.slice(0, 2000)}`,
    explanation: res.ok
      ? `Endpoint responded with HTTP ${res.status} in ${res.durationMs}ms.`
      : res.error || `Endpoint returned HTTP ${res.status} (${res.statusText}).`,
    createdAt: nowIso(),
  };
  execute(
    `INSERT INTO test_runs (id, project_id, command, kind, status, passed_count, failed_count, skipped_count, duration_ms, output, explanation, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      run.id, run.projectId, run.command, run.kind, run.status,
      run.passedCount, run.failedCount, run.skippedCount, run.durationMs,
      run.output, run.explanation, run.createdAt,
    ]
  );
  return run;
}

export function listTestRuns(projectId?: string): TestRun[] {
  const rows = projectId
    ? queryAll<TestRunRow>('SELECT * FROM test_runs WHERE project_id = ? ORDER BY created_at DESC LIMIT 50', [projectId])
    : queryAll<TestRunRow>('SELECT * FROM test_runs ORDER BY created_at DESC LIMIT 50');
  return rows.map(mapRun);
}
