'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatCurrency } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ProfitReportPage() {
  const [profit, setProfit] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: 'profit' });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await fetch(`/api/reports?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load profit report');
      setProfit(data);
    } catch (error: any) { toast.error(error.message); setProfit(null); }
    finally { setLoading(false); }
  }, [from, to]);
  useEffect(() => { load(); }, [load]);
  const cards = profit ? [
    ['Sales (excluding GST)', formatCurrency(profit.totalSales || 0)],
    ['Cost of Goods Sold', formatCurrency(profit.cogs || 0)],
    ['Gross Profit', formatCurrency(profit.grossProfit || 0)],
    ['Gross Margin', `${Number(profit.marginPercent || 0).toFixed(2)}%`],
  ] : [];
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold tracking-tight text-slate-900">Profit Report</h1>
      <p className="mt-1 text-sm text-slate-500">Gross profit based on taxable sales value minus product purchase cost. No dates = current financial year.</p></div>
      <Card className="border-slate-200 bg-white shadow-sm"><CardContent className="flex flex-wrap items-end gap-4 pt-6">
        <div className="space-y-1.5"><Label htmlFor="profit-from">From date</Label><Input id="profit-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" /></div>
        <div className="space-y-1.5"><Label htmlFor="profit-to">To date</Label><Input id="profit-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" /></div>
        {(from || to) && <Button variant="ghost" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>}
      </CardContent></Card>
      {loading ? <div className="py-16 text-center text-slate-500"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Loading profit report…</div>
      : !profit ? <div className="py-16 text-center text-slate-500">Profit report could not be loaded.</div>
      : <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{cards.map(([label, value]) => (
            <Card key={label} className="border-slate-200 bg-white shadow-sm"><CardHeader><CardTitle className="text-sm text-slate-500">{label}</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold text-slate-900">{value}</p></CardContent></Card>))}
          </div>
          <p className="text-sm text-slate-500">Based on {profit.invoiceCount || 0} active invoice(s) in the selected period.</p>
        </>}
    </div>
  );
}
