import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { verifyPassword, signToken } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const attempts = new Map<string, { count: number; resetAt: number }>();
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const key = `${ip}:${username.toLowerCase()}`;
    const now = Date.now();
    const rec = attempts.get(key);
    if (rec && rec.resetAt > now && rec.count >= 10) {
      return NextResponse.json({ success: false, error: 'Too many failed attempts. Try again in 15 minutes.' }, { status: 429 });
    }
    const fail = () => {
      const r = attempts.get(key);
      if (!r || r.resetAt <= now) attempts.set(key, { count: 1, resetAt: now + 15*60*1000 });
      else r.count += 1;
    };
    if (!username || !password) {
      return NextResponse.json({ success: false, error: 'Username and password are required' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user) { fail();
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 });
    }

    if (!user.isActive) { fail();
      return NextResponse.json({ success: false, error: 'Account is deactivated' }, { status: 401 });
    }

    const isValid = await verifyPassword(password, user.passwordHash);

    if (!isValid) { fail();
      return NextResponse.json({ success: false, error: 'Invalid credentials' }, { status: 401 });
    }

    const tokenPayload = {
      userId: user.id,
      username: user.username,
      role: user.role,
      name: user.name,
    };

    attempts.delete(key);
    const token = await signToken(tokenPayload);

    await logAudit({
      userId: user.id,
      action: 'LOGIN',
      details: 'User logged in successfully',
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
      }
    });

    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24, // 24 hours
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
