import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export const dynamic = 'force-dynamic';

// Party ledger overview: every customer (receivable) and supplier
// (payable) with their current balance, myBillBook-style.
export async function GET() {
  try {
    const [customers, suppliers] = await Promise.all([
      prisma.customer.findMany({
        where: { isActive: true },
        select: {
          id: true, name: true, mobile: true, gstin: true,
          currentBalance: true, openingBalance: true, updatedAt: true,
        },
        orderBy: { currentBalance: 'desc' },
        take: 1000,
      }),
      prisma.supplier.findMany({
        where: { isActive: true },
        select: {
          id: true, name: true, mobile: true, gstin: true,
          currentBalance: true, openingBalance: true, updatedAt: true,
        },
        orderBy: { currentBalance: 'desc' },
        take: 1000,
      }),
    ]);

    const receivable = customers.reduce((s: number, c: any) => s + Math.max(0, c.currentBalance), 0);
    const payable = suppliers.reduce((s: number, c: any) => s + Math.max(0, c.currentBalance), 0);

    return NextResponse.json({
      customers,
      suppliers,
      totals: {
        receivable,
        payable,
        customersWithDue: customers.filter((c: any) => c.currentBalance > 0).length,
        suppliersWithDue: suppliers.filter((s: any) => s.currentBalance > 0).length,
      },
    });
  } catch (error: any) {
    console.error('Ledger API error:', error);
    return NextResponse.json({ error: error.message || 'Failed to load ledger' }, { status: 500 });
  }
}
