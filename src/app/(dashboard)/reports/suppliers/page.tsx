'use client';
import ReportTable from '@/components/reports/ReportTable';
export default function SupplierReportsPage() {
  return <ReportTable title="Supplier Reports" description="Purchases, payments and payable balance by supplier." type="suppliers" columns={[
    { key: 'name', label: 'Supplier' }, { key: 'mobile', label: 'Mobile' }, { key: 'gstin', label: 'GSTIN' },
    { key: 'purchaseCount', label: 'Purchases', align: 'center', format: 'number' },
    { key: 'totalPurchases', label: 'Total Purchases', align: 'right', format: 'currency' },
    { key: 'totalPaid', label: 'Paid', align: 'right', format: 'currency' },
    { key: 'payable', label: 'Payable', align: 'right', format: 'currency' },
  ]} />;
}
