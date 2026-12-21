// One-time setup for the permanent Turso/libSQL database.
// Creates all tables (prisma/turso-schema.sql) and the default rows
// (company settings, admin/staff users, default suppliers, categories).
// Safe to re-run — everything is IF NOT EXISTS / INSERT OR IGNORE.
//
// Usage (from repo root, after creating a free DB at turso.tech):
//   DATABASE_URL="libsql://<your-db>.turso.io" \
//   DATABASE_AUTH_TOKEN="<token>" \
//   node scripts/turso-init.mjs
import { createClient } from '@libsql/client';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const url = (process.env.DATABASE_URL || '').trim();
const authToken = process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN;
if (!/^(libsql|https?|file):/.test(url)) {
  console.error('Set DATABASE_URL=libsql://<your-db>.turso.io and DATABASE_AUTH_TOKEN=<token> first.');
  process.exit(1);
}

const db = createClient({ url, authToken });
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ddl = fs.readFileSync(path.join(root, 'prisma', 'turso-schema.sql'), 'utf8');

// Split on ";\n" at statement level (DDL has no semicolons inside strings
// except the terms default, which lives in seed data below, not the DDL).
const statements = ddl
  .split(/;\s*\n/)
  .map((s) => s.replace(/--.*$/gm, '').trim())
  .filter(Boolean);

for (const stmt of statements) await db.execute(stmt);
console.log(`✓ Schema applied (${statements.length} statements, 20 tables)`);

const now = new Date().toISOString();
const id = (p) => `${p}_${Math.random().toString(36).slice(2, 12)}`;

await db.execute({
  sql: `INSERT OR IGNORE INTO "CompanySettings" ("id","companyName","updatedAt")
        VALUES ('default','SRI VAISHNAVI TRADERS',?)`,
  args: [now],
});

for (const [username, name, role, password] of [
  ['admin', 'Admin', 'ADMIN', 'admin123'],
  ['staff', 'Staff User', 'STAFF', 'staff123'],
]) {
  await db.execute({
    sql: `INSERT OR IGNORE INTO "User" ("id","username","name","passwordHash","role","isActive","createdAt","updatedAt")
          VALUES (?,?,?,?,?,1,?,?)`,
    args: [id('usr'), username, name, await bcrypt.hash(password, 10), role, now, now],
  });
}
console.log('✓ Users ready (admin/admin123, staff/staff123 — change passwords after first login)');

for (const name of [
  'Prince Pipes and Fittings Limited',
  'Balaji Sales Agency',
  'Surya Sales Corporation',
]) {
  const existing = await db.execute({
    sql: 'SELECT "id" FROM "Supplier" WHERE "name" = ?',
    args: [name],
  });
  if (existing.rows.length === 0) {
    await db.execute({
      sql: `INSERT INTO "Supplier" ("id","name","mobile","createdAt","updatedAt") VALUES (?,?,'',?,?)`,
      args: [id('sup'), name, now, now],
    });
  }
}
console.log('✓ Default suppliers ready');

for (const name of [
  'PVC Pipes', 'CPVC Pipes', 'SWR Pipes', 'Elbows', 'Bends', 'Tees',
  'Couplers', 'Valves', 'Taps', 'Basin Fittings', 'Bathroom Fittings',
  'Water Tanks', 'Plumbing Accessories', 'Sanitaryware', 'Other',
]) {
  await db.execute({
    sql: `INSERT OR IGNORE INTO "Category" ("id","name","isDefault","createdAt","updatedAt") VALUES (?,?,1,?,?)`,
    args: [id('cat'), name, now, now],
  });
}
console.log('✓ Categories ready');
console.log('\nDone. Now set the same DATABASE_URL + DATABASE_AUTH_TOKEN in Vercel env and redeploy. See VERCEL_DEPLOY.md');
