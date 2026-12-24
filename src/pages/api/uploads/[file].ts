import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.bmp': 'image/bmp',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.ico': 'image/x-icon',
};

export const GET: APIRoute = async ({ params }) => {
  const file = params.file || '';
  if (!/^[a-zA-Z0-9._-]+$/.test(file) || file.includes('..')) {
    return new Response('Invalid filename', { status: 400 });
  }
  const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
  const fullPath = path.join(uploadDir, file);
  if (!fullPath.startsWith(uploadDir) || !fs.existsSync(fullPath)) {
    return new Response('Not found', { status: 404 });
  }
  const ext = path.extname(file).toLowerCase();
  const mime = MIME_MAP[ext] || 'application/octet-stream';
  const buf = fs.readFileSync(fullPath);

  return new Response(buf, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=604800, immutable',
    },
  });
};
