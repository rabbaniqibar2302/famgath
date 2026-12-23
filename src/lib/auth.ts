import crypto from 'node:crypto';
import type { AstroCookies } from 'astro';
import { getDb } from './db';

export const SESSION_COOKIE = 'famgath_session';
const SESSION_TTL_DEFAULT_DAYS = 1;
const SESSION_TTL_REMEMBER_DAYS = 30;

export interface AdminUser {
  id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function hashToken(token: string): string {
  const secret = process.env.SESSION_SECRET || 'famgath-default-local-secret-change-in-production';
  return crypto.createHash('sha256').update(`${secret}:${token}`).digest('hex');
}

export async function createSession(
  adminId: number,
  cookies: AstroCookies,
  rememberMe = false,
): Promise<void> {
  const db = await getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const ttlDays = rememberMe ? SESSION_TTL_REMEMBER_DAYS : SESSION_TTL_DEFAULT_DAYS;
  const expiresAt = new Date(now.getTime() + ttlDays * 86_400_000).toISOString();

  // Opportunistic cleanup of expired sessions
  await db.query('DELETE FROM sessions WHERE expires_at <= $1', [now.toISOString()]);

  await db.query(
    `INSERT INTO sessions (token_hash, admin_id, expires_at, created_at)
     VALUES ($1, $2, $3, $4)`,
    [tokenHash, adminId, expiresAt, now.toISOString()],
  );

  const cookieOptions: Parameters<AstroCookies['set']>[2] = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
  };
  if (rememberMe) {
    cookieOptions.maxAge = SESSION_TTL_REMEMBER_DAYS * 86_400;
  }

  cookies.set(SESSION_COOKIE, rawToken, cookieOptions);
}

export async function getSessionAdmin(cookies: AstroCookies): Promise<AdminUser | null> {
  const rawToken = cookies.get(SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const db = await getDb();
  const tokenHash = hashToken(rawToken);
  const nowIso = new Date().toISOString();

  const res = await db.query<AdminUser & { expires_at: string }>(
    `SELECT a.id, a.username, a.display_name, a.avatar_url, s.expires_at
     FROM sessions s
     INNER JOIN admins a ON a.id = s.admin_id
     WHERE s.token_hash = $1
     LIMIT 1`,
    [tokenHash],
  );

  const row = res.rows[0];
  if (!row) return null;
  if (row.expires_at <= nowIso) {
    await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    avatar_url: row.avatar_url,
  };
}

export async function destroySession(cookies: AstroCookies): Promise<void> {
  const rawToken = cookies.get(SESSION_COOKIE)?.value;
  if (rawToken) {
    const db = await getDb();
    const tokenHash = hashToken(rawToken);
    await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

export async function authenticateAdmin(username: string, password: string): Promise<AdminUser | null> {
  const db = await getDb();
  const normalizedUser = username.trim().toLowerCase();
  const res = await db.query<AdminUser & { password_hash: string }>(
    `SELECT id, username, display_name, avatar_url, password_hash
     FROM admins
     WHERE LOWER(username) = $1
     LIMIT 1`,
    [normalizedUser],
  );

  const row = res.rows[0];
  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    id: row.id,
    username: row.username,
    display_name: row.display_name,
    avatar_url: row.avatar_url,
  };
}
