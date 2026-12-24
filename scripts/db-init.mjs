import 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { createRequire } from 'node:module';

// Load simple .env if present
const envPath = path.resolve('.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_url TEXT,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY,
    family_name TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    tagline TEXT NOT NULL,
    root_member_id TEXT,
    location TEXT,
    founded_year INTEGER,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    nickname TEXT,
    gender TEXT NOT NULL CHECK (gender IN ('L', 'P')),
    birth_date TEXT,
    death_date TEXT,
    is_alive INTEGER NOT NULL DEFAULT 1,
    birth_place TEXT,
    current_city TEXT,
    occupation TEXT,
    branch_name TEXT,
    generation INTEGER NOT NULL DEFAULT 1,
    photo_url TEXT,
    bio TEXT,
    phone TEXT,
    notes TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS relationships (
    id TEXT PRIMARY KEY,
    person_a_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    person_b_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('parent', 'spouse')),
    marriage_date TEXT,
    marriage_status TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    event_date TEXT,
    category TEXT NOT NULL CHECK (category IN ('reuni', 'sejarah', 'pernikahan', 'kelahiran', 'kenangan')),
    location TEXT,
    description TEXT,
    photo_url TEXT,
    member_ids TEXT,
    created_at TEXT NOT NULL
  )`,
];

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

async function run() {
  const dbUrl = process.env.DATABASE_URL?.trim();
  const isPg = dbUrl && (dbUrl.startsWith('postgres://') || dbUrl.startsWith('postgresql://'));
  const now = new Date().toISOString();

  if (isPg) {
    console.log('[db:init] Menggunakan PostgreSQL...');
    const pool = new pg.Pool({ connectionString: dbUrl, max: 2 });
    try {
      for (const s of STATEMENTS) await pool.query(s);
      const count = await pool.query('SELECT COUNT(*) AS cnt FROM admins');
      if (Number(count.rows[0].cnt) === 0) {
        const generated = !process.env.ADMIN_PASSWORD ? crypto.randomBytes(10).toString('base64url') : null;
        const adminPass = process.env.ADMIN_PASSWORD || generated;
        await pool.query(
          `INSERT INTO admins (id, username, display_name, password_hash, avatar_url, updated_at)
           VALUES (1, $1, $2, $3, NULL, $4)`,
          [
            (process.env.ADMIN_USERNAME || 'admin').toLowerCase(),
            process.env.ADMIN_NAME || 'Pengelola Keluarga',
            hashPassword(adminPass),
            now,
          ],
        );
        console.log('[db:init] Akun admin berhasil dibuat.');
        if (generated) console.log(`[db:init] Sandi sementara admin (ubah segera): ${generated}`);
      }
      console.log('[db:init] Selesai! Data contoh akan otomatis terisi saat server dijalankan pertama kali jika tabel anggota masih kosong.');
    } finally {
      await pool.end();
    }
  } else {
    console.log('[db:init] DATABASE_URL tidak disetel — memakai SQLite lokal fallback.');
    const require = createRequire(import.meta.url);
    const { DatabaseSync } = require('node:sqlite');
    const sqlitePath = path.resolve(process.env.SQLITE_PATH || './data/famgath.db');
    fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
    const db = new DatabaseSync(sqlitePath);
    db.exec('PRAGMA foreign_keys = ON;');
    for (const s of STATEMENTS) db.exec(s);
    console.log(`[db:init] Schema SQLite siap di ${sqlitePath}`);
  }
}

run().catch((err) => {
  console.error('[db:init] Gagal:', err);
  process.exit(1);
});
