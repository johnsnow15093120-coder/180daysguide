import initSqlJs from 'sql.js';
import type { Database } from 'sql.js';
import { get, set } from 'idb-keyval';
import { SCHEMA_SQL } from './schema';

const IDB_KEY = 'rocketday-sqlite-blob';
let dbInstance: Database | null = null;
let SQL: initSqlJs.SqlJsStatic | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export async function initDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  SQL = await initSqlJs({ locateFile: (f: string) => `/${f}` });
  const saved = await get<Uint8Array>(IDB_KEY);
  dbInstance = saved ? new SQL.Database(saved) : new SQL.Database();
  dbInstance.run(SCHEMA_SQL);
  persist();
  return dbInstance;
}

export function persist() {
  if (!dbInstance) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    if (!dbInstance) return;
    const data = dbInstance.export();
    await set(IDB_KEY, data);
  }, 150);
}

export function getDb(): Database {
  if (!dbInstance) throw new Error('Database not initialized. Call initDb() first.');
  return dbInstance;
}

export function run(sql: string, params: Record<string, unknown> = {}) {
  const db = getDb();
  db.run(sql, params as never);
  persist();
}

export function query<T = Record<string, unknown>>(sql: string, params: Record<string, unknown> = {}): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  stmt.bind(params as never);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export function queryOne<T = Record<string, unknown>>(sql: string, params: Record<string, unknown> = {}): T | null {
  const rows = query<T>(sql, params);
  return rows[0] ?? null;
}

export async function exportBackup(): Promise<string> {
  const tables = ['missions', 'tasks', 'checklist_items', 'projects', 'focus_sessions', 'daily_stats', 'app_state'];
  const dump: Record<string, unknown[]> = {};
  for (const t of tables) {
    dump[t] = query(`SELECT * FROM ${t}`);
  }
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data: dump }, null, 2);
}
