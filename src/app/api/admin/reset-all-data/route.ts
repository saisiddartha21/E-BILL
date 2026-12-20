import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { ensureExpenseTable } from '@/lib/expenses';

export const dynamic = 'force-dynamic';

// Reset ALL business data for a clean client handover: deletes invoices,
// purchases, payments, sales/purchase returns, expenses, stock movements
// and products (plus e-invoice/e-way records tied to those invoices).
//
// Kept untouched: company settings (incl. logo/signature/UPI), users,
// suppliers, categories and customers. Customer/supplier balances are
// reset to their opening balance since the transactions behind them are
// gone, and the invoice counter goes back to the starting number so the
// first real invoice is 0001 again.
//
// Admin only, and the client must send { confirm: 'DELETE' } (typed in
// the confirmation dialog) so this can never fire from a stray click.
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || !user.isActive || (user.role || '').trim().toUpperCase() !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Only admin can reset all data' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    if (body?.confirm !== 'DELETE') {
      return NextResponse.json(
        { success: false, error: 'Type DELETE to confirm resetting all data' },
        { status: 400 }
      );
    }

    // Expense table is created lazily; make sure it exists before deleting.
    await ensureExpenseTable();

    const result = await prisma.$transaction(async (tx: any) => {
      // FK-safe order: children before parents.
      const eInvoiceRecords = await tx.eInvoiceRecord.deleteMany({});
      const eWayBillRecords = await tx.eWayBillRecord.deleteMany({});
      const payments = await tx.payment.deleteMany({});
      const salesReturnItems = await tx.salesReturnItem.deleteMany({});
      const salesReturns = await tx.salesReturn.deleteMany({});
      const purchaseReturnItems = await tx.purchaseReturnItem.deleteMany({});
      const purchaseReturns = await tx.purchaseReturn.deleteMany({});
      const invoiceItems = await tx.salesInvoiceItem.deleteMany({});
      const invoices = await tx.salesInvoice.deleteMany({});
      const purchaseItems = await tx.purchaseItem.deleteMany({});
      const purchases = await tx.purchase.deleteMany({});
      const stockMovements = await tx.stockMovement.deleteMany({});
      const expenses = await tx.expense.deleteMany({});
      const products = await tx.product.deleteMany({});
      // Clean handover: pre-handover test activity should not remain
      // visible in the audit log (the reset itself is logged after).
      await tx.auditLog.deleteMany({});

      // Parties stay, but their balances must not keep test amounts.
      await tx.$executeRawUnsafe(
        'UPDATE "Customer" SET "currentBalance" = "openingBalance"'
      );
      await tx.$executeRawUnsafe(
        'UPDATE "Supplier" SET "currentBalance" = "openingBalance"'
      );

      // First real invoice should start from the configured number again.
      const settings = await tx.companySettings.findFirst();
      if (settings) {
        await tx.companySettings.update({
          where: { id: settings.id },
          data: { currentInvoiceNo: Math.max((settings.startingInvoiceNo || 1) - 1, 0) },
        });
      }

      return {
        invoicesDeleted: invoices.count,
        invoiceItemsDeleted: invoiceItems.count,
        purchasesDeleted: purchases.count,
        purchaseItemsDeleted: purchaseItems.count,
        paymentsDeleted: payments.count,
        salesReturnsDeleted: salesReturns.count,
        purchaseReturnsDeleted: purchaseReturns.count,
        expensesDeleted: expenses.count,
        stockMovementsDeleted: stockMovements.count,
        productsDeleted: products.count,
        eInvoiceRecordsDeleted: eInvoiceRecords.count,
        eWayBillRecordsDeleted: eWayBillRecords.count,
      };
    }, { timeout: 60000, maxWait: 10000 });

    await logAudit({
      userId: user.id,
      action: 'DATA_RESET_ALL',
      entity: 'Settings',
      details: `Reset all data for handover: ${result.invoicesDeleted} invoices, ${result.purchasesDeleted} purchases, ${result.paymentsDeleted} payments, ${result.productsDeleted} products deleted`,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Reset all data error:', error);
    return NextResponse.json(
      { success: false, error: 'Could not reset data. Please try again.' },
      { status: 500 }
    );
  }
}
