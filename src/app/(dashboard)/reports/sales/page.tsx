'use client';
import ChartReport from '@/components/reports/ChartReport';
export default function SalesReportsPage() {
  return <ChartReport title="Sales Reports" description="Sales by date, product and customer." tabs={[
    { value: 'daily', label: 'Date-wise', type: 'sales', nameKey: 'date', valueKey: 'grandTotal', valueLabel: 'Sales' },
    { value: 'product-wise', label: 'Product-wise', type: 'sales-product', nameKey: 'name', valueKey: 'totalAmount', valueLabel: 'Sales' },
    { value: 'customer-wise', label: 'Customer-wise', type: 'sales-customer', nameKey: 'name', valueKey: 'grandTotal', valueLabel: 'Sales' },
  ]} />;
}
