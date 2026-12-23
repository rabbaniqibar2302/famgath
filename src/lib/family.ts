import { getDb } from './db';

export interface SiteSettings {
  id: number;
  family_name: string;
  subtitle: string;
  tagline: string;
  root_member_id: string | null;
  location: string | null;
  founded_year: number | null;
  updated_at: string;
}

export interface FamilyMember {
  id: string;
  full_name: string;
  nickname: string | null;
  gender: 'L' | 'P';
  birth_date: string | null;
  death_date: string | null;
  is_alive: number;
  birth_place: string | null;
  current_city: string | null;
  occupation: string | null;
  branch_name: string | null;
  generation: number;
  photo_url: string | null;
  bio: string | null;
  phone: string | null;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FamilyRelation {
  id: string;
  person_a_id: string;
  person_b_id: string;
  type: 'parent' | 'spouse';
  marriage_date: string | null;
  marriage_status: string | null;
  created_at: string;
}

export interface FamilyEvent {
  id: string;
  title: string;
  event_date: string | null;
  category: 'reuni' | 'sejarah' | 'pernikahan' | 'kelahiran' | 'kenangan';
  location: string | null;
  description: string | null;
  photo_url: string | null;
  member_ids: string[];
  created_at: string;
}

export interface FamilyTreeNode {
  id: string;
  primary: FamilyMember;
  spouses: Array<{ member: FamilyMember; relation: FamilyRelation }>;
  children: FamilyTreeNode[];
  /** When primary has multiple spouses, label indicating which other parent (mother/father) this child belongs to */
  fromSpouseName?: string | null;
  /** When primary has 2+ spouses, children grouped directly underneath each spouse */
  spouseChildren?: Record<string, FamilyTreeNode[]>;
  /** Children attached only to primary without a matching spouse parent */
  unassignedChildren?: FamilyTreeNode[];
}

export interface FamilyStats {
  totalMembers: number;
  aliveCount: number;
  deceasedCount: number;
  maleCount: number;
  femaleCount: number;
  generationsCount: number;
  branches: Array<{ name: string; total: number; alive: number; deceased: number }>;
  byGeneration: Array<{
    generation: number;
    label: string;
    total: number;
    alive: number;
    deceased: number;
    spouses: number;
    members: FamilyMember[];
  }>;
  totalSpousePairs: number;
  totalEvents: number;
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const db = await getDb();
  const res = await db.query<SiteSettings>('SELECT * FROM site_settings WHERE id = 1 LIMIT 1');
  if (res.rows[0]) return res.rows[0];
  return {
    id: 1,
    family_name: 'Keluarga Besar',
    subtitle: 'Silsilah & Arsip Keturunan',
    tagline: 'Merawat cerita lintas generasi.',
    root_member_id: null,
    location: 'Indonesia',
    founded_year: null,
    updated_at: new Date().toISOString(),
  };
}

export async function getAllMembers(): Promise<FamilyMember[]> {
  const db = await getDb();
  const res = await db.query<FamilyMember>(
    'SELECT * FROM members ORDER BY generation ASC, sort_order ASC, full_name ASC',
  );
  return res.rows.map((row) => ({
    ...row,
    generation: Number(row.generation),
    is_alive: Number(row.is_alive),
    sort_order: Number(row.sort_order),
  }));
}

export async function getAllRelations(): Promise<FamilyRelation[]> {
  const db = await getDb();
  const res = await db.query<FamilyRelation>('SELECT * FROM relationships ORDER BY created_at ASC');
  return res.rows;
}

export async function getAllEvents(): Promise<FamilyEvent[]> {
  const db = await getDb();
  const res = await db.query<Omit<FamilyEvent, 'member_ids'> & { member_ids: string | null }>(
    'SELECT * FROM events ORDER BY event_date DESC, created_at DESC',
  );
  return res.rows.map((row) => {
    let parsed: string[] = [];
    if (row.member_ids) {
      try {
        const val = JSON.parse(row.member_ids);
        if (Array.isArray(val)) parsed = val.filter((x) => typeof x === 'string');
      } catch {
        parsed = [];
      }
    }
    return { ...row, member_ids: parsed };
  });
}

export function getYearOnly(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const match = dateStr.match(/\d{4}/);
  return match ? match[0] : '';
}

export function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  if (/^\d{4}$/.test(dateStr)) return dateStr;
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatLifeYears(member: Pick<FamilyMember, 'birth_date' | 'death_date' | 'is_alive'>): string {
  const birth = getYearOnly(member.birth_date);
  const death = getYearOnly(member.death_date);
  if (!birth && !death) return member.is_alive ? 'Hidup' : 'Wafat';
  if (member.is_alive) return birth ? `${birth} - Sekarang` : 'Hidup';
  if (birth && death) return `${birth} - ${death}`;
  if (death) return `W. ${death}`;
  return birth;
}

export function calculateAge(member: Pick<FamilyMember, 'birth_date' | 'death_date' | 'is_alive'>): string {
  if (!member.birth_date) return '-';
  const birth = new Date(`${member.birth_date.length === 4 ? `${member.birth_date}-01-01` : member.birth_date}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return '-';
  const end =
    !member.is_alive && member.death_date
      ? new Date(`${member.death_date.length === 4 ? `${member.death_date}-01-01` : member.death_date}T00:00:00`)
      : new Date();
  if (Number.isNaN(end.getTime())) return '-';
  let years = end.getFullYear() - birth.getFullYear();
  const m = end.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < birth.getDate())) years--;
  return years >= 0 ? `${years} tahun` : '-';
}

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/\b(H\.|Hj\.|Ir\.|Dr\.|Drs\.|Raden|Prof\.)\s*/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getMemberFamilyContext(
  memberId: string,
  members: FamilyMember[],
  relations: FamilyRelation[],
) {
  const map = new Map(members.map((m) => [m.id, m]));
  const member = map.get(memberId) ?? null;
  if (!member) return null;

  const parents: FamilyMember[] = [];
  const children: FamilyMember[] = [];
  const spouses: Array<{ member: FamilyMember; relation: FamilyRelation }> = [];

  for (const rel of relations) {
    if (rel.type === 'parent') {
      if (rel.person_b_id === memberId && map.has(rel.person_a_id)) {
        parents.push(map.get(rel.person_a_id)!);
      }
      if (rel.person_a_id === memberId && map.has(rel.person_b_id)) {
        children.push(map.get(rel.person_b_id)!);
      }
    } else if (rel.type === 'spouse') {
      if (rel.person_a_id === memberId && map.has(rel.person_b_id)) {
        spouses.push({ member: map.get(rel.person_b_id)!, relation: rel });
      } else if (rel.person_b_id === memberId && map.has(rel.person_a_id)) {
        spouses.push({ member: map.get(rel.person_a_id)!, relation: rel });
      }
    }
  }

  // Deduplicate children & compute siblings via shared parent
  const parentIds = new Set(parents.map((p) => p.id));
  const siblingIds = new Set<string>();
  for (const rel of relations) {
    if (rel.type === 'parent' && parentIds.has(rel.person_a_id) && rel.person_b_id !== memberId) {
      siblingIds.add(rel.person_b_id);
    }
  }
  const siblings = Array.from(siblingIds)
    .map((id) => map.get(id))
    .filter((m): m is FamilyMember => Boolean(m))
    .sort((a, b) => a.sort_order - b.sort_order || a.full_name.localeCompare(b.full_name));

  children.sort((a, b) => a.sort_order - b.sort_order || (a.birth_date || '').localeCompare(b.birth_date || ''));

  return {
    member,
    parents,
    spouses,
    children,
    siblings,
  };
}

export function buildFamilyForest(
  members: FamilyMember[],
  relations: FamilyRelation[],
  rootMemberId?: string | null,
): FamilyTreeNode[] {
  const map = new Map(members.map((m) => [m.id, m]));
  const childIdsOf = new Map<string, Set<string>>();
  const hasParent = new Set<string>();
  const spouseMap = new Map<string, Array<{ member: FamilyMember; relation: FamilyRelation }>>();

  for (const rel of relations) {
    if (!map.has(rel.person_a_id) || !map.has(rel.person_b_id)) continue;
    if (rel.type === 'parent') {
      if (!childIdsOf.has(rel.person_a_id)) childIdsOf.set(rel.person_a_id, new Set());
      childIdsOf.get(rel.person_a_id)!.add(rel.person_b_id);
      hasParent.add(rel.person_b_id);
    } else if (rel.type === 'spouse') {
      if (!spouseMap.has(rel.person_a_id)) spouseMap.set(rel.person_a_id, []);
      if (!spouseMap.has(rel.person_b_id)) spouseMap.set(rel.person_b_id, []);
      spouseMap.get(rel.person_a_id)!.push({ member: map.get(rel.person_b_id)!, relation: rel });
      spouseMap.get(rel.person_b_id)!.push({ member: map.get(rel.person_a_id)!, relation: rel });
    }
  }

  // Sort each person's spouses chronologically (marriage_date ASC, then created_at ASC)
  // so Istri Pertama always appears before Istri Kedua, Istri Ketiga, etc.
  for (const list of spouseMap.values()) {
    list.sort((a, b) => {
      const ma = a.relation.marriage_date || '9999-99-99';
      const mb = b.relation.marriage_date || '9999-99-99';
      if (ma !== mb) return ma.localeCompare(mb);
      return (a.relation.created_at || '').localeCompare(b.relation.created_at || '');
    });
  }

  const visited = new Set<string>();

  function getSpouseCount(memberId: string): number {
    return (spouseMap.get(memberId) || []).length;
  }

  function findPrimaryAnchor(candidateId: string): string {
    // If candidate only has 1 spouse, check whether that spouse is the hub of a polygamous marriage
    // (e.g. husband with 2-5 wives). Always anchor the tree node on the multi-spouse hub so
    // NO wife is ever orphaned into a disconnected root!
    const mySpouses = spouseMap.get(candidateId) || [];
    if (mySpouses.length === 1) {
      const partner = mySpouses[0].member;
      if (getSpouseCount(partner.id) > 1 && !visited.has(partner.id)) {
        return partner.id;
      }
      // Prefer male anchor when both are unvisited Gen-1 roots with equal spouse count & no parents
      if (
        !hasParent.has(candidateId) &&
        !hasParent.has(partner.id) &&
        getSpouseCount(partner.id) === 1 &&
        map.get(candidateId)?.gender === 'P' &&
        partner.gender === 'L' &&
        !visited.has(partner.id)
      ) {
        return partner.id;
      }
    }
    return candidateId;
  }

  function buildNode(rawMemberId: string, fromSpouseName?: string | null): FamilyTreeNode | null {
    const memberId = visited.has(rawMemberId) ? rawMemberId : findPrimaryAnchor(rawMemberId);
    if (visited.has(memberId)) return null;
    const primary = map.get(memberId);
    if (!primary) return null;
    visited.add(memberId);

    const spouses = (spouseMap.get(memberId) || []).filter((s) => !visited.has(s.member.id));
    for (const s of spouses) visited.add(s.member.id);

    const directChildren = new Set<string>();
    for (const cid of childIdsOf.get(memberId) || []) directChildren.add(cid);
    for (const s of spouses) {
      for (const cid of childIdsOf.get(s.member.id) || []) directChildren.add(cid);
    }

    const sortedChildIds = Array.from(directChildren).sort((a, b) => {
      const ma = map.get(a)!;
      const mb = map.get(b)!;
      return ma.sort_order - mb.sort_order || (ma.birth_date || '').localeCompare(mb.birth_date || '');
    });

    const hasMultipleSpouses = spouses.length > 1;
    const children: FamilyTreeNode[] = [];
    const spouseChildren: Record<string, FamilyTreeNode[]> = {};
    const unassignedChildren: FamilyTreeNode[] = [];

    if (hasMultipleSpouses) {
      for (const s of spouses) spouseChildren[s.member.id] = [];
    }

    for (const cid of sortedChildIds) {
      let label: string | null = null;
      let matchedSpouseId: string | null = null;
      if (hasMultipleSpouses) {
        const matchedSpouse = spouses.find((s) => (childIdsOf.get(s.member.id) || new Set()).has(cid));
        if (matchedSpouse) {
          matchedSpouseId = matchedSpouse.member.id;
          label = matchedSpouse.member.nickname || matchedSpouse.member.full_name;
        }
      }
      const node = buildNode(cid, label);
      if (node) {
        children.push(node);
        if (hasMultipleSpouses) {
          if (matchedSpouseId) spouseChildren[matchedSpouseId].push(node);
          else unassignedChildren.push(node);
        }
      }
    }

    return {
      id: memberId,
      primary,
      spouses,
      children,
      fromSpouseName: fromSpouseName ?? null,
      spouseChildren: hasMultipleSpouses ? spouseChildren : undefined,
      unassignedChildren: hasMultipleSpouses ? unassignedChildren : undefined,
    };
  }

  const forest: FamilyTreeNode[] = [];
  if (rootMemberId && map.has(rootMemberId)) {
    const rootNode = buildNode(rootMemberId);
    if (rootNode) forest.push(rootNode);
  }

  // Remaining unvisited root candidates:
  // 1) Lowest generation first
  // 2) Multi-spouse hub first (so Zainuddin anchors all his wives together!)
  // 3) Male before female tie-breaker when no parents & equal spouse count
  // 4) sort_order, created_at, full_name
  const remainingRoots = members
    .filter((m) => !visited.has(m.id) && !hasParent.has(m.id))
    .sort((a, b) => {
      if (a.generation !== b.generation) return a.generation - b.generation;
      const sa = getSpouseCount(a.id);
      const sb = getSpouseCount(b.id);
      if (sa !== sb) return sb - sa;
      if (a.gender !== b.gender) return a.gender === 'L' ? -1 : 1;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      const ca = a.created_at || '';
      const cb = b.created_at || '';
      if (ca !== cb) return ca.localeCompare(cb);
      return a.full_name.localeCompare(b.full_name);
    });

  for (const r of remainingRoots) {
    if (visited.has(r.id)) continue;
    const node = buildNode(r.id);
    if (node) forest.push(node);
  }

  return forest;
}

export function computeFamilyStats(
  members: FamilyMember[],
  relations: FamilyRelation[],
  events: FamilyEvent[],
): FamilyStats {
  const aliveCount = members.filter((m) => m.is_alive === 1).length;
  const deceasedCount = members.length - aliveCount;
  const maleCount = members.filter((m) => m.gender === 'L').length;
  const femaleCount = members.filter((m) => m.gender === 'P').length;
  const totalSpousePairs = relations.filter((r) => r.type === 'spouse').length;

  const genMap = new Map<number, FamilyMember[]>();
  const branchMap = new Map<string, { name: string; total: number; alive: number; deceased: number }>();

  for (const m of members) {
    const gen = Number(m.generation) || 1;
    if (!genMap.has(gen)) genMap.set(gen, []);
    genMap.get(gen)!.push(m);

    const bName = (m.branch_name || 'Induk').trim();
    if (!branchMap.has(bName)) branchMap.set(bName, { name: bName, total: 0, alive: 0, deceased: 0 });
    const b = branchMap.get(bName)!;
    b.total++;
    if (m.is_alive === 1) b.alive++;
    else b.deceased++;
  }

  const byGeneration = Array.from(genMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([gen, list]) => {
      const ids = new Set(list.map((m) => m.id));
      const spouses = relations.filter(
        (r) => r.type === 'spouse' && (ids.has(r.person_a_id) || ids.has(r.person_b_id)),
      ).length;
      return {
        generation: gen,
        label: `Gen ${gen}`,
        total: list.length,
        alive: list.filter((m) => m.is_alive === 1).length,
        deceased: list.filter((m) => m.is_alive === 0).length,
        spouses,
        members: list,
      };
    });

  return {
    totalMembers: members.length,
    aliveCount,
    deceasedCount,
    maleCount,
    femaleCount,
    generationsCount: byGeneration.length,
    branches: Array.from(branchMap.values()).sort((a, b) => b.total - a.total),
    byGeneration,
    totalSpousePairs,
    totalEvents: events.length,
  };
}
