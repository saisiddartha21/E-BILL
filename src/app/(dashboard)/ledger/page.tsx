'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookOpenCheck, Search, MessageCircle, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';
import { paymentReminderLink } from '@/lib/whatsapp';
import toast from 'react-hot-toast';

function PartyTable({ parties, type }: { parties: any[]; type: 'customer' | 'supplier' }) {
  if (!parties.length) return <p className="py-10 text-center text-slate-500">No parties found.</p>;
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Mobile</TableHead>
            <TableHead>GSTIN</TableHead>
            <TableHead className="text-right">{type === 'customer' ? 'Balance Due (To Receive)' : 'Balance Due (To Pay)'}</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {parties.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="font-medium">{p.name}</TableCell>
              <TableCell>{p.mobile || '-'}</TableCell>
              <TableCell>{p.gstin || '-'}</TableCell>
              <TableCell className={`text-right font-bold ${p.currentBalance > 0 ? 'text-red-500' : 'text-green-600'}`}>
                {formatCurrency(p.currentBalance)}
                {p.currentBalance > 0 && <Badge variant="destructive" className="ml-2">Due</Badge>}
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  {type === 'customer' && p.currentBalance > 0 && (
                    <Button asChild size="sm" className="bg-green-600 text-white hover:bg-green-700">
                      <a
                        href={paymentReminderLink({ mobile: p.mobile, partyName: p.name, balance: p.currentBalance })}
                        target="_blank" rel="noopener noreferrer"
                      >
                        <MessageCircle className="mr-1.5 h-4 w-4" /> Remind
                      </a>
                    </Button>
                  )}
                  <Button asChild variant="outline" size="sm">
                    <Link href={type === 'customer' ? `/customers/${p.id}` : `/suppliers/${p.id}`}>
                      <Eye className="mr-1.5 h-4 w-4" /> Ledger
                    </Link>
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function LedgerPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyDue, setOnlyDue] = useState(false);

  useEffect(() => {
    fetch('/api/ledger', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load ledger');
        setData(json);
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const filter = (list: any[] = []) =>
    list.filter((p) =>
      (!onlyDue || p.currentBalance > 0) &&
      (!search || `${p.name} ${p.mobile} ${p.gstin}`.toLowerCase().includes(search.toLowerCase()))
    );
  const customers = useMemo(() => filter(data?.customers), [data, search, onlyDue]);
  const suppliers = useMemo(() => filter(data?.suppliers), [data, search, onlyDue]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="page-title flex items-center gap-2">
          <BookOpenCheck className="h-6 w-6" /> Party Ledger
        </h1>
        {data && (
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="rounded-xl bg-emerald-50 px-4 py-2 font-bold text-emerald-700 ring-1 ring-emerald-100">
              To Receive: {formatCurrency(data.totals.receivable)} ({data.totals.customersWithDue} parties)
            </span>
            <span className="rounded-xl bg-rose-50 px-4 py-2 font-bold text-rose-700 ring-1 ring-rose-100">
              To Pay: {formatCurrency(data.totals.payable)} ({data.totals.suppliersWithDue} parties)
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <Input className="pl-9 bg-white" placeholder="Search party name, mobile, GSTIN..."
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Button variant={onlyDue ? 'destructive' : 'outline'} onClick={() => setOnlyDue(!onlyDue)}>
          {onlyDue ? 'Showing Due Only' : 'Show Due Only'}
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded bg-slate-100" />)}</div>
      ) : (
        <Tabs defaultValue="customers">
          <TabsList>
            <TabsTrigger value="customers">Customers (Receivable)</TabsTrigger>
            <TabsTrigger value="suppliers">Suppliers (Payable)</TabsTrigger>
          </TabsList>
          <TabsContent value="customers" className="mt-4">
            <Card className="p-2"><PartyTable parties={customers} type="customer" /></Card>
          </TabsContent>
          <TabsContent value="suppliers" className="mt-4">
            <Card className="p-2"><PartyTable parties={suppliers} type="supplier" /></Card>
          </TabsContent>
        </Tabs>
      )}
      <p className="text-xs text-slate-500">Tap “Ledger” on a customer to see full statement (invoices, payments, running balance). “Remind” opens WhatsApp with a payment reminder ready to send.</p>
    </div>
  );
}
