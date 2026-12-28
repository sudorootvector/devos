import fs from 'fs';
import path from 'path';

const REDACT_KEYS = /api[_-]?key|token|secret|password|authorization|credential/i;

function redact(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .replace(/(Bearer\s+)[A-Za-z0-9._\-+/=]+/gi, '$1[REDACTED]')
      .replace(/(sk-[A-Za-z0-9]{10,})/g, '[REDACTED_KEY]');
  }
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = REDACT_KEYS.test(k) ? '[REDACTED]' : redact(v);
    }
    return out;
  }
  return value;
}

class Logger {
  private logFilePath: string | null = null;

  init(userDataDir: string): void {
    const dir = path.join(userDataDir, 'logs');
    fs.mkdirSync(dir, { recursive: true });
    this.logFilePath = path.join(dir, 'devos.log');
  }

  private write(level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG', scope: string, message: string, meta?: unknown): void {
    const entry = {
      ts: new Date().toISOString(),
      level,
      scope,
      message: redact(message),
      ...(meta !== undefined ? { meta: redact(meta) } : {}),
    };
    const line = JSON.stringify(entry);
    if (level === 'ERROR') {
      console.error(`[${scope}]`, message, meta ?? '');
    } else if (level === 'WARN') {
      console.warn(`[${scope}]`, message);
    }
    if (this.logFilePath) {
      try {
        fs.appendFileSync(this.logFilePath, line + '\n', 'utf8');
      } catch {
        // Never crash app due to logging failure
      }
    }
  }

  info(scope: string, message: string, meta?: unknown): void {
    this.write('INFO', scope, message, meta);
  }
  warn(scope: string, message: string, meta?: unknown): void {
    this.write('WARN', scope, message, meta);
  }
  error(scope: string, message: string, meta?: unknown): void {
    this.write('ERROR', scope, message, meta);
  }
  debug(scope: string, message: string, meta?: unknown): void {
    this.write('DEBUG', scope, message, meta);
  }
}

export const logger = new Logger();
