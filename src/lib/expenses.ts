import prisma from '@/lib/db';

// The Expense model exists in schema.prisma / turso-schema.sql, but a
// database created before it (or a partially-initialised one) may not
// have the table. Create it lazily so expenses work everywhere with
// no manual migration step — same pattern as src/lib/avatar.ts.
let ensurePromise: Promise<void> | null = null;

export function ensureExpenseTable(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      try {
        await prisma.$executeRawUnsafe(
          `CREATE TABLE IF NOT EXISTS "Expense" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "expenseDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            "category" TEXT NOT NULL DEFAULT 'GENERAL',
            "amount" REAL NOT NULL,
            "description" TEXT NOT NULL DEFAULT '',
            "paymentMode" TEXT NOT NULL DEFAULT 'CASH',
            "referenceNo" TEXT NOT NULL DEFAULT '',
            "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
          )`
        );
      } catch (e: any) {
        // Column/table already exists is expected; anything else may be
        // transient, so don't cache the failure forever — retry next call.
        const msg = String(e?.message || e);
        if (!/duplicate column|already exists/i.test(msg)) ensurePromise = null;
        }
    })();
  }
  return ensurePromise;
}

export const EXPENSE_CATEGORIES = [
  'RENT', 'ELECTRICITY', 'SALARY', 'TRANSPORT', 'FUEL',
  'TEA_FOOD', 'MAINTENANCE', 'MARKETING', 'GENERAL', 'OTHER',
] as const;
