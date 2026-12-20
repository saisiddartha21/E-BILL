import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';

    const returns = await prisma.salesReturn.findMany({
      where: {
        OR: [
          { returnNumber: { contains: search } },
          { invoice: { invoiceNumber: { contains: search } } },
          { customer: { name: { contains: search } } }
        ]
      },
      include: {
        customer: true,
        invoice: true
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(returns);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { invoiceId, items, reason, notes } = data;

    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.salesInvoice.findUnique({ where: { id: invoiceId }, include: { items: true } });
      if (!invoice) throw new Error("Invoice not found");
      if (invoice.status !== "ACTIVE") throw new Error("Cannot return items for a cancelled invoice");

      // Generate SR Number
      const _d=new Date(); const fy = _d.getMonth()>=3 ? `${String(_d.getFullYear()).slice(2)}-${String(_d.getFullYear()+1).slice(2)}` : `${String(_d.getFullYear()-1).slice(2)}-${String(_d.getFullYear()).slice(2)}`;
      const lastReturn = await tx.salesReturn.findFirst({ orderBy: { createdAt: 'desc' } });
      let nextNum = 1;
      if (lastReturn) {
        const parts = lastReturn.returnNumber.split('/');
        nextNum = (parseInt(parts[parts.length - 1]) || 0) + 1;
      }
      const returnNumber = `SR/${fy}/${String(nextNum).padStart(4, '0')}`;

      let subtotal = 0;
      let taxableAmount = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;

      if (!Array.isArray(items) || !items.length) throw new Error("At least one return item is required");
      const prior = await tx.salesReturnItem.groupBy({ by: ['productId'], where: { salesReturn: { invoiceId } }, _sum: { quantity: true } });
      const priorMap = new Map<string, number>(prior.map((x:any)=>[x.productId, x._sum.quantity||0]));
      // Aggregate original lines per product (same product may be on
      // multiple lines) and track returns within this request, so
      // duplicate lines cannot bypass the quantity cap.
      const origByProduct = new Map<string, any>();
      for (const line of invoice.items as any[]) {
        if (!line.productId) continue;
        const prev = origByProduct.get(line.productId);
        if (!prev) { origByProduct.set(line.productId, { ...line }); continue; }
        prev.quantity += line.quantity;
        prev.taxableAmount += line.taxableAmount;
        prev.cgstAmount += line.cgstAmount;
        prev.sgstAmount += line.sgstAmount;
        prev.igstAmount += line.igstAmount;
        prev.rate = prev.quantity ? prev.taxableAmount / prev.quantity : prev.rate;
      }
      const returnItemsData = items.filter((i:any)=>Number(i.quantity)>0).map((item: any) => {
        const orig = origByProduct.get(item.productId);
        if (!orig) throw new Error("Return item does not belong to this invoice (manual items cannot be returned)");
        const qty = Number(item.quantity);
        const allowed = orig.quantity - (priorMap.get(orig.productId)||0);
        priorMap.set(orig.productId, (priorMap.get(orig.productId)||0) + qty);
        if (qty > allowed + 0.001) throw new Error(`Return quantity exceeds sold quantity for ${orig.productName}`);
        const ratio = qty / Number(orig.quantity);
        const taxable = +(orig.taxableAmount * ratio).toFixed(2);
        const cgst = +(orig.cgstAmount * ratio).toFixed(2);
        const sgst = +(orig.sgstAmount * ratio).toFixed(2);
        const igst = +(orig.igstAmount * ratio).toFixed(2);
        subtotal += qty * orig.rate; taxableAmount += taxable; cgstTotal += cgst; sgstTotal += sgst; igstTotal += igst;
        return { productId: orig.productId as string, productName: orig.productName, quantity: qty, rate: orig.rate, taxableAmount: taxable, gstRate: orig.gstRate, cgstAmount: cgst, sgstAmount: sgst, igstAmount: igst, totalAmount: +(taxable+cgst+sgst+igst).toFixed(2) };
      });
      if (!returnItemsData.length) throw new Error("Enter return quantity");

      const totalTax = cgstTotal + sgstTotal + igstTotal;
      const grandTotal = Math.round(taxableAmount + totalTax);

      const salesReturn = await tx.salesReturn.create({
        data: {
          returnNumber,
          invoiceId,
          customerId: invoice.customerId,
          subtotal,
          taxableAmount,
          cgstTotal,
          sgstTotal,
          igstTotal,
          totalTax,
          grandTotal,
          reason,
          notes: notes || "",
          items: {
            create: returnItemsData
          }
        },
        include: { items: true }
      });

      // Update Stock & Customer Balance
      for (const item of returnItemsData) {
        const product = await tx.product.findUnique({ where: { id: item.productId }});
        if (product) {
          await tx.product.update({
            where: { id: item.productId },
            data: { currentStock: { increment: item.quantity } }
          });

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              transactionType: "SALES_RETURN",
              referenceType: "SALES_RETURN",
              referenceId: salesReturn.id,
              referenceNumber: returnNumber,
              quantityIn: item.quantity,
              quantityOut: 0,
              balanceAfter: product.currentStock + item.quantity,
            }
          });
        }
      }

      const newBal = Math.max(0, invoice.balanceAmount - grandTotal);
      await tx.salesInvoice.update({ where: { id: invoiceId }, data: { balanceAmount: newBal, paymentStatus: newBal<=0 ? 'PAID' : (invoice.paidAmount>0?'PARTIAL':'PENDING') } });
      if (invoice.customerId) {
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: { currentBalance: { decrement: grandTotal } }
        });
      }

      await tx.auditLog.create({
        data: {
          action: "SALES_RETURN_CREATED",
          entity: "SALES_RETURN",
          entityId: salesReturn.id,
          details: JSON.stringify({ returnNumber, grandTotal })
        }
      });

      return salesReturn;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
