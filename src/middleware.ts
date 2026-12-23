import { defineMiddleware } from 'astro:middleware';
import { getSessionAdmin } from './lib/auth';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/login';
  const isAdminApi =
    pathname.startsWith('/api/admin') &&
    pathname !== '/api/admin/login' &&
    pathname !== '/api/admin/logout';

  if (!isAdminPage && !isAdminApi) {
    context.locals.admin = null;
    return next();
  }

  const admin = await getSessionAdmin(context.cookies);
  context.locals.admin = admin;

  if (!admin) {
    if (isAdminApi) {
      return new Response(JSON.stringify({ error: 'Sesi tidak valid. Silakan masuk sebagai admin.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return context.redirect('/admin/login');
  }

  return next();
});
