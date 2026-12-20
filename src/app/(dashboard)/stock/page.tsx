"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import { formatCurrency, formatDate, humanizeLabel, isLowStock } from '@/lib/utils';

export default function StockPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [tab, setTab] = useState<'current' | 'movements' | 'low'>('current');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStock();
    fetchMovements();
  }, [search]);

  const fetchStock = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/stock?search=${encodeURIComponent(search)}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) throw new Error(data?.error || 'Failed to load stock');
      setProducts(data);
    } catch (error: any) { toast.error(error.message); setProducts([]); }
    finally { setLoading(false); }
  };

  const fetchMovements = async () => {
    try {
      const res = await fetch('/api/stock?movements=true', { cache: 'no-store' });
      const data = await res.json();
      setMovements(Array.isArray(data) ? data : []);
    } catch { setMovements([]); }
  };

  const lowStockProducts = products.filter(isLowStock);
  const outOfStock = products.filter(p => p.currentStock <= 0);
  const totalValue = products.reduce((acc, p) => acc + (p.currentStock * p.purchasePrice), 0);

  const displayProducts = tab === 'low' ? lowStockProducts : products;

  return (
    <div className="space-y-6">
      <h1 className="page-title">Stock Management</h1>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <p className="text-sm text-gray-500">Total Products</p>
          <p className="page-title">{products.length}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <p className="text-sm text-gray-500">Low Stock</p>
          <p className="text-2xl font-bold text-yellow-600">{lowStockProducts.length}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <p className="text-sm text-gray-500">Out of Stock</p>
          <p className="text-2xl font-bold text-red-600">{outOfStock.length}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <p className="text-sm text-gray-500">Total Stock Value</p>
          <p className="page-title">{formatCurrency(totalValue)}</p>
        </div>
      </div>

      <div className="flex gap-4 border-b pb-2">
        <Button variant={tab === 'current' ? 'default' : 'ghost'} onClick={() => setTab('current')}>Current Stock</Button>
        <Button variant={tab === 'movements' ? 'default' : 'ghost'} onClick={() => setTab('movements')}>Movements</Button>
        <Button variant={tab === 'low' ? 'default' : 'ghost'} onClick={() => setTab('low')}>Low Stock Alerts</Button>
      </div>

      {(tab === 'current' || tab === 'low') && (
        <div className="space-y-4">
          <Input aria-label="Search products" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-72" />
          <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Min Level</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (<TableRow><TableCell colSpan={6} className="py-10 text-center text-slate-500">Loading stock…</TableCell></TableRow>) : displayProducts.length === 0 ? (<TableRow><TableCell colSpan={6} className="py-10 text-center text-slate-500">No products found.</TableCell></TableRow>) : displayProducts.map(p => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.sku}</TableCell>
                    <TableCell>{p.category?.name}</TableCell>
                    <TableCell>{p.currentStock} {p.unit}</TableCell>
                    <TableCell>{p.minStockLevel}</TableCell>
                    <TableCell>
                      {p.currentStock <= 0 ? <Badge variant="destructive">Out of Stock</Badge> :
                       isLowStock(p) ? <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Low Stock</Badge> :
                       <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-200">OK</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {tab === 'movements' && (
        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>In</TableHead>
                <TableHead>Out</TableHead>
                <TableHead>Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.length === 0 ? (<TableRow><TableCell colSpan={7} className="py-10 text-center text-slate-500">No stock movements yet.</TableCell></TableRow>) : movements.map(m => (
                <TableRow key={m.id}>
                  <TableCell>{formatDate(m.movementDate)}</TableCell>
                  <TableCell>{m.product?.name}</TableCell>
                  <TableCell><Badge variant="outline">{humanizeLabel(m.transactionType)}</Badge></TableCell>
                  <TableCell>{m.referenceNumber || humanizeLabel(m.referenceType)}</TableCell>
                  <TableCell className="text-green-600">{m.quantityIn > 0 ? `+${m.quantityIn}` : '-'}</TableCell>
                  <TableCell className="text-red-600">{m.quantityOut > 0 ? `-${m.quantityOut}` : '-'}</TableCell>
                  <TableCell className="font-bold">{m.balanceAfter}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
