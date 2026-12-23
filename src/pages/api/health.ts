import type { APIRoute } from 'astro';
import { getDb, getActiveDriverLabel } from '../../lib/db';

export const GET: APIRoute = async () => {
  try {
    const db = await getDb();
    await db.query('SELECT 1 AS ok');
    const mem = process.memoryUsage();
    return new Response(
      JSON.stringify({
        status: 'ok',
        driver: db.driver,
        driverLabel: getActiveDriverLabel(),
        rssMB: Math.round(mem.rss / 1024 / 1024),
        heapMB: Math.round(mem.heapUsed / 1024 / 1024),
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ status: 'error', message: err instanceof Error ? err.message : 'DB error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
