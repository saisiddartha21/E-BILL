'use client';
import ReportTable from '@/components/reports/ReportTable';
export default function CustomerReportsPage() {
  return <ReportTable title="Customer Reports" description="Sales, payments and outstanding balance by customer." type="customers" columns={[
    { key: 'name', label: 'Customer' }, { key: 'mobile', label: 'Mobile' }, { key: 'gstin', label: 'GSTIN' },
    { key: 'invoiceCount', label: 'Invoices', align: 'center', format: 'number' },
    { key: 'totalSales', label: 'Total Sales', align: 'right', format: 'currency' },
    { key: 'totalPaid', label: 'Paid', align: 'right', format: 'currency' },
    { key: 'outstanding', label: 'Outstanding', align: 'right', format: 'currency' },
  ]} />;
}
