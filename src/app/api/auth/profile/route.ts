import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getSession } from '@/lib/auth';
import { getAvatarUrl, setAvatarUrl, isValidImageDataUrl } from '@/lib/avatar';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// Logged-in user's own profile: display name + profile picture
// (avatarUrl is a resized data URL, '' removes the picture).
async function currentUser() {
  const session = await getSession();
  if (!session?.userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, username: true, name: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) return null;
  return user;
}

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    const avatarUrl = await getAvatarUrl(user.id);
    return NextResponse.json({ success: true, user: { ...user, avatarUrl } });
  } catch (error) {
    console.error('Profile GET error:', error);
    return NextResponse.json({ success: false, error: 'Could not load profile' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid profile data' }, { status: 400 });
    }

    let name = user.name;
    if (body.name !== undefined) {
      name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length > 80) {
        return NextResponse.json(
          { success: false, error: 'Name is required (maximum 80 characters)' },
          { status: 400 }
        );
      }
    }

    if (body.avatarUrl !== undefined && !isValidImageDataUrl(body.avatarUrl)) {
      return NextResponse.json(
        { success: false, error: 'Profile picture must be a PNG, JPG or WebP image under the size limit' },
        { status: 400 }
      );
    }

    if (name !== user.name) {
      await prisma.user.update({ where: { id: user.id }, data: { name } });
    }
    if (body.avatarUrl !== undefined) {
      await setAvatarUrl(user.id, body.avatarUrl);
    }

    await logAudit({
      userId: user.id,
      action: 'PROFILE_UPDATED',
      details: 'User updated their profile',
    });

    const avatarUrl = await getAvatarUrl(user.id);
    return NextResponse.json({
      success: true,
      user: { id: user.id, username: user.username, name, role: user.role, avatarUrl },
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return NextResponse.json(
      { success: false, error: 'Could not update profile. Please try again.' },
      { status: 500 }
    );
  }
}
