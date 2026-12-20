import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { ensureExpenseTable } from '@/lib/expenses';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureExpenseTable();
    await prisma.expense.delete({ where: { id: params.id } });
    await logAudit({
      userId: req.headers.get('x-user-id') || null,
      action: 'EXPENSE_DELETED',
      entity: 'EXPENSE',
      entityId: params.id,
    }).catch(() => {});
    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete expense' }, { status: 500 });
  }
}
