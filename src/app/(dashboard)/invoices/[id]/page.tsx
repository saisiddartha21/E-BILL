'use client';
import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Printer, Download, ArrowLeft, Ban, MessageCircle, BellRing } from 'lucide-react';
import { invoiceWhatsAppLink, paymentReminderLink } from '@/lib/whatsapp';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import toast from 'react-hot-toast';
import { ToWords } from 'to-words';
import { DEFAULT_LOGO_DATA_URL } from '@/lib/default-logo';
import { buildUpiUri, invoiceStamp, isValidUpiId, qrSvg, upiPayableAmount } from '@/lib/upi';

const toWords = new ToWords();

function formatAmountInWords(amount: number): string {
  if (!amount || isNaN(amount)) return 'INR Zero Only';
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);

  try {
    const rupeesStr = toWords.convert(rupees);
    if (paise > 0) {
      const paiseStr = toWords.convert(paise);
      return `INR ${rupeesStr} and ${paiseStr} paise Only`;
    } else {
      return `INR ${rupeesStr} Only`;
    }
  } catch (e) {
    return `INR ${amount.toFixed(2)} Only`;
  }
}

export default function InvoiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [invoice, setInvoice] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        const res = await fetch(`/api/invoices/${params.id}`);
        if (!res.ok) throw new Error('Failed to fetch');
        const data = await res.json();
        setInvoice(data);
      } catch (e) {
        toast.error('Could not load invoice details');
      }
      setLoading(false);
    };
    fetchInvoice();
  }, [params.id]);

  if (loading) return <div className="p-10 text-center">Loading...</div>;
  if (!invoice) return <div className="p-10 text-center">Invoice not found</div>;

  const totalQty = invoice.items?.reduce((sum: number, item: any) => sum + (Number(item.quantity) || 0), 0) || 0;
  const rawCompany = invoice.company || {};
  const company = { ...rawCompany, companyName: (rawCompany.companyName || 'SRI VAISHNAVI TRADERS').replace(/ENTERPRISES/i, 'TRADERS') };
  const units: string[] = Array.from(new Set((invoice.items || []).map((item: any) => item.unit || 'NOS')));
  const totalQtyLabel = units.length === 1 ? `${totalQty} ${units[0]}` : `${totalQty}`;
  const gstRates: number[] = Array.from(new Set((invoice.items || []).map((item: any) => Number(item.gstRate) || 0)));
  const cgstRateLabel = invoice.isInterState ? (gstRates.length === 1 ? `${gstRates[0]}%` : 'Mixed') : gstRates.length === 1 ? `${gstRates[0] / 2}%` : 'Mixed';
  const sgstRateLabel = invoice.isInterState ? '—' : cgstRateLabel;

  // Calculate GST rate breakdown totals
  const halfCgstTotal = invoice.isInterState ? (invoice.igstTotal || 0) : (invoice.cgstTotal ?? ((invoice.totalTax || 0) / 2));
  const halfSgstTotal = invoice.sgstTotal ?? ((invoice.totalTax || 0) / 2);

  // Premium print extras: UPI QR (balance due prefilled), paid/balance stamp.
  const stamp = invoiceStamp(invoice);
  const payable = upiPayableAmount(invoice);
  const showUpiQr = isValidUpiId(company.upiId) && invoice.status !== 'CANCELLED' && payable > 0;
  const upiQrHtml = showUpiQr
    ? qrSvg(buildUpiUri({ upiId: company.upiId, payeeName: company.companyName, amount: payable, note: `Invoice ${invoice.invoiceNumber}` }), 104)
    : '';
  const logoSrc = company.logoUrl || DEFAULT_LOGO_DATA_URL;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Action Bar */}
      <div className="flex justify-between items-center print:hidden">
        <Button variant="ghost" onClick={() => router.back()}><ArrowLeft className="mr-2 h-4 w-4" /> Back</Button>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="bg-green-600 text-white hover:bg-green-700">
            <a href={invoiceWhatsAppLink(invoice, company.companyName)} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="mr-2 h-4 w-4" /> WhatsApp
            </a>
          </Button>
          {invoice.balanceAmount > 0 && invoice.status === 'ACTIVE' && (
            <Button asChild variant="outline" className="border-green-600 text-green-700 hover:bg-green-50">
              <a href={paymentReminderLink({ mobile: invoice.customerMobile, partyName: invoice.customerName, balance: invoice.balanceAmount, invoiceNumber: invoice.invoiceNumber, companyName: company.companyName })} target="_blank" rel="noopener noreferrer">
                <BellRing className="mr-2 h-4 w-4" /> Payment Reminder
              </a>
            </Button>
          )}
          <Button variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" /> Print</Button>
          <Button variant="outline" onClick={async () => {
            try {
              const res = await fetch(`/api/invoices/${params.id}/pdf`);
              if (!res.ok) throw new Error('PDF generation failed');
              const blob = await res.blob();
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `Invoice_${invoice.invoiceNumber}.pdf`;
              a.click();
              URL.revokeObjectURL(url);
            } catch (e) {
              toast.error('Failed to download PDF');
            }
          }}><Download className="mr-2 h-4 w-4" /> PDF</Button>
          {invoice.status === 'ACTIVE' && (
            <Button variant="destructive" onClick={async () => {
              if (!confirm('Are you sure you want to cancel this invoice?')) return;
              try {
                const res = await fetch(`/api/invoices/${params.id}`, { method: 'DELETE' });
                if (!res.ok) throw new Error('Failed to cancel');
                toast.success('Invoice cancelled');
                router.refresh();
                const r = await fetch(`/api/invoices/${params.id}`);
                if (r.ok) setInvoice(await r.json());
              } catch (e) {
                toast.error('Failed to cancel invoice');
              }
            }}><Ban className="mr-2 h-4 w-4" /> Cancel Invoice</Button>
          )}
        </div>
      </div>

      {/* Screen summary (not printed) */}
      <div className="surface grid grid-cols-2 gap-4 p-5 print:hidden md:grid-cols-5">
        {[
          { label: 'Grand Total', value: `₹${(invoice.grandTotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
          { label: 'Paid', value: `₹${(invoice.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
          { label: 'Balance Due', value: `₹${(invoice.balanceAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` },
          { label: 'Payment', value: `${invoice.paymentMode || '—'} · ${invoice.paymentStatus || '—'}` },
          { label: 'Status', value: invoice.status || '—' },
        ].map((s) => (
          <div key={s.label}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{s.label}</p>
            <p className={`mt-1 text-base font-extrabold ${s.label === 'Balance Due' && invoice.balanceAmount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tally Prime GST Tax Invoice Box */}
      <Card className="relative overflow-hidden bg-white text-black p-4 shadow-lg print:shadow-none print:p-0 border-none font-sans text-xs" id="printable-invoice">
        {/* Faint logo watermark */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} alt="" aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 w-[430px] max-w-[70%] -translate-x-1/2 -translate-y-1/2 opacity-[0.055]" style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />

        {/* Premium navy/gold header band */}
        <div className="relative mb-2 flex items-center gap-3 rounded-t-lg px-3 py-2.5 text-white" style={{ background: 'linear-gradient(100deg,#0a1f3a 0%,#0f2a4a 55%,#173f6b 100%)', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} alt="Company logo" className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain p-1" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-extrabold uppercase tracking-wide">{company.companyName}</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: '#d9b45b' }}>Pipes · Fittings · Sanitaryware · Bathroom Solutions</p>
            <p className="mt-0.5 text-[10px] text-slate-200">{[company.mobileNumber && `Cell: ${company.mobileNumber}`, company.gstin && `GSTIN: ${company.gstin}`, company.email].filter(Boolean).join('  |  ')}</p>
          </div>
          <div className="shrink-0 text-right">
            <h1 className="text-lg font-extrabold uppercase tracking-widest">Tax Invoice</h1>
            <p className="text-[11px] font-bold" style={{ color: '#d9b45b' }}>{invoice.invoiceNumber}</p>
            <p className="text-[10px] text-slate-200">{format(new Date(invoice.invoiceDate), 'dd-MMM-yyyy')}</p>
          </div>
        </div>
        <div className="relative mb-2 h-[3px] rounded" style={{ background: 'linear-gradient(90deg,#b8860b,#d9b45b,#b8860b)', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />

        {/* Outer Frame */}
        <div className="relative border border-black bg-white/60">

          {/* Header Split: Left (Seller, Consignee, Buyer) | Right (Invoice Metadata Grid) */}
          <div className="grid grid-cols-12 border-b border-black">

            {/* Left Column (Span 6) */}
            <div className="col-span-6 border-r border-black flex flex-col justify-between">

              {/* Seller / Company Details */}
              <div className="p-2 border-b border-black leading-snug">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logoSrc} alt="Company logo" className="mb-1 h-10 w-10 object-contain" />
                <h2 className="font-bold text-sm uppercase tracking-tight">{company.companyName}</h2>
                <p>{company.shopAddress || 'Address not set in Settings'}</p>
                <p>{[company.city, company.pincode].filter(Boolean).join(' - ') || '—'}</p>
                <p>Cell: {company.mobileNumber || '—'}</p>
                <p>GSTIN/UIN: {company.gstin || '—'}</p>
                <p>State Name: {company.state || 'Telangana'}, Code: {company.stateCode || '36'}</p>
                <p>E-Mail: {company.email || '—'}</p>
              </div>

              {/* Consignee (Ship to) */}
              <div className="p-2 border-b border-black leading-snug">
                <p className="text-[11px] text-gray-700 font-medium">Consignee (Ship to)</p>
                <p className="font-bold text-xs uppercase">{invoice.consigneeName || invoice.customerName}</p>
                <p>{invoice.consigneeAddress || invoice.shippingAddress || invoice.customerAddress || '—'}</p>
                <p>State Name: {invoice.consigneeState || invoice.customerState || 'Telangana'}, Code: {invoice.consigneeStateCode || invoice.customerStateCode || '36'}</p>
              </div>

              {/* Buyer (Bill to) */}
              <div className="p-2 leading-snug">
                <p className="text-[11px] text-gray-700 font-medium">Buyer (Bill to)</p>
                <p className="font-bold text-xs uppercase">{invoice.customerName}</p>
                <p>{invoice.customerAddress || '—'}</p>
                {invoice.customerGstin && <p>GSTIN/UIN: {invoice.customerGstin}</p>}
                {invoice.customerMobile && <p>Cell: {invoice.customerMobile}</p>}
                <p>State Name: {invoice.customerState || 'Telangana'}, Code: {invoice.customerStateCode || '36'}</p>
                <p>Place of Supply: {invoice.placeOfSupply || '36-Telangana'}</p>
              </div>
            </div>

            {/* Right Column (Span 6): 2-Column Metadata Sub-Grid */}
            <div className="col-span-6 flex flex-col justify-between">
              <div className="grid grid-cols-2 text-xs">

                {/* Row 1 */}
                <div className="border-r border-b border-black p-1.5 min-h-[44px]">
                  <span className="text-[10px] text-gray-600 block">Invoice No.</span>
                  <span className="font-bold text-xs">{invoice.invoiceNumber}</span>
                </div>
                <div className="border-b border-black p-1.5 min-h-[44px]">
                  <span className="text-[10px] text-gray-600 block">Dated</span>
                  <span className="font-bold text-xs">{format(new Date(invoice.invoiceDate), 'dd-MMM-yyyy')}</span>
                </div>

                {/* Row 2 */}
                <div className="border-r border-b border-black p-1.5 min-h-[36px]">
                  <span className="text-[10px] text-gray-600 block">Delivery Note</span>
                  <span>{invoice.deliveryNote || ''}</span>
                </div>
                <div className="border-b border-black p-1.5 min-h-[36px]">
                  <span className="text-[10px] text-gray-600 block">Mode/Terms of Payment</span>
                  <span>{invoice.paymentMode || ''}</span>
                </div>

                {/* Row 3 */}
                <div className="border-r border-b border-black p-1.5 min-h-[36px]">
                  <span className="text-[10px] text-gray-600 block">Dispatch Doc No.</span>
                  <span>{invoice.dispatchDocNo || ''}</span>
                </div>
                <div className="border-b border-black p-1.5 min-h-[36px]">
                  <span className="text-[10px] text-gray-600 block">Delivery Note Date</span>
                  <span>{invoice.deliveryNoteDate ? format(new Date(invoice.deliveryNoteDate), 'dd-MMM-yyyy') : ''}</span>
                </div>

                {/* Row 4 */}
                <div className="border-r border-b border-black p-1.5 min-h-[36px]">
                  <span className="text-[10px] text-gray-600 block">Dispatched through</span>
                  <span>{invoice.dispatchedThrough || ''}</span>
                </div>
                <div className="border-b border-black p-1.5 min-h-[36px]">
                  <span className="text-[10px] text-gray-600 block">Destination</span>
                  <span>{invoice.destination || ''}</span>
                </div>
              </div>

              {/* Lower empty space on right metadata column */}
              <div className="flex-1"></div>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="border-b border-black">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-black text-[11px] font-bold text-white" style={{ background: '#0f2a4a', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                  <th className="border-r border-black px-1.5 py-1 text-center w-10">Sl No.</th>
                  <th className="border-r border-black px-2 py-1 text-left">Description of Goods</th>
                  <th className="border-r border-black px-1.5 py-1 text-center w-20">HSN/SAC</th>
                  <th className="border-r border-black px-1.5 py-1 text-center w-20">Quantity</th>
                  <th className="border-r border-black px-1.5 py-1 text-right w-20">Rate</th>
                  <th className="border-r border-black px-1 py-1 text-center w-12">per</th>
                  <th className="border-r border-black px-1.5 py-1 text-center w-16">Disc. %</th>
                  <th className="px-2 py-1 text-right w-24">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((item: any, idx: number) => {
                  const lineTaxable = (item.quantity * item.rate) - (item.discountAmount || 0);
                  return (
                    <tr key={idx} className="align-top">
                      <td className="border-r border-black px-1.5 py-1 text-center">{idx + 1}</td>
                      <td className="border-r border-black px-2 py-1 font-bold">{item.productName}</td>
                      <td className="border-r border-black px-1.5 py-1 text-center">{item.hsnCode || '-'}</td>
                      <td className="border-r border-black px-1.5 py-1 text-center font-bold">{item.quantity} {item.unit || 'NOS'}</td>
                      <td className="border-r border-black px-1.5 py-1 text-right">{item.rate.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      <td className="border-r border-black px-1 py-1 text-center">{item.unit || 'NOS'}</td>
                      <td className="border-r border-black px-1.5 py-1 text-center">{item.discountPercent ? `${item.discountPercent} %` : ''}</td>
                      <td className="px-2 py-1 text-right font-bold">{lineTaxable.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  );
                })}

                {invoice.isInterState ? (
                <tr>
                  <td className="border-r border-black py-0.5"></td>
                  <td className="border-r border-black px-2 py-0.5 text-right font-bold italic">IGST</td>
                  <td className="border-r border-black"></td><td className="border-r border-black"></td>
                  <td className="border-r border-black"></td><td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="px-2 py-0.5 text-right font-bold">{(invoice.igstTotal ?? invoice.totalTax ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>) : (<>
                {/* CGST Row inside Table */}
                <tr>
                  <td className="border-r border-black py-0.5"></td>
                  <td className="border-r border-black px-2 py-0.5 text-right font-bold italic">CGST</td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="px-2 py-0.5 text-right font-bold">{halfCgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>

                {/* SGST Row inside Table */}
                <tr>
                  <td className="border-r border-black py-0.5"></td>
                  <td className="border-r border-black px-2 py-0.5 text-right font-bold italic">SGST</td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="px-2 py-0.5 text-right font-bold">{halfSgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                </>)}

                {/* Round Off Row inside Table (if present) */}
                {invoice.roundOff !== undefined && invoice.roundOff !== 0 && (
                  <tr>
                    <td className="border-r border-black py-0.5"></td>
                    <td className="border-r border-black px-2 py-0.5 text-right font-bold italic">Round Off</td>
                    <td className="border-r border-black"></td>
                    <td className="border-r border-black"></td>
                    <td className="border-r border-black"></td>
                    <td className="border-r border-black"></td>
                    <td className="border-r border-black"></td>
                    <td className="px-2 py-0.5 text-right font-bold">{invoice.roundOff.toFixed(2)}</td>
                  </tr>
                )}

                {/* Table Total Row */}
                <tr className="border-t-2 border-black font-bold text-xs" style={{ background: '#eef2f8', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                  <td colSpan={3} className="border-r border-black px-2 py-1 text-right">Total</td>
                  <td className="border-r border-black px-1.5 py-1 text-center font-bold">
                    {totalQtyLabel}
                  </td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black"></td>
                  <td className="px-2 py-1 text-right font-bold">₹ {invoice.grandTotal?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Amount Chargeable (in words) */}
          <div className="flex justify-between items-center px-2 py-1.5 border-b border-black font-bold">
            <div>
              <span className="text-[11px] font-normal block">Amount Chargeable (in words)</span>
              <span className="text-xs">{invoice.amountInWords || formatAmountInWords(invoice.grandTotal)}</span>
            </div>
            <span className="text-xs italic font-normal">E. & O.E</span>
          </div>

          {/* GST Tax Breakdown Table */}
          <div className="border-b border-black">
            <table className="w-full text-[11px] border-collapse text-center">
              <thead>
                <tr className="border-b border-black">
                  <th rowSpan={2} className="border-r border-black px-2 py-1 text-center w-28">Taxable Value</th>
                  <th colSpan={2} className="border-r border-black px-2 py-0.5 text-center">{invoice.isInterState ? 'IGST' : 'CGST'}</th>
                  <th colSpan={2} className="border-r border-black px-2 py-0.5 text-center">{invoice.isInterState ? '—' : 'SGST'}</th>
                  <th rowSpan={2} className="px-2 py-1 text-center w-28">Total Tax Amount</th>
                </tr>
                <tr className="border-b border-black">
                  <th className="border-r border-black px-1 py-0.5 text-center w-16">Rate</th>
                  <th className="border-r border-black px-1 py-0.5 text-center w-24">Amount</th>
                  <th className="border-r border-black px-1 py-0.5 text-center w-16">Rate</th>
                  <th className="border-r border-black px-1 py-0.5 text-center w-24">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border-r border-black px-2 py-1 text-right font-medium">{invoice.taxableAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="border-r border-black px-1 py-1">{cgstRateLabel}</td>
                  <td className="border-r border-black px-2 py-1 text-right font-medium">{halfCgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="border-r border-black px-1 py-1">{sgstRateLabel}</td>
                  <td className="border-r border-black px-2 py-1 text-right font-medium">{halfSgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="px-2 py-1 text-right font-medium">{invoice.totalTax?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
                <tr className="border-t border-black font-bold">
                  <td className="border-r border-black px-2 py-1 text-right">Total: {invoice.taxableAmount?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black px-2 py-1 text-right">{halfCgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="border-r border-black"></td>
                  <td className="border-r border-black px-2 py-1 text-right">{halfSgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="px-2 py-1 text-right">{invoice.totalTax?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tax Amount in Words */}
          <div className="px-2 py-1.5 border-b border-black text-xs">
            <span className="font-normal">Tax Amount (in words): </span>
            <span className="font-bold">{formatAmountInWords(invoice.totalTax || 0)}</span>
          </div>

          {/* Declaration, Bank Details & UPI QR */}
          <div className="grid grid-cols-12 border-b border-black">
            <div className={`${showUpiQr ? 'col-span-5' : 'col-span-6'} border-r border-black p-2 space-y-1`}>
              <p className="font-bold underline text-[11px]" style={{ color: '#0f2a4a' }}>Declaration</p>
              <p className="text-[10px] text-gray-700 leading-tight">
                We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.
              </p>
              {company.termsAndConditions && (
                <p className="text-[10px] text-gray-700 leading-tight"><span className="font-bold">Terms: </span>{company.termsAndConditions}</p>
              )}
              <p className="pt-1 text-[10px] font-semibold" style={{ color: '#0f2a4a' }}>
                Paid: ₹{(invoice.paidAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                {'  ·  '}Balance Due: ₹{(invoice.balanceAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className={`${showUpiQr ? 'col-span-4' : 'col-span-6'} border-r border-black p-2 text-[11px] leading-tight`}>
              <p className="mb-1 font-bold" style={{ color: '#0f2a4a' }}>Company's Bank Details</p>
              <table className="w-full border-collapse">
                <tbody>
                  {[
                    ["A/c Holder", company.accountHolderName || company.companyName],
                    ['Bank', company.bankName || '—'],
                    ['A/c No.', company.accountNumber || '—'],
                    ['Branch', company.bankBranch || '—'],
                    ['IFSC', company.ifscCode || '—'],
                    ...(company.upiId ? [['UPI ID', company.upiId]] : []),
                  ].map(([label, value]) => (
                    <tr key={label} className="border-b border-slate-200 last:border-0">
                      <td className="py-0.5 pr-2 text-slate-500">{label}</td>
                      <td className="py-0.5 text-right font-bold">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {showUpiQr && (
              <div className="col-span-3 flex flex-col items-center justify-center p-2 text-center">
                <div className="rounded-lg border-2 p-1" style={{ borderColor: '#0f2a4a', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} dangerouslySetInnerHTML={{ __html: upiQrHtml }} />
                <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wide" style={{ color: '#0f2a4a' }}>Scan &amp; Pay ₹{payable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                <p className="text-[9px] text-slate-500">{company.upiId} · GPay / PhonePe / Paytm</p>
              </div>
            )}
          </div>

          {/* Signatures + paid/balance stamp */}
          <div className="relative grid grid-cols-12 text-xs">
            <div className="col-span-6 border-r border-black p-3 pt-12">
              <p className="font-medium">Customer's Seal and Signature</p>
            </div>
            <div className="relative col-span-6 p-3 pt-3 text-right flex flex-col justify-between min-h-[96px]">
              <p className="font-bold">for {company.companyName}</p>
              <div className="pointer-events-none absolute right-24 top-6 -rotate-12 rounded-md border-[3px] px-3 py-1 text-center opacity-90" style={{ borderColor: stamp.color, color: stamp.color, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                <p className="text-base font-extrabold uppercase leading-none tracking-widest">{stamp.label}</p>
                {stamp.sub && <p className="mt-0.5 text-[9px] font-bold leading-none">{stamp.sub}</p>}
              </div>
              {company.signatureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={company.signatureUrl} alt="Authorised signature" className="ml-auto h-12 w-36 object-contain" />
              ) : (
                <div className="h-12" />
              )}
              <p className="font-medium">{company.authorizedSignatory ? `${company.authorizedSignatory} · Authorised Signatory` : 'Authorised Signatory'}</p>
            </div>
          </div>
        </div>

        {/* Premium footer band */}
        <div className="relative mt-2 flex items-center justify-between rounded-b-lg px-3 py-2 text-white" style={{ background: 'linear-gradient(100deg,#0a1f3a,#0f2a4a 60%,#173f6b)', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
          <p className="text-[9px] font-bold uppercase tracking-widest">Subject to {(company.city || 'Local')} Jurisdiction</p>
          <p className="text-[10px] font-semibold" style={{ color: '#d9b45b' }}>Thank you for your business!</p>
          <p className="text-[9px] text-slate-200">{company.mobileNumber || ''}{company.email ? ` · ${company.email}` : ''}</p>
        </div>
      </Card>
    </div>
  );
}

