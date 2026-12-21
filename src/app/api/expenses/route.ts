import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { ensureExpenseTable } from '@/lib/expenses';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    await ensureExpenseTable();
    const sp = req.nextUrl.searchParams;
    const month = sp.get('month') || ''; // YYYY-MM, empty = all
    const category = sp.get('category') || '';
    const search = sp.get('search') || '';

    const where: any = {};
    if (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      const [y, m] = month.split('-').map(Number);
      where.expenseDate = { gte: new Date(y, m - 1, 1), lt: new Date(y, m, 1) };
    }
    if (category && category !== 'ALL') where.category = category;
    if (search) where.description = { contains: search };

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [expenses, filteredTotal, thisMonth, byCategory] = await Promise.all([
      prisma.expense.findMany({ where, orderBy: { expenseDate: 'desc' }, take: 500 }),
      prisma.expense.aggregate({ where, _sum: { amount: true }, _count: { id: true } }),
      prisma.expense.aggregate({
        where: { expenseDate: { gte: monthStart, lt: monthEnd } },
        _sum: { amount: true },
      }),
      prisma.expense.groupBy({
        by: ['category'],
        where: { expenseDate: { gte: monthStart, lt: monthEnd } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: 'desc' } },
      }),
    ]);

    return NextResponse.json({
      expenses,
      total: filteredTotal._sum.amount || 0,
      count: filteredTotal._count.id || 0,
      thisMonthTotal: thisMonth._sum.amount || 0,
      byCategory: byCategory.map((c: any) => ({ category: c.category, amount: c._sum.amount || 0 })),
    });
  } catch (error: any) {
    console.error('Expenses GET error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load expenses' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureExpenseTable();
    const body = await req.json().catch(() => ({}));
    const amount = Number(body.amount);
    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Enter a valid amount' }, { status: 400 });
    }
    const date = body.expenseDate ? new Date(body.expenseDate) : new Date();
    const expense = await prisma.expense.create({
      data: {
        expenseDate: isNaN(date.getTime()) ? new Date() : date,
        category: String(body.category || 'GENERAL').toUpperCase().slice(0, 40),
        amount,
        description: String(body.description || '').slice(0, 300),
        paymentMode: String(body.paymentMode || 'CASH').toUpperCase().slice(0, 30),
        referenceNo: String(body.referenceNo || '').slice(0, 100),
      },
    });
    await logAudit({
      userId: req.headers.get('x-user-id') || null,
      action: 'EXPENSE_ADDED',
      entity: 'EXPENSE',
      entityId: expense.id,
      details: `${expense.category} ₹${expense.amount} ${expense.description}`,
    }).catch(() => {});
    return NextResponse.json(expense, { status: 201 });
  } catch (error: any) {
    console.error('Expenses POST error:', error);
    return NextResponse.json({ error: error.message || 'Failed to add expense' }, { status: 500 });
  }
}
