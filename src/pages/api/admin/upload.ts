import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { APIRoute } from 'astro';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/x-png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'image/bmp': '.bmp',
  'image/x-ms-bmp': '.bmp',
  'image/tiff': '.tiff',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
};

const ALLOWED_EXTS = new Set([
  '.jpg',
  '.jpeg',
  '.jfif',
  '.png',
  '.webp',
  '.gif',
  '.avif',
  '.heic',
  '.heif',
  '.bmp',
  '.tif',
  '.tiff',
  '.ico',
]);

// Generous 20 MB limit (browser auto-compresses large photos before upload)
const MAX_BYTES = 20 * 1024 * 1024;

function resolveExtension(mimeType: string, originalName: string): string | null {
  const mime = mimeType.toLowerCase().split(';')[0].trim();
  if (MIME_TO_EXT[mime]) return MIME_TO_EXT[mime];
  const ext = path.extname(originalName || '').toLowerCase();
  if (ALLOWED_EXTS.has(ext)) return ext === '.jpeg' || ext === '.jfif' ? '.jpg' : ext;
  return null;
}

function saveBuffer(buffer: Buffer, ext: string): string {
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  return `/api/uploads/${filename}`;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const contentType = (request.headers.get('content-type') || '').toLowerCase();

    // 1. JSON base64 upload (works cleanly across localhost, LAN IP, and reverse proxy)
    if (contentType.includes('application/json')) {
      const body = (await request.json()) as {
        filename?: string;
        mimeType?: string;
        data?: string;
      };
      const rawData = String(body.data || '');
      if (!rawData) {
        return new Response(JSON.stringify({ error: 'Data foto tidak ditemukan.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      let detectedMime = String(body.mimeType || '');
      let base64 = rawData;
      const dataUrlMatch = rawData.match(/^data:([^;]+);base64,(.+)$/s);
      if (dataUrlMatch) {
        detectedMime = dataUrlMatch[1] || detectedMime;
        base64 = dataUrlMatch[2];
      }

      const ext = resolveExtension(detectedMime, String(body.filename || ''));
      if (!ext) {
        return new Response(
          JSON.stringify({ error: 'Format file tidak didukung. Gunakan file gambar (PNG, JPG, WebP, GIF, HEIC, AVIF, BMP, TIFF).' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        );
      }

      const buffer = Buffer.from(base64, 'base64');
      if (buffer.length === 0) {
        return new Response(JSON.stringify({ error: 'Berkas foto kosong atau rusak.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (buffer.length > MAX_BYTES) {
        return new Response(JSON.stringify({ error: 'Ukuran foto maksimal 20 MB.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const url = saveBuffer(buffer, ext);
      return new Response(JSON.stringify({ ok: true, url, sizeBytes: buffer.length }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // 2. Fallback: multipart/form-data upload
    const formData = await request.formData();
    const file = formData.get('photo');
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: 'Berkas foto tidak ditemukan.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const ext = resolveExtension(file.type, file.name);
    if (!ext) {
      return new Response(
        JSON.stringify({ error: 'Format file tidak didukung. Gunakan file gambar (PNG, JPG, WebP, GIF, HEIC, AVIF, BMP, TIFF).' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (file.size > MAX_BYTES) {
      return new Response(JSON.stringify({ error: 'Ukuran foto maksimal 20 MB.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const url = saveBuffer(buffer, ext);

    return new Response(JSON.stringify({ ok: true, url, sizeBytes: buffer.length }), {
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
