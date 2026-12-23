import type { APIRoute } from 'astro';
import { getSiteSettings, getAllMembers, getAllRelations, getAllEvents } from '../../../lib/family';

export const GET: APIRoute = async () => {
  const [settings, members, relations, events] = await Promise.all([
    getSiteSettings(),
    getAllMembers(),
    getAllRelations(),
    getAllEvents(),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'waris-famgath',
    settings,
    members,
    relations,
    events,
  };

  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="waris-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
};
