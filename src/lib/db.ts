import { PrismaClient } from '@prisma/client';
import { PrismaLibSQL } from '@prisma/adapter-libsql';
import { createClient } from '@libsql/client';
import fs from 'fs';
import path from 'path';

// SQLite needs write access to the DB file AND its directory (journal/WAL).
// On Vercel (serverless, read-only deploy dir) a DATABASE_URL like
// "file:./prisma/dev.db" points at a read-only/ephemeral file and EVERY write
// (settings save, purchase save) fails. So: honour DATABASE_URL only when
// it is an external DB (postgres/mysql/...) or a truly writable SQLite
// file; otherwise copy the bundled DB to writable /tmp and use that.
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

function isValidSqliteFile(dbPath: string): boolean {
  try {
    const fd = fs.openSync(dbPath, 'r');
    const buf = Buffer.alloc(16);
    const read = fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    return read === 16 && buf.toString('utf8').startsWith('SQLite format 3');
  } catch {
    return false;
  }
}

// Resolve a "file:..." SQLite URL to candidate absolute paths. Prisma
// resolves relative SQLite paths against the prisma/ schema directory,
// while plain fs code resolves against cwd — try both.
function sqliteCandidates(url: string): string[] {
  const raw = decodeURIComponent(url.replace(/^file:/, '').split('?')[0]);
  if (path.isAbsolute(raw)) return [raw];
  return [
    path.join(process.cwd(), 'prisma', raw),
    path.join(process.cwd(), raw),
    path.resolve(raw),
  ];
}

function bundledDbCandidates(): string[] {
  return [
    path.join(process.cwd(), 'prisma', 'dev.db'),
    path.join(process.cwd(), 'dev.db'),
    path.resolve('./prisma/dev.db'),
    path.resolve('./dev.db'),
  ];
}

// Env values pasted into a hosting console often arrive with surrounding
// quotes or trailing whitespace/newlines; a token with a stray newline
// makes every Turso query fail auth, which used to surface as a
// blink/refresh loop on page open.
function cleanEnv(value: string | undefined): string {
  return (value || '').trim().replace(/^["']|["']$/g, '').trim();
}

function initializeDatabase(): string {
  const envUrl = cleanEnv(process.env.DATABASE_URL);

  if ((process.env.VERCEL || process.env.RENDER) && !/^(libsql|https?):\/\//.test(envUrl)) {
    console.error(
      'DATABASE_URL is not a Turso libsql:// URL. The SQLite /tmp ' +
      'fallback is ephemeral on the hosting platform and data WILL be ' +
      'lost. Set DATABASE_URL + DATABASE_AUTH_TOKEN in the hosting env ' +
      'and redeploy.'
    );
  }

  // 1. External database (postgres://, mysql://, libsql://, ...) — the
  //    permanent option, always honoured as-is.
  if (envUrl && !envUrl.startsWith('file:')) return envUrl;

  // 2. SQLite DATABASE_URL: honour it ONLY if the file is truly writable.
  //    A read-only path here is exactly what broke settings/purchase saves
  //    on the old host, so fall through to the /tmp copy instead of failing writes.
  //    On Vercel this fallback is ephemeral — production MUST use Turso.
  const envCandidates = envUrl ? sqliteCandidates(envUrl) : [];
  for (const candidate of envCandidates) {
    if (fs.existsSync(candidate) && isValidSqliteFile(candidate) && isWritableDb(candidate)) {
      return `file:${candidate}`;
    }
  }

  // 3. Local dev: bundled DB writable, use it directly.
  for (const candidate of bundledDbCandidates()) {
    if (fs.existsSync(candidate) && isValidSqliteFile(candidate) && isWritableDb(candidate)) {
      return `file:${candidate}`;
    }
  }

  // 4. Read-only deploy dir (Vercel/Lambda): work on a /tmp copy.
  //    Keep an existing valid /tmp DB (data survives restarts within the
  //    deployment); replace a missing/corrupt/empty one from the bundle.
  const tmpDbPath = path.join('/tmp', 'dev.db');
  if (!isValidSqliteFile(tmpDbPath) || !isWritableDb(tmpDbPath)) {
    for (const srcPath of [...envCandidates, ...bundledDbCandidates()]) {
      if (fs.existsSync(srcPath) && isValidSqliteFile(srcPath)) {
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

  if (isValidSqliteFile(tmpDbPath)) {
    try { fs.chmodSync(tmpDbPath, 0o666); } catch {}
    console.warn(
      'Using /tmp/dev.db (deploy dir read-only). Data resets on redeploy — ' +
      'set DATABASE_URL to an external database for permanent storage.'
    );
    return `file:${tmpDbPath}`;
  }

  // Last resort: original env/bundled path (reads may still work).
  return envUrl || 'file:./prisma/dev.db';
}

const databaseUrl = initializeDatabase();
process.env.DATABASE_URL = databaseUrl;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  // Permanent cloud database: Turso/libSQL.
  // Set in hosting env (Render/Vercel): DATABASE_URL=libsql://<db>.turso.io
  //                    DATABASE_AUTH_TOKEN=<token>
  // Data then survives every redeploy. Setup: RENDER_DEPLOY.md
  if (/^(libsql|https?):\/\//.test(databaseUrl)) {
    const authToken =
      cleanEnv(process.env.DATABASE_AUTH_TOKEN) ||
      cleanEnv(process.env.TURSO_AUTH_TOKEN) ||
      undefined;
    if (!authToken && databaseUrl.includes('turso.io')) {
      console.error(
        'DATABASE_URL is a Turso URL but DATABASE_AUTH_TOKEN is not set — ' +
        'database queries will fail. Set it in the hosting env and redeploy.'
      );
    }
    const libsql = createClient({ url: databaseUrl, authToken });
    const adapter = new PrismaLibSQL(libsql);
    return new PrismaClient({ adapter });
  }
  // Local SQLite file fallback (dev only; ephemeral on Vercel).
  // Pass the resolved URL explicitly so Prisma never falls back to a
  // read-only DATABASE_URL from the deploy environment.
  return new PrismaClient({ datasources: { db: { url: databaseUrl } } });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Cache in production too: on Vercel serverless the module can be evaluated
// more than once per process, and each extra PrismaClient + libSQL client
// is another connection pool competing for the same database.
if (!globalForPrisma.prisma) globalForPrisma.prisma = prisma;

export default prisma;
