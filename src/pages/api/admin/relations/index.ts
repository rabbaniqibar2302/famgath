import crypto from 'node:crypto';
import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';
import { getAllRelations } from '../../../../lib/family';
import { relationSchema } from '../../../../lib/validation';

const MAX_SPOUSES = 5;

export const GET: APIRoute = async () => {
  const relations = await getAllRelations();
  return new Response(JSON.stringify({ relations }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async ({ request }) => {
  let raw: Record<string, unknown>;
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
  const secondParentId =
    type === 'parent' && typeof raw.second_parent_id === 'string' && raw.second_parent_id.trim()
      ? raw.second_parent_id.trim()
      : null;

  const db = await getDb();

  // Check spouse limit (supports up to 5 wives/spouses per husband/person)
  if (type === 'spouse') {
    const existing = await db.query(
      `SELECT id FROM relationships WHERE type = 'spouse' AND (
        (person_a_id = $1 AND person_b_id = $2) OR (person_a_id = $2 AND person_b_id = $1)
      ) LIMIT 1`,
      [person_a_id, person_b_id],
    );
    if (existing.rows.length > 0) {
      return new Response(JSON.stringify({ error: 'Pasangan ini sudah terhubung.' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const [countA, countB] = await Promise.all([
      db.query<{ cnt: string | number }>(
        `SELECT COUNT(*) AS cnt FROM relationships WHERE type = 'spouse' AND (person_a_id = $1 OR person_b_id = $1)`,
        [person_a_id],
      ),
      db.query<{ cnt: string | number }>(
        `SELECT COUNT(*) AS cnt FROM relationships WHERE type = 'spouse' AND (person_a_id = $1 OR person_b_id = $1)`,
        [person_b_id],
      ),
    ]);

    if (Number(countA.rows[0]?.cnt ?? 0) >= MAX_SPOUSES || Number(countB.rows[0]?.cnt ?? 0) >= MAX_SPOUSES) {
      return new Response(
        JSON.stringify({ error: `Maksimal ${MAX_SPOUSES} pasangan yang dapat dihubungkan untuk satu anggota.` }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const id = `r-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    await db.query(
      `INSERT INTO relationships (id, person_a_id, person_b_id, type, marriage_date, marriage_status, created_at)
       VALUES ($1, $2, $3, 'spouse', $4, $5, $6)`,
      [id, person_a_id, person_b_id, marriage_date ?? null, marriage_status ?? 'married', now],
    );
    return new Response(JSON.stringify({ ok: true, id }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Parent -> Child (supports optional second_parent_id in one click, e.g. Zainuddin + Istri Kedua -> Anak)
  const parentIds = Array.from(
    new Set([person_a_id, secondParentId].filter((x): x is string => Boolean(x && x !== person_b_id))),
  );
  const now = new Date().toISOString();
  const createdIds: string[] = [];

  for (const pid of parentIds) {
    const dup = await db.query(
      `SELECT id FROM relationships WHERE type = 'parent' AND person_a_id = $1 AND person_b_id = $2 LIMIT 1`,
      [pid, person_b_id],
    );
    if (dup.rows.length > 0) continue;
    const id = `r-${crypto.randomBytes(4).toString('hex')}`;
    await db.query(
      `INSERT INTO relationships (id, person_a_id, person_b_id, type, marriage_date, marriage_status, created_at)
       VALUES ($1, $2, $3, 'parent', NULL, NULL, $4)`,
      [id, pid, person_b_id, now],
    );
    createdIds.push(id);
  }

  if (createdIds.length === 0) {
    return new Response(JSON.stringify({ error: 'Relasi orang tua dan anak ini sudah tercatat.' }), {
      status: 409,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true, id: createdIds[0], ids: createdIds }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
