import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { APIRoute } from 'astro';

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB limit (ideal for 1GB RAM server)

export const POST: APIRoute = async ({ request }) => {
  try {
    const formData = await request.formData();
    const file = formData.get('photo');
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: 'Berkas foto tidak ditemukan.' }), { status: 400 });
    }
    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return new Response(JSON.stringify({ error: 'Format foto harus JPG, PNG, atau WebP.' }), { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return new Response(JSON.stringify({ error: 'Ukuran foto maksimal 2 MB.' }), { status: 400 });
    }

    const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(path.join(uploadDir, filename), buffer);

    return new Response(JSON.stringify({ ok: true, url: `/api/uploads/${filename}` }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Gagal mengunggah foto.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
