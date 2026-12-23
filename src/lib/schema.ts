export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_url TEXT,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY,
    family_name TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    tagline TEXT NOT NULL,
    root_member_id TEXT,
    location TEXT,
    founded_year INTEGER,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    nickname TEXT,
    gender TEXT NOT NULL CHECK (gender IN ('L', 'P')),
    birth_date TEXT,
    death_date TEXT,
    is_alive INTEGER NOT NULL DEFAULT 1,
    birth_place TEXT,
    current_city TEXT,
    occupation TEXT,
    branch_name TEXT,
    generation INTEGER NOT NULL DEFAULT 1,
    photo_url TEXT,
    bio TEXT,
    phone TEXT,
    notes TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS relationships (
    id TEXT PRIMARY KEY,
    person_a_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    person_b_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('parent', 'spouse')),
    marriage_date TEXT,
    marriage_status TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    event_date TEXT,
    category TEXT NOT NULL CHECK (category IN ('reuni', 'sejarah', 'pernikahan', 'kelahiran', 'kenangan')),
    location TEXT,
    description TEXT,
    photo_url TEXT,
    member_ids TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_members_generation ON members(generation)`,
  `CREATE INDEX IF NOT EXISTS idx_members_branch ON members(branch_name)`,
  `CREATE INDEX IF NOT EXISTS idx_rel_person_a ON relationships(person_a_id)`,
  `CREATE INDEX IF NOT EXISTS idx_rel_person_b ON relationships(person_b_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at)`,
];
