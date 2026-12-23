import crypto from 'node:crypto';
import type { APIRoute } from 'astro';
import { getDb } from '../../../../lib/db';
import { getAllMembers } from '../../../../lib/family';
import { memberSchema } from '../../../../lib/validation';

export const GET: APIRoute = async () => {
  const members = await getAllMembers();
  return new Response(JSON.stringify({ members }), {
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

  const parsed = memberSchema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Data anggota tidak valid.';
    return new Response(JSON.stringify({ error: firstIssue, issues: parsed.error.issues }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const data = parsed.data;
  const db = await getDb();
  const id = `m-${crypto.randomBytes(4).toString('hex')}`;
  const now = new Date().toISOString();

  await db.query(
    `INSERT INTO members (
      id, full_name, nickname, gender, birth_date, death_date, is_alive,
      birth_place, current_city, occupation, branch_name, generation,
      photo_url, bio, phone, notes, sort_order, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11, $12,
      $13, $14, $15, $16, $17, $18, $18
    )`,
    [
      id,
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
    ],
  );

  // Optional immediate relations when creating a member from Admin drawer
  const rawObj = raw as Record<string, unknown>;
  if (typeof rawObj.parent_id === 'string' && rawObj.parent_id.trim()) {
    await db.query(
      `INSERT INTO relationships (id, person_a_id, person_b_id, type, marriage_date, marriage_status, created_at)
       VALUES ($1, $2, $3, 'parent', NULL, NULL, $4)`,
      [`r-${crypto.randomBytes(4).toString('hex')}`, rawObj.parent_id.trim(), id, now],
    );
  }
  if (typeof rawObj.spouse_id === 'string' && rawObj.spouse_id.trim()) {
    await db.query(
      `INSERT INTO relationships (id, person_a_id, person_b_id, type, marriage_date, marriage_status, created_at)
       VALUES ($1, $2, $3, 'spouse', NULL, 'married', $4)`,
      [`r-${crypto.randomBytes(4).toString('hex')}`, rawObj.spouse_id.trim(), id, now],
    );
  }

  return new Response(JSON.stringify({ ok: true, id }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
