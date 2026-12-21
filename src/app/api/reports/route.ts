import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear } from 'date-fns';

export const dynamic = 'force-dynamic';

function financialYearRange(now = new Date()) {
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return { fromDate: new Date(startYear, 3, 1), toDate: new Date(startYear + 1, 2, 31, 23, 59, 59, 999) };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const fromStr = searchParams.get('from');
    const toStr = searchParams.get('to');
    const period = searchParams.get('period');

    // Default to the current financial year (Apr–Mar), not just this month,
    // so existing invoices are visible when a report first opens.
    let { fromDate, toDate } = financialYearRange();
    if (fromStr) fromDate = startOfDay(new Date(fromStr));
    if (toStr) toDate = endOfDay(new Date(toStr));
    if ((fromStr && isNaN(fromDate.getTime())) || (toStr && isNaN(toDate.getTime()))) {
      return NextResponse.json({ error: 'Invalid date range' }, { status: 400 });
    }
    if (period) {
      const now = new Date();
      if (period === 'daily') { fromDate = startOfDay(now); toDate = endOfDay(now); }
      else if (period === 'weekly') { fromDate = startOfWeek(now); toDate = endOfWeek(now); }
      else if (period === 'monthly') { fromDate = startOfMonth(now); toDate = endOfMonth(now); }
      else if (period === 'yearly') { fromDate = startOfYear(now); toDate = endOfYear(now); }
      else if (period === 'financial-year') { ({ fromDate, toDate } = financialYearRange(now)); }
    }
    const invoiceWhere = { invoiceDate: { gte: fromDate, lte: toDate }, status: 'ACTIVE' };
    const purchaseWhere = { purchaseDate: { gte: fromDate, lte: toDate } };
    const salesReturnWhere = { returnDate: { gte: fromDate, lte: toDate } };
    const purchaseReturnWhere = { returnDate: { gte: fromDate, lte: toDate } };

    switch (type) {
      case 'sales': {
        const invoices = await prisma.salesInvoice.findMany({ where: invoiceWhere, select: { invoiceDate: true, grandTotal: true }, orderBy: { invoiceDate: 'asc' } });
        const grouped = new Map<string, any>();
        for (const inv of invoices) {
          const date = inv.invoiceDate.toISOString().split('T')[0];
          const row = grouped.get(date) || { date, grandTotal: 0, count: 0 };
          row.grandTotal += inv.grandTotal; row.count += 1; grouped.set(date, row);
        }
        const sReturns = await prisma.salesReturn.findMany({ where: salesReturnWhere, select: { returnDate: true, grandTotal: true } });
        for (const r of sReturns) { const date = r.returnDate.toISOString().split('T')[0]; const row = grouped.get(date) || { date, grandTotal: 0, count: 0 }; row.grandTotal -= r.grandTotal; grouped.set(date, row); }
        return NextResponse.json(Array.from(grouped.values()).sort((a,b)=>a.date.localeCompare(b.date)));
      }
      case 'sales-product': {
        const items = await prisma.salesInvoiceItem.findMany({ where: { invoice: invoiceWhere } });
        const grouped = new Map<string, any>();
        for (const item of items) {
          const key = item.productId || item.productName;
          const row = grouped.get(key) || { id: key, name: item.productName, quantity: 0, totalAmount: 0 };
          row.quantity += item.quantity; row.totalAmount += item.totalAmount; grouped.set(key, row);
        }
        return NextResponse.json(Array.from(grouped.values()).sort((a, b) => b.totalAmount - a.totalAmount));
      }
      case 'sales-customer': {
        const invoices = await prisma.salesInvoice.findMany({ where: invoiceWhere, include: { customer: { select: { name: true } } } });
        const grouped = new Map<string, any>();
        for (const inv of invoices) {
          const name = inv.customer?.name || inv.customerName || 'Cash Customer';
          const row = grouped.get(name) || { id: name, name, grandTotal: 0, count: 0, balanceAmount: 0 };
          row.grandTotal += inv.grandTotal; row.count += 1; row.balanceAmount += inv.balanceAmount; grouped.set(name, row);
        }
        return NextResponse.json(Array.from(grouped.values()).sort((a, b) => b.grandTotal - a.grandTotal));
      }
      case 'sales-gst': {
        const items = await prisma.salesInvoiceItem.findMany({ where: { invoice: invoiceWhere } });
        const grouped = new Map<number, any>();
        for (const item of items) {
          const row = grouped.get(item.gstRate) || { rate: item.gstRate, taxableAmount: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0, totalTax: 0 };
          row.taxableAmount += item.taxableAmount; row.cgstAmount += item.cgstAmount || 0;
          row.sgstAmount += item.sgstAmount || 0; row.igstAmount += item.igstAmount || 0;
          row.totalTax = row.cgstAmount + row.sgstAmount + row.igstAmount;
          grouped.set(item.gstRate, row);
        }
        const rItems = await prisma.salesReturnItem.findMany({ where: { salesReturn: salesReturnWhere } });
        for (const item of rItems) {
          const row = grouped.get(item.gstRate) || { rate: item.gstRate, taxableAmount: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0, totalTax: 0 };
          row.taxableAmount -= item.taxableAmount; row.cgstAmount -= item.cgstAmount || 0;
          row.sgstAmount -= item.sgstAmount || 0; row.igstAmount -= item.igstAmount || 0;
          row.totalTax = row.cgstAmount + row.sgstAmount + row.igstAmount;
          grouped.set(item.gstRate, row);
        }
        return NextResponse.json(Array.from(grouped.values()).sort((a, b) => a.rate - b.rate));
      }
      case 'purchases': {
        const purchases = await prisma.purchase.findMany({ where: purchaseWhere, select: { purchaseDate: true, grandTotal: true }, orderBy: { purchaseDate: 'asc' } });
        const grouped = new Map<string, any>();
        for (const pur of purchases) {
          const date = pur.purchaseDate.toISOString().split('T')[0];
          const row = grouped.get(date) || { date, grandTotal: 0, count: 0 };
          row.grandTotal += pur.grandTotal; row.count += 1; grouped.set(date, row);
        }
        const pReturns = await prisma.purchaseReturn.findMany({ where: purchaseReturnWhere, select: { returnDate: true, grandTotal: true } });
        for (const r of pReturns) { const date = r.returnDate.toISOString().split('T')[0]; const row = grouped.get(date) || { date, grandTotal: 0, count: 0 }; row.grandTotal -= r.grandTotal; grouped.set(date, row); }
        return NextResponse.json(Array.from(grouped.values()).sort((a,b)=>a.date.localeCompare(b.date)));
      }
      case 'purchases-supplier': {
        const purchases = await prisma.purchase.findMany({ where: purchaseWhere, include: { supplier: { select: { name: true } } } });
        const grouped = new Map<string, any>();
        for (const pur of purchases) {
          const name = pur.supplier?.name || 'Unknown supplier';
          const row = grouped.get(name) || { id: name, name, grandTotal: 0, count: 0, pendingAmount: 0 };
          row.grandTotal += pur.grandTotal; row.count += 1; row.pendingAmount += pur.pendingAmount; grouped.set(name, row);
        }
        return NextResponse.json(Array.from(grouped.values()).sort((a, b) => b.grandTotal - a.grandTotal));
      }
      case 'purchases-product': {
        const items = await prisma.purchaseItem.findMany({ where: { purchase: purchaseWhere }, include: { product: { select: { name: true } } } });
        const grouped = new Map<string, any>();
        for (const item of items) {
          const name = item.product?.name || 'Unknown product';
          const row = grouped.get(name) || { id: name, name, quantity: 0, totalAmount: 0 };
          row.quantity += item.quantity; row.totalAmount += item.totalAmount; grouped.set(name, row);
        }
        return NextResponse.json(Array.from(grouped.values()).sort((a, b) => b.totalAmount - a.totalAmount));
      }
      case 'customers': {
        const customers = await prisma.customer.findMany({ where: { isActive: true }, include: { invoices: { where: invoiceWhere, select: { grandTotal: true, paidAmount: true, balanceAmount: true } } }, orderBy: { name: 'asc' } });
        return NextResponse.json(customers.map((c: any) => ({
          id: c.id, name: c.name, mobile: c.mobile, gstin: c.gstin,
          invoiceCount: c.invoices.length,
          totalSales: c.invoices.reduce((sum: number, i: any) => sum + i.grandTotal, 0),
          totalPaid: c.invoices.reduce((sum: number, i: any) => sum + i.paidAmount, 0),
          outstanding: c.currentBalance,
        })));
      }
      case 'suppliers': {
        const suppliers = await prisma.supplier.findMany({ where: { isActive: true }, include: { purchases: { where: purchaseWhere, select: { grandTotal: true, paidAmount: true, pendingAmount: true } } }, orderBy: { name: 'asc' } });
        return NextResponse.json(suppliers.map((s: any) => ({
          id: s.id, name: s.name, mobile: s.mobile, gstin: s.gstin,
          purchaseCount: s.purchases.length,
          totalPurchases: s.purchases.reduce((sum: number, p: any) => sum + p.grandTotal, 0),
          totalPaid: s.purchases.reduce((sum: number, p: any) => sum + p.paidAmount, 0),
          payable: s.currentBalance,
        })));
      }
      case 'stock-current': {
        const products = await prisma.product.findMany({ where: { isActive: true }, select: { id: true, name: true, sku: true, unit: true, currentStock: true, minStockLevel: true, purchasePrice: true, category: { select: { name: true } } }, orderBy: { name: 'asc' } });
        return NextResponse.json(products);
      }
      case 'stock-low': {
        const products = await prisma.product.findMany({ where: { isActive: true } });
        return NextResponse.json(products.filter((p: any) => p.currentStock <= p.minStockLevel));
      }
      case 'stock-valuation': {
        const products = await prisma.product.findMany({ where: { isActive: true } });
        return NextResponse.json(products.map((p: any) => ({ ...p, valuation: p.currentStock * p.purchasePrice })));
      }
      case 'profit': {
        const items = await prisma.salesInvoiceItem.findMany({ where: { invoice: invoiceWhere }, include: { product: { select: { purchasePrice: true } }, invoice: { select: { id: true } } } });
        let totalSales = 0; let cogs = 0; const invoiceIds = new Set<string>();
        for (const item of items) {
          // Sales excluding GST, compared with purchase cost excluding GST.
          totalSales += item.taxableAmount;
          cogs += (item.product?.purchasePrice || 0) * item.quantity;
          invoiceIds.add(item.invoice.id);
        }
        const retItems = await prisma.salesReturnItem.findMany({ where: { salesReturn: salesReturnWhere }, include: { product: { select: { purchasePrice: true } } } });
        for (const item of retItems) { totalSales -= item.taxableAmount; cogs -= (item.product?.purchasePrice || 0) * item.quantity; }
        const grossProfit = totalSales - cogs;
        return NextResponse.json({ totalSales, cogs, grossProfit, marginPercent: totalSales > 0 ? (grossProfit / totalSales) * 100 : 0, invoiceCount: invoiceIds.size, fromDate, toDate });
      }
      default:
        return NextResponse.json({ error: 'Invalid report type' }, { status: 400 });
    }
  } catch (error: any) {
    console.error('Report API error:', error);
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}
