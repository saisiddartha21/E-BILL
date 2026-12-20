'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { indianStates } from '@/lib/utils';
import toast from 'react-hot-toast';
// Note: assuming basic form elements available or using standard HTML inputs for simplicity if UI lib isn't fully set up

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(true); // would normally derive from auth context

  const { register, handleSubmit, reset } = useForm();

  useEffect(() => {
    async function fetchSettings() {
      const res = await fetch('/api/settings');
      if (res.status === 403) {
        setIsAdmin(false);
      } else if (res.ok) {
        const data = await res.json();
        reset(data);
      }
      setLoading(false);
    }
    fetchSettings();
  }, [reset]);

  const onSubmit = async (data: any) => {
    const { id, createdAt, updatedAt, ...payload } = data;
    // Validate details that print on invoices
    if (payload.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(payload.gstin).trim().toUpperCase()))
      return toast.error('Enter a valid 15-character GSTIN');
    if (payload.ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(payload.ifscCode).trim().toUpperCase()))
      return toast.error('Enter a valid IFSC code (e.g. SBIN0123456)');
    if (payload.pincode && !/^[1-9][0-9]{5}$/.test(String(payload.pincode).trim()))
      return toast.error('Enter a valid 6-digit pincode');
    if (payload.mobileNumber && !/^[6-9][0-9]{9}$/.test(String(payload.mobileNumber).replace(/\s/g, '')))
      return toast.error('Enter a valid 10-digit mobile number');
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.email).trim()))
      return toast.error('Enter a valid email address');
    if (payload.gstin) payload.gstin = String(payload.gstin).trim().toUpperCase();
    if (payload.ifscCode) payload.ifscCode = String(payload.ifscCode).trim().toUpperCase();

    // Ensure numeric fields are parsed correctly
    if (payload.startingInvoiceNo !== undefined) {
      payload.startingInvoiceNo = parseInt(payload.startingInvoiceNo, 10);
    }

    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      toast.success('Settings saved successfully');
    } else {
      toast.error('Failed to save settings. Please check the details and try again.');
    }
  };

  if (!isAdmin) {
    return <div className="p-8 text-center text-red-500">Access Denied. Admin only.</div>;
  }

  if (loading) {
    return <div className="p-8 text-center">Loading settings...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div><h1 className="page-title">Company Settings</h1>
      <p className="mt-1 text-sm text-slate-500">These details appear on printed invoices. Please complete GSTIN, address, contact and bank details before client use.</p></div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Company Information</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div><label htmlFor="companyName" className="field-label">Name</label><input id="companyName" {...register('companyName')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="gstin" className="field-label">GSTIN</label><input id="gstin" {...register('gstin')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="email" className="field-label">Email</label><input id="email" {...register('email')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="mobileNumber" className="field-label">Mobile</label><input id="mobileNumber" {...register('mobileNumber')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div className="md:col-span-2"><label htmlFor="shopAddress" className="field-label">Address</label><textarea id="shopAddress" {...register('shopAddress')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="city" className="field-label">City</label><input id="city" {...register('city')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div>
              <label htmlFor="state" className="field-label">State</label>
              <select id="state" {...register('state')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15">
                {indianStates?.map(s => <option key={s.code} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div><label htmlFor="stateCode" className="field-label">State Code</label><input id="stateCode" {...register('stateCode')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="pincode" className="field-label">Pincode</label><input id="pincode" {...register('pincode')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bank Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div><label htmlFor="bankName" className="field-label">Bank Name</label><input id="bankName" {...register('bankName')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="accountHolderName" className="field-label">Account Holder</label><input id="accountHolderName" {...register('accountHolderName')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="accountNumber" className="field-label">Account Number</label><input id="accountNumber" {...register('accountNumber')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="ifscCode" className="field-label">IFSC</label><input id="ifscCode" {...register('ifscCode')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="bankBranch" className="field-label">Branch</label><input id="bankBranch" {...register('bankBranch')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Settings</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div><label htmlFor="invoicePrefix" className="field-label">Prefix</label><input id="invoicePrefix" {...register('invoicePrefix')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="startingInvoiceNo" className="field-label">Starting Number</label><input type="number" id="startingInvoiceNo" {...register('startingInvoiceNo')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div><label htmlFor="financialYearStart" className="field-label">Financial Year Start</label><input type="date" id="financialYearStart" {...register('financialYearStart')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
            <div className="flex items-center space-x-2 pt-6">
              <input type="checkbox" {...register('enableNegativeStock')} id="ens" />
              <label htmlFor="ens" className="text-sm">Enable Negative Stock</label>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Terms & Conditions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div><label htmlFor="termsAndConditions" className="field-label">Terms</label><textarea id="termsAndConditions" {...register('termsAndConditions')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15 h-32 py-2.5" /></div>
            <div><label htmlFor="authorizedSignatory" className="field-label">Authorized Signatory Name</label><input id="authorizedSignatory" {...register('authorizedSignatory')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /></div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg">Save Settings</Button>
        </div>
      </form>
    </div>
  );
}
