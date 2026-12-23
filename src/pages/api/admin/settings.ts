import type { APIRoute } from 'astro';
import { getDb } from '../../../lib/db';
import { getSiteSettings } from '../../../lib/family';
import { settingsSchema } from '../../../lib/validation';
import { hashPassword } from '../../../lib/auth';

export const GET: APIRoute = async () => {
  const settings = await getSiteSettings();
  return new Response(JSON.stringify({ settings }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const PUT: APIRoute = async ({ request, locals }) => {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Format JSON tidak valid.' }), { status: 400 });
  }

  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: parsed.error.issues[0]?.message || 'Pengaturan tidak valid.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const d = parsed.data;
  const db = await getDb();
  const now = new Date().toISOString();

  await db.query(
    `UPDATE site_settings SET
      family_name = $1, subtitle = $2, tagline = $3,
      root_member_id = $4, location = $5, founded_year = $6, updated_at = $7
     WHERE id = 1`,
    [d.family_name, d.subtitle, d.tagline, d.root_member_id ?? null, d.location ?? null, d.founded_year ?? null, now],
  );

  if (locals.admin && d.admin_display_name) {
    await db.query('UPDATE admins SET display_name = $1, updated_at = $2 WHERE id = $3', [
      d.admin_display_name,
      now,
      locals.admin.id,
    ]);
  }

  if (locals.admin && d.new_password) {
    await db.query('UPDATE admins SET password_hash = $1, updated_at = $2 WHERE id = $3', [
      hashPassword(d.new_password),
      now,
      locals.admin.id,
    ]);
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
