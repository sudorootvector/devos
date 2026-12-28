import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');

test('built renderer and main artifacts exist', () => {
  assert.ok(fs.existsSync(path.join(root, 'dist', 'index.html')), 'dist/index.html should exist');
  assert.ok(fs.existsSync(path.join(root, 'dist-electron', 'main', 'index.js')), 'dist-electron/main/index.js should exist');
  assert.ok(fs.existsSync(path.join(root, 'dist-electron', 'main', 'preload.js')), 'dist-electron/main/preload.js should exist');
});

test('SQLite database initializes and persists cleanly', async () => {
  const { initDatabase, execute, queryAll, closeDatabase } = require(path.join(root, 'dist-electron', 'main', 'store', 'database.js'));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'devos-test-'));
  try {
    await initDatabase(tmpDir);
    execute("INSERT INTO settings (key, value) VALUES ('test_key', 'test_val')");
    const rows = queryAll("SELECT value FROM settings WHERE key = 'test_key'");
    assert.equal(rows[0].value, 'test_val');
    closeDatabase();
    assert.ok(fs.existsSync(path.join(tmpDir, 'devos.sqlite')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('safeResolveInside blocks path traversal', () => {
  const { safeResolveInside } = require(path.join(root, 'dist-electron', 'main', 'services', 'utils.js'));
  const base = path.join(os.tmpdir(), 'devos-safe');
  const ok = safeResolveInside(base, 'src/index.js');
  assert.ok(ok.startsWith(path.resolve(base)));
  assert.throws(() => safeResolveInside(base, '../../etc/passwd'), /Access denied/);
});

test('destructive SQL detector flags dangerous statements', () => {
  const { isDestructiveSql, explainSql } = require(path.join(root, 'dist-electron', 'main', 'services', 'databaseStudio.js'));
  assert.equal(isDestructiveSql('SELECT * FROM projects'), false);
  assert.equal(isDestructiveSql('DROP TABLE projects;'), true);
  assert.equal(isDestructiveSql('DELETE FROM projects WHERE id = 1'), true);
  assert.equal(isDestructiveSql('UPDATE projects SET name = "x"'), true);
  assert.ok(explainSql('SELECT * FROM users').includes('Reads rows'));
});

test('builtin API catalog contains curated entries', () => {
  const { BUILTIN_API_CATALOG } = require(path.join(root, 'dist-electron', 'shared', 'constants.js'));
  assert.ok(BUILTIN_API_CATALOG.length >= 6);
  assert.ok(BUILTIN_API_CATALOG.some((a) => a.id === 'github-rest'));
  assert.ok(BUILTIN_API_CATALOG.some((a) => a.id === 'open-meteo'));
});

test('CSV export escapes commas and quotes properly', () => {
  const { exportRowsToCsv } = require(path.join(root, 'dist-electron', 'main', 'services', 'databaseStudio.js'));
  const csv = exportRowsToCsv(['name', 'note'], [{ name: 'DevOS', note: 'Simple, "fast"' }]);
  assert.equal(csv, 'name,note\nDevOS,"Simple, ""fast"""');
});
