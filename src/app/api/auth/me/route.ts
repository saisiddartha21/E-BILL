import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import prisma from '@/lib/db';
import { getAvatarUrl } from '@/lib/avatar';

export const dynamic = 'force-dynamic';

// A 401 must also clear the cookie. After switching databases (SQLite ->
// Turso) the old JWT still verifies but its userId does not exist in the
// new DB; without clearing, /login bounced back to '/' and the site
// blinked in a redirect loop.
function unauthorized() {
  const response = NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

export async function GET() {
  const token = cookies().get('auth-token')?.value;
  if (!token) return unauthorized();

  const payload = await verifyToken(token);
  if (!payload?.userId) return unauthorized();

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) return unauthorized();

    const avatarUrl = await getAvatarUrl(user.id);
    return NextResponse.json({ user: { ...user, avatarUrl } });
  } catch (error) {
    // DB unreachable (e.g. Turso env wrong): 500, cookie kept. The layout
    // shows a stable error screen for 5xx instead of redirecting to
    // /login, so a DB outage can never become a blink/refresh loop.
    console.error('Auth check error:', error);
    return NextResponse.json(
      { error: 'Database unavailable. Please try again.' },
      { status: 500 }
    );
  }
}
