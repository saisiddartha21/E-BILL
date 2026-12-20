import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    
    let whereClause: any = {
      OR: [
        { purchaseNumber: { contains: search } },
        { supplier: { name: { contains: search } } }
      ]
    };

    if (startDate && endDate) {
      whereClause.purchaseDate = {
        gte: new Date(startDate),
        lte: new Date(new Date(endDate).getTime()+86399999)
      };
    }

    const purchases = await prisma.purchase.findMany({
      where: whereClause,
      include: {
        supplier: true,
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return NextResponse.json(purchases);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { supplierId, purchaseDate, supplierInvoice, items, paymentMode, paidAmount, notes } = data;
    const headerUserId = request.headers.get('x-user-id') || '';
    // Coerce numeric fields (PDF import / form may send strings).
    const paid = Math.max(0, Number(paidAmount) || 0);
    if (Array.isArray(items)) for (const it of items) {
      it.quantity = Number(it.quantity) || 0;
      it.rate = Number(it.rate) || 0;
      if (it.gstRate != null) it.gstRate = Number(it.gstRate) || 0;
      if (it.discount != null) it.discount = Number(it.discount) || 0;
    }

    const result = await prisma.$transaction(async (tx) => {
      // Resolve a default/new supplier name to a real supplier row.
      let resolvedSupplierId = supplierId;
      if (!resolvedSupplierId || String(resolvedSupplierId).startsWith('default:') || data.supplierName) {
        const name = String(data.supplierName || String(resolvedSupplierId || '').replace(/^default:/, '')).trim();
        if (name) {
          const existing = await tx.supplier.findFirst({ where: { name: { equals: name } } });
          resolvedSupplierId = existing ? existing.id : (await tx.supplier.create({ data: { name, mobile: '' } })).id;
        }
      }
      // Stale supplier id (e.g. from before a DB reset) must not FK-fail the
      // whole purchase: recreate from the name if we have one.
      if (resolvedSupplierId && !(await tx.supplier.findUnique({ where: { id: resolvedSupplierId } }))) {
        const name = String(data.supplierName || '').trim();
        resolvedSupplierId = name
          ? ((await tx.supplier.findFirst({ where: { name: { equals: name } } })) || await tx.supplier.create({ data: { name, mobile: '' } })).id
          : '';
      }
      if (!resolvedSupplierId) throw new Error('Please select a supplier');
      if (supplierInvoice && String(supplierInvoice).trim()) {
        const dup = await tx.purchase.findFirst({ where: { supplierId: resolvedSupplierId, supplierInvoice: String(supplierInvoice).trim() } });
        if (dup) throw new Error(`This supplier invoice already saved as ${dup.purchaseNumber} — duplicate purchase blocked`);
      }
      // createdById is a required FK: a missing/stale header user id must
      // not roll back the purchase (and its products/stock).
      let createdById = headerUserId;
      if (!createdById || createdById === 'undefined' || !(await tx.user.findUnique({ where: { id: createdById } }))) {
        const anyUser = await tx.user.findFirst({ orderBy: { createdAt: 'asc' } });
        createdById = anyUser ? anyUser.id : (await tx.user.create({ data: { username: 'admin', name: 'Admin', passwordHash: '!', role: 'ADMIN' } })).id;
      }

      // Resolve every line to a catalog product: by id, exact name/SKU, or
      // fuzzy name match (size/number tokens must match, so 500 LTRS never
      // merges into 750 LTRS). Existing products get price/GST/HSN updated
      // from the invoice; new ones are auto-created. Stock is added below.
      if (!Array.isArray(items) || !items.length) throw new Error('Add at least one item');
      const norm = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const tokens = (s: string) => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
      const numericTokens = (s: string) => new Set(String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => /\d/.test(t)));
      const catalog = await tx.product.findMany(); // include inactive: reactivate, don't duplicate
      for (const item of items) {
        if (!(item.quantity > 0)) throw new Error('Every item needs a quantity above 0');
        if (item.rate == null || item.rate < 0) throw new Error('Every item needs a valid rate');
        let product = item.productId ? catalog.find((p: any) => p.id === item.productId) : undefined;
        if (!product && item.productName?.trim()) {
          const name = item.productName.trim();
          product =
            catalog.find((p: any) => norm(p.name) === norm(name) || norm(p.sku) === norm(name)) ||
            catalog
              .map((p: any) => {
                const a = numericTokens(name); const b = numericTokens(p.name);
                if (a.size !== b.size || Array.from(a).some((t) => !b.has(t))) return { p, score: 0 };
                const pt = tokens(p.name); const nt = new Set(tokens(name));
                return { p, score: pt.length ? pt.filter((t) => nt.has(t)).length / pt.length : 0 };
              })
              .filter((x: any) => x.score >= 0.7)
              .sort((x: any, y: any) => y.score - x.score)[0]?.p;
        }
        if (product) {
          const updated = await tx.product.update({
            where: { id: product.id },
            data: {
              ...(item.rate > 0 ? { purchasePrice: item.rate } : {}),
              ...(item.rate > 0 && (!product.sellingPrice || product.sellingPrice < item.rate)
                ? { sellingPrice: item.rate } : {}),
              gstRate: item.gstRate ?? product.gstRate,
              hsnCode: item.hsnCode || product.hsnCode,
              unit: item.unit || product.unit,
              supplierId: resolvedSupplierId,
              isActive: true,
            },
          });
          Object.assign(product, updated);
          item.productId = product.id;
          if (item.gstRate == null) item.gstRate = product.gstRate;
          if (!item.unit) item.unit = product.unit;
          continue;
        }
        if (!item.productName?.trim()) throw new Error('Select a product for every item');
        let category = await tx.category.findFirst({ orderBy: { createdAt: 'asc' } });
        if (!category) category = await tx.category.create({ data: { name: 'General' } });
        const sku = 'AUTO-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
        const created = await tx.product.create({
          data: {
            sku, name: item.productName.trim(), categoryId: category.id,
            hsnCode: item.hsnCode || '', unit: item.unit || 'NOS',
            purchasePrice: item.rate || 0, sellingPrice: item.rate || 0,
            gstRate: item.gstRate ?? 18, supplierId: resolvedSupplierId,
          },
        });
        catalog.push(created);
        item.productId = created.id;
      }

      // 1. Generate purchase number
      const _d=new Date(); const fy = _d.getMonth()>=3 ? `${String(_d.getFullYear()).slice(2)}-${String(_d.getFullYear()+1).slice(2)}` : `${String(_d.getFullYear()-1).slice(2)}-${String(_d.getFullYear()).slice(2)}`;
      const lastPurchase = await tx.purchase.findFirst({ orderBy: { createdAt: 'desc' } });
      let nextNum = 1;
      if (lastPurchase) {
        const parsed = parseInt(lastPurchase.purchaseNumber.split('/').pop() || '', 10);
        if (!Number.isNaN(parsed)) nextNum = parsed + 1;
      }
      let purchaseNumber = '';
      for (let i = 0; i < 10000; i++) {
        purchaseNumber = `PUR/${fy}/${String(nextNum).padStart(4, '0')}`;
        if (!(await tx.purchase.findUnique({ where: { purchaseNumber } }))) break;
        nextNum++;
      }

      let subtotal = 0;
      let discountAmount = 0;
      let taxableAmount = 0;
      let cgstTotal = 0;
      let sgstTotal = 0;
      let igstTotal = 0;

      // Recompute money server-side from qty × rate + GST (rate is ex-GST),
      // so imported/manual edits always total like the supplier invoice.
      const purchaseItemsData = items.map((item: any) => {
        const gstRate = Math.min(28, Math.max(0, item.gstRate ?? 18));
        const discount = Math.min(item.quantity*item.rate, Math.max(0, item.discount || 0));
        const taxable = Math.round((item.quantity * item.rate - discount) * 100) / 100;
        const tax = Math.round(taxable * gstRate) / 100;
        const interState = (item.igstAmount || 0) > 0;
        const cgstAmount = interState ? 0 : Math.round((tax / 2) * 100) / 100;
        const sgstAmount = interState ? 0 : Math.round((tax - cgstAmount) * 100) / 100;
        const igstAmount = interState ? tax : 0;
        subtotal += item.quantity * item.rate;
        discountAmount += discount;
        taxableAmount += taxable;
        cgstTotal += cgstAmount;
        sgstTotal += sgstAmount;
        igstTotal += igstAmount;

        return {
          productId: item.productId,
          quantity: item.quantity,
          unit: item.unit || 'NOS',
          rate: item.rate,
          discount,
          taxableAmount: taxable,
          gstRate,
          cgstAmount,
          sgstAmount,
          igstAmount,
          totalAmount: Math.round((taxable + tax) * 100) / 100
        };
      });

      const totalTax = cgstTotal + sgstTotal + igstTotal;
      const exactGrandTotal = taxableAmount + totalTax;
      const roundOff = Math.round(exactGrandTotal) - exactGrandTotal;
      const grandTotal = Math.round(exactGrandTotal);

      let paymentStatus = "PENDING";
      const paidClamped = Math.min(paid, grandTotal);
      const pendingAmount = grandTotal - paidClamped;
      if (pendingAmount <= 0) {
        paymentStatus = "PAID";
      } else if (paidClamped > 0) {
        paymentStatus = "PARTIAL";
      }

      // 2. Create Purchase
      const purchase = await tx.purchase.create({
        data: {
          purchaseNumber,
          supplierId: resolvedSupplierId,
          purchaseDate: purchaseDate && !Number.isNaN(new Date(purchaseDate).getTime()) ? new Date(purchaseDate) : new Date(),
          supplierInvoice: String(supplierInvoice || "").trim(),
          subtotal,
          discountAmount,
          taxableAmount,
          cgstTotal,
          sgstTotal,
          igstTotal,
          totalTax,
          roundOff,
          grandTotal,
          paymentStatus,
          paidAmount: paidClamped,
          pendingAmount,
          paymentMode: paymentMode || 'CASH',
          notes: notes || "",
          createdById, // User must be passed from session in real app
          items: {
            create: purchaseItemsData
          }
        },
        include: {
          items: true
        }
      });

      // 3 & 4. Stock Movement and Update (balance accumulates if the same
      // product appears on more than one line)
      const runningStock = new Map<string, number>();
      for (const item of purchaseItemsData) {
        const product = await tx.product.findUnique({ where: { id: item.productId }});
        if (product) {
          const balanceAfter = (runningStock.get(item.productId) ?? product.currentStock) + item.quantity;
          runningStock.set(item.productId, balanceAfter);
          await tx.product.update({
            where: { id: item.productId },
            data: {
              currentStock: {
                increment: item.quantity
              }
            }
          });

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              transactionType: "PURCHASE",
              referenceType: "PURCHASE",
              referenceId: purchase.id,
              referenceNumber: purchaseNumber,
              quantityIn: item.quantity,
              quantityOut: 0,
              balanceAfter,
            }
          });
        }
      }

      // 5. Update Supplier Balance
      if (pendingAmount > 0) {
        await tx.supplier.update({
          where: { id: resolvedSupplierId },
          data: {
            currentBalance: {
              increment: pendingAmount
            }
          }
        });
      }

      // 6. Audit Log
      await tx.auditLog.create({
        data: {
          action: "PURCHASE_CREATED",
          entity: "PURCHASE",
          entityId: purchase.id,
          details: JSON.stringify({ purchaseNumber, grandTotal })
        }
      });

      return purchase;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
