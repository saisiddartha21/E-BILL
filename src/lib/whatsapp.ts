// Free WhatsApp sharing via wa.me deep links (no API key / cost).
// Opens WhatsApp (app on mobile, WhatsApp Web on desktop) with the
// message pre-filled; the user just presses Send.

export function normalizeWhatsAppNumber(mobile?: string | null): string {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`; // Indian mobile
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.startsWith('0091')) return digits.slice(2);
  return digits; // already has country code
}

export function whatsAppLink(mobile: string | null | undefined, message: string): string {
  const number = normalizeWhatsAppNumber(mobile);
  const text = encodeURIComponent(message);
  // No valid number: open the share picker so the user can choose a chat.
  return number.length >= 11
    ? `https://wa.me/${number}?text=${text}`
    : `https://api.whatsapp.com/send?text=${text}`;
}

const inr = (n: number) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function invoiceWhatsAppMessage(invoice: any, companyName = 'SRI VAISHNAVI TRADERS'): string {
  const lines: string[] = [
    `*${companyName}*`,
    `Tax Invoice: *${invoice.invoiceNumber}*`,
  ];
  if (invoice.invoiceDate) {
    const d = new Date(invoice.invoiceDate);
    if (!isNaN(d.getTime())) lines.push(`Date: ${d.toLocaleDateString('en-IN')}`);
  }
  if (invoice.customerName) lines.push(`Customer: ${invoice.customerName}`);
  const cancelled = String(invoice.status || '').toUpperCase() === 'CANCELLED';
  if (cancelled) lines.push('*CANCELLED INVOICE — no payment due*');
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  if (items.length) {
    lines.push('', '*Items:*');
    for (const it of items.slice(0, 20)) {
      const lineTaxable = Number(it.taxableAmount) > 0 ? Number(it.taxableAmount) : Number(it.quantity||0)*Number(it.rate||0);
      lines.push(`• ${it.productName} — ${it.quantity} ${it.unit || ''} × ${inr(it.rate)} = ${inr(lineTaxable)} (excl. GST)`);
    }
    if (items.length > 20) lines.push(`…and ${items.length - 20} more item(s)`);
  }
  lines.push('', `*Grand Total: ${inr(invoice.grandTotal)}*`);
  if (Number(invoice.paidAmount) > 0) lines.push(`Paid: ${inr(invoice.paidAmount)}`);
  if (!cancelled && Number(invoice.balanceAmount) > 0) lines.push(`*Balance Due: ${inr(invoice.balanceAmount)}*`);
  lines.push('', 'Thank you for your business! 🙏');
  return lines.join('\n');
}

export function invoiceWhatsAppLink(invoice: any, companyName?: string): string {
  return whatsAppLink(
    invoice.customerMobile || invoice.customer?.mobile,
    invoiceWhatsAppMessage(invoice, companyName)
  );
}

export function paymentReminderMessage(opts: {
  partyName: string;
  balance: number;
  invoiceNumber?: string;
  companyName?: string;
}): string {
  const company = opts.companyName || 'SRI VAISHNAVI TRADERS';
  const lines = [
    `Namaste ${opts.partyName} garu 🙏`,
    '',
    opts.invoiceNumber
      ? `This is a gentle reminder from *${company}* regarding invoice *${opts.invoiceNumber}*.`
      : `This is a gentle reminder from *${company}* regarding your account balance.`,
    `*Amount Due: ${inr(opts.balance)}*`,
    '',
    'Kindly arrange the payment at your convenience. Thank you!',
    `— ${company}`,
  ];
  return lines.join('\n');
}

export function paymentReminderLink(opts: {
  mobile?: string | null;
  partyName: string;
  balance: number;
  invoiceNumber?: string;
  companyName?: string;
}): string {
  return whatsAppLink(opts.mobile, paymentReminderMessage(opts));
}
