import fs from 'fs';
import path from 'path';
import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import { logger } from '../logger';

let SQL: SqlJsStatic | null = null;
let db: Database | null = null;
let dbPath = '';
let saveTimer: NodeJS.Timeout | null = null;

function resolveWasmPath(): string {
  const candidates = [
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(__dirname, '..', '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[candidates.length - 1];
}

export async function initDatabase(userDataDir: string): Promise<Database> {
  if (db) return db;
  fs.mkdirSync(userDataDir, { recursive: true });
  dbPath = path.join(userDataDir, 'devos.sqlite');

  const wasmPath = resolveWasmPath();
  SQL = await initSqlJs({
    locateFile: () => wasmPath,
  });

  if (fs.existsSync(dbPath)) {
    try {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
      logger.info('db', 'Loaded existing SQLite database', { dbPath });
    } catch (err) {
      const backup = `${dbPath}.corrupt-${Date.now()}`;
      fs.copyFileSync(dbPath, backup);
      logger.error('db', 'Failed to load database; created backup and initialized fresh DB', { backup, err: String(err) });
      db = new SQL.Database();
    }
  } else {
    db = new SQL.Database();
    logger.info('db', 'Initialized new SQLite database', { dbPath });
  }

  runMigrations(db);
  flushDatabase();
  return db;
}

export function getDb(): Database {
  if (!db) throw new Error('Database has not been initialized.');
  return db;
}

export function getDatabasePath(): string {
  return dbPath;
}

export function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushDatabase();
  }, 150);
}

export function flushDatabase(): void {
  if (!db || !dbPath) return;
  try {
    const data = db.export();
    const tmpPath = `${dbPath}.tmp`;
    fs.writeFileSync(tmpPath, Buffer.from(data));
    fs.renameSync(tmpPath, dbPath);
  } catch (err) {
    logger.error('db', 'Failed to persist SQLite database', { err: String(err) });
  }
}

export function closeDatabase(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  flushDatabase();
  if (db) {
    db.close();
    db = null;
  }
}

export function queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  const database = getDb();
  const stmt = database.prepare(sql);
  try {
    stmt.bind(params as never);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export function queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | null {
  const rows = queryAll<T>(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export function execute(sql: string, params: unknown[] = []): void {
  const database = getDb();
  database.run(sql, params as never);
  scheduleSave();
}

function runMigrations(database: Database): void {
  database.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS secrets (
      key TEXT PRIMARY KEY,
      encrypted INTEGER NOT NULL DEFAULT 1,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      path TEXT NOT NULL UNIQUE,
      language TEXT NOT NULL DEFAULT 'Unknown',
      framework TEXT NOT NULL DEFAULT 'None',
      package_manager TEXT NOT NULL DEFAULT 'None',
      template TEXT NOT NULL DEFAULT 'custom',
      archived INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      docs_summary TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      last_opened_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      run_command TEXT NOT NULL DEFAULT '',
      test_command TEXT NOT NULL DEFAULT '',
      build_command TEXT NOT NULL DEFAULT '',
      dev_port INTEGER,
      is_sample INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS project_backups (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      label TEXT NOT NULL,
      backup_path TEXT NOT NULL,
      file_count INTEGER NOT NULL DEFAULT 0,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_sessions (
      id TEXT PRIMARY KEY,
      project_id TEXT,
      title TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'opencode',
      model TEXT NOT NULL DEFAULT 'default',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      proposed_changes_json TEXT,
      suggested_command TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS integrations_state (
      id TEXT PRIMARY KEY,
      connected INTEGER NOT NULL DEFAULT 0,
      config_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_catalog_cache (
      id TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_collections (
      id TEXT PRIMARY KEY,
      collection_name TEXT NOT NULL,
      project_id TEXT,
      name TEXT NOT NULL,
      method TEXT NOT NULL,
      url TEXT NOT NULL,
      headers_json TEXT NOT NULL DEFAULT '{}',
      body TEXT NOT NULL DEFAULT '',
      auth_type TEXT NOT NULL DEFAULT 'none',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS db_connections (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      file_path TEXT,
      host TEXT,
      port INTEGER,
      database_name TEXT,
      username TEXT,
      project_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS db_saved_queries (
      id TEXT PRIMARY KEY,
      connection_id TEXT,
      name TEXT NOT NULL,
      sql TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS test_runs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      command TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'unit',
      status TEXT NOT NULL,
      passed_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      skipped_count INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      output TEXT NOT NULL DEFAULT '',
      explanation TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deployments (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      provider TEXT NOT NULL,
      environment TEXT NOT NULL,
      command TEXT NOT NULL,
      status TEXT NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      logs TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      project_id TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      trigger_type TEXT NOT NULL,
      trigger_config TEXT NOT NULL DEFAULT '',
      action_type TEXT NOT NULL,
      action_config TEXT NOT NULL DEFAULT '',
      last_run_at TEXT,
      last_status TEXT NOT NULL DEFAULT 'never',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS automation_logs (
      id TEXT PRIMARY KEY,
      automation_id TEXT NOT NULL,
      status TEXT NOT NULL,
      output TEXT NOT NULL DEFAULT '',
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS snippets (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      kind TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'text',
      collection TEXT NOT NULL DEFAULT 'General',
      content TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_events (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      level TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      project_id TEXT,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}
