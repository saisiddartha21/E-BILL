import prisma from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const settings = await prisma.companySettings.findFirst();
    if (!settings) return NextResponse.json({ companyName: 'SRI VAISHNAVI TRADERS', state: 'Telangana', stateCode: '36', invoicePrefix: 'SVE', startingInvoiceNo: 1, currentInvoiceNo: 0 });
    return NextResponse.json({ ...settings, companyName: settings.companyName?.replace(/ENTERPRISES/i, 'TRADERS') || 'SRI VAISHNAVI TRADERS' });
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ error: 'Could not load settings' }, { status: 500 });
  }
}

const STRING_FIELDS = ['companyName','shopAddress','city','mobileNumber','alternateMobile','email','gstin','state','stateCode','pincode','logoUrl','bankName','accountHolderName','accountNumber','ifscCode','bankBranch','invoicePrefix','financialYearStart','termsAndConditions','authorizedSignatory'];

// Accept numbers as typed in India: +91 / 91 / 0 prefix, spaces and dashes.
function normalizeMobile(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export async function PUT(req: NextRequest) {
  try {
    const role = (req.headers.get('x-user-role') || '').toUpperCase();
    const userId = req.headers.get('x-user-id') || 'system';

    if (role !== 'ADMIN') {
      return NextResponse.json({ error: 'Only admin can save settings. Please login as admin.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid settings data' }, { status: 400 });
    }

    const parsed: any = {};
    for (const key of STRING_FIELDS) {
      if (body[key] !== undefined) parsed[key] = body[key] === null ? '' : String(body[key]).trim();
    }
    if (parsed.companyName) parsed.companyName = parsed.companyName.replace(/ENTERPRISES/i, 'TRADERS');
    if (parsed.gstin) parsed.gstin = parsed.gstin.replace(/[\s-]/g, '').toUpperCase();
    if (parsed.ifscCode) parsed.ifscCode = parsed.ifscCode.replace(/[\s-]/g, '').toUpperCase();
    if (parsed.pincode) parsed.pincode = parsed.pincode.replace(/\D/g, '');
    if (parsed.mobileNumber) parsed.mobileNumber = normalizeMobile(parsed.mobileNumber);
    if (parsed.alternateMobile) parsed.alternateMobile = normalizeMobile(parsed.alternateMobile);
    if (parsed.accountNumber) parsed.accountNumber = parsed.accountNumber.replace(/[\s-]/g, '');

    // Clear, specific errors instead of a generic failure.
    if (parsed.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(parsed.gstin))
      return NextResponse.json({ error: 'GSTIN is not valid. Enter the 15-character GSTIN (e.g. 36ABCDE1234F1Z5), or leave it blank.' }, { status: 400 });
    if (parsed.ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(parsed.ifscCode))
      return NextResponse.json({ error: 'IFSC code is not valid (e.g. SBIN0123456), or leave it blank.' }, { status: 400 });
    if (parsed.pincode && !/^[1-9][0-9]{5}$/.test(parsed.pincode))
      return NextResponse.json({ error: 'Pincode must be 6 digits, or leave it blank.' }, { status: 400 });
    if (parsed.mobileNumber && !/^[6-9][0-9]{9}$/.test(parsed.mobileNumber))
      return NextResponse.json({ error: 'Mobile number must be a valid 10-digit number, or leave it blank.' }, { status: 400 });
    if (parsed.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parsed.email))
      return NextResponse.json({ error: 'Email address is not valid, or leave it blank.' }, { status: 400 });

    // Numeric / boolean fields: never send NaN/null to Prisma.
    const starting = parseInt(body.startingInvoiceNo ?? body.invoiceStartNumber, 10);
    if (!Number.isNaN(starting) && starting > 0) parsed.startingInvoiceNo = starting;
    const gstRate = Number(body.defaultGstRate);
    if (body.defaultGstRate !== undefined && !Number.isNaN(gstRate)) parsed.defaultGstRate = gstRate;
    for (const key of ['enableNegativeStock', 'enableCustomGstRates']) {
      if (body[key] !== undefined) parsed[key] = body[key] === true || body[key] === 'true' || body[key] === 1;
    }

    const existing = await prisma.companySettings.findFirst();
    const settings = await prisma.companySettings.upsert({
      where: { id: existing?.id || 'default' },
      update: parsed,
      create: { id: 'default', ...parsed },
    });

    await logAudit(userId, 'UPDATE_SETTINGS', 'Settings', settings.id, { updated: true });

    return NextResponse.json(settings);
  } catch (error: any) {
    console.error('Settings error:', error);
    return NextResponse.json(
      { error: `Could not save settings: ${error?.message?.split('\n').pop() || 'database error'}` },
      { status: 500 }
    );
  }
}
