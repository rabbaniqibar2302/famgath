import type { APIRoute } from 'astro';
import { getDb } from '../../../lib/db';

interface BackupPayload {
  settings?: {
    family_name?: string;
    subtitle?: string;
    tagline?: string;
    root_member_id?: string | null;
    location?: string | null;
    founded_year?: number | null;
  };
  members?: Array<Record<string, unknown>>;
  relations?: Array<Record<string, unknown>>;
  events?: Array<Record<string, unknown>>;
}

export const POST: APIRoute = async ({ request }) => {
  let payload: BackupPayload;
  try {
    payload = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'File JSON tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!Array.isArray(payload.members)) {
    return new Response(JSON.stringify({ error: 'Format backup tidak sesuai (members tidak ditemukan).' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const db = await getDb();
  const now = new Date().toISOString();

  // Clear existing data in safe foreign-key order
  await db.query('DELETE FROM events');
  await db.query('DELETE FROM relationships');
  await db.query('DELETE FROM members');

  // Restore site settings if provided
  if (payload.settings) {
    const s = payload.settings;
    await db.query(
      `UPDATE site_settings SET
        family_name = $1, subtitle = $2, tagline = $3,
        root_member_id = $4, location = $5, founded_year = $6, updated_at = $7
       WHERE id = 1`,
      [
        String(s.family_name || 'Keluarga Besar'),
        String(s.subtitle || 'Silsilah & Arsip Keturunan'),
        String(s.tagline || 'Merawat cerita lintas generasi.'),
        s.root_member_id ?? null,
        s.location ?? null,
        s.founded_year ?? null,
        now,
      ],
    );
  }

  // Restore members
  for (const m of payload.members) {
    await db.query(
      `INSERT INTO members (
        id, full_name, nickname, gender, birth_date, death_date, is_alive,
        birth_place, current_city, occupation, branch_name, generation,
        photo_url, bio, phone, notes, sort_order, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12,
        $13, $14, $15, $16, $17, $18, $19
      )`,
      [
        String(m.id),
        String(m.full_name || 'Tanpa Nama'),
        m.nickname ?? null,
        m.gender === 'P' ? 'P' : 'L',
        m.birth_date ?? null,
        m.death_date ?? null,
        Number(m.is_alive ?? 1) === 0 ? 0 : 1,
        m.birth_place ?? null,
        m.current_city ?? null,
        m.occupation ?? null,
        m.branch_name ?? 'Induk',
        Number(m.generation ?? 1),
        m.photo_url ?? null,
        m.bio ?? null,
        m.phone ?? null,
        m.notes ?? null,
        Number(m.sort_order ?? 0),
        String(m.created_at || now),
        String(m.updated_at || now),
      ],
    );
  }

  // Restore relationships
  const relations = Array.isArray(payload.relations) ? payload.relations : [];
  for (const r of relations) {
    await db.query(
      `INSERT INTO relationships (id, person_a_id, person_b_id, type, marriage_date, marriage_status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        String(r.id),
        String(r.person_a_id),
        String(r.person_b_id),
        r.type === 'spouse' ? 'spouse' : 'parent',
        r.marriage_date ?? null,
        r.marriage_status ?? null,
        String(r.created_at || now),
      ],
    );
  }

  // Restore events
  const events = Array.isArray(payload.events) ? payload.events : [];
  for (const ev of events) {
    const memberIds = Array.isArray(ev.member_ids)
      ? JSON.stringify(ev.member_ids)
      : typeof ev.member_ids === 'string'
        ? ev.member_ids
        : '[]';
    await db.query(
      `INSERT INTO events (id, title, event_date, category, location, description, photo_url, member_ids, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        String(ev.id),
        String(ev.title || 'Acara'),
        ev.event_date ?? null,
        ['reuni', 'sejarah', 'pernikahan', 'kelahiran', 'kenangan'].includes(String(ev.category))
          ? String(ev.category)
          : 'reuni',
        ev.location ?? null,
        ev.description ?? null,
        ev.photo_url ?? null,
        memberIds,
        String(ev.created_at || now),
      ],
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      counts: {
        members: payload.members.length,
        relations: relations.length,
        events: events.length,
      },
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
};
