import prisma from '@/lib/db';

// Profile pictures are stored as a (resized) data URL in User.avatarUrl.
// The column is added lazily with raw SQL instead of the Prisma schema:
// the live Turso database was created before this feature, and adding the
// field to schema.prisma would make every User query (including login)
// fail there until the column exists. Raw access + self-migration keeps
// old and new databases working with no manual step.

let ensurePromise: Promise<void> | null = null;

export function ensureAvatarColumn(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await prisma.$executeRawUnsafe(
          `ALTER TABLE "User" ADD COLUMN "avatarUrl" TEXT NOT NULL DEFAULT ''`
        );
      } catch (e: any) {
        const msg = String(e?.message || e);
        if (!/duplicate column|already exists/i.test(msg)) ensurePromise = null;
        }
    })();
  }
  return ensurePromise;
}

export async function getAvatarUrl(userId: string): Promise<string> {
  try {
    await ensureAvatarColumn();
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT "avatarUrl" FROM "User" WHERE "id" = ?`,
      userId
    );
    return typeof rows?.[0]?.avatarUrl === 'string' ? rows[0].avatarUrl : '';
  } catch {
    return '';
  }
}

export async function setAvatarUrl(userId: string, avatarUrl: string): Promise<void> {
  await ensureAvatarColumn();
  await prisma.$executeRawUnsafe(
    `UPDATE "User" SET "avatarUrl" = ? WHERE "id" = ?`,
    avatarUrl,
    userId
  );
}

// Uploaded images are resized in the browser before saving, so a valid
// data URL stays well under this cap. Empty string means "no image".
export const MAX_IMAGE_DATA_URL_LENGTH = 800_000;

export function isValidImageDataUrl(value: unknown): value is string {
  if (value === '') return true;
  return (
    typeof value === 'string' &&
    value.length <= MAX_IMAGE_DATA_URL_LENGTH &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)
  );
}
