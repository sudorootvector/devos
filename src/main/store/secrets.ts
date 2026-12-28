import { execute, queryOne } from './database';
import { logger } from '../logger';

function getSafeStorage(): Electron.SafeStorage | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const electron = require('electron');
    if (electron && typeof electron === 'object' && electron.safeStorage) {
      return electron.safeStorage;
    }
    return null;
  } catch {
    return null;
  }
}

export function setSecret(key: string, plaintext: string): void {
  let value = plaintext;
  let encrypted = 0;
  const safeStorage = getSafeStorage();

  try {
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      value = safeStorage.encryptString(plaintext).toString('base64');
      encrypted = 1;
    } else {
      logger.warn('secrets', 'OS encryption unavailable; storing base64-encoded fallback', { key });
      value = Buffer.from(plaintext, 'utf8').toString('base64');
      encrypted = 0;
    }
  } catch (err) {
    logger.warn('secrets', 'safeStorage failed; falling back to encoded storage', { key, err: String(err) });
    value = Buffer.from(plaintext, 'utf8').toString('base64');
    encrypted = 0;
  }

  execute(
    `INSERT INTO secrets (key, encrypted, value, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET encrypted = excluded.encrypted, value = excluded.value, updated_at = excluded.updated_at`,
    [key, encrypted, value, new Date().toISOString()]
  );
}

export function getSecret(key: string): string | null {
  const row = queryOne<{ encrypted: number; value: string }>(
    'SELECT encrypted, value FROM secrets WHERE key = ?',
    [key]
  );
  if (!row) return null;
  const safeStorage = getSafeStorage();

  try {
    if (row.encrypted === 1 && safeStorage && safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(row.value, 'base64'));
    }
    return Buffer.from(row.value, 'base64').toString('utf8');
  } catch (err) {
    logger.error('secrets', 'Failed to decrypt secret', { key, err: String(err) });
    return null;
  }
}

export function hasSecret(key: string): boolean {
  const row = queryOne<{ key: string }>('SELECT key FROM secrets WHERE key = ?', [key]);
  return !!row;
}

export function deleteSecret(key: string): void {
  execute('DELETE FROM secrets WHERE key = ?', [key]);
}
