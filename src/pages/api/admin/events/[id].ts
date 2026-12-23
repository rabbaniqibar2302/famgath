import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';
import { eventSchema } from '../../../../lib/validation';

export const PUT: APIRoute = async ({ params, request }) => {
  const id = params.id;
  if (!id) return new Response(JSON.stringify({ error: 'ID wajib ada' }), { status: 400 });

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Format JSON tidak valid.' }), { status: 400 });
  }

  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: parsed.error.issues[0]?.message || 'Data acara tidak valid.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const d = parsed.data;
  const db = await getDb();
  const res = await db.query(
    `UPDATE events SET title = $1, event_date = $2, category = $3, location = $4, description = $5, photo_url = $6, member_ids = $7
     WHERE id = $8`,
    [
      d.title,
      d.event_date ?? null,
      d.category,
      d.location ?? null,
      d.description ?? null,
      d.photo_url ?? null,
      JSON.stringify(d.member_ids),
      id,
    ],
  );

  if (res.rowCount === 0) {
    return new Response(JSON.stringify({ error: 'Acara tidak ditemukan.' }), { status: 404 });
  }

  return new Response(JSON.stringify({ ok: true, id }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return new Response(JSON.stringify({ error: 'ID wajib ada' }), { status: 400 });
  const db = await getDb();
  const res = await db.query('DELETE FROM events WHERE id = $1', [id]);
  if (res.rowCount === 0) {
    return new Response(JSON.stringify({ error: 'Acara tidak ditemukan.' }), { status: 404 });
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
