'use client';
import ChartReport from '@/components/reports/ChartReport';
export default function PurchaseReportsPage() {
  return <ChartReport title="Purchase Reports" description="Purchases by date, supplier and product." tabs={[
    { value: 'date-wise', label: 'Date-wise', type: 'purchases', nameKey: 'date', valueKey: 'grandTotal', valueLabel: 'Purchases' },
    { value: 'supplier-wise', label: 'Supplier-wise', type: 'purchases-supplier', nameKey: 'name', valueKey: 'grandTotal', valueLabel: 'Purchases' },
    { value: 'product-wise', label: 'Product-wise', type: 'purchases-product', nameKey: 'name', valueKey: 'totalAmount', valueLabel: 'Purchases' },
  ]} />;
}
