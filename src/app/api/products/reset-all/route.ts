import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

// Reset: delete ALL products and their stock, e.g. to clear example
// products imported from a sample supplier PDF before real data entry.
// Admin only, and the client must send { confirm: 'DELETE' } (typed in
// the confirmation dialog) so this can never fire from a stray click.
//
// Related rows: stock movements, purchase items and return items that
// reference products are deleted with them (their FKs are required).
// Sales invoice items keep their name/amounts and are only unlinked
// (productId -> null), so invoice history/printouts stay intact.
export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session?.userId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || !user.isActive || (user.role || '').trim().toUpperCase() !== 'ADMIN') {
      return NextResponse.json(
        { success: false, error: 'Only admin can delete all products' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    if (body?.confirm !== 'DELETE') {
      return NextResponse.json(
        { success: false, error: 'Type DELETE to confirm deleting all products' },
        { status: 400 }
      );
    }

    // Older DBs have SalesInvoiceItem.productId NOT NULL (pre manual
    // items); unlinking would fail the whole reset there. Check first
    // and delete invoice items instead on such DBs.
    let productIdNullable = true;
    try {
      const cols: any[] = await prisma.$queryRawUnsafe(
        'PRAGMA table_info("SalesInvoiceItem")'
      );
      const col = cols?.find((c: any) => c.name === 'productId');
      if (col && Number(col.notnull) === 1) productIdNullable = false;
    } catch { /* assume nullable (current schema) */ }

    const result = await prisma.$transaction(async (tx: any) => {
      const stockMovements = await tx.stockMovement.deleteMany({});
      const invoiceItemsUnlinked = productIdNullable
        ? await tx.salesInvoiceItem.updateMany({
            where: { productId: { not: null } },
            data: { productId: null },
          })
        : await tx.salesInvoiceItem.deleteMany({});
      const purchaseItems = await tx.purchaseItem.deleteMany({});
      const salesReturnItems = await tx.salesReturnItem.deleteMany({});
      const purchaseReturnItems = await tx.purchaseReturnItem.deleteMany({});
      const products = await tx.product.deleteMany({});

      return {
        productsDeleted: products.count,
        stockMovementsDeleted: stockMovements.count,
        purchaseItemsDeleted: purchaseItems.count,
        salesReturnItemsDeleted: salesReturnItems.count,
        purchaseReturnItemsDeleted: purchaseReturnItems.count,
        invoiceItemsUnlinked: invoiceItemsUnlinked.count,
      };
    }, { timeout: 60000, maxWait: 10000 });

    await logAudit({
      userId: user.id,
      action: 'PRODUCTS_RESET_ALL',
      entity: 'Product',
      details: `Deleted all products (${result.productsDeleted}) and stock movements (${result.stockMovementsDeleted})`,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('Reset all products error:', error);
    return NextResponse.json(
      { success: false, error: 'Could not delete products. Please try again.' },
      { status: 500 }
    );
  }
}
