'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IndianRupee, ShoppingCart, TrendingDown, TrendingUp, Package,
  AlertTriangle, Users, FilePlus, UserPlus, PackagePlus, CreditCard,
  RefreshCw, ArrowUpRight, ShieldAlert, CheckCircle2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, AreaChart, Area, LineChart, Line, Legend } from 'recharts';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch('/api/dashboard');
        if (!res.ok) {
          throw new Error('Dashboard request failed');
        }
        setData(await res.json());
      } catch (error) {
        console.error('Failed to load dashboard data:', error);
        setError(true);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-48 rounded-lg bg-slate-200" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="surface h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Card className="max-w-md border border-slate-200 bg-white text-center text-slate-900 shadow-md">
          <CardContent className="space-y-4 p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
              <AlertTriangle size={24} />
            </div>
            <div>
              <h2 className="text-lg font-bold">Failed to Load Dashboard</h2>
              <p className="mt-1 text-xs text-slate-500">
                Could not connect to the backend server.
              </p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors shadow-soft"
            >
              <RefreshCw size={14} /> Retry
            </button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Hero */}
      <div className="brand-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-40 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-amber-300">Sri Vaishnavi Traders</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Executive Dashboard</h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/70">Real-time overview of sales, stock, receivables and accounting.</p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15">Today {formatCurrency(data.todaySales)}</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15">This month {formatCurrency(data.monthlySales)}</span>
              <span className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15">Receivables {formatCurrency(data.totalOutstanding)}</span>
              <Link href="/expenses" className="rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15 hover:bg-white/20">Expenses {formatCurrency(data.monthlyExpenses || 0)}</Link>
            </div>
          </div>
          <Link href="/invoices/new"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-blue-950 shadow-lg transition hover:bg-amber-300 active:scale-[.98]">
            <FilePlus size={17} /> Create New Invoice <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>

      {/* Low Stock Alert */}
      {data.lowStockCount > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-extrabold text-rose-700">
              <AlertTriangle className="h-5 w-5" /> Low Stock Alert — {data.lowStockCount} item{data.lowStockCount > 1 ? 's' : ''} below reorder level
            </p>
            <Link href="/products" className="text-xs font-bold text-rose-700 underline">View Products</Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(data.lowStockItems || []).map((p: any) => (
              <span key={p.id} className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 ring-1 ring-rose-200">
                {p.name}: <span className="font-extrabold text-rose-600">{p.currentStock} {p.unit}</span>
                <span className="text-slate-500"> (min {p.minStockLevel})</span>
              </span>
            ))}
            {data.lowStockCount > (data.lowStockItems || []).length && (
              <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-rose-200">
                +{data.lowStockCount - (data.lowStockItems || []).length} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Clean White Metric Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Today's Sales */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Today's Sales
              </span>
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100">
                <IndianRupee className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
              {formatCurrency(data.todaySales)}
            </div>
            <p className="mt-2 text-xs text-slate-500 font-medium">
              {data.todayInvoiceCount} sales invoices generated today
            </p>
          </CardContent>
        </Card>

        {/* Monthly Sales */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Monthly Sales
              </span>
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
              {formatCurrency(data.monthlySales)}
            </div>
            <p className="mt-2 text-xs text-emerald-600 font-medium">
              Cumulative gross revenue
            </p>
          </CardContent>
        </Card>

        {/* Total Purchases */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                This Month Purchases
              </span>
              <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                <ShoppingCart className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
              {formatCurrency(data.monthlyPurchases)}
            </div>
            <p className="mt-2 text-xs text-slate-500 font-medium">
              Procurement this billing cycle
            </p>
          </CardContent>
        </Card>

        {/* Outstanding Receivables */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Receivables
              </span>
              <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-100">
                <TrendingDown className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
              {formatCurrency(data.totalOutstanding)}
            </div>
            <p className="mt-2 text-xs text-slate-500 font-medium">
              Outstanding credit balance
            </p>
          </CardContent>
        </Card>

        {/* Supplier Payables */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Supplier Payables
              </span>
              <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                <CreditCard className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
              {formatCurrency(data.supplierPayables)}
            </div>
            <p className="mt-2 text-xs text-slate-500 font-medium">
              Accounts payable liabilities
            </p>
          </CardContent>
        </Card>

        {/* Total Products */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Catalog Items
              </span>
              <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
                <Package className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
              {data.totalProducts}
            </div>
            <p className="mt-2 text-xs text-slate-500 font-medium">
              Active SKU count in inventory
            </p>
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Stock Alerts
              </span>
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center border ${data.lowStockCount > 0 ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-emerald-50 text-emerald-600 border-emerald-100"}`}>
                {data.lowStockCount > 0 ? <ShieldAlert className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
              </div>
            </div>
            <div className={`mt-3 text-[28px] font-extrabold leading-none tracking-tight ${data.lowStockCount > 0 ? "text-rose-600" : "text-slate-900"}`}>
              {data.lowStockCount}
            </div>
            <p className="mt-2 text-xs text-slate-500 font-medium">
              {data.lowStockCount > 0 ? "Items below reorder threshold" : "All SKUs safely stocked"}
            </p>
          </CardContent>
        </Card>

        {/* Total Customers */}
        <Card className="stat-card">
          <CardContent className="p-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Customers
              </span>
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-100">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-3 text-[28px] font-extrabold leading-none tracking-tight text-slate-900">
              {data.totalCustomers}
            </div>
            <p className="mt-2 text-xs text-slate-500 font-medium">
              Registered buyers
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Navigation Buttons */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          { label: "New Invoice", icon: FilePlus, href: "/invoices/new", color: "text-blue-600 bg-blue-50" },
          { label: "Add Customer", icon: UserPlus, href: "/customers/new", color: "text-teal-600 bg-teal-50" },
          { label: "Add Product", icon: PackagePlus, href: "/products/new", color: "text-emerald-600 bg-emerald-50" },
          { label: "Purchase Stock", icon: ShoppingCart, href: "/purchases/new", color: "text-amber-600 bg-amber-50" },
          { label: "Record Payment", icon: IndianRupee, href: "/payments/new", color: "text-purple-600 bg-purple-50" },
        ].map((act, i) => {
          const Icon = act.icon;
          return (
            <Link
              key={i}
              href={act.href}
              className="surface group flex items-center gap-3 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lift"
            >
              <div className={`rounded-xl p-2.5 ${act.color}`}>
                <Icon size={18} />
              </div>
              <span className="text-[13px] font-bold text-slate-800 group-hover:text-blue-800">
                {act.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Clean White Charts */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Daily Sales Bar Chart */}
        <Card className="surface overflow-hidden">
          <CardHeader className="border-b border-slate-100 px-6 pb-4 pt-5">
            <CardTitle className="flex items-center justify-between text-[15px] font-bold text-slate-900">
              <span>Daily Sales (Last 7 Days)</span>
              <span className="text-[10px] font-mono font-semibold text-blue-600 uppercase">TREND ANALYSIS</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72 px-4 pb-4 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.dailySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="transparent" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis stroke="transparent" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: 13, fontWeight: 600, color: "#0f172a", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}
                  formatter={(value) => [formatCurrency(value as number), "Sales"]}
                />
                <Bar name="Sales" dataKey="sales" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Monthly Sales Area Chart */}
        <Card className="surface overflow-hidden">
          <CardHeader className="border-b border-slate-100 px-6 pb-4 pt-5">
            <CardTitle className="flex items-center justify-between text-[15px] font-bold text-slate-900">
              <span>Monthly Sales Trajectory</span>
              <span className="text-[10px] font-mono font-semibold text-emerald-600 uppercase">6-MONTH CURVE</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72 px-4 pb-4 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlySalesChart}>
                <defs>
                  <linearGradient id="areaGradientLight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="transparent" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis stroke="transparent" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: 13, fontWeight: 600, color: "#0f172a" }}
                  formatter={(value) => [formatCurrency(value as number), "Revenue"]}
                />
                <Area type="monotone" dataKey="sales" stroke="#10b981" strokeWidth={2.5} fill="url(#areaGradientLight)" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top 5 Selling Products */}
        <Card className="surface overflow-hidden">
          <CardHeader className="border-b border-slate-100 px-6 pb-4 pt-5">
            <CardTitle className="flex items-center justify-between text-[15px] font-bold text-slate-900">
              <span>Top Selling Products</span>
              <span className="text-[10px] font-mono font-semibold text-amber-600 uppercase">HIGH DEMAND</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72 px-4 pb-4 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart layout="vertical" data={data.topProducts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" stroke="transparent" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11, fill: "#64748b" }} tickLine={false} axisLine={false} stroke="transparent" />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: 13, fontWeight: 600, color: "#0f172a" }}
                />
                <Bar name="Quantity sold" dataKey="quantity" fill="#f59e0b" radius={[0, 6, 6, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Sales vs Purchases Comparison */}
        <Card className="surface overflow-hidden">
          <CardHeader className="border-b border-slate-100 px-6 pb-4 pt-5">
            <CardTitle className="flex items-center justify-between text-[15px] font-bold text-slate-900">
              <span>Sales vs Purchases Balance</span>
              <span className="text-[10px] font-mono font-semibold text-blue-600 uppercase">FINANCIAL RATIO</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72 px-4 pb-4 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.salesVsPurchases}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="transparent" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis stroke="transparent" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                <RechartsTooltip
                  contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "12px", border: "1px solid #e2e8f0", fontSize: 13, fontWeight: 600, color: "#0f172a" }}
                  formatter={(value) => formatCurrency(value as number)}
                />
                <Legend /><Line name="Sales" type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3, fill: "#2563eb" }} />
                <Line name="Purchases" type="monotone" dataKey="purchases" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3, fill: "#f59e0b" }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Clean White Recent Tables */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent Sales Invoices */}
        <Card className="surface overflow-hidden">
          <CardHeader className="border-b border-slate-100 px-6 pb-4 pt-5">
            <CardTitle className="flex items-center justify-between text-[15px] font-bold text-slate-900">
              <span>Recent Sales Invoices</span>
              <Link
                href="/invoices"
                className="text-xs text-blue-600 hover:text-blue-700 font-semibold"
              >
                VIEW ALL →
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="border-slate-100">
                  <TableHead className="text-slate-600 text-xs">Invoice #</TableHead>
                  <TableHead className="text-slate-600 text-xs">Date</TableHead>
                  <TableHead className="text-slate-600 text-xs">Customer</TableHead>
                  <TableHead className="text-slate-600 text-xs">Amount</TableHead>
                  <TableHead className="text-slate-600 text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentInvoices.length === 0 && (<TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-slate-500">No sales invoices yet.</TableCell></TableRow>)}
                {data.recentInvoices.map((inv: any) => (
                  <TableRow key={inv.id} className="border-slate-100 hover:bg-slate-50 transition-colors">
                    <TableCell>
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="text-blue-600 font-mono font-medium hover:underline text-xs"
                      >
                        {inv.invoiceNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="text-slate-600 text-xs">{formatDate(inv.invoiceDate)}</TableCell>
                    <TableCell className="text-slate-800 font-medium text-xs">{inv.customer?.name || inv.customerName || 'Cash Customer'}</TableCell>
                    <TableCell className="text-emerald-700 font-bold text-xs">{formatCurrency(inv.grandTotal)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px]">
                        {inv.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Recent Purchases */}
        <Card className="surface overflow-hidden">
          <CardHeader className="border-b border-slate-100 px-6 pb-4 pt-5">
            <CardTitle className="flex items-center justify-between text-[15px] font-bold text-slate-900">
              <span>Recent Purchases</span>
              <Link
                href="/purchases"
                className="text-xs text-amber-600 hover:text-amber-700 font-semibold"
              >
                VIEW ALL →
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="border-slate-100">
                  <TableHead className="text-slate-600 text-xs">Purchase #</TableHead>
                  <TableHead className="text-slate-600 text-xs">Date</TableHead>
                  <TableHead className="text-slate-600 text-xs">Supplier</TableHead>
                  <TableHead className="text-slate-600 text-xs">Amount</TableHead>
                  <TableHead className="text-slate-600 text-xs">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentPurchases.length === 0 && (<TableRow><TableCell colSpan={5} className="py-8 text-center text-sm text-slate-500">No purchases yet.</TableCell></TableRow>)}
                {data.recentPurchases.map((pur: any) => (
                  <TableRow key={pur.id} className="border-slate-100 hover:bg-slate-50 transition-colors">
                    <TableCell>
                      <Link
                        href={`/purchases/${pur.id}`}
                        className="text-amber-600 font-mono font-medium hover:underline text-xs"
                      >
                        {pur.purchaseNumber}
                      </Link>
                    </TableCell>
                    <TableCell className="text-slate-600 text-xs">{formatDate(pur.purchaseDate)}</TableCell>
                    <TableCell className="text-slate-800 font-medium text-xs">{pur.supplier?.name || '—'}</TableCell>
                    <TableCell className="text-amber-700 font-bold text-xs">{formatCurrency(pur.grandTotal)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">
                        {pur.paymentStatus || pur.status || '—'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

