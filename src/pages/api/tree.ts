import type { APIRoute } from 'astro';
import { getAllMembers, getAllRelations, getAllEvents, getSiteSettings, buildFamilyForest, computeFamilyStats } from '../../lib/family';

export const GET: APIRoute = async () => {
  const [settings, members, relations, events] = await Promise.all([
    getSiteSettings(),
    getAllMembers(),
    getAllRelations(),
    getAllEvents(),
  ]);

  const forest = buildFamilyForest(members, relations, settings.root_member_id);
  const stats = computeFamilyStats(members, relations, events);

  return new Response(
    JSON.stringify({ settings, members, relations, events, forest, stats }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=15',
      },
    },
  );
};
