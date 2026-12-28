import fs from 'fs';
import path from 'path';
import initSqlJs from 'sql.js';
import { Client as PgClient } from 'pg';
import mysql from 'mysql2/promise';
import { DBConnection, DBQueryResult, DBSavedQuery } from '../../shared/types';
import { execute, getDatabasePath, queryAll, queryOne } from '../store/database';
import { deleteSecret, getSecret, hasSecret, setSecret } from '../store/secrets';
import { logActivity } from './activity';
import { nowIso, uid } from './utils';

interface ConnectionRow {
  id: string;
  name: string;
  type: 'sqlite' | 'postgres' | 'mysql';
  file_path: string | null;
  host: string | null;
  port: number | null;
  database_name: string | null;
  username: string | null;
  project_id: string | null;
  created_at: string;
}

function mapConnection(r: ConnectionRow): DBConnection {
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    filePath: r.file_path || undefined,
    host: r.host || undefined,
    port: r.port || undefined,
    database: r.database_name || undefined,
    username: r.username || undefined,
    hasPassword: hasSecret(`db:${r.id}`),
    projectId: r.project_id,
    status: r.type === 'sqlite' && r.file_path && fs.existsSync(r.file_path) ? 'connected' : 'disconnected',
    createdAt: r.created_at,
  };
}

export function isDestructiveSql(sql: string): boolean {
  return /^\s*(drop|delete|truncate|alter|update)\b/im.test(sql);
}

export function explainSql(sql: string): string {
  const s = sql.trim().toUpperCase();
  if (s.startsWith('SELECT')) return 'Reads rows from one or more tables without modifying your data.';
  if (s.startsWith('INSERT')) return 'Adds new row(s) into a table.';
  if (s.startsWith('UPDATE')) return 'Modifies existing rows — always verify your WHERE clause first.';
  if (s.startsWith('DELETE')) return 'Permanently removes matching rows from a table.';
  if (s.startsWith('CREATE TABLE')) return 'Defines a new table structure with columns and types.';
  if (s.startsWith('DROP')) return 'Permanently deletes a table or database object.';
  if (s.startsWith('ALTER')) return 'Changes the structure (columns/constraints) of an existing table.';
  if (s.startsWith('PRAGMA')) return 'Inspects or configures SQLite engine metadata and settings.';
  return 'Executes a SQL statement against the selected database.';
}

export function ensureDefaultSqliteConnection(): void {
  const existing = queryAll<ConnectionRow>('SELECT * FROM db_connections');
  if (existing.length > 0) return;
  const id = 'conn_devos_internal';
  execute(
    `INSERT INTO db_connections (id, name, type, file_path, created_at)
     VALUES (?, ?, 'sqlite', ?, ?)`,
    [id, 'DevOS Workspace DB (SQLite)', getDatabasePath(), nowIso()]
  );
}

export function listDBConnections(): DBConnection[] {
  ensureDefaultSqliteConnection();
  return queryAll<ConnectionRow>('SELECT * FROM db_connections ORDER BY created_at ASC').map(mapConnection);
}

