import type { APIRoute } from 'astro';
import { getDb } from '../../../lib/db';

export const POST: APIRoute = async () => {
  const db = await getDb();
  const now = new Date().toISOString();

  await db.query('DELETE FROM events');
  await db.query('DELETE FROM relationships');
  await db.query('DELETE FROM members');
  await db.query('UPDATE site_settings SET root_member_id = NULL, updated_at = $1 WHERE id = 1', [now]);

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
