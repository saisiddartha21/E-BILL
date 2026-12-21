import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const paymentType = searchParams.get('paymentType');
    const customerId = searchParams.get('customerId');
    const supplierId = searchParams.get('supplierId');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '10') || 10));

    const skip = (page - 1) * limit;

    const where: any = {};
    if (paymentType) where.paymentType = paymentType;
    if (customerId) where.customerId = customerId;
    if (supplierId) where.supplierId = supplierId;

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { paymentDate: 'desc' },
        include: {
          customer: { select: { name: true, mobile: true } },
          supplier: { select: { name: true, mobile: true } },
          invoice: { select: { invoiceNumber: true, customerName: true } }
        }
      }),
      prisma.payment.count({ where })
    ]);

    return NextResponse.json({
      data: payments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Failed to fetch payments:', error);
    return NextResponse.json({ error: (error as any)?.message || 'Internal Server Error' }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const { amount, paymentMode, paymentType, referenceNo, paymentDate, notes, customerId, supplierId, invoiceId } = data;

    const amt = Number(amount);
    if (!isFinite(amt) || amt <= 0) {
      return NextResponse.json({ error: 'Valid amount is required' }, { status: 400 });
    }
    if (!['RECEIVED','MADE'].includes(paymentType)) return NextResponse.json({ error: 'Invalid payment type' }, { status: 400 });
    const mode = String(paymentMode || '').toUpperCase().replace('CREDIT_CARD','CARD').replace('DEBIT_CARD','CARD');
    if (!['CASH','UPI','CARD','BANK_TRANSFER','CHEQUE','OTHER'].includes(mode)) return NextResponse.json({ error: 'Invalid payment mode' }, { status: 400 });
    if (paymentType === 'MADE' && invoiceId) return NextResponse.json({ error: 'Supplier payment cannot be linked to a sales invoice' }, { status: 400 });
    if (!paymentMode || !paymentType) {
      return NextResponse.json({ error: 'Payment mode and type are required' }, { status: 400 });
    }
    if (paymentType === 'RECEIVED' && !customerId) {
      return NextResponse.json({ error: 'Customer is required for RECEIVED payment' }, { status: 400 });
    }
    if (paymentType === 'MADE' && !supplierId) {
      return NextResponse.json({ error: 'Supplier is required for MADE payment' }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (invoiceId) {
        const inv = await tx.salesInvoice.findUnique({ where: { id: invoiceId } });
        if (!inv) throw new Error('Invoice not found');
        if (inv.status !== 'ACTIVE') throw new Error('Cannot pay a cancelled invoice');
        if (customerId && inv.customerId && inv.customerId !== customerId) throw new Error('Invoice does not belong to this customer');
        if (amt > inv.balanceAmount + 0.01) throw new Error('Amount exceeds invoice balance');
      }
      const payment = await tx.payment.create({
        data: {
          amount: amt,
          paymentMode: mode,
          paymentType,
          referenceNo,
          paymentDate: paymentDate && !Number.isNaN(new Date(paymentDate).getTime()) ? new Date(paymentDate) : new Date(),
          notes,
          customerId,
          supplierId,
          invoiceId
        }
      });

      if (paymentType === 'RECEIVED' && customerId) {
        await tx.customer.update({
          where: { id: customerId },
          data: { currentBalance: { decrement: amt } }
        });

        if (!invoiceId) {
          // Allocate FIFO to oldest unpaid invoices so invoice status
          // stays in sync with the party balance / ledger.
          let remaining = amt;
          const open = await tx.salesInvoice.findMany({
            where: { customerId, status: 'ACTIVE', balanceAmount: { gt: 0.01 } },
            orderBy: { invoiceDate: 'asc' },
          });
          for (const inv of open as any[]) {
            if (remaining <= 0.01) break;
            const applied = Math.min(remaining, inv.balanceAmount);
            const newPaid = inv.paidAmount + applied;
            const newBalance = Math.max(0, inv.grandTotal - newPaid);
            await tx.salesInvoice.update({
              where: { id: inv.id },
              data: { paidAmount: newPaid, balanceAmount: newBalance,
                paymentStatus: newBalance <= 0.01 ? 'PAID' : 'PARTIAL' },
            });
            remaining -= applied;
          }
        }
        if (invoiceId) {
          const invoice = await tx.salesInvoice.findUnique({ where: { id: invoiceId } });
          if (invoice) {
            const newPaidAmount = invoice.paidAmount + amt;
            const newBalance = invoice.grandTotal - newPaidAmount;
            const newStatus = newBalance <= 0 ? 'PAID' : (newPaidAmount > 0 ? 'PARTIAL' : 'PENDING');

            await tx.salesInvoice.update({
              where: { id: invoiceId },
              data: {
                paidAmount: newPaidAmount,
                balanceAmount: newBalance,
                paymentStatus: newStatus
              }
            });
          }
        }
      } else if (paymentType === 'MADE' && supplierId) {
        await tx.supplier.update({
          where: { id: supplierId },
          data: { currentBalance: { decrement: amt } }
        });
        // Allocate FIFO to oldest unpaid purchases (pendingAmount sync)
        let remaining = amt;
        const open = await tx.purchase.findMany({
          where: { supplierId, pendingAmount: { gt: 0.01 } },
          orderBy: { purchaseDate: 'asc' },
        });
        for (const pur of open as any[]) {
          if (remaining <= 0.01) break;
          const applied = Math.min(remaining, pur.pendingAmount);
          const newPaid = pur.paidAmount + applied;
          const newPending = Math.max(0, pur.grandTotal - newPaid);
          await tx.purchase.update({
            where: { id: pur.id },
            data: { paidAmount: newPaid, pendingAmount: newPending,
              paymentStatus: newPending <= 0.01 ? 'PAID' : 'PARTIAL' },
          });
          remaining -= applied;
        }
      }

      await tx.auditLog.create({
        data: {
          action: 'PAYMENT_RECORDED',
          entity: 'PAYMENT',
          entityId: payment.id,
          details: JSON.stringify(payment)
        }
      });

      return payment;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Failed to record payment:', error);
    return NextResponse.json({ error: (error as any)?.message || 'Internal Server Error' }, { status: 400 });
  }
}
