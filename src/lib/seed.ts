import crypto from 'node:crypto';
import type { DbClient } from './db';

function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

const DEMO_MEMBER_PHOTOS: Record<string, string> = {
  'm-001': 'https://randomuser.me/api/portraits/men/75.jpg',
  'm-002': 'https://randomuser.me/api/portraits/women/65.jpg',
  'm-003': 'https://randomuser.me/api/portraits/men/62.jpg',
  'm-004': 'https://randomuser.me/api/portraits/women/52.jpg',
  'm-005': 'https://randomuser.me/api/portraits/women/58.jpg',
  'm-006': 'https://randomuser.me/api/portraits/men/67.jpg',
  'm-007': 'https://randomuser.me/api/portraits/men/54.jpg',
  'm-008': 'https://randomuser.me/api/portraits/women/47.jpg',
  'm-009': 'https://randomuser.me/api/portraits/men/32.jpg',
  'm-010': 'https://randomuser.me/api/portraits/women/44.jpg',
  'm-011': 'https://randomuser.me/api/portraits/women/28.jpg',
  'm-012': 'https://randomuser.me/api/portraits/men/22.jpg',
  'm-013': 'https://randomuser.me/api/portraits/women/17.jpg',
  'm-014': 'https://randomuser.me/api/portraits/men/15.jpg',
  'm-015': 'https://randomuser.me/api/portraits/women/12.jpg',
};

const DEMO_EVENT_PHOTOS: Record<string, string> = {
  'e-001': 'https://picsum.photos/seed/famgath-wedding-1962/960/560',
  'e-002': 'https://picsum.photos/seed/famgath-house-1978/960/560',
  'e-003': 'https://picsum.photos/seed/famgath-reuni-2024/960/560',
  'e-004': 'https://picsum.photos/seed/famgath-birth-2025/960/560',
  'e-005': 'https://picsum.photos/seed/famgath-garut-2027/960/560',
};

