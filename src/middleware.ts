import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const rawSecret = (process.env.AUTH_SECRET || '').trim();
const secretMissing = process.env.NODE_ENV === 'production' && rawSecret.length < 16;
const secret = new TextEncoder().encode(rawSecret || 'fallback-secret-for-development');

// Explicitly expire the cookie with the SAME path it was set with ('/').
// cookies.delete(name) alone can leave a path-scoped cookie alive, and a
// surviving stale cookie is what caused the / <-> /login blink loop after
// switching to the Turso database (old JWT still valid, but its userId no
// longer exists in the new DB).
function clearAuthCookie(response: NextResponse): NextResponse {
  response.cookies.set('auth-token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    expires: new Date(0),
    path: '/',
  });
  return response;
}

export async function middleware(request: NextRequest) {
  if (secretMissing) return NextResponse.json({ error: 'Server misconfigured: AUTH_SECRET not set' }, { status: 500 });
  const path = request.nextUrl.pathname;

  const isApiRoute = path.startsWith('/api/');
  // Logout must always be reachable so a stale cookie can always be cleared.
  const isPublicPath =
    path === '/login' ||
    path === '/api/auth/login' ||
    path === '/api/auth/logout' ||
    path.startsWith('/_next') ||
    path.startsWith('/favicon.ico');

  const token = request.cookies.get('auth-token')?.value;

  if (isPublicPath) {
    if (token && path === '/login') {
      // Only bounce a signed-in user to '/' when the token actually
      // verifies. Previously ANY token (expired/invalid/from the old DB)
      // bounced to '/', the dashboard then sent the user back to /login,
      // and the page blinked/refresh-looped forever.
      try {
        await jwtVerify(token, secret, { algorithms: ['HS256'] });
        return NextResponse.redirect(new URL('/', request.url));
      } catch {
        return clearAuthCookie(NextResponse.next());
      }
    }
    return NextResponse.next();
  }

  if (!token) {
    if (isApiRoute) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ['HS256'] });

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-user-id', (payload.userId as string) || '');
    requestHeaders.set('x-user-role', (payload.role as string) || '');
    // x-user-name intentionally not set: Headers throws on non-Latin1
    // names (e.g. Telugu), which logged the user out on every request.

    if (isApiRoute && String(payload.role || '').trim().toUpperCase() === 'STAFF') {
      if (
        path.startsWith('/api/users') ||
        path.startsWith('/api/stock/adjust') ||
        path.startsWith('/api/backup') ||
        path.startsWith('/api/export') ||
        (path.startsWith('/api/expenses') && request.method === 'DELETE') ||
        path.startsWith('/api/audit-logs') ||
        // Settings writes are admin-only; GET stays open so staff can
        // still print invoices with company details/logo.
        (path.startsWith('/api/settings') && request.method !== 'GET') ||
        path.startsWith('/api/admin') ||
        path.startsWith('/api/products/reset-all')
      ) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  } catch {
    if (isApiRoute) {
      return clearAuthCookie(
        NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
      );
    }
    return clearAuthCookie(
      NextResponse.redirect(new URL('/login', request.url))
    );
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|public/).*)'],
};
