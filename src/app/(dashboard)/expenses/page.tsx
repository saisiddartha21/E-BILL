'use client';

import { useCallback, useEffect, useState } from 'react';
import { Wallet, Plus, Trash2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatCurrency, formatDate, humanizeLabel } from '@/lib/utils';
const EXPENSE_CATEGORIES = ['RENT','ELECTRICITY','SALARY','TRANSPORT','FUEL','TEA_FOOD','MAINTENANCE','MARKETING','GENERAL','OTHER'];
import toast from 'react-hot-toast';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [thisMonthTotal, setThisMonthTotal] = useState(0);
  const [byCategory, setByCategory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    expenseDate: new Date().toISOString().split('T')[0],
    category: 'GENERAL',
    amount: '',
    description: '',
    paymentMode: 'CASH',
    referenceNo: '',
  });

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (month) params.set('month', month);
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      if (search) params.set('search', search);
      const res = await fetch(`/api/expenses?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load expenses');
      setExpenses(data.expenses || []);
      setTotal(data.total || 0);
      setThisMonthTotal(data.thisMonthTotal || 0);
      setByCategory(data.byCategory || []);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load expenses');
    } finally {
      setLoading(false);
    }
  }, [month, categoryFilter, search]);

  useEffect(() => {
    const t = setTimeout(fetchExpenses, 300);
    return () => clearTimeout(t);
  }, [fetchExpenses]);

  const handleAdd = async () => {
    if (!Number(form.amount) || Number(form.amount) <= 0) return toast.error('Enter a valid amount');
    setSaving(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to add expense');
      toast.success('Expense added');
      setForm({ ...form, amount: '', description: '', referenceNo: '' });
      fetchExpenses();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this expense?')) return;
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Expense deleted');
      fetchExpenses();
    } else {
      toast.error('Failed to delete expense');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="page-title flex items-center gap-2">
          <Wallet className="h-6 w-6" /> Expenses
        </h1>
        <div className="flex gap-3 text-sm">
          <span className="rounded-xl bg-rose-50 px-4 py-2 font-bold text-rose-700 ring-1 ring-rose-100">
            This Month: {formatCurrency(thisMonthTotal)}
          </span>
          <span className="rounded-xl bg-slate-100 px-4 py-2 font-bold text-slate-800 ring-1 ring-slate-200">
            Showing: {formatCurrency(total)}
          </span>
        </div>
      </div>

      {byCategory.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {byCategory.map((c) => (
            <span key={c.category} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
              {humanizeLabel(c.category)}: {formatCurrency(c.amount)}
            </span>
          ))}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">Add Expense</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Date</Label>
            <Input type="date" value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Category</Label>
            <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {EXPENSE_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>{humanizeLabel(c)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Amount (₹)</Label>
            <Input type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00"
              value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Payment Mode</Label>
            <Select value={form.paymentMode} onValueChange={(v) => setForm({ ...form, paymentMode: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER'].map((m) => (
                  <SelectItem key={m} value={m}>{humanizeLabel(m)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 col-span-2 lg:col-span-1">
            <Label className="text-xs font-semibold">Description</Label>
            <Input placeholder="e.g. Shop rent, electricity bill"
              value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex items-end">
            <Button onClick={handleAdd} disabled={saving} className="w-full">
              <Plus className="mr-2 h-4 w-4" /> {saving ? 'Saving...' : 'Add Expense'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="p-4">
        <div className="mb-4 flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input className="pl-9" placeholder="Search description..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Input type="month" className="w-[180px]" value={month} onChange={(e) => setMonth(e.target.value)} />
          <Button variant="outline" onClick={() => setMonth('')}>All Months</Button>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Categories" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {EXPENSE_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>{humanizeLabel(c)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded bg-slate-100" />)}</div>
        ) : expenses.length === 0 ? (
          <p className="py-10 text-center text-slate-500">No expenses found. Add your first expense above.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{formatDate(e.expenseDate)}</TableCell>
                    <TableCell>{humanizeLabel(e.category)}</TableCell>
                    <TableCell>{e.description || '-'}</TableCell>
                    <TableCell>{humanizeLabel(e.paymentMode)}</TableCell>
                    <TableCell className="text-right font-bold text-rose-600">{formatCurrency(e.amount)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" aria-label="Delete expense" className="text-red-500" onClick={() => handleDelete(e.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
