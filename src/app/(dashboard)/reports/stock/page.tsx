'use client';
import ReportTable from '@/components/reports/ReportTable';
export default function StockReportsPage() {
  return <ReportTable title="Stock Reports" description="Current stock for active products. Low stock means stock at or below the minimum level." type="stock-current" dateFilter={false} columns={[
    { key: 'name', label: 'Product' }, { key: 'sku', label: 'SKU' },
    { key: 'currentStock', label: 'Current Stock', align: 'right', format: 'number' },
    { key: 'unit', label: 'Unit', align: 'center' },
    { key: 'minStockLevel', label: 'Minimum Level', align: 'right', format: 'number' },
    { key: 'purchasePrice', label: 'Purchase Price', align: 'right', format: 'currency' },
  ]} />;
}
