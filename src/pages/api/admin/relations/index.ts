import crypto from 'node:crypto';
import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';
import { getAllRelations } from '../../../../lib/family';
import { relationSchema } from '../../../../lib/validation';

export const GET: APIRoute = async () => {
  const relations = await getAllRelations();
  return new Response(JSON.stringify({ relations }), {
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

  const parsed = relationSchema.safeParse(raw);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: parsed.error.issues[0]?.message || 'Data relasi tidak valid.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const { person_a_id, person_b_id, type, marriage_date, marriage_status } = parsed.data;
  const db = await getDb();

  // Prevent duplicates
  const existing =
    type === 'parent'
      ? await db.query(
          `SELECT id FROM relationships WHERE type = 'parent' AND person_a_id = $1 AND person_b_id = $2 LIMIT 1`,
          [person_a_id, person_b_id],
        )
      : await db.query(
          `SELECT id FROM relationships WHERE type = 'spouse' AND (
            (person_a_id = $1 AND person_b_id = $2) OR (person_a_id = $2 AND person_b_id = $1)
          ) LIMIT 1`,
          [person_a_id, person_b_id],
        );

  if (existing.rows.length > 0) {
    return new Response(JSON.stringify({ error: 'Relasi ini sudah tercatat.' }), {
      status: 409,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const id = `r-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();

  await db.query(
    `INSERT INTO relationships (id, person_a_id, person_b_id, type, marriage_date, marriage_status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, person_a_id, person_b_id, type, type === 'spouse' ? (marriage_date ?? null) : null, type === 'spouse' ? (marriage_status ?? 'married') : null, now],
  );

  return new Response(JSON.stringify({ ok: true, id }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
