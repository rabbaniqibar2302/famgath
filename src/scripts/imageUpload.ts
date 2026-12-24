export const MAX_UPLOAD_MB = 20;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
const MAX_DIMENSION = 1400;

export interface UploadResult {
  ok: true;
  url: string;
  sizeBytes: number;
  originalBytes: number;
  mimeType: string;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(blob);
  });
}

async function optimizeImageIfPossible(file: File): Promise<{ blob: Blob; filename: string; mimeType: string }> {
  // Keep GIF animation intact
  if (file.type === 'image/gif' || /\.gif$/i.test(file.name)) {
    return { blob: file, filename: file.name, mimeType: 'image/gif' };
  }

  // Try resizing/compressing via canvas in the browser (works for PNG, JPG, WebP, BMP, AVIF, etc.)
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('decode-failed'));
        el.src = objectUrl;
      });

      const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no-canvas');
      ctx.drawImage(img, 0, 0, w, h);

      // Prefer WebP (tiny + supports transparency for PNG!); fallback to JPEG
      const webpBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.86),
      );
      if (webpBlob && webpBlob.size > 0 && webpBlob.size < file.size) {
        return {
          blob: webpBlob,
          filename: `${file.name.replace(/\.[^.]+$/, '') || 'foto'}.webp`,
          mimeType: 'image/webp',
        };
      }

      // If PNG was already small & lossless, keep original PNG
      if (file.type === 'image/png' && file.size <= 1.5 * 1024 * 1024) {
        return { blob: file, filename: file.name, mimeType: 'image/png' };
      }

      const jpgBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.86),
      );
      if (jpgBlob && jpgBlob.size > 0) {
        return {
          blob: jpgBlob,
          filename: `${file.name.replace(/\.[^.]+$/, '') || 'foto'}.jpg`,
          mimeType: 'image/jpeg',
        };
      }
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    // Format not decodable by canvas (e.g. HEIC on non-Safari) -> upload raw file
  }

  return {
    blob: file,
    filename: file.name,
    mimeType: file.type || 'application/octet-stream',
  };
}

export async function uploadImageFile(file: File): Promise<UploadResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`Ukuran foto terlalu besar (maksimal ${MAX_UPLOAD_MB} MB).`);
  }

  const optimized = await optimizeImageIfPossible(file);
  const dataUrl = await blobToDataUrl(optimized.blob);

  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: optimized.filename,
      mimeType: optimized.mimeType,
      data: dataUrl,
    }),
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(res.ok ? 'Respons server tidak valid.' : text.slice(0, 140) || `Gagal mengunggah (HTTP ${res.status}).`);
  }

  if (!res.ok || !json.url) {
    throw new Error(String(json.error || `Gagal mengunggah foto (HTTP ${res.status}).`));
  }

  return {
    ok: true,
    url: String(json.url),
    sizeBytes: optimized.blob.size,
    originalBytes: file.size,
    mimeType: optimized.mimeType,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
