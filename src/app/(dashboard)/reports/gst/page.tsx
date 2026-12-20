'use client';
import ReportTable from '@/components/reports/ReportTable';
export default function GSTReportsPage() {
  return <ReportTable title="GST Reports" description="Output GST summary by tax rate for the selected period." type="sales-gst" columns={[
    { key: 'rate', label: 'GST Rate', align: 'center', format: 'percent' },
    { key: 'taxableAmount', label: 'Taxable Amount', align: 'right', format: 'currency' },
    { key: 'cgstAmount', label: 'CGST', align: 'right', format: 'currency' },
    { key: 'sgstAmount', label: 'SGST', align: 'right', format: 'currency' },
    { key: 'igstAmount', label: 'IGST', align: 'right', format: 'currency' },
    { key: 'totalTax', label: 'Total Tax', align: 'right', format: 'currency' },
  ]} />;
}
