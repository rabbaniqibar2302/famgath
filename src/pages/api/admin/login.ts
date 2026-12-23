import type { APIRoute } from 'astro';
import { authenticateAdmin, createSession } from '../../../lib/auth';

export const POST: APIRoute = async ({ request, cookies }) => {
  let body: { username?: string; password?: string; remember?: boolean } = {};
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Format data tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const username = (body.username || '').trim();
  const password = body.password || '';
  if (!username || !password) {
    return new Response(JSON.stringify({ error: 'Username dan kata sandi wajib diisi.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const admin = await authenticateAdmin(username, password);
  if (!admin) {
    return new Response(JSON.stringify({ error: 'Username atau kata sandi salah.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await createSession(admin.id, cookies, Boolean(body.remember));
  return new Response(JSON.stringify({ ok: true, admin }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
