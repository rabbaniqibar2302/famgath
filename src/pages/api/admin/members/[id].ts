import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';
import { memberSchema } from '../../../../lib/validation';

export const GET: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) return new Response(JSON.stringify({ error: 'ID wajib ada' }), { status: 400 });
  const db = await getDb();
  const res = await db.query('SELECT * FROM members WHERE id = $1 LIMIT 1', [id]);
  if (!res.rows[0]) return new Response(JSON.stringify({ error: 'Tidak ditemukan' }), { status: 404 });
  return new Response(JSON.stringify({ member: res.rows[0] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const PUT: APIRoute = async ({ params, request }) => {
  const id = params.id;
  if (!id) return new Response(JSON.stringify({ error: 'ID wajib ada' }), { status: 400 });

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Format JSON tidak valid.' }), { status: 400 });
  }

  const parsed = memberSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Data anggota tidak valid.';
    return new Response(JSON.stringify({ error: firstIssue }), { status: 400 });
  }

  const data = parsed.data;
  const db = await getDb();
  const now = new Date().toISOString();

  const res = await db.query(
    `UPDATE members SET
      full_name = $1, nickname = $2, gender = $3, birth_date = $4, death_date = $5,
      is_alive = $6, birth_place = $7, current_city = $8, occupation = $9, branch_name = $10,
      generation = $11, photo_url = $12, bio = $13, phone = $14, notes = $15,
      sort_order = $16, updated_at = $17
     WHERE id = $18`,
    [
      data.full_name,
      data.nickname ?? null,
      data.gender,
      data.birth_date ?? null,
      data.is_alive ? null : (data.death_date ?? null),
      data.is_alive,
      data.birth_place ?? null,
      data.current_city ?? null,
      data.occupation ?? null,
      data.branch_name ?? 'Induk',
      data.generation,
      data.photo_url ?? null,
      data.bio ?? null,
      data.phone ?? null,
      data.notes ?? null,
      data.sort_order,
      now,
      id,
    ],
  );

  if (res.rowCount === 0) {
    return new Response(JSON.stringify({ error: 'Anggota tidak ditemukan.' }), { status: 404 });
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
  await db.query('DELETE FROM relationships WHERE person_a_id = $1 OR person_b_id = $1', [id]);
  const res = await db.query('DELETE FROM members WHERE id = $1', [id]);
  if (res.rowCount === 0) {
    return new Response(JSON.stringify({ error: 'Anggota tidak ditemukan.' }), { status: 404 });
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