export async function seedDatabaseIfNeeded(db: DbClient): Promise<void> {
  const now = new Date().toISOString();

  // 1. Seed single admin if none exists
  const adminCount = await db.query<{ cnt: string | number }>('SELECT COUNT(*) AS cnt FROM admins');
  if (Number(adminCount.rows[0]?.cnt ?? 0) === 0) {
    const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
    const displayName = (process.env.ADMIN_NAME || 'Pengelola Keluarga').trim();
    const generated = !process.env.ADMIN_PASSWORD ? crypto.randomBytes(10).toString('base64url') : null;
    const password = process.env.ADMIN_PASSWORD || generated!;
    const passwordHash = hashPasswordSync(password);
    if (generated) {
      console.log(`[famgath] Akun admin dibuat (${username}). Setel ADMIN_PASSWORD di .env atau sandi sementara: ${generated}`);
    }

    await db.query(
      `INSERT INTO admins (id, username, display_name, password_hash, avatar_url, updated_at)
       VALUES (1, $1, $2, $3, NULL, $4)`,
      [username, displayName, passwordHash, now],
    );
  }

  // 2. Seed site settings if missing
  const settingsCount = await db.query<{ cnt: string | number }>('SELECT COUNT(*) AS cnt FROM site_settings');
  if (Number(settingsCount.rows[0]?.cnt ?? 0) === 0) {
    await db.query(
      `INSERT INTO site_settings (id, family_name, subtitle, tagline, root_member_id, location, founded_year, updated_at)
       VALUES (1, $1, $2, $3, $4, $5, $6, $7)`,
      [
        'Keluarga Kartawijaya',
        'Silsilah & Arsip Keturunan',
        'Merawat cerita, mengenal akar, dan menyambung silaturahmi lintas generasi.',
        'm-001',
        'Bandung, Jawa Barat',
        1938,
        now,
      ],
    );
  }

  // 3. Seed sample demo family ONLY when SEED_DEMO_DATA=true
  // (prevents dummy Kartawijaya rows from reappearing after real data is cleared)
  const shouldSeedDemo = process.env.SEED_DEMO_DATA === 'true';
  if (!shouldSeedDemo) return;

  const membersCount = await db.query<{ cnt: string | number }>('SELECT COUNT(*) AS cnt FROM members');
  if (Number(membersCount.rows[0]?.cnt ?? 0) > 0) {
    // Backfill demo photos only for untouched default seed IDs still missing photo_url
    for (const [id, url] of Object.entries(DEMO_MEMBER_PHOTOS)) {
      await db.query('UPDATE members SET photo_url = $1 WHERE id = $2 AND (photo_url IS NULL OR photo_url = $3)', [url, id, '']);
    }
    for (const [id, url] of Object.entries(DEMO_EVENT_PHOTOS)) {
      await db.query('UPDATE events SET photo_url = $1 WHERE id = $2 AND (photo_url IS NULL OR photo_url = $3)', [url, id, '']);
    }
    return;
  }

  const seedMembers = [
    // Generasi 1 (Leluhur)
    {
      id: 'm-001',
      full_name: 'H. Raden Kartawijaya',
      nickname: 'Eyang Karta',
      gender: 'L',
      birth_date: '1938-04-12',
      death_date: '2014-08-19',
      is_alive: 0,
      birth_place: 'Garut',
      current_city: 'Bandung',
      occupation: 'Guru Sekolah Dasar',
      branch_name: 'Induk',
      generation: 1,
      bio: 'Pendidik sederhana yang mengabdikan hampir empat dekade hidupnya di sekolah rakyat daerah Priangan. Dikenal ramah dan selalu mengajak cucu-cucunya berkumpul setiap Idulfitri.',
      sort_order: 1,
    },
    {
      id: 'm-002',
      full_name: 'Hj. Siti Aminah',
      nickname: 'Eyang Nini',
      gender: 'P',
      birth_date: '1942-09-03',
      death_date: '2019-11-27',
      is_alive: 0,
      birth_place: 'Bandung',
      current_city: 'Bandung',
      occupation: 'Pengrajin Batik & Ibu Rumah Tangga',
      branch_name: 'Induk',
      generation: 1,
      bio: 'Penjaga resep masakan Sunda keluarga dan pengumpul album foto lama yang menjadi sumber utama arsip silsilah ini.',
      sort_order: 2,
    },
    // Generasi 2 (Anak & Menantu)
    {
      id: 'm-003',
      full_name: 'Ir. Hendra Kartawijaya',
      nickname: 'Pak Hendra',
      gender: 'L',
      birth_date: '1964-02-15',
      death_date: null,
      is_alive: 1,
      birth_place: 'Bandung',
      current_city: 'Bandung',
      occupation: 'Arsitek Sipil',
      branch_name: 'Cabang Sulung',
      generation: 2,
      bio: 'Anak sulung yang meneruskan tradisi silaturahmi tahunan dan menyimpan catatan tanah serta rumah warisan keluarga.',
      sort_order: 1,
    },
    {
      id: 'm-004',
      full_name: 'Dr. Ratna Sari',
      nickname: 'Bu Ratna',
      gender: 'P',
      birth_date: '1967-06-21',
      death_date: null,
      is_alive: 1,
      birth_place: 'Yogyakarta',
      current_city: 'Bandung',
      occupation: 'Dokter Umum',
      branch_name: 'Cabang Sulung',
      generation: 2,
      bio: 'Aktif membantu kegiatan kesehatan lingkungan dan menjadi koordinator konsumsi saat reuni akbar keluarga.',
      sort_order: 2,
    },
    {
      id: 'm-005',
      full_name: 'Diah Wulandari',
      nickname: 'Bu Diah',
      gender: 'P',
      birth_date: '1968-11-08',
      death_date: null,
      is_alive: 1,
      birth_place: 'Bandung',
      current_city: 'Jakarta Selatan',
      occupation: 'Dosen Ekonomi',
      branch_name: 'Cabang Tengah',
      generation: 2,
      bio: 'Pengajar dan peneliti ekonomi mikro. Gemar mendokumentasikan kisah perjalanan orang tua dan saudara.',
      sort_order: 3,
    },
    {
      id: 'm-006',
      full_name: 'Bambang Suryanto',
      nickname: 'Pak Bambang',
      gender: 'L',
      birth_date: '1966-03-30',
      death_date: '2022-05-14',
      is_alive: 0,
      birth_place: 'Solo',
      current_city: 'Jakarta Selatan',
      occupation: 'Pegawai BUMN',
      branch_name: 'Cabang Tengah',
      generation: 2,
      bio: 'Dikenang sebagai sosok humoris yang selalu membawa gitar di setiap malam keluarga besar.',
      sort_order: 4,
    },
    {
      id: 'm-007',
      full_name: 'Agus Setiawan',
      nickname: 'Om Agus',
      gender: 'L',
      birth_date: '1973-01-19',
      death_date: null,
      is_alive: 1,
      birth_place: 'Bandung',
      current_city: 'Surabaya',
      occupation: 'Wiraswasta Kopi',
      branch_name: 'Cabang Bungsu',
      generation: 2,
      bio: 'Merintis usaha sangrai kopi nusantara di Surabaya sejak 2008 dan aktif menghubungkan generasi muda keluarga.',
      sort_order: 5,
    },
    {
      id: 'm-008',
      full_name: 'Nadia Rahmawati',
      nickname: 'Tante Nadia',
      gender: 'P',
      birth_date: '1976-10-11',
      death_date: null,
      is_alive: 1,
      birth_place: 'Malang',
      current_city: 'Surabaya',
      occupation: 'Desainer Interior',
      branch_name: 'Cabang Bungsu',
      generation: 2,
      bio: 'Membantu merapikan tata letak rumah singgah keluarga dan menyusun dokumentasi foto acara.',
      sort_order: 6,
    },
    // Generasi 3 (Cucu & Menantu)
    {
      id: 'm-009',
      full_name: 'Raka Pratama',
      nickname: 'Raka',
      gender: 'L',
      birth_date: '1993-05-17',
      death_date: null,
      is_alive: 1,
      birth_place: 'Bandung',
      current_city: 'Bandung',
      occupation: 'Software Engineer',
      branch_name: 'Cabang Sulung',
      generation: 3,
      bio: 'Penggagas digitalisasi arsip silsilah Keluarga Kartawijaya agar mudah diakses seluruh kerabat.',
      sort_order: 1,
    },
    {
      id: 'm-010',
      full_name: 'Alya Kusuma',
      nickname: 'Alya',
      gender: 'P',
      birth_date: '1995-08-24',
      death_date: null,
      is_alive: 1,
      birth_place: 'Semarang',
      current_city: 'Bandung',
      occupation: 'Apoteker',
      branch_name: 'Cabang Sulung',
      generation: 3,
      bio: 'Menikah dengan Raka pada 2021 dan kini aktif mengurus kebun hidroponik kecil di rumah Bandung.',
      sort_order: 2,
    },
    {
      id: 'm-011',
      full_name: 'Sekar Melati',
      nickname: 'Sekar',
      gender: 'P',
      birth_date: '1997-12-02',
      death_date: null,
      is_alive: 1,
      birth_place: 'Bandung',
      current_city: 'Jakarta Pusat',
      occupation: 'Editor Buku',
      branch_name: 'Cabang Sulung',
      generation: 3,
      bio: 'Sedang menyusun buku memoar kecil berisi cerita masa kecil Eyang Karta dari para anak dan cucu.',
      sort_order: 3,
    },
    {
      id: 'm-012',
      full_name: 'Dimas Aditya',
      nickname: 'Dimas',
      gender: 'L',
      birth_date: '1996-04-09',
      death_date: null,
      is_alive: 1,
      birth_place: 'Jakarta',
      current_city: 'Tangerang',
      occupation: 'Product Designer',
      branch_name: 'Cabang Tengah',
      generation: 3,
      bio: 'Hobi fotografi analog dan sering memotret momen hangat reuni keluarga besar.',
      sort_order: 4,
    },
    {
      id: 'm-013',
      full_name: 'Farah Hanifa',
      nickname: 'Farah',
      gender: 'P',
      birth_date: '1999-07-14',
      death_date: null,
      is_alive: 1,
      birth_place: 'Jakarta',
      current_city: 'Jakarta Selatan',
      occupation: 'Psikolog Anak',
      branch_name: 'Cabang Tengah',
      generation: 3,
      bio: 'Paling dekat dengan para cicit dan selalu menyiapkan permainan seru saat kumpul keluarga.',
      sort_order: 5,
    },
    {
      id: 'm-014',
      full_name: 'Bima Mahendra',
      nickname: 'Bima',
      gender: 'L',
      birth_date: '2002-03-28',
      death_date: null,
      is_alive: 1,
      birth_place: 'Surabaya',
      current_city: 'Surabaya',
      occupation: 'Mahasiswa Teknik Mesin',
      branch_name: 'Cabang Bungsu',
      generation: 3,
      bio: 'Turut membantu operasional kedai kopi keluarga dan gemar touring sepeda motor.',
      sort_order: 6,
    },
    {
      id: 'm-015',
      full_name: 'Larasati Dewi',
      nickname: 'Laras',
      gender: 'P',
      birth_date: '2005-11-16',
      death_date: null,
      is_alive: 1,
      birth_place: 'Surabaya',
      current_city: 'Surabaya',
      occupation: 'Mahasiswi Desain Komunikasi',
      branch_name: 'Cabang Bungsu',
      generation: 3,
      bio: 'Cucu bungsu yang senang membuat ilustrasi cat air dan mendokumentasikan resep nenek.',
      sort_order: 7,
    },
    // Generasi 4 (Cicit)
    {
      id: 'm-016',
      full_name: 'Nala Kira Pratama',
      nickname: 'Nala',
      gender: 'P',
      birth_date: '2023-02-10',
      death_date: null,
      is_alive: 1,
      birth_place: 'Bandung',
      current_city: 'Bandung',
      occupation: 'Balita',
      branch_name: 'Cabang Sulung',
      generation: 4,
      bio: 'Cicit pertama dari garis keluarga sulung yang membawa keceriaan baru di rumah Bandung.',
      sort_order: 1,
    },
    {
      id: 'm-017',
      full_name: 'Athar Rayyan Pratama',
      nickname: 'Athar',
      gender: 'L',
      birth_date: '2025-07-04',
      death_date: null,
      is_alive: 1,
      birth_place: 'Bandung',
      current_city: 'Bandung',
      occupation: 'Balita',
      branch_name: 'Cabang Sulung',
      generation: 4,
      bio: 'Anggota termuda dalam Keluarga Kartawijaya saat ini.',
      sort_order: 2,
    },
  ];

  for (const m of seedMembers) {
    await db.query(
      `INSERT INTO members (
        id, full_name, nickname, gender, birth_date, death_date, is_alive,
        birth_place, current_city, occupation, branch_name, generation,
        photo_url, bio, phone, notes, sort_order, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12,
        $13, $14, NULL, NULL, $15, $16, $16
      )`,
      [
        m.id, m.full_name, m.nickname, m.gender, m.birth_date, m.death_date, m.is_alive,
        m.birth_place, m.current_city, m.occupation, m.branch_name, m.generation,
        DEMO_MEMBER_PHOTOS[m.id] ?? null, m.bio, m.sort_order, now,
      ],
    );
  }

  const seedRelations: Array<[string, string, string, 'parent' | 'spouse', string | null, string | null]> = [
    // Pasangan Generasi 1
    ['r-001', 'm-001', 'm-002', 'spouse', '1962-06-10', 'widowed'],
    // Anak Gen 1 -> Gen 2
    ['r-002', 'm-001', 'm-003', 'parent', null, null],
    ['r-003', 'm-002', 'm-003', 'parent', null, null],
    ['r-004', 'm-001', 'm-005', 'parent', null, null],
    ['r-005', 'm-002', 'm-005', 'parent', null, null],
    ['r-006', 'm-001', 'm-007', 'parent', null, null],
    ['r-007', 'm-002', 'm-007', 'parent', null, null],
    // Pasangan Generasi 2
    ['r-008', 'm-003', 'm-004', 'spouse', '1991-08-18', 'married'],
    ['r-009', 'm-005', 'm-006', 'spouse', '1994-11-05', 'widowed'],
    ['r-010', 'm-007', 'm-008', 'spouse', '2000-07-22', 'married'],
    // Anak Gen 2 -> Gen 3
    ['r-011', 'm-003', 'm-009', 'parent', null, null],
    ['r-012', 'm-004', 'm-009', 'parent', null, null],
    ['r-013', 'm-003', 'm-011', 'parent', null, null],
    ['r-014', 'm-004', 'm-011', 'parent', null, null],
    ['r-015', 'm-005', 'm-012', 'parent', null, null],
    ['r-016', 'm-006', 'm-012', 'parent', null, null],
    ['r-017', 'm-005', 'm-013', 'parent', null, null],
    ['r-018', 'm-006', 'm-013', 'parent', null, null],
    ['r-019', 'm-007', 'm-014', 'parent', null, null],
    ['r-020', 'm-008', 'm-014', 'parent', null, null],
    ['r-021', 'm-007', 'm-015', 'parent', null, null],
    ['r-022', 'm-008', 'm-015', 'parent', null, null],
    // Pasangan Generasi 3
    ['r-023', 'm-009', 'm-010', 'spouse', '2021-10-16', 'married'],
    // Anak Gen 3 -> Gen 4
    ['r-024', 'm-009', 'm-016', 'parent', null, null],
    ['r-025', 'm-010', 'm-016', 'parent', null, null],
    ['r-026', 'm-009', 'm-017', 'parent', null, null],
    ['r-027', 'm-010', 'm-017', 'parent', null, null],
  ];

  for (const [id, a, b, type, marriageDate, marriageStatus] of seedRelations) {
    await db.query(
      `INSERT INTO relationships (id, person_a_id, person_b_id, type, marriage_date, marriage_status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, a, b, type, marriageDate, marriageStatus, now],
    );
  }

  const seedEvents = [
    {
      id: 'e-001',
      title: 'Pernikahan Eyang Karta & Eyang Nini',
      event_date: '1962-06-10',
      category: 'pernikahan',
      location: 'Bandung, Jawa Barat',
      description: 'Awal mula terbentuknya rumah tangga Keluarga Besar Kartawijaya yang melahirkan tiga cabang keluarga.',
      member_ids: JSON.stringify(['m-001', 'm-002']),
    },
    {
      id: 'e-002',
      title: 'Pembangunan Rumah Utama Dago',
      event_date: '1978-03-14',
      category: 'sejarah',
      location: 'Dago, Bandung',
      description: 'Rumah berkumpulnya seluruh anak dan cucu setiap musim libur serta lebaran.',
      member_ids: JSON.stringify(['m-001', 'm-002', 'm-003', 'm-005', 'm-007']),
    },
    {
      id: 'e-003',
      title: 'Halalbihalal Akbar 2024',
      event_date: '2024-04-14',
      category: 'reuni',
      location: 'Lembang, Bandung',
      description: 'Pertemuan tiga generasi setelah dua tahun berjauhan, lengkap dengan sesi foto keluarga dan arsip cerita lama.',
      member_ids: JSON.stringify(['m-003', 'm-005', 'm-007', 'm-009', 'm-012', 'm-014']),
    },
    {
      id: 'e-004',
      title: 'Kelahiran Athar Rayyan',
      event_date: '2025-07-04',
      category: 'kelahiran',
      location: 'Bandung, Jawa Barat',
      description: 'Menambah anggota generasi keempat dari Cabang Sulung Keluarga Kartawijaya.',
      member_ids: JSON.stringify(['m-009', 'm-010', 'm-017']),
    },
    {
      id: 'e-005',
      title: 'Rencana FamGath 2027',
      event_date: '2027-04-03',
      category: 'reuni',
      location: 'Garut, Jawa Barat',
      description: 'Kunjungan napak tilas ke kampung halaman Eyang Karta sekaligus peluncuran buku memoar keluarga.',
      member_ids: JSON.stringify(['m-003', 'm-009', 'm-011']),
    },
  ];

  for (const e of seedEvents) {
    await db.query(
      `INSERT INTO events (id, title, event_date, category, location, description, photo_url, member_ids, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [e.id, e.title, e.event_date, e.category, e.location, e.description, DEMO_EVENT_PHOTOS[e.id] ?? null, e.member_ids, now],
    );
  }
}
