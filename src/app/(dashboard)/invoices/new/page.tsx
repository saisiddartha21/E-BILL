'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Search, Loader2, Sparkles, Barcode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import toast from 'react-hot-toast';
import { amountToWords } from '@/lib/amount-to-words';
import { formatCurrency } from '@/lib/utils';
import { DEFAULT_PARTY_NAMES, normalizePartyName } from '@/lib/default-parties';

export default function NewInvoicePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Header Details
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [placeOfSupply, setPlaceOfSupply] = useState('36-Telangana');

  // Customer / Billed To Details
  const [customerType, setCustomerType] = useState('CASH');
  const [customer, setCustomer] = useState({
    id: null as string | null,
    name: 'Cash Customer',
    mobile: '',
    address: '',
    gstin: '',
    state: 'Telangana',
    stateCode: '36'
  });

  // Items
  const [items, setItems] = useState<any[]>([
    {
      productId: null,
      productName: '',
      hsnCode: '',
      unit: 'NOS',
      quantity: 1,
      rate: 0,
      gstRate: 18,
      discountPercent: 0
    }
  ]);

  const [customerOptions, setCustomerOptions] = useState<any[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [paidAmount, setPaidAmount] = useState(0);
  const [paidEdited, setPaidEdited] = useState(false);

  useEffect(() => {
    fetch('/api/customers?limit=100').then(r => r.json())
      .then(data => setCustomerOptions(data.customers || data.data || []))
      .catch(() => {});
  }, []);

  // Auto-generate invoice number on mount
  useEffect(() => {
    async function fetchNextNumber() {
      try {
        const res = await fetch('/api/settings');
        if (res.ok) {
          const settings = await res.json();
          const now = new Date();
          const currentMonth = now.getMonth() + 1;
          const currentYear = now.getFullYear();
          const fy = currentMonth >= 4
            ? `${currentYear.toString().slice(-2)}-${(currentYear + 1).toString().slice(-2)}`
            : `${(currentYear - 1).toString().slice(-2)}-${currentYear.toString().slice(-2)}`;
          const padded = ((settings.currentInvoiceNo || 0) + 1).toString().padStart(4, '0');
          setInvoiceNumber(`${settings.invoicePrefix || 'SVE'}/${fy}/${padded}`);
        }
      } catch (e) {
        setInvoiceNumber('');
      }
    }
    fetchNextNumber();
  }, []);

  // Totals Calculation
  const totals = useMemo(() => {
    let subtotal = 0;
    let totalTaxable = 0;
    let totalTax = 0;

    const calcItems = items.map(item => {
      const qty = Number(item.quantity) || 0;
      const rate = Number(item.rate) || 0;
      const gstRate = Number(item.gstRate) || 0;
      const disc = Number(item.discountPercent) || 0;

      const lineTotal = qty * rate;
      const lineDisc = (lineTotal * disc) / 100;
      const taxable = lineTotal - lineDisc;
      const tax = (taxable * gstRate) / 100;
      const totalAmount = taxable + tax;

      subtotal += lineTotal;
      totalTaxable += taxable;
      totalTax += tax;

      return { ...item, taxable, tax, totalAmount };
    });

    const preRoundTotal = totalTaxable + totalTax;
    const grandTotal = Math.round(preRoundTotal);
    const roundOff = grandTotal - preRoundTotal;

    return { subtotal, totalTaxable, totalTax, roundOff, grandTotal, calcItems };
  }, [items]);

  useEffect(() => {
    if (paymentMode === 'CREDIT') {
      setPaidAmount(0);
    } else if (!paidEdited) {
      setPaidAmount(totals.grandTotal);
    }
  }, [totals.grandTotal, paymentMode, paidEdited]);

  const handleProductSearch = async (query: string) => {
    setProductSearch(query);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await fetch(`/api/products?search=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.products || []);
      }
    } catch (e) {}
  };

  const addItemFromCatalog = (product: any) => {
    setItems([...items, {
      productId: product.id,
      productName: product.name,
      hsnCode: product.hsnCode || '3917',
      unit: product.unit || 'NOS',
      quantity: 1,
      rate: product.sellingPrice,
      gstRate: product.gstRate ?? 18,
      discountPercent: 0
    }]);
    setProductSearch('');
    setSearchResults([]);
  };

  // Barcode billing: USB/Bluetooth scanners type the code + Enter.
  const handleBarcodeScan = async () => {
    const code = barcodeInput.trim();
    if (!code) return;
    setBarcodeInput('');
    try {
      const res = await fetch(`/api/products?barcode=${encodeURIComponent(code)}`, { cache: 'no-store' });
      const data = await res.json();
      const product = data.product;
      if (!product) {
        toast.error(`No product found for barcode ${code}`);
        return;
      }
      setItems((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: (Number(next[idx].quantity) || 0) + 1 };
          return next;
        }
        // Replace the initial blank row instead of leaving an empty line.
        const blankIdx = prev.findIndex((i) => !i.productId && !String(i.productName || '').trim());
        const row = {
          productId: product.id, productName: product.name,
          hsnCode: product.hsnCode || '3917', unit: product.unit || 'NOS',
          quantity: 1, rate: product.sellingPrice,
          gstRate: product.gstRate ?? 18, discountPercent: 0,
        };
        if (blankIdx >= 0) {
          const next = [...prev];
          next[blankIdx] = row;
          return next;
        }
        return [...prev, row];
      });
      toast.success(`Added ${product.name}`);
    } catch {
      toast.error('Barcode lookup failed');
    }
  };

  const addBlankItem = () => {
    setItems([...items, {
      productId: null,
      productName: '',
      hsnCode: '',
      unit: 'NOS',
      quantity: 1,
      rate: 0,
      gstRate: 18,
      discountPercent: 0
    }]);
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (items.length === 0) return toast.error('Please add at least one item');
    if (!customer.name.trim()) return toast.error('Customer name is required');
    if (customer.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(customer.gstin.trim().toUpperCase()))
      return toast.error('Enter a valid 15-character GSTIN or leave it blank');
    if (customer.mobile && !/^[6-9]\d{9}$/.test(customer.mobile.replace(/\s/g, '')))
      return toast.error('Enter a valid 10-digit mobile number or leave it blank');
    if (Number(paidAmount) < 0 || Number(paidAmount) > totals.grandTotal)
      return toast.error('Paid amount cannot exceed the grand total');
    const invalidItem = items.findIndex((item) => !String(item.productName || '').trim() || Number(item.quantity) <= 0 || Number(item.rate) <= 0);
    if (invalidItem >= 0) return toast.error(`Item ${invalidItem + 1}: enter description, quantity and rate`);
    setLoading(true);

    const payload = {
      invoiceDate,
      placeOfSupply,
      customerId: customer.id,
      customerName: customer.name,
      customerMobile: customer.mobile,
      customerAddress: customer.address,
      customerGstin: customer.gstin,
      customerState: customer.state,
      customerStateCode: customer.stateCode,
      items: totals.calcItems.map(i => ({
        productId: i.productId,
        productName: i.productName,
        hsnCode: i.hsnCode,
        quantity: Number(i.quantity),
        rate: Number(i.rate),
        unit: i.unit,
        gstRate: Number(i.gstRate),
        discountPercent: Number(i.discountPercent),
        discountAmount: (Number(i.quantity) * Number(i.rate) * Number(i.discountPercent)) / 100,
      })),
      paymentMode,
      paidAmount: Number(paidAmount)
    };

    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save invoice');
      }

      const savedInvoice = await res.json();
      toast.success('Invoice created successfully!');
      router.push(`/invoices/${savedInvoice.id}`);
    } catch (error: any) {
      toast.error(error.message);
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 text-slate-900 shadow-sm">
        <div>
          <h1 className="page-title">Create Tax Invoice</h1>
          <p className="text-xs text-slate-500">Enter customer and item details — invoice number is generated automatically on save.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="border-slate-300 text-slate-700 hover:bg-slate-50" onClick={() => router.back()}>Cancel</Button>
          <Button onClick={handleSave} disabled={loading || items.length === 0} className="bg-gradient-to-b from-blue-700 to-blue-800 text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,.55)] hover:from-blue-600 hover:to-blue-800 font-semibold shadow-sm">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Save & Generate Invoice'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Entry Area */}
        <div className="lg:col-span-8 space-y-6">
          {/* Header Controls (Invoice No, Date, Place of Supply) */}
          <Card className="bg-white border-slate-200 text-slate-900 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-base font-bold text-blue-700 flex items-center gap-2">
                <Sparkles size={16} /> 1. Invoice Header Details
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-600 font-semibold">Invoice Number</Label>
                <Input value={invoiceNumber} readOnly aria-readonly="true" placeholder="Generated on save" className="bg-slate-100 border-slate-300 text-slate-900 font-mono font-bold" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-600 font-semibold">Invoice Date</Label>
                <Input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} className="bg-white border-slate-300 text-slate-900 font-medium" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-600 font-semibold">Place of Supply</Label>
                <Input value={placeOfSupply} onChange={e => setPlaceOfSupply(e.target.value)} placeholder="36-Telangana" className="bg-white border-slate-300 text-slate-900 font-medium" />
              </div>
            </CardContent>
          </Card>

          {/* Billed To Customer Details */}
          <Card className="bg-white border-slate-200 text-slate-900 shadow-sm">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-base font-bold text-blue-700">
                2. Billed To Customer Details
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="flex gap-4 items-center">
                <Select value={customerType} onValueChange={(val) => { setCustomerType(val); if(val==='CASH') setCustomer({ ...customer, id: null, name: 'Cash Customer', gstin: '', mobile: '', address: '' }); }}>
                  <SelectTrigger className="w-[180px] bg-white border-slate-300 text-slate-900"><SelectValue placeholder="Customer Type" /></SelectTrigger>
                  <SelectContent className="bg-white border-slate-300 text-slate-900">
                    <SelectItem value="CASH">Walk-in / Cash Customer</SelectItem>
                    <SelectItem value="CUSTOM">Custom Billed To</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-slate-600 font-semibold">Select Customer</Label>
                <Select value={(customer.id || (DEFAULT_PARTY_NAMES as readonly string[]).includes(customer.name)) ? customer.name : '__custom__'}
                  onValueChange={(val) => {
                    if (val === '__new__') { setCustomerType('CUSTOM'); setCustomer({ ...customer, id: null, name: '', gstin: '', mobile: '', address: '' }); return; }
                    const existing = customerOptions.find((c: any) => normalizePartyName(c.name) === normalizePartyName(val));
                    setCustomerType('CUSTOM');
                    setCustomer({ ...customer, id: existing?.id || null, name: val,
                      gstin: existing?.gstin || '', mobile: existing?.mobile || '',
                      address: existing?.billingAddress || '',
                      state: existing?.state || customer.state,
                      stateCode: existing?.stateCode || customer.stateCode });
                  }}>
                  <SelectTrigger className="bg-white border-slate-300 text-slate-900"><SelectValue placeholder="Select Customer" /></SelectTrigger>
                  <SelectContent className="bg-white border-slate-300 text-slate-900">
                    {DEFAULT_PARTY_NAMES.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}
                    {customerOptions.filter((c: any) => !(DEFAULT_PARTY_NAMES as readonly string[]).some((n) => normalizePartyName(n) === normalizePartyName(c.name)))
                      .map((c: any) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                    <SelectItem value="__custom__">Cash / Custom Customer</SelectItem>
                    <SelectItem value="__new__">+ Add New Customer</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500">New customer? Choose “+ Add New Customer” and type the name below.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-600 font-semibold">Customer Name</Label>
                  <Input value={customer.name} onChange={e => setCustomer({...customer, name: e.target.value})} placeholder="Cash Customer" className="bg-white border-slate-300 text-slate-900 font-medium" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-600 font-semibold">GSTIN</Label>
                  <Input value={customer.gstin} onChange={e => setCustomer({...customer, gstin: e.target.value.toUpperCase().slice(0, 15)})} placeholder="Optional — e.g. 36AAAAA0000A1Z5" className="bg-white border-slate-300 text-slate-900 font-mono" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-600 font-semibold">Phone</Label>
                  <Input value={customer.mobile} inputMode="numeric" maxLength={10} onChange={e => setCustomer({...customer, mobile: e.target.value.replace(/[^0-9]/g, '')})} placeholder="10-digit mobile (optional)" className="bg-white border-slate-300 text-slate-900" />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs text-slate-600 font-semibold">Address</Label>
                  <Input value={customer.address} onChange={e => setCustomer({...customer, address: e.target.value})} placeholder="Customer address (optional)" className="bg-white border-slate-300 text-slate-900" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-600 font-semibold">State (for GST)</Label>
                  <Select value={customer.stateCode} onValueChange={(val) => {
                    const states: Record<string, string> = { '36': 'Telangana', '37': 'Andhra Pradesh', '29': 'Karnataka', '27': 'Maharashtra', '33': 'Tamil Nadu' };
                    setCustomer({ ...customer, stateCode: val, state: states[val] || customer.state });
                    setPlaceOfSupply(`${val}-${states[val] || ''}`);
                  }}>
                    <SelectTrigger className="bg-white border-slate-300 text-slate-900"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-white border-slate-300 text-slate-900">
                      <SelectItem value="36">36 — Telangana</SelectItem>
                      <SelectItem value="37">37 — Andhra Pradesh</SelectItem>
                      <SelectItem value="29">29 — Karnataka</SelectItem>
                      <SelectItem value="27">27 — Maharashtra</SelectItem>
                      <SelectItem value="33">33 — Tamil Nadu</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="text-xs text-slate-500">{customer.stateCode === '36' ? 'Intra-state sale — CGST + SGST will apply.' : 'Inter-state sale — IGST will apply.'}</p>
            </CardContent>
          </Card>

          {/* Barcode Billing */}
          <div className="relative">
            <Barcode className="absolute left-3 top-3 h-5 w-5 text-blue-700" />
            <Input
              placeholder="Scan barcode here (or type barcode / SKU and press Enter)..."
              className="pl-10 bg-blue-50 border-blue-300 text-slate-900 placeholder:text-slate-500 rounded-xl font-medium"
              value={barcodeInput}
              autoComplete="off"
              onChange={(e) => setBarcodeInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleBarcodeScan(); } }}
            />
          </div>

          {/* Product Search & Custom Item Adder */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 h-5 w-5 text-slate-500" />
              <Input
                placeholder="Search catalog products..."
                className="pl-10 bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 rounded-xl"
                value={productSearch}
                onChange={(e) => handleProductSearch(e.target.value)}
              />
              {searchResults.length > 0 && (
                <div className="absolute top-12 left-0 w-full bg-white border border-slate-200 shadow-xl z-30 max-h-[250px] overflow-y-auto rounded-xl">
                  {searchResults.map((p) => (
                    <div key={p.id} className="p-3 border-b border-slate-100 hover:bg-slate-50 cursor-pointer flex justify-between items-center text-slate-900" onClick={() => addItemFromCatalog(p)}>
                      <div>
                        <div className="font-semibold text-sm">{p.name}</div>
                        <div className="text-xs text-slate-500">HSN: {p.hsnCode}{p.barcode ? ` · Barcode: ${p.barcode}` : ''} · Stock: {p.currentStock} {p.unit}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-blue-700">₹{p.sellingPrice}</div>
                        <div className="text-xs text-blue-700">GST: {p.gstRate}%</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button onClick={addBlankItem} variant="outline" className="border-blue-300 text-blue-700 hover:bg-blue-50 rounded-xl">
              <Plus className="mr-2 h-4 w-4" /> Add Blank Row
            </Button>
          </div>

          {/* Itemized Table */}
          <Card className="bg-white border-slate-200 text-slate-900 shadow-sm overflow-hidden">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-base font-bold text-blue-700">
                3. Itemized Tax Invoice Table
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table className="min-w-[1020px]">
                <TableHeader className="bg-slate-50">
                  <TableRow className="border-slate-100 text-slate-500">
                    <TableHead className="w-12 text-slate-600">#</TableHead>
                    <TableHead className="min-w-[220px] text-slate-600">Description of Goods</TableHead>
                    <TableHead className="w-[110px] text-slate-600">HSN/SAC</TableHead>
                    <TableHead className="w-[130px] text-center text-slate-600">Qty</TableHead>
                    <TableHead className="w-[170px] text-right text-slate-600">Rate (₹)</TableHead>
                    <TableHead className="w-[100px] text-center text-slate-600">Unit</TableHead>
                    <TableHead className="w-[110px] text-center text-slate-600">Disc. %</TableHead>
                    <TableHead className="w-[110px] text-center text-slate-600">GST %</TableHead>
                    <TableHead className="w-[120px] text-right text-slate-600 font-bold">Total</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {totals.calcItems.length === 0 && (
                    <TableRow><TableCell colSpan={10} className="py-10 text-center text-slate-500">No items yet. Search a product above or add a blank row.</TableCell></TableRow>
                  )}
                  {totals.calcItems.map((item, idx) => (
                    <TableRow key={idx} className="border-slate-100">
                      <TableCell className="font-mono text-slate-500">{idx + 1}</TableCell>
                      <TableCell>
                        <Input
                          value={item.productName} placeholder="Search above or type item description" aria-label={`Item ${idx + 1} description`}
                          onChange={(e) => updateItem(idx, 'productName', e.target.value)}
                          className="h-11 min-w-[72px] px-2 bg-white border-slate-300 text-base text-slate-950 font-medium"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={item.hsnCode} placeholder="HSN" aria-label={`Item ${idx + 1} HSN code`}
                          onChange={(e) => updateItem(idx, 'hsnCode', e.target.value)}
                          className="h-11 min-w-[72px] px-2 bg-white border-slate-300 text-base text-slate-950 font-mono"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number" inputMode="decimal"
                          min="1"
                          value={item.quantity} aria-label={`Item ${idx + 1} quantity`}
                          onChange={(e) => updateItem(idx, 'quantity', Number(e.target.value))}
                          className="h-11 min-w-[72px] px-2 bg-white border-slate-300 text-base text-slate-950 text-center font-bold"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number" inputMode="decimal"
                          step="0.01"
                          value={item.rate} aria-label={`Item ${idx + 1} rate in rupees`}
                          onChange={(e) => updateItem(idx, 'rate', Number(e.target.value))}
                          className="h-11 min-w-[72px] px-2 bg-white border-slate-300 text-base text-slate-950 text-right font-mono"
                        />
                      </TableCell>
                      <TableCell>
                        <Input value={item.unit} aria-label={`Item ${idx + 1} unit`} onChange={(e) => updateItem(idx, 'unit', e.target.value.toUpperCase().slice(0, 8))} className="h-11 min-w-[72px] px-2 bg-white border-slate-300 text-center text-base text-slate-950" />
                      </TableCell>
                      <TableCell>
                        <Input type="number" min="0" max="100" step="0.01" value={item.discountPercent} aria-label={`Item ${idx + 1} discount percent`} onChange={(e) => updateItem(idx, 'discountPercent', Math.min(100, Math.max(0, Number(e.target.value))))} className="h-11 min-w-[72px] px-2 bg-white border-slate-300 text-center text-base text-slate-950" />
                      </TableCell>
                      <TableCell>
                        <Select
                          value={String(item.gstRate)}
                          onValueChange={(val) => updateItem(idx, 'gstRate', Number(val))}
                        >
                          <SelectTrigger className="h-11 min-w-[72px] px-2 bg-white border-slate-300 text-base text-slate-950 font-mono"><SelectValue /></SelectTrigger>
                          <SelectContent className="bg-white border-slate-300 text-slate-900">
                            <SelectItem value="0">0%</SelectItem>
                            <SelectItem value="5">5%</SelectItem>
                            <SelectItem value="12">12%</SelectItem>
                            <SelectItem value="18">18%</SelectItem>
                            <SelectItem value="28">28%</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right font-bold text-blue-700 font-mono text-base">
                        {formatCurrency(item.totalAmount)}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" aria-label={`Remove item ${idx + 1}`} onClick={() => removeItem(idx)} className="text-rose-400 hover:bg-rose-500/10 h-8 w-8">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4 space-y-6">
          <Card className="bg-white border-slate-200 text-slate-900 shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-blue-700">
                Invoice Total Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <div className="flex justify-between text-sm text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono">{formatCurrency(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm text-slate-600">
                <span>Discount</span>
                <span className="font-mono">− {formatCurrency(totals.subtotal - totals.totalTaxable)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-slate-800">
                <span>Taxable Amount</span>
                <span className="font-mono">{formatCurrency(totals.totalTaxable)}</span>
              </div>
              {customer.stateCode === '36' ? (<>
                <div className="flex justify-between text-sm text-slate-600"><span>CGST</span><span className="font-mono">{formatCurrency(totals.totalTax / 2)}</span></div>
                <div className="flex justify-between text-sm text-slate-600"><span>SGST</span><span className="font-mono">{formatCurrency(totals.totalTax / 2)}</span></div>
              </>) : (
                <div className="flex justify-between text-sm text-slate-600"><span>IGST</span><span className="font-mono">{formatCurrency(totals.totalTax)}</span></div>
              )}
              <div className="flex justify-between text-xs text-slate-500">
                <span>Round Off</span>
                <span className="font-mono">{totals.roundOff > 0 ? '+' : ''}{totals.roundOff.toFixed(2)}</span>
              </div>

              <div className="border-t border-slate-200 pt-4 flex justify-between items-center">
                <span className="text-lg font-bold text-slate-900">Grand Total</span>
                <span className="text-3xl font-bold text-blue-700 font-mono">
                  {formatCurrency(totals.grandTotal)}
                </span>
              </div>

              <div className="bg-blue-50 p-3 rounded-xl border border-blue-100 text-xs space-y-1">
                <span className="text-slate-500 font-semibold block uppercase tracking-wider">Amount in Words</span>
                <span className="text-blue-800 font-medium italic block">
                  {amountToWords(totals.grandTotal)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Payment Status */}
          <Card className="bg-white border-slate-200 text-slate-900 shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="text-base font-bold text-slate-900">
                Payment Method
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                {['CASH', 'UPI', 'CARD', 'CREDIT'].map(mode => (
                  <Button
                    key={mode}
                    type="button"
                    variant={paymentMode === mode ? 'default' : 'outline'}
                    className={paymentMode === mode ? 'bg-gradient-to-b from-blue-700 to-blue-800 text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,.55)] hover:from-blue-600 hover:to-blue-800 font-semibold' : 'border-slate-300 text-slate-600'}
                    onClick={() => setPaymentMode(mode)}
                  >
                    {mode}
                  </Button>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-600 font-semibold">Paid Amount (₹)</Label>
                <Input type="number" inputMode="decimal" min="0" step="0.01" value={paidAmount} disabled={paymentMode === 'CREDIT'}
                  onChange={(e) => { setPaidEdited(true); setPaidAmount(Number(e.target.value)); }} className="bg-white border-slate-300 text-slate-900 font-mono" />
              </div>
              <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm ring-1 ring-slate-200">
                <span className="font-semibold text-slate-600">Balance Due</span>
                <span className={`font-mono font-bold ${totals.grandTotal - Number(paidAmount || 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {formatCurrency(Math.max(0, totals.grandTotal - Number(paidAmount || 0)))}
                </span>
              </div>
            </CardContent>
          </Card>

          <Button
            size="lg"
            className="w-full h-14 bg-gradient-to-b from-blue-700 to-blue-800 text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,.55)] hover:from-blue-600 hover:to-blue-800 font-semibold text-base rounded-xl shadow-sm transition-colors"
            onClick={handleSave}
            disabled={loading || items.length === 0}
          >
            {loading ? <Loader2 className="animate-spin" /> : 'SAVE & PRINT INVOICE'}
          </Button>
        </div>
      </div>
    </div>
  );
}
