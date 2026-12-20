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
      <div><h1 className="text-2xl font-bold tracking-tight text-slate-900">Company Settings</h1>
      <p className="mt-1 text-sm text-slate-500">These details appear on printed invoices. Please complete GSTIN, address, contact and bank details before client use.</p></div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Company Information</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div><label htmlFor="companyName" className="block text-sm font-medium text-slate-700">Name</label><input id="companyName" {...register('companyName')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="gstin" className="block text-sm font-medium text-slate-700">GSTIN</label><input id="gstin" {...register('gstin')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="email" className="block text-sm font-medium text-slate-700">Email</label><input id="email" {...register('email')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="mobileNumber" className="block text-sm font-medium text-slate-700">Mobile</label><input id="mobileNumber" {...register('mobileNumber')} className="w-full border rounded p-2" /></div>
            <div className="md:col-span-2"><label htmlFor="shopAddress" className="block text-sm font-medium text-slate-700">Address</label><textarea id="shopAddress" {...register('shopAddress')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="city" className="block text-sm font-medium text-slate-700">City</label><input id="city" {...register('city')} className="w-full border rounded p-2" /></div>
            <div>
              <label htmlFor="state" className="block text-sm font-medium text-slate-700">State</label>
              <select id="state" {...register('state')} className="w-full border rounded p-2">
                {indianStates?.map(s => <option key={s.code} value={s.name}>{s.name}</option>)}
              </select>
            </div>
            <div><label htmlFor="stateCode" className="block text-sm font-medium text-slate-700">State Code</label><input id="stateCode" {...register('stateCode')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="pincode" className="block text-sm font-medium text-slate-700">Pincode</label><input id="pincode" {...register('pincode')} className="w-full border rounded p-2" /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bank Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div><label htmlFor="bankName" className="block text-sm font-medium text-slate-700">Bank Name</label><input id="bankName" {...register('bankName')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="accountHolderName" className="block text-sm font-medium text-slate-700">Account Holder</label><input id="accountHolderName" {...register('accountHolderName')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="accountNumber" className="block text-sm font-medium text-slate-700">Account Number</label><input id="accountNumber" {...register('accountNumber')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="ifscCode" className="block text-sm font-medium text-slate-700">IFSC</label><input id="ifscCode" {...register('ifscCode')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="bankBranch" className="block text-sm font-medium text-slate-700">Branch</label><input id="bankBranch" {...register('bankBranch')} className="w-full border rounded p-2" /></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Settings</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div><label htmlFor="invoicePrefix" className="block text-sm font-medium text-slate-700">Prefix</label><input id="invoicePrefix" {...register('invoicePrefix')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="startingInvoiceNo" className="block text-sm font-medium text-slate-700">Starting Number</label><input type="number" id="startingInvoiceNo" {...register('startingInvoiceNo')} className="w-full border rounded p-2" /></div>
            <div><label htmlFor="financialYearStart" className="block text-sm font-medium text-slate-700">Financial Year Start</label><input type="date" id="financialYearStart" {...register('financialYearStart')} className="w-full border rounded p-2" /></div>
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
            <div><label htmlFor="termsAndConditions" className="block text-sm font-medium text-slate-700">Terms</label><textarea id="termsAndConditions" {...register('termsAndConditions')} className="w-full border rounded p-2 h-32" /></div>
            <div><label htmlFor="authorizedSignatory" className="block text-sm font-medium text-slate-700">Authorized Signatory Name</label><input id="authorizedSignatory" {...register('authorizedSignatory')} className="w-full border rounded p-2" /></div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit">Save Settings</Button>
        </div>
      </form>
    </div>
  );
}
