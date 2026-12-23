import crypto from 'node:crypto';
import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';
import { getAllEvents } from '../../../../lib/family';
import { eventSchema } from '../../../../lib/validation';

export const GET: APIRoute = async () => {
  const events = await getAllEvents();
  return new Response(JSON.stringify({ events }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ request }) => {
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
  const id = `e-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();
  const db = await getDb();

  await db.query(
    `INSERT INTO events (id, title, event_date, category, location, description, photo_url, member_ids, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, d.title, d.event_date ?? null, d.category, d.location ?? null, d.description ?? null, d.photo_url ?? null, JSON.stringify(d.member_ids), now],
  );

  return new Response(JSON.stringify({ ok: true, id }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
