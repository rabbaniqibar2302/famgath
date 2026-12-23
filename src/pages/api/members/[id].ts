import type { APIRoute } from 'astro';
import { getAllMembers, getAllRelations, getAllEvents, getMemberFamilyContext } from '../../../lib/family';

export const GET: APIRoute = async ({ params }) => {
  const id = params.id;
  if (!id) {
    return new Response(JSON.stringify({ error: 'ID tidak ditemukan' }), { status: 400 });
  }
  const [members, relations, events] = await Promise.all([
    getAllMembers(),
    getAllRelations(),
    getAllEvents(),
  ]);

  const context = getMemberFamilyContext(id, members, relations);
  if (!context) {
    return new Response(JSON.stringify({ error: 'Anggota tidak ditemukan' }), { status: 404 });
  }

  const relatedEvents = events.filter((e) => e.member_ids.includes(id));

  return new Response(JSON.stringify({ ...context, events: relatedEvents }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