export function createDBConnection(input: {
  name: string;
  type: 'sqlite' | 'postgres' | 'mysql';
  filePath?: string;
  host?: string;
  port?: number;
  database?: string;
  username?: string;
  password?: string;
  projectId?: string | null;
}): DBConnection {
  const id = uid('db');
  const createdAt = nowIso();
  execute(
    `INSERT INTO db_connections (id, name, type, file_path, host, port, database_name, username, project_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, input.name.trim(), input.type, input.filePath || null, input.host || null,
      input.port || (input.type === 'postgres' ? 5432 : input.type === 'mysql' ? 3306 : null),
      input.database || null, input.username || null, input.projectId || null, createdAt,
    ]
  );
  if (input.password) setSecret(`db:${id}`, input.password);
  logActivity('system', 'info', `Added database connection "${input.name}"`, `Type: ${input.type}`, input.projectId || null);
  const row = queryOne<ConnectionRow>('SELECT * FROM db_connections WHERE id = ?', [id])!;
  return mapConnection(row);
}

export function deleteDBConnection(id: string): void {
  execute('DELETE FROM db_connections WHERE id = ?', [id]);
  deleteSecret(`db:${id}`);
}

function resolveSqlWasm(): string {
  const candidates = [
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(__dirname, '..', '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  return candidates.find((c) => c && fs.existsSync(c)) || candidates[candidates.length - 1];
}

export async function runDBQuery(connectionId: string, sql: string): Promise<DBQueryResult> {
  const row = queryOne<ConnectionRow>('SELECT * FROM db_connections WHERE id = ?', [connectionId]);
  if (!row) throw new Error('Database connection not found.');
  const started = Date.now();
  const explanation = explainSql(sql);

  if (row.type === 'sqlite') {
    const filePath = row.file_path;
    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error(`SQLite file not found: ${filePath || '(empty)'}`);
    }
    const SQL = await initSqlJs({ locateFile: () => resolveSqlWasm() });
    const fileBuf = fs.readFileSync(filePath);
    const targetDb = new SQL.Database(fileBuf);
    try {
      const results = targetDb.exec(sql);
      const isWrite = /^\s*(insert|update|delete|create|drop|alter|replace)\b/im.test(sql);
      if (isWrite && path.resolve(filePath) !== path.resolve(getDatabasePath())) {
        const exported = targetDb.export();
        fs.writeFileSync(filePath, Buffer.from(exported));
      }
      if (results.length === 0) {
        return {
          columns: [],
          rows: [],
          rowCount: 0,
          durationMs: Date.now() - started,
          message: 'Query executed successfully (no rows returned).',
          explanation,
        };
      }
      const first = results[0];
      const mapped = first.values.map((vals) => {
        const obj: Record<string, unknown> = {};
        first.columns.forEach((col, i) => { obj[col] = vals[i]; });
        return obj;
      });
      return {
        columns: first.columns,
        rows: mapped.slice(0, 500),
        rowCount: mapped.length,
        durationMs: Date.now() - started,
        explanation,
      };
    } finally {
      targetDb.close();
    }
  }

  const password = getSecret(`db:${row.id}`) || '';
  if (row.type === 'postgres') {
    const client = new PgClient({
      host: row.host || '127.0.0.1',
      port: row.port || 5432,
      database: row.database_name || 'postgres',
      user: row.username || 'postgres',
      password,
      connectionTimeoutMillis: 8000,
    });
    await client.connect();
    try {
      const res = await client.query(sql);
      const cols = res.fields?.map((f) => f.name) || [];
      return {
        columns: cols,
        rows: (res.rows || []).slice(0, 500) as Array<Record<string, unknown>>,
        rowCount: res.rowCount ?? (res.rows?.length || 0),
        durationMs: Date.now() - started,
        explanation,
      };
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  // MySQL
  const conn = await mysql.createConnection({
    host: row.host || '127.0.0.1',
    port: row.port || 3306,
    database: row.database_name || undefined,
    user: row.username || 'root',
    password,
    connectTimeout: 8000,
  });
  try {
    const [result, fields] = await conn.query(sql);
    if (Array.isArray(result)) {
      const cols = Array.isArray(fields) ? fields.map((f) => f.name) : Object.keys((result[0] as Record<string, unknown>) || {});
      return {
        columns: cols,
        rows: (result as Array<Record<string, unknown>>).slice(0, 500),
        rowCount: result.length,
        durationMs: Date.now() - started,
        explanation,
      };
    }
    return {
      columns: [],
      rows: [],
      rowCount: (result as mysql.ResultSetHeader)?.affectedRows ?? 0,
      durationMs: Date.now() - started,
      message: 'Statement executed successfully.',
      explanation,
    };
  } finally {
    await conn.end().catch(() => undefined);
  }
}

export async function listDBTables(connectionId: string): Promise<string[]> {
  const row = queryOne<ConnectionRow>('SELECT * FROM db_connections WHERE id = ?', [connectionId]);
  if (!row) throw new Error('Connection not found.');
  let sql = "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name";
  if (row.type === 'postgres') {
    sql = "SELECT table_name AS name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name";
  } else if (row.type === 'mysql') {
    sql = 'SHOW TABLES';
  }
  const res = await runDBQuery(connectionId, sql);
  return res.rows.map((r) => String(Object.values(r)[0] ?? '')).filter(Boolean);
}

export async function testDBConnection(connectionId: string): Promise<{ ok: boolean; message: string }> {
  try {
    await runDBQuery(connectionId, 'SELECT 1 AS ok');
    return { ok: true, message: 'Connection succeeded.' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

export function listSavedQueries(): DBSavedQuery[] {
  const rows = queryAll<{ id: string; connection_id: string | null; name: string; sql: string; created_at: string }>(
    'SELECT * FROM db_saved_queries ORDER BY created_at DESC'
  );
  return rows.map((r) => ({
    id: r.id,
    connectionId: r.connection_id,
    name: r.name,
    sql: r.sql,
    createdAt: r.created_at,
  }));
}

export function saveDBQuery(input: { connectionId: string | null; name: string; sql: string }): DBSavedQuery {
  const q: DBSavedQuery = {
    id: uid('qry'),
    connectionId: input.connectionId,
    name: input.name.trim(),
    sql: input.sql,
    createdAt: nowIso(),
  };
  execute(
    'INSERT INTO db_saved_queries (id, connection_id, name, sql, created_at) VALUES (?, ?, ?, ?, ?)',
    [q.id, q.connectionId, q.name, q.sql, q.createdAt]
  );
  return q;
}

export function deleteSavedQuery(id: string): void {
  execute('DELETE FROM db_saved_queries WHERE id = ?', [id]);
}

export function exportRowsToCsv(columns: string[], rows: Array<Record<string, unknown>>): string {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map(esc).join(',')];
  for (const r of rows) lines.push(columns.map((c) => esc(r[c])).join(','));
  return lines.join('\n');
}
