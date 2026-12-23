import { z } from 'zod';

const emptyToNull = (val: unknown) => {
  if (typeof val !== 'string') return val;
  const trimmed = val.trim();
  return trimmed === '' ? null : trimmed;
};

export const memberSchema = z.object({
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(120),
  nickname: z.preprocess(emptyToNull, z.string().max(60).nullable().optional()),
  gender: z.enum(['L', 'P']),
  birth_date: z.preprocess(emptyToNull, z.string().max(20).nullable().optional()),
  death_date: z.preprocess(emptyToNull, z.string().max(20).nullable().optional()),
  is_alive: z.union([z.boolean(), z.number(), z.string()]).transform((v) => {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') return v === 0 ? 0 : 1;
    return v === '0' || v === 'false' ? 0 : 1;
  }),
  birth_place: z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
  current_city: z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
  occupation: z.preprocess(emptyToNull, z.string().max(100).nullable().optional()),
  branch_name: z.preprocess(emptyToNull, z.string().max(80).nullable().optional()),
  generation: z.coerce.number().int().min(1).max(20).default(1),
  photo_url: z.preprocess(emptyToNull, z.string().max(400).nullable().optional()),
  bio: z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
  phone: z.preprocess(emptyToNull, z.string().max(40).nullable().optional()),
  notes: z.preprocess(emptyToNull, z.string().max(1000).nullable().optional()),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

export const relationSchema = z
  .object({
    person_a_id: z.string().trim().min(1, 'Anggota pertama wajib dipilih'),
    person_b_id: z.string().trim().min(1, 'Anggota kedua wajib dipilih'),
    type: z.enum(['parent', 'spouse']),
    marriage_date: z.preprocess(emptyToNull, z.string().max(20).nullable().optional()),
    marriage_status: z.preprocess(
      emptyToNull,
      z.enum(['married', 'divorced', 'widowed']).nullable().optional(),
    ),
  })
  .refine((data) => data.person_a_id !== data.person_b_id, {
    message: 'Tidak dapat menghubungkan anggota ke dirinya sendiri',
    path: ['person_b_id'],
  });

export const eventSchema = z.object({
  title: z.string().trim().min(2, 'Judul wajib diisi').max(140),
  event_date: z.preprocess(emptyToNull, z.string().max(20).nullable().optional()),
  category: z.enum(['reuni', 'sejarah', 'pernikahan', 'kelahiran', 'kenangan']),
  location: z.preprocess(emptyToNull, z.string().max(120).nullable().optional()),
  description: z.preprocess(emptyToNull, z.string().max(2000).nullable().optional()),
  photo_url: z.preprocess(emptyToNull, z.string().max(400).nullable().optional()),
  member_ids: z.array(z.string()).optional().default([]),
});

export const settingsSchema = z.object({
  family_name: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().min(2).max(160),
  tagline: z.string().trim().min(2).max(260),
  root_member_id: z.preprocess(emptyToNull, z.string().max(60).nullable().optional()),
  location: z.preprocess(emptyToNull, z.string().max(120).nullable().optional()),
  founded_year: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().int().min(1500).max(2100).nullable().optional(),
  ),
  admin_display_name: z.preprocess(emptyToNull, z.string().min(2).max(80).nullable().optional()),
  new_password: z.preprocess(emptyToNull, z.string().min(8, 'Kata sandi baru minimal 8 karakter').max(100).nullable().optional()),
});
