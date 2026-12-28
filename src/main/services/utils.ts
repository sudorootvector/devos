import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';

export function uid(prefix = 'id'): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function safeResolveInside(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, targetPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Access denied: path escapes project directory.');
  }
  return resolvedTarget;
}

export function sanitizeFolderName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'devos-project';
}

export interface CommandResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
}

export function runExec(
  command: string,
  args: string[],
  options: { cwd?: string; timeoutMs?: number; maxBytes?: number; shell?: boolean } = {}
): Promise<CommandResult> {
  const started = Date.now();
  const timeoutMs = options.timeoutMs ?? 15000;
  const maxBytes = options.maxBytes ?? 512 * 1024;

  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const child = spawn(command, args, {
      cwd: options.cwd || process.cwd(),
      shell: options.shell ?? false,
      windowsHide: true,
      env: process.env,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
    }, timeoutMs);

    const finish = (exitCode: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode,
        stdout,
        stderr,
        durationMs: Date.now() - started,
        timedOut,
      });
    };

    child.stdout?.on('data', (chunk: Buffer) => {
      if (stdout.length < maxBytes) stdout += chunk.toString('utf8').slice(0, maxBytes - stdout.length);
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length < maxBytes) stderr += chunk.toString('utf8').slice(0, maxBytes - stderr.length);
    });
    child.on('error', (err) => {
      stderr += (stderr ? '\n' : '') + err.message;
      finish(-1);
    });
    child.on('close', (code) => finish(code));
  });
}

export function runShellString(
  commandLine: string,
  cwd: string,
  timeoutMs = 60000
): Promise<CommandResult> {
  const isWin = process.platform === 'win32';
  const shellBin = isWin ? 'powershell.exe' : '/bin/sh';
  const shellArgs = isWin
    ? ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', commandLine]
    : ['-c', commandLine];
  return runExec(shellBin, shellArgs, { cwd, timeoutMs, shell: false });
}

export function copyDirRecursive(
  src: string,
  dest: string,
  ignoreNames = new Set(['node_modules', '.git', 'dist', 'release', '__pycache__', '.venv'])
): { fileCount: number; sizeBytes: number } {
  fs.mkdirSync(dest, { recursive: true });
  let fileCount = 0;
  let sizeBytes = 0;

  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (ignoreNames.has(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      const sub = copyDirRecursive(srcPath, destPath, ignoreNames);
      fileCount += sub.fileCount;
      sizeBytes += sub.sizeBytes;
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      const st = fs.statSync(destPath);
      fileCount += 1;
      sizeBytes += st.size;
    }
  }
  return { fileCount, sizeBytes };
}
