import prisma from '@/lib/db';

// UPI ID + signature image live in CompanySettings columns added lazily
// with raw SQL (same pattern as User.avatarUrl): the live Turso database
// predates these fields, and adding them to schema.prisma would break
// every CompanySettings query there until the columns exist.

export type CompanyExtras = { upiId: string; signatureUrl: string };

let ensurePromise: Promise<void> | null = null;

export function ensureCompanyExtrasColumns(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      for (const col of ['upiId', 'signatureUrl']) {
        try {
          await prisma.$executeRawUnsafe(
            `ALTER TABLE "CompanySettings" ADD COLUMN "${col}" TEXT NOT NULL DEFAULT ''`
          );
        } catch (e: any) {
          const msg = String(e?.message || e);
          if (!/duplicate column|already exists/i.test(msg)) ensurePromise = null;
          }
      }
    })();
  }
  return ensurePromise;
}

export async function getCompanyExtras(): Promise<CompanyExtras> {
  try {
    await ensureCompanyExtrasColumns();
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT "upiId", "signatureUrl" FROM "CompanySettings" ORDER BY "updatedAt" DESC LIMIT 1`
    );
    return {
      upiId: typeof rows?.[0]?.upiId === 'string' ? rows[0].upiId : '',
      signatureUrl: typeof rows?.[0]?.signatureUrl === 'string' ? rows[0].signatureUrl : '',
    };
  } catch {
    return { upiId: '', signatureUrl: '' };
  }
}

export async function setCompanyExtras(settingsId: string, extras: Partial<CompanyExtras>): Promise<void> {
  await ensureCompanyExtrasColumns();
  if (extras.upiId !== undefined) {
    await prisma.$executeRawUnsafe(
      `UPDATE "CompanySettings" SET "upiId" = ? WHERE "id" = ?`,
      extras.upiId,
      settingsId
    );
  }
  if (extras.signatureUrl !== undefined) {
    await prisma.$executeRawUnsafe(
      `UPDATE "CompanySettings" SET "signatureUrl" = ? WHERE "id" = ?`,
      extras.signatureUrl,
      settingsId
    );
  }
}
