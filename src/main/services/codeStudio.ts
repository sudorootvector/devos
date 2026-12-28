import fs from 'fs';
import path from 'path';
import { ChildProcess, spawn } from 'child_process';
import { shell } from 'electron';
import { FileNode, RunningProcess } from '../../shared/types';
import { getProject } from './projects';
import { getSettings } from './settings';
import { logActivity } from './activity';
import { nowIso, runExec, safeResolveInside, uid } from './utils';

const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', 'release', '__pycache__', '.venv']);
const processes = new Map<string, { info: RunningProcess; child: ChildProcess }>();

export function getFileTree(projectId: string, maxDepth = 4): FileNode[] {
  const proj = getProject(projectId);
  if (!proj || !fs.existsSync(proj.path)) return [];

  const build = (dir: string, depth: number): FileNode[] => {
    if (depth > maxDepth) return [];
    let items: fs.Dirent[] = [];
    try { items = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
    const nodes: FileNode[] = [];
    for (const item of items) {
      if (IGNORE_DIRS.has(item.name)) continue;
      const full = path.join(dir, item.name);
      const rel = path.relative(proj.path, full);
      if (item.isDirectory()) {
        nodes.push({
          name: item.name,
          path: full,
          relativePath: rel,
          isDirectory: true,
          size: 0,
          children: build(full, depth + 1),
        });
      } else if (item.isFile()) {
        let size = 0;
        try { size = fs.statSync(full).size; } catch { /* ignore */ }
        nodes.push({
          name: item.name,
          path: full,
          relativePath: rel,
          isDirectory: false,
          size,
        });
      }
    }
    return nodes.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  };

  return build(proj.path, 0);
}

export function readProjectFile(projectId: string, relativePath: string): string {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  const full = safeResolveInside(proj.path, relativePath);
  if (!fs.existsSync(full)) throw new Error('File not found.');
  const stat = fs.statSync(full);
  if (stat.size > 1024 * 1024 * 2) throw new Error('File exceeds 2 MB viewer limit.');
  return fs.readFileSync(full, 'utf8');
}

export function writeProjectFile(projectId: string, relativePath: string, content: string): void {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  const full = safeResolveInside(proj.path, relativePath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

export function createProjectEntry(projectId: string, relativePath: string, isDirectory: boolean): void {
  const proj = getProject(projectId);
  if (!proj) throw new Error('Project not found.');
  const full = safeResolveInside(proj.path, relativePath);
  if (isDirectory) {
    fs.mkdirSync(full, { recursive: true });
  } else {
    fs.mkdirSync(path.dirname(full), { recursive: true });
    if (!fs.existsSync(full)) fs.writeFileSync(full, '', 'utf8');
  }
}

export async function openInVSCode(folderPath: string, filePath?: string): Promise<{ ok: boolean; message: string }> {
  const settings = getSettings();
  const candidates = [settings.vscodePath, 'code', 'code.cmd'].filter(Boolean);

  for (const bin of candidates) {
    const args = filePath ? [folderPath, filePath] : [folderPath];
    try {
      const child = spawn(bin, args, { detached: true, stdio: 'ignore', shell: process.platform === 'win32', windowsHide: true });
      child.unref();
      logActivity('project', 'info', 'Opened in VS Code', folderPath, null);
      return { ok: true, message: `Launched VS Code (${bin})` };
    } catch {
      // try next candidate
    }
  }
  return { ok: false, message: 'Visual Studio Code ("code") was not found in PATH. Configure its path in Settings.' };
}

export async function openTerminalAt(folderPath: string, terminal?: string): Promise<{ ok: boolean; message: string }> {
  const chosen = terminal || getSettings().defaultTerminal || 'powershell';
  try {
    if (process.platform === 'win32') {
      if (chosen === 'cmd') {
        spawn('cmd.exe', ['/c', 'start', 'cmd.exe', '/K', `cd /d "${folderPath}"`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      } else if (chosen === 'git-bash') {
        const gitBash = 'C:\\Program Files\\Git\\git-bash.exe';
        if (fs.existsSync(gitBash)) {
          spawn(gitBash, [`--cd=${folderPath}`], { detached: true, stdio: 'ignore' }).unref();
        } else {
          return { ok: false, message: 'Git Bash executable not found at default path.' };
        }
      } else if (chosen === 'wsl') {
        spawn('cmd.exe', ['/c', 'start', 'wsl.exe', '--cd', folderPath], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      } else {
        spawn('cmd.exe', ['/c', 'start', 'powershell.exe', '-NoExit', '-Command', `Set-Location -LiteralPath '${folderPath.replace(/'/g, "''")}'`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      }
      return { ok: true, message: `Opened ${chosen} at ${folderPath}` };
    }
    return { ok: false, message: 'External terminal launch is optimized for Windows.' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

export async function openFolderInExplorer(folderPath: string): Promise<void> {
  await shell.openPath(folderPath);
}

export function startProjectProcess(input: {
  projectId: string | null;
  label: string;
  command: string;
  cwd: string;
  port?: number | null;
}): RunningProcess {
  const id = uid('proc');
  const isWin = process.platform === 'win32';
  const shellBin = isWin ? 'powershell.exe' : '/bin/sh';
  const shellArgs = isWin
    ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', input.command]
    : ['-c', input.command];

  const info: RunningProcess = {
    id,
    projectId: input.projectId,
    label: input.label,
    command: input.command,
    cwd: input.cwd,
    pid: null,
    status: 'running',
    port: input.port ?? null,
    url: input.port ? `http://localhost:${input.port}` : null,
    startedAt: nowIso(),
    logs: [`> ${input.command}`],
  };

  const child = spawn(shellBin, shellArgs, {
    cwd: input.cwd,
    windowsHide: true,
    env: process.env,
  });
  info.pid = child.pid ?? null;

  const appendLog = (text: string) => {
    const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
    for (const line of lines) {
      info.logs.push(line);
      if (!info.url) {
        const match = line.match(/https?:\/\/(?:localhost|127\.0\.0\.1):(\d{2,5})/i);
        if (match) {
          info.port = Number(match[1]);
          info.url = `http://localhost:${match[1]}`;
        }
      }
    }
    if (info.logs.length > 400) {
      info.logs = info.logs.slice(-400);
    }
  };

  child.stdout?.on('data', (chunk: Buffer) => appendLog(chunk.toString('utf8')));
  child.stderr?.on('data', (chunk: Buffer) => appendLog(chunk.toString('utf8')));
  child.on('error', (err) => {
    info.status = 'error';
    appendLog(`[error] ${err.message}`);
  });
  child.on('close', (code) => {
    info.status = code === 0 ? 'stopped' : 'error';
    appendLog(`[process exited with code ${code ?? 'unknown'}]`);
  });

  processes.set(id, { info, child });
  logActivity('build', 'info', `Started "${input.label}"`, input.command, input.projectId);
  return { ...info, logs: [...info.logs] };
}

export function stopProjectProcess(id: string): boolean {
  const entry = processes.get(id);
  if (!entry) return false;
  try {
    if (process.platform === 'win32' && entry.child.pid) {
      spawn('taskkill', ['/pid', String(entry.child.pid), '/f', '/t'], { windowsHide: true });
    } else {
      entry.child.kill('SIGTERM');
    }
    entry.info.status = 'stopped';
    entry.info.logs.push('[stopped by user]');
    return true;
  } catch {
    return false;
  }
}

export function listRunningProcesses(): RunningProcess[] {
  return Array.from(processes.values()).map((p) => ({
    ...p.info,
    logs: [...p.info.logs],
  }));
}

export function stopAllProcesses(): void {
  for (const id of processes.keys()) {
    stopProjectProcess(id);
  }
}

export async function checkToolExists(bin: string): Promise<string | null> {
  const cmd = process.platform === 'win32' ? 'where.exe' : 'which';
  const res = await runExec(cmd, [bin], { timeoutMs: 3000 });
  if (res.exitCode !== 0) return null;
  return res.stdout.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() || null;
}
