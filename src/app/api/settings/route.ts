import prisma from '@/lib/db';

export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { logAudit } from '@/lib/audit';
import { isValidImageDataUrl } from '@/lib/avatar';
import { getCompanyExtras, setCompanyExtras } from '@/lib/company-extras';

export async function GET(req: NextRequest) {
  try {
    const settings = await prisma.companySettings.findFirst();
    const extras = await getCompanyExtras();
    if (!settings) return NextResponse.json({ companyName: 'SRI VAISHNAVI TRADERS', state: 'Telangana', stateCode: '36', invoicePrefix: 'SVE', startingInvoiceNo: 1, currentInvoiceNo: 0, ...extras });
    return NextResponse.json({ ...settings, ...extras, companyName: settings.companyName?.replace(/ENTERPRISES/i, 'TRADERS') || 'SRI VAISHNAVI TRADERS' });
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ error: 'Could not load settings' }, { status: 500 });
  }
}

const STRING_FIELDS = ['companyName','shopAddress','city','mobileNumber','alternateMobile','email','gstin','state','stateCode','pincode','logoUrl','bankName','accountHolderName','accountNumber','ifscCode','bankBranch','invoicePrefix','financialYearStart','termsAndConditions','authorizedSignatory'];

async function saveSettings(req: NextRequest) {
  try {
    const userId = req.headers.get('x-user-id') || '';
    const actor = userId ? await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isActive: true } }) : null;
    if (!actor?.isActive || String(actor.role || '').trim().toUpperCase() !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden: admin only' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid settings data' }, { status: 400 });
    }

    const parsed: any = {};
    for (const key of STRING_FIELDS) {
      if (body[key] !== undefined) parsed[key] = body[key] === null ? '' : String(body[key]).trim();
    }
    // No blocking validation: save exactly what was typed (trimmed only),
    // however it was typed. Best-effort tidy for codes that print on
    // invoices — uppercase GSTIN/IFSC, never reject.
    if (parsed.logoUrl !== undefined && !isValidImageDataUrl(parsed.logoUrl)) {
      return NextResponse.json({ error: 'Company logo must be a PNG, JPG or WebP image under the size limit' }, { status: 400 });
    }
    // UPI ID + signature live in self-migrating columns (company-extras).
    const extras: { upiId?: string; signatureUrl?: string } = {};
    if (body.upiId !== undefined) extras.upiId = body.upiId === null ? '' : String(body.upiId).trim();
    if (body.signatureUrl !== undefined) {
      const sig = body.signatureUrl === null ? '' : String(body.signatureUrl).trim();
      if (!isValidImageDataUrl(sig)) {
        return NextResponse.json({ error: 'Signature must be a PNG, JPG or WebP image under the size limit' }, { status: 400 });
      }
      extras.signatureUrl = sig;
    }
    if (parsed.gstin) parsed.gstin = parsed.gstin.replace(/\s+/g, '').toUpperCase();
    if (parsed.ifscCode) parsed.ifscCode = parsed.ifscCode.replace(/\s+/g, '').toUpperCase();

    // Numeric / boolean fields: never send NaN/null to Prisma.
    const starting = parseInt(body.startingInvoiceNo ?? body.invoiceStartNumber, 10);
    if (!Number.isNaN(starting) && starting > 0) parsed.startingInvoiceNo = starting;
    const gstRate = Number(body.defaultGstRate);
    if (body.defaultGstRate !== undefined && Number.isFinite(gstRate)) parsed.defaultGstRate = Math.min(28, Math.max(0, gstRate));
    for (const key of ['enableNegativeStock', 'enableCustomGstRates']) {
      if (body[key] !== undefined) parsed[key] = body[key] === true || body[key] === 'true' || body[key] === 1;
    }

    const existing = await prisma.companySettings.findFirst();
    const settings = await prisma.companySettings.upsert({
      where: { id: existing?.id || 'default' },
      update: parsed,
      create: { id: 'default', ...parsed },
    });

    if (extras.upiId !== undefined || extras.signatureUrl !== undefined) {
      await setCompanyExtras(settings.id, extras);
    }

    await logAudit(userId, 'UPDATE_SETTINGS', 'Settings', settings.id, { updated: true });

    return NextResponse.json({ ...settings, ...(await getCompanyExtras()) });
  } catch (error: any) {
    console.error('Settings error:', error);
    return NextResponse.json(
      { error: `Could not save settings: ${error?.message?.split('\n').pop() || 'database error'}` },
      { status: 500 }
    );
  }
}

export const PUT = saveSettings;
export const POST = saveSettings;
