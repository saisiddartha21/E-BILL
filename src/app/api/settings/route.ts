import prisma from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const settings = await prisma.companySettings.findFirst();
    if (!settings) return NextResponse.json({ companyName: 'SRI VAISHNAVI TRADERS', state: 'Telangana', stateCode: '36', invoicePrefix: 'SVE', startingInvoiceNo: 1, currentInvoiceNo: 0 });
    return NextResponse.json({ ...settings, companyName: settings.companyName?.replace(/ENTERPRISES/i, 'TRADERS') || 'SRI VAISHNAVI TRADERS' });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const role = req.headers.get('x-user-role');
    const userId = req.headers.get('x-user-id') || 'system';

    if (role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await req.json();

    // In a real app we'd validate via Zod here
    // Example: const parsed = settingsSchema.parse(body);
    const allowed = ['companyName','shopAddress','city','mobileNumber','alternateMobile','email','gstin','state','stateCode','pincode','logoUrl','bankName','accountHolderName','accountNumber','ifscCode','bankBranch','invoicePrefix','startingInvoiceNo','financialYearStart','defaultGstRate','termsAndConditions','authorizedSignatory','enableNegativeStock','enableCustomGstRates'];
    const parsed: any = {};
    for (const key of allowed) if (body[key] !== undefined) parsed[key] = body[key];
    if (typeof parsed.companyName === 'string') parsed.companyName = parsed.companyName.trim().replace(/ENTERPRISES/i, 'TRADERS');
    for (const key of ['startingInvoiceNo','defaultGstRate']) if (parsed[key] !== undefined) parsed[key] = Number(parsed[key]) || 0;

    if (parsed.invoiceStartNumber !== undefined) {
      parsed.startingInvoiceNo = parseInt(parsed.invoiceStartNumber, 10);
      delete parsed.invoiceStartNumber;
    } else if (parsed.startingInvoiceNo !== undefined) {
      parsed.startingInvoiceNo = parseInt(parsed.startingInvoiceNo, 10);
    }

    let settings = await prisma.companySettings.findFirst();
    if (settings) {
      settings = await prisma.companySettings.update({
        where: { id: settings.id },
        data: parsed
      });
    } else {
      settings = await prisma.companySettings.create({
        data: parsed
      });
    }

    await logAudit(userId, 'UPDATE_SETTINGS', 'Settings', settings.id, { updated: true });

    return NextResponse.json(settings);
  } catch (error) {
    console.error('Settings error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
