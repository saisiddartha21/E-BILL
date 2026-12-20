'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Download, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

export type ReportColumn = {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  format?: 'currency' | 'date' | 'number' | 'percent';
};

function display(value: any, format?: ReportColumn['format']) {
  if (value === null || value === undefined || value === '') return '—';
  if (format === 'currency') return formatCurrency(Number(value) || 0);
  if (format === 'date') return formatDate(value);
  if (format === 'percent') return `${Number(value || 0).toFixed(2)}%`;
  if (format === 'number') return Number(value || 0).toLocaleString('en-IN');
  return String(value);
}

function csvCell(value: any) {
  let text = value === null || value === undefined ? '' : String(value); if(/^[=+\-@]/.test(text)) text="'"+text;
  return `"${text.replace(/"/g, '""')}"`;
}

export default function ReportTable({
  title,
  description,
  type,
  columns,
  dateFilter = true,
}: {
  title: string;
  description: string;
  type: string;
  columns: ReportColumn[];
  dateFilter?: boolean;
}) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await fetch(`/api/reports?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load report');
      setRows(Array.isArray(data) ? data : []);
    } catch (error: any) {
      toast.error(error.message || 'Failed to load report');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [type, from, to]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    const csv = [columns.map((c) => csvCell(c.label)).join(','), ...rows.map((row) => columns.map((c) => csvCell(row[c.key])).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${type}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}>
          <Download className="mr-2 h-4 w-4" /> Export CSV
        </Button>
      </div>

      {dateFilter && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="flex flex-wrap items-end gap-4 pt-6">
            <div className="space-y-1.5">
              <Label htmlFor={`${type}-from`}>From date</Label>
              <Input id={`${type}-from`} type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${type}-to`}>To date</Label>
              <Input id={`${type}-to`} type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" />
            </div>
            {(from || to) && <Button variant="ghost" onClick={() => { setFrom(''); setTo(''); }}>Clear dates</Button>}
            <p className="pb-2 text-xs text-slate-500">No dates selected = current financial year.</p>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 px-6 py-4"><CardTitle className="text-base">{title}</CardTitle><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 ring-1 ring-blue-100">{rows.length} record{rows.length === 1 ? '' : 's'}</span></CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader className="bg-slate-50">
              <TableRow>{columns.map((c) => <TableHead key={c.key} className={c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''}>{c.label}</TableHead>)}</TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={columns.length} className="py-10 text-center text-slate-500"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Loading report…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={columns.length} className="py-10 text-center text-slate-500">No records found for the selected period.</TableCell></TableRow>
              ) : rows.map((row, index) => (
                <TableRow key={row.id || index}>
                  {columns.map((c) => <TableCell key={c.key} className={c.align === 'right' ? 'text-right font-medium' : c.align === 'center' ? 'text-center' : ''}>{display(row[c.key], c.format)}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
            {!loading && rows.length > 0 && columns.some((c) => c.format === 'currency' || c.format === 'number') && (
              <TableFooter className="bg-slate-50 font-bold text-slate-900">
                <TableRow>
                  {columns.map((c, i) => (
                    <TableCell key={c.key} className={c.align === 'right' ? 'text-right' : c.align === 'center' ? 'text-center' : ''}>
                      {i === 0 ? 'Total' : (c.format === 'currency' || c.format === 'number')
                        ? display(rows.reduce((sum, row) => sum + (Number(row[c.key]) || 0), 0), c.format) : ''}
                    </TableCell>
                  ))}
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
