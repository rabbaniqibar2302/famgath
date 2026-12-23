import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';

export const DELETE: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return new Response(JSON.stringify({ error: 'ID wajib ada' }), { status: 400 });
  const db = await getDb();
  const res = await db.query('DELETE FROM relationships WHERE id = $1', [id]);
  if (res.rowCount === 0) {
    return new Response(JSON.stringify({ error: 'Relasi tidak ditemukan.' }), { status: 404 });
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
