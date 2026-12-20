import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';

    const returns = await prisma.purchaseReturn.findMany({
      where: {
        OR: [
          { returnNumber: { contains: search } },
          { purchase: { purchaseNumber: { contains: search } } },
          { supplier: { name: { contains: search } } }
        ]
      },
      include: {
        supplier: true,
        purchase: true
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
    const { purchaseId, items, reason, notes } = data;

    const result = await prisma.$transaction(async (tx) => {
      const purchase = await tx.purchase.findUnique({ where: { id: purchaseId }, include: { items: { include: { product: { select: { name: true } } } } } });
      if (!purchase) throw new Error("Purchase not found");

      // Generate PR Number
      const _d=new Date(); const fy = _d.getMonth()>=3 ? `${String(_d.getFullYear()).slice(2)}-${String(_d.getFullYear()+1).slice(2)}` : `${String(_d.getFullYear()-1).slice(2)}-${String(_d.getFullYear()).slice(2)}`;
      const lastReturn = await tx.purchaseReturn.findFirst({ orderBy: { createdAt: 'desc' } });
      let nextNum = 1;
      if (lastReturn) {
        const parts = lastReturn.returnNumber.split('/');
        nextNum = (parseInt(parts[parts.length - 1]) || 0) + 1;
      }
      const returnNumber = `PR/${fy}/${String(nextNum).padStart(4, '0')}`;

      let subtotal = 0;
      let taxableAmount = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;

      if (!Array.isArray(items) || !items.length) throw new Error("At least one return item is required");
      const prior = await tx.purchaseReturnItem.groupBy({ by: ['productId'], where: { purchaseReturn: { purchaseId } }, _sum: { quantity: true } });
      const priorMap = new Map<string, number>(prior.map((x:any)=>[x.productId, x._sum.quantity||0]));
      // Aggregate original lines per product (same product may be on
      // multiple lines) and track returns within this request, so
      // duplicate lines cannot bypass the quantity cap.
      const origByProduct = new Map<string, any>();
      for (const line of purchase.items as any[]) {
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
        if (!orig) throw new Error("Return item does not belong to this purchase");
        const qty = Number(item.quantity);
        const allowed = orig.quantity - (priorMap.get(orig.productId)||0);
        priorMap.set(orig.productId, (priorMap.get(orig.productId)||0) + qty);
        if (qty > allowed + 0.001) throw new Error(`Return quantity exceeds purchased quantity for ${(orig as any).product?.name || 'Product'}`);
        const ratio = qty / Number(orig.quantity);
        const taxable = +(orig.taxableAmount * ratio).toFixed(2);
        const cgst = +(orig.cgstAmount * ratio).toFixed(2);
        const sgst = +(orig.sgstAmount * ratio).toFixed(2);
        const igst = +(orig.igstAmount * ratio).toFixed(2);
        subtotal += qty * orig.rate; taxableAmount += taxable; cgstTotal += cgst; sgstTotal += sgst; igstTotal += igst;
        return { productId: orig.productId as string, productName: (orig as any).product?.name || 'Product', quantity: qty, rate: orig.rate, taxableAmount: taxable, gstRate: orig.gstRate, cgstAmount: cgst, sgstAmount: sgst, igstAmount: igst, totalAmount: +(taxable+cgst+sgst+igst).toFixed(2) };
      });
      if (!returnItemsData.length) throw new Error("Enter return quantity");

      const totalTax = cgstTotal + sgstTotal + igstTotal;
      const grandTotal = Math.round(taxableAmount + totalTax);

      const purchaseReturn = await tx.purchaseReturn.create({
        data: {
          returnNumber,
          purchaseId,
          supplierId: purchase.supplierId,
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
        include: { items: { include: { product: { select: { name: true } } } } }
      });

      // Update Stock & Supplier Balance
      for (const item of returnItemsData) {
        const product = await tx.product.findUnique({ where: { id: item.productId }});
        if (product) {
          await tx.product.update({
            where: { id: item.productId },
            data: { currentStock: { decrement: item.quantity } }
          });

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              transactionType: "PURCHASE_RETURN",
              referenceType: "PURCHASE_RETURN",
              referenceId: purchaseReturn.id,
              referenceNumber: returnNumber,
              quantityIn: 0,
              quantityOut: item.quantity,
              balanceAfter: product.currentStock - item.quantity,
            }
          });
        }
      }

      const newPending = Math.max(0, purchase.pendingAmount - grandTotal);
      await tx.purchase.update({ where: { id: purchaseId }, data: { pendingAmount: newPending, paymentStatus: newPending<=0?'PAID':(purchase.paidAmount>0?'PARTIAL':'PENDING') } });
      await tx.supplier.update({
        where: { id: purchase.supplierId },
        data: { currentBalance: { decrement: grandTotal } }
      });

      await tx.auditLog.create({
        data: {
          action: "PURCHASE_RETURN_CREATED",
          entity: "PURCHASE_RETURN",
          entityId: purchaseReturn.id,
          details: JSON.stringify({ returnNumber, grandTotal })
        }
      });

      return purchaseReturn;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
