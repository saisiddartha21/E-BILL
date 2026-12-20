import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const entity = searchParams.get('entity');

    if (type === 'database') {
      // Live data may be in Turso/libSQL, so a local .db file would be a
      // stale demo copy. Export every table from the actual database
      // as JSON instead (password hashes excluded).
      const [users, companySettings, categories, products, customers, suppliers,
        purchases, purchaseItems, salesInvoices, salesInvoiceItems, payments,
        stockMovements, salesReturns, salesReturnItems, purchaseReturns,
        purchaseReturnItems, expenses] = await Promise.all([
        prisma.user.findMany({ select: { id: true, username: true, name: true, role: true, isActive: true, createdAt: true } }),
        prisma.companySettings.findMany(),
        prisma.category.findMany(),
        prisma.product.findMany(),
        prisma.customer.findMany(),
        prisma.supplier.findMany(),
        prisma.purchase.findMany(),
        prisma.purchaseItem.findMany(),
        prisma.salesInvoice.findMany(),
        prisma.salesInvoiceItem.findMany(),
        prisma.payment.findMany(),
        prisma.stockMovement.findMany(),
        prisma.salesReturn.findMany(),
        prisma.salesReturnItem.findMany(),
        prisma.purchaseReturn.findMany(),
        prisma.purchaseReturnItem.findMany(),
        prisma.expense.findMany().catch(() => []),
      ]);
      const dump = {
        exportedAt: new Date().toISOString(),
        users, companySettings, categories, products, customers, suppliers,
        purchases, purchaseItems, salesInvoices, salesInvoiceItems, payments,
        stockMovements, salesReturns, salesReturnItems, purchaseReturns,
        purchaseReturnItems, expenses,
      };
      const date = new Date().toISOString().slice(0, 10);
      return new NextResponse(JSON.stringify(dump, null, 2), {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="srivaishnavi-backup-${date}.json"`,
        },
      });
    }

    if (type === 'data' && entity) {
      let data: any[] = [];
      
      switch (entity) {
        case 'customers': data = await prisma.customer.findMany(); break;
        case 'products': data = await prisma.product.findMany(); break;
        case 'invoices': data = await prisma.salesInvoice.findMany({ include: { items: true } }); break;
        case 'suppliers': data = await prisma.supplier.findMany(); break;
        case 'purchases': data = await prisma.purchase.findMany(); break;
        case 'payments': data = await prisma.payment.findMany(); break;
        case 'expenses': data = await prisma.expense.findMany().catch(() => []); break;
        default: return NextResponse.json({ error: 'Invalid entity' }, { status: 400 });
      }

      // Convert to CSV simply
      if (data.length === 0) return new NextResponse("", { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="${entity}_export.csv"` } });
      
      const esc = (v:any)=>{ let s = v==null?'':typeof v==='object'?JSON.stringify(v):String(v); if(/^[=+\-@]/.test(s)) s="'"+s; return '"'+s.replace(/"/g,'""')+'"'; };
      const headers = Object.keys(data[0]).map(esc).join(',');
      const rows = data.map(obj => Object.values(obj).map(esc).join(',')).join('\n');
      const csv = `${headers}\n${rows}`;

      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="${entity}_export.csv"`,
        }
      });
    }

    return NextResponse.json({ error: 'Invalid parameters' }, { status: 400 });
  } catch (error) {
    console.error('Backup error:', error);
    return NextResponse.json({ error: 'Failed to generate backup' }, { status: 500 });
  }
}
