import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import pg from 'pg';
import { SCHEMA_STATEMENTS } from './schema';
import { seedDatabaseIfNeeded } from './seed';

const { Pool } = pg;

export type DbDriver = 'postgres' | 'sqlite';

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface DbClient {
  driver: DbDriver;
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
}

let cachedClient: DbClient | null = null;
let initPromise: Promise<DbClient> | null = null;

function isPostgresUrl(url: string | undefined): url is string {
  return Boolean(url && (url.startsWith('postgres://') || url.startsWith('postgresql://')));
}

function toSqliteParams(sql: string, params: unknown[]): { sql: string; values: unknown[] } {
  const values: unknown[] = [];
  const converted = sql.replace(/\$(\d+)/g, (_, indexStr: string) => {
    const idx = Number(indexStr) - 1;
    const val = params[idx];
    if (typeof val === 'boolean') {
      values.push(val ? 1 : 0);
    } else if (val === undefined) {
      values.push(null);
    } else {
      values.push(val);
    }
    return '?';
  });
  return { sql: converted, values };
}

async function createPostgresClient(connectionString: string): Promise<DbClient> {
  const pool = new Pool({
    connectionString,
    // Tuned for Debian 1GB RAM / 1 Core server
    max: Number(process.env.PG_POOL_MAX || 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: 'famgath',
  });

  pool.on('error', (err) => {
    console.error('[famgath:pg] idle client error:', err.message);
  });

  const client: DbClient = {
    driver: 'postgres',
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
      const normalized = params.map((p) => (typeof p === 'boolean' ? (p ? 1 : 0) : p === undefined ? null : p));
      const res = await pool.query(sql, normalized);
      return {
        rows: res.rows as T[],
        rowCount: res.rowCount ?? res.rows.length,
      };
    },
    async exec(sql: string): Promise<void> {
      await pool.query(sql);
    },
  };

  for (const stmt of SCHEMA_STATEMENTS) {
    await client.exec(stmt);
  }
  // Safe idempotent migration for older databases created before events.photo_url existed
  try {
    await client.exec('ALTER TABLE events ADD COLUMN photo_url TEXT');
  } catch {
    // column already exists
  }

  return client;
}

async function createSqliteClient(): Promise<DbClient> {
  const require = createRequire(import.meta.url);
  // Node built-in SQLite (no native compilation, zero extra RAM overhead)
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (filePath: string) => {
      exec(sql: string): void;
      prepare(sql: string): {
        all(...params: unknown[]): Record<string, unknown>[];
        run(...params: unknown[]): { changes: number };
      };
    };
  };

  const sqlitePath = path.resolve(process.env.SQLITE_PATH || './data/famgath.db');
  fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
  const raw = new DatabaseSync(sqlitePath);
  raw.exec('PRAGMA foreign_keys = ON;');
  raw.exec('PRAGMA journal_mode = WAL;');
  raw.exec('PRAGMA busy_timeout = 5000;');

  const client: DbClient = {
    driver: 'sqlite',
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
      const { sql: converted, values } = toSqliteParams(sql, params);
      const stmt = raw.prepare(converted);
      const upper = converted.trim().slice(0, 12).toUpperCase();
      if (upper.startsWith('SELECT') || upper.startsWith('WITH') || upper.startsWith('PRAGMA') || /\bRETURNING\b/i.test(converted)) {
        const rows = stmt.all(...values) as T[];
        return { rows, rowCount: rows.length };
      }
      const res = stmt.run(...values);
      return { rows: [], rowCount: Number(res.changes || 0) };
    },
    async exec(sql: string): Promise<void> {
      raw.exec(sql);
    },
  };

  for (const stmt of SCHEMA_STATEMENTS) {
    await client.exec(stmt);
  }
  try {
    await client.exec('ALTER TABLE events ADD COLUMN photo_url TEXT');
  } catch {
    // column already exists
  }

  return client;
}

export async function getDb(): Promise<DbClient> {
  if (cachedClient) return cachedClient;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const dbUrl = process.env.DATABASE_URL?.trim();
    const client = isPostgresUrl(dbUrl)
      ? await createPostgresClient(dbUrl)
      : await createSqliteClient();

    await seedDatabaseIfNeeded(client);
    cachedClient = client;
    return client;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

export function getActiveDriverLabel(): string {
  const dbUrl = process.env.DATABASE_URL?.trim();
  return isPostgresUrl(dbUrl) ? 'PostgreSQL' : 'SQLite Lokal (Fallback)';
}
