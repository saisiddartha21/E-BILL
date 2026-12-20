import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

// SQLite needs write access to the DB file AND its directory (journal/WAL
// files). On Zoho Catalyst AppSail the deployed app directory is read-only:
// the bundled prisma/dev.db is readable but NOT writable, so every write
// (purchase save, settings save) failed or was lost and saved products never
// appeared in Products/Stock. Only use a DB path that is truly writable;
// otherwise copy the bundled DB to /tmp (writable) and use that copy.
// NOTE: /tmp is per-deployment — redeploying resets it to the bundled DB.
// For permanent data set DATABASE_URL to an external database.
function isWritableDb(dbPath: string): boolean {
  try {
    fs.accessSync(dbPath, fs.constants.R_OK | fs.constants.W_OK);
    fs.accessSync(path.dirname(dbPath), fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function initializeDatabase(): string {
  // 1. Explicit DATABASE_URL (external DB — the permanent option).
  if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim() !== '') {
    return process.env.DATABASE_URL;
  }

  const localDbPath = path.join(process.cwd(), 'prisma', 'dev.db');

  // 2. Local dev: bundled DB is writable, use it directly.
  if (fs.existsSync(localDbPath) && isWritableDb(localDbPath)) {
    return `file:${localDbPath}`;
  }

  // 3. Read-only deploy dir (Zoho/Vercel/Lambda): work on a /tmp copy.
  //    Never overwrite an existing /tmp DB, so data survives restarts
  //    within the same deployment.
  const tmpDbPath = path.join('/tmp', 'dev.db');
  if (!fs.existsSync(tmpDbPath)) {
    const possibleBundledPaths = [
      localDbPath,
      path.join(process.cwd(), 'dev.db'),
      path.resolve('./prisma/dev.db'),
      path.resolve('./dev.db'),
    ];
    for (const srcPath of possibleBundledPaths) {
      if (fs.existsSync(srcPath)) {
        try {
          fs.copyFileSync(srcPath, tmpDbPath);
          fs.chmodSync(tmpDbPath, 0o666);
          console.log(`Copied SQLite DB from ${srcPath} to writable ${tmpDbPath}`);
          break;
        } catch (err) {
          console.error(`Failed to copy DB from ${srcPath}:`, err);
        }
      }
    }
  }

  if (fs.existsSync(tmpDbPath)) {
    try { fs.chmodSync(tmpDbPath, 0o666); } catch {}
    console.warn(
      'Using /tmp/dev.db (deploy dir read-only). Data resets on redeploy — ' +
      'set DATABASE_URL to an external database for permanent storage.'
    );
    return `file:${tmpDbPath}`;
  }

  return 'file:./prisma/dev.db';
}

process.env.DATABASE_URL = initializeDatabase();

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export default prisma;
