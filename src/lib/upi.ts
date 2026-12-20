// UPI payment QR helpers — fully offline, no external service.
// QR matrix comes from the vendored public-domain encoder in qr-enc.js
// (same encoder pdfmake uses), rendered here as inline SVG for print.

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { generateFrame } = require('./qr-enc');

/** Loose UPI VPA check: something@bankhandle, no spaces. */
export function isValidUpiId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}[a-zA-Z0-9]*$/.test(value.trim());
}

export function buildUpiUri(opts: {
  upiId: string;
  payeeName?: string;
  amount?: number;
  note?: string;
}): string {
  const params = new URLSearchParams();
  params.set('pa', opts.upiId.trim());
  if (opts.payeeName) params.set('pn', opts.payeeName.slice(0, 50));
  if (opts.amount && opts.amount > 0) params.set('am', opts.amount.toFixed(2));
  params.set('cu', 'INR');
  if (opts.note) params.set('tn', opts.note.slice(0, 50));
  return `upi://pay?${params.toString()}`;
}

/** QR code as an SVG string (quiet zone included), navy modules on white. */
export function qrSvg(data: string, size = 120): string {
  const matrix: boolean[][] = generateFrame(data, { ecclevel: 1 });
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;
  const rects: string[] = [];
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!matrix[y][x]) { x++; continue; }
      let run = 1;
      while (x + run < n && matrix[y][x + run]) run++;
      rects.push(`<rect x="${x + quiet}" y="${y + quiet}" width="${run}" height="1"/>`);
      x += run;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" role="img" aria-label="UPI payment QR code"><rect width="${total}" height="${total}" fill="#ffffff"/><g fill="#0f2a4a">${rects.join('')}</g></svg>`;
}

export type InvoiceStamp = { label: string; sub: string; color: string };

/** Paid / balance stamp shown on invoice print + PDF. Display only. */
export function invoiceStamp(inv: any): InvoiceStamp {
  const fmt = (v: number) => `₹${(Number(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const paid = Number(inv?.paidAmount) || 0;
  const balance = Number(inv?.balanceAmount) || 0;
  if (inv?.status === 'CANCELLED') return { label: 'CANCELLED', sub: '', color: '#b91c1c' };
  if (balance <= 0.01 && paid > 0) return { label: 'PAID', sub: fmt(paid), color: '#15803d' };
  if (paid > 0) return { label: 'PARTIALLY PAID', sub: `Balance due ${fmt(balance)}`, color: '#b45309' };
  return { label: 'BALANCE DUE', sub: fmt(balance || Number(inv?.grandTotal) || 0), color: '#b91c1c' };
}

/** Amount the UPI QR asks for: balance due, else the invoice total. */
export function upiPayableAmount(inv: any): number {
  const balance = Number(inv?.balanceAmount) || 0;
  const paid = Number(inv?.paidAmount) || 0;
  // Fully paid: no QR asking for the total again. Unpaid invoices have
  // balance = grand total, so balance alone is the payable amount.
  if (balance > 0.01) return balance;
  return paid > 0 ? 0 : Number(inv?.grandTotal) || 0;
}
