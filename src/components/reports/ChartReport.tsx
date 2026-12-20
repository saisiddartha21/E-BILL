'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Download, Loader2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';

type Tab = { value: string; label: string; type: string; nameKey: string; valueKey: string; valueLabel: string };

export default function ChartReport({ title, description, tabs }: { title: string; description: string; tabs: Tab[] }) {
  const [tab, setTab] = useState(tabs[0].value);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const active = tabs.find((t) => t.value === tab) || tabs[0];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: active.type });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await fetch(`/api/reports?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load report');
      setRows(Array.isArray(data) ? data : []);
    } catch (error: any) {
      toast.error(error.message || 'Failed to load report');
      setRows([]);
    } finally { setLoading(false); }
  }, [active.type, from, to]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    const escape = (v: any) => { let s=String(v ?? ''); if(/^[=+\-@]/.test(s)) s="'"+s; return `"${s.replace(/"/g, '""')}"`; };
    const csv = [[active.nameKey, active.valueKey, 'count'].map(escape).join(','), ...rows.map((r) => [r[active.nameKey], r[active.valueKey], r.count ?? ''].map(escape).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `${active.type}-report.csv`; a.click(); URL.revokeObjectURL(url);
  };

  const chartRows = rows.map((r) => ({ ...r, label: active.nameKey === 'date' ? formatDate(r.date) : r[active.nameKey] }));
  const total = rows.reduce((sum, r) => sum + (Number(r[active.valueKey]) || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="page-title">{title}</h1><p className="mt-1 text-sm text-slate-500">{description}</p></div>
        <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
      </div>
      <Card className="border-slate-200 bg-white shadow-sm"><CardContent className="flex flex-wrap items-end gap-4 pt-6">
        <div className="space-y-1.5"><Label htmlFor="report-from">From date</Label><Input id="report-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" /></div>
        <div className="space-y-1.5"><Label htmlFor="report-to">To date</Label><Input id="report-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" /></div>
        {(from || to) && <Button variant="ghost" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>}
        <p className="pb-2 text-xs text-slate-500">No dates selected = current financial year.</p>
      </CardContent></Card>
      <Tabs value={tab} onValueChange={setTab}><TabsList>{tabs.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label}</TabsTrigger>)}</TabsList></Tabs>
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100">
          <CardTitle className="text-base">{active.label} Overview</CardTitle>
          <span className="text-sm font-semibold text-blue-700">Total: {formatCurrency(total)}</span>
        </CardHeader>
        <CardContent className="h-[360px] pt-4">
          {loading ? <div className="flex h-full items-center justify-center text-slate-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading report…</div>
          : rows.length === 0 ? <div className="flex h-full items-center justify-center text-slate-500">No records found for the selected period.</div>
          : <ResponsiveContainer width="100%" height="100%"><BarChart data={chartRows} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} interval={0} angle={chartRows.length > 6 ? -25 : 0} textAnchor={chartRows.length > 6 ? 'end' : 'middle'} height={50} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
              <Tooltip formatter={(value: any) => [formatCurrency(Number(value)), active.valueLabel]} />
              <Legend />
              <Bar dataKey={active.valueKey} name={active.valueLabel} fill="#2563eb" radius={[4, 4, 0, 0]}>{chartRows.map((_, i) => <Cell key={i} fill="#2563eb" />)}</Bar>
            </BarChart></ResponsiveContainer>}
        </CardContent>
      </Card>
      <Card className="overflow-hidden border-slate-200 bg-white shadow-sm"><CardContent className="overflow-x-auto p-0">
        <Table><TableHeader className="bg-slate-50"><TableRow><TableHead>{active.nameKey === 'date' ? 'Date' : 'Name'}</TableHead><TableHead className="text-center">Records</TableHead><TableHead className="text-right">{active.valueLabel}</TableHead></TableRow></TableHeader>
        <TableBody>{rows.length === 0 ? <TableRow><TableCell colSpan={3} className="py-8 text-center text-slate-500">No records found.</TableCell></TableRow>
          : chartRows.map((r, i) => <TableRow key={r.id || i}><TableCell className="font-medium">{r.label}</TableCell><TableCell className="text-center">{r.count ?? r.quantity ?? '—'}</TableCell><TableCell className="text-right font-medium">{formatCurrency(Number(r[active.valueKey]) || 0)}</TableCell></TableRow>)}
        </TableBody></Table>
      </CardContent></Card>
    </div>
  );
}
