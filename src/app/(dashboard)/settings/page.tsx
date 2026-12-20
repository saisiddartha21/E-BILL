'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { indianStates } from '@/lib/utils';
import { fileToResizedDataUrl } from '@/lib/image-upload';
import { DEFAULT_LOGO_DATA_URL } from '@/lib/default-logo';
import { Trash2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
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
    const { id, createdAt, updatedAt, currentInvoiceNo, logoUrl, signatureUrl, ...payload } = data;
    // Save exactly as typed — no format validation blocking the save.
    // Ensure numeric fields are parsed correctly
    const startingNo = parseInt(payload.startingInvoiceNo, 10);
    if (!Number.isNaN(startingNo) && startingNo > 0) payload.startingInvoiceNo = startingNo;
    else delete payload.startingInvoiceNo;

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await res.json().catch(() => null);
      if (res.ok) {
        if (result) reset(result);
        toast.success('Settings saved successfully');
      } else {
        toast.error(result?.error || 'Failed to save settings. Please check the details and try again.');
      }
    } catch {
      toast.error('Could not reach the server. Check your connection and try again.');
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
      <p className="mt-1 text-sm text-slate-500">These details appear on printed invoices. Please complete GSTIN, address, contact and bank details before client use.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="/settings/backup" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Backup &amp; Export</a>
        <a href="/settings/users" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Users</a>
        <a href="/settings/audit-log" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Audit Log</a>
      </div></div>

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
<div><label htmlFor="upiId" className="field-label">UPI ID (for invoice payment QR)</label><input id="upiId" placeholder="yourshop@okhdfcbank" {...register('upiId')} className="mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15" /><p className="mt-1 text-xs text-slate-500">Printed invoice + PDF lo amount tho QR vastundi. Customer scan chesi pay chestaru.</p></div>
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

      <ProfileCard />

      <CompanyLogoCard />

      <SignatureCard />

      <ChangePasswordCard />

      <ResetAllDataCard />
    </div>
  );
}

function ResetAllDataCard() {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    if (confirmText !== 'DELETE') return;
    setResetting(true);
    try {
      const res = await fetch('/api/admin/reset-all-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        toast.success(
          `All data reset. ${data?.invoicesDeleted ?? 0} invoices, ${data?.purchasesDeleted ?? 0} purchases, ${data?.productsDeleted ?? 0} products deleted. Clean start ready.`
        );
        setOpen(false);
        setConfirmText('');
      } else {
        toast.error(data?.error || 'Failed to reset data');
      }
    } catch {
      toast.error('Could not reach the server. Check your connection and try again.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <Card className="border-red-200">
      <CardHeader>
        <CardTitle className="text-red-600">Reset All Data</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-600">
          Client ki iche mundu test data motham clear cheyyadaniki. Invoices,
          purchases, payments, returns, expenses, stock and products anni
          delete avuthayi. Settings, users, suppliers, categories and
          customers untayi, invoice number malli 0001 nunchi start avuthundi.
        </p>
        <AlertDialog
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setConfirmText('');
          }}
        >
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              className="flex items-center gap-2 border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" /> Reset All Data
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset all data?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently deletes every invoice, purchase, payment,
                return, expense, stock movement and product. Company
                settings, users, suppliers, categories and customers are
                kept, and the invoice number starts again from the beginning.
                This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div>
              <label htmlFor="resetAllConfirm" className="text-sm font-medium">
                Type DELETE to confirm
              </label>
              <input
                id="resetAllConfirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                autoComplete="off"
                className={passwordInputClass}
              />
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={resetting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={confirmText !== 'DELETE' || resetting}
                onClick={(e) => {
                  e.preventDefault();
                  handleReset();
                }}
                className="bg-red-600 text-white hover:bg-red-700"
              >
                {resetting ? 'Resetting...' : 'Reset All Data'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

const passwordInputClass =
  'mt-1.5 flex h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-950 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/15';

function ChangePasswordCard() {
  const [username, setUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.username) setUsername(data.user.username);
      })
      .catch(() => {});
  }, []);

  const onChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New password and confirmation do not match');
      return;
    }
    if (newPassword === currentPassword) {
      toast.error('New password must be different from the current password');
      return;
    }

    setChanging(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const result = await res.json().catch(() => null);
      if (res.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        toast.success('Password changed successfully');
      } else {
        toast.error(result?.error || 'Could not change password. Please try again.');
      }
    } catch {
      toast.error('Could not reach the server. Check your connection and try again.');
    } finally {
      setChanging(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Change Password</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-slate-500">
          {username ? <>Logged in as <span className="font-medium text-slate-700">{username}</span>. </> : null}
          Enter your current password and choose a new one (minimum 8 characters).
        </p>
        <form onSubmit={onChangePassword} className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="currentPassword" className="field-label">Current Password</label>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className={passwordInputClass}
            />
          </div>
          <div>
            <label htmlFor="newPassword" className="field-label">New Password</label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className={passwordInputClass}
            />
          </div>
          <div>
            <label htmlFor="confirmPassword" className="field-label">Confirm New Password</label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={passwordInputClass}
            />
          </div>
          <div className="flex justify-end md:col-span-3">
            <Button type="submit" size="lg" disabled={changing}>
              {changing ? 'Changing...' : 'Change Password'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ProfileCard() {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/auth/profile', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setName(data.user.name || '');
          setUsername(data.user.username || '');
          setRole(data.user.role || '');
          setAvatarUrl(data.user.avatarUrl || '');
        }
      })
      .catch(() => {});
  }, []);

  const onPickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setAvatarUrl(await fileToResizedDataUrl(file, 512));
    } catch (err: any) {
      toast.error(err?.message || 'Could not read that image');
    }
  };

  const onSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), avatarUrl }),
      });
      const result = await res.json().catch(() => null);
      if (res.ok) {
        if (result?.user) {
          setName(result.user.name);
          setAvatarUrl(result.user.avatarUrl || '');
        }
        window.dispatchEvent(new Event('profile-updated'));
        toast.success('Profile saved');
      } else {
        toast.error(result?.error || 'Could not save profile. Please try again.');
      }
    } catch {
      toast.error('Could not reach the server. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>My Profile</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSaveProfile} className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex flex-col items-center gap-2">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="Profile picture" className="h-24 w-24 rounded-full object-cover ring-4 ring-blue-100" />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-blue-700 to-blue-900 text-3xl font-extrabold text-white ring-4 ring-blue-100">
                {(name || username || '?').charAt(0).toUpperCase()}
              </div>
            )}
            <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
              Upload Photo
              <input type="file" accept="image/*" className="hidden" onChange={onPickPhoto} />
            </label>
            {avatarUrl && (
              <button type="button" onClick={() => setAvatarUrl('')} className="text-xs font-medium text-red-600 hover:underline">
                Remove photo
              </button>
            )}
          </div>
          <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="profileName" className="field-label">Display Name</label>
              <input
                id="profileName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
                className={passwordInputClass}
              />
            </div>
            <div>
              <label htmlFor="profileUsername" className="field-label">Username</label>
              <input id="profileUsername" value={username} disabled className={`${passwordInputClass} bg-slate-50 text-slate-500`} />
            </div>
            <div>
              <label htmlFor="profileRole" className="field-label">Role</label>
              <input id="profileRole" value={role} disabled className={`${passwordInputClass} bg-slate-50 text-slate-500`} />
            </div>
            <div className="flex items-end justify-end">
              <Button type="submit" size="lg" disabled={saving}>
                {saving ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function CompanyLogoCard() {
  const [logoUrl, setLogoUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.logoUrl) setLogoUrl(data.logoUrl);
      })
      .catch(() => {});
  }, []);

  const onPickLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setLogoUrl(await fileToResizedDataUrl(file, 512));
    } catch (err: any) {
      toast.error(err?.message || 'Could not read that image');
    }
  };

  const onSaveLogo = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ logoUrl }),
      });
      const result = await res.json().catch(() => null);
      if (res.ok) {
        window.dispatchEvent(new Event('company-logo-updated'));
        toast.success(logoUrl ? 'Company logo saved' : 'Company logo removed');
      } else {
        toast.error(result?.error || 'Could not save logo. Please try again.');
      }
    } catch {
      toast.error('Could not reach the server. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company Logo</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-slate-500">
          Shown in the site header/sidebar and on printed invoices and invoice PDFs.
          A square PNG with transparent background looks best.
        </p>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="Company logo" className="h-24 w-24 rounded-2xl border border-slate-200 bg-white object-contain p-2 shadow-sm" />
          ) : (
            <img src={DEFAULT_LOGO_DATA_URL} alt="Default company logo" className="h-24 w-24 rounded-2xl border border-slate-200 bg-white object-contain p-2 shadow-sm" />
          )}
          <div className="flex flex-col items-start gap-2">
            <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
              Upload Logo
              <input type="file" accept="image/*" className="hidden" onChange={onPickLogo} />
            </label>
            {logoUrl && (
              <button type="button" onClick={() => setLogoUrl('')} className="text-xs font-medium text-red-600 hover:underline">
                Remove logo
              </button>
            )}
            <Button type="button" size="lg" disabled={saving} onClick={onSaveLogo}>
              {saving ? 'Saving...' : 'Save Logo'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SignatureCard() {
  const [signatureUrl, setSignatureUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.signatureUrl) setSignatureUrl(data.signatureUrl);
      })
      .catch(() => {});
  }, []);

  const onPickSignature = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setSignatureUrl(await fileToResizedDataUrl(file, 512));
    } catch (err: any) {
      toast.error(err?.message || 'Could not read that image');
    }
  };

  const onSaveSignature = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ signatureUrl }),
      });
      const result = await res.json().catch(() => null);
      if (res.ok) {
        toast.success(signatureUrl ? 'Signature saved' : 'Signature removed');
      } else {
        toast.error(result?.error || 'Could not save signature. Please try again.');
      }
    } catch {
      toast.error('Could not reach the server. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Authorised Signature</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-slate-500">
          Shown above &quot;Authorised Signatory&quot; on printed invoices and invoice PDFs.
          White paper meeda signature photo teesi upload cheyyi — PNG/JPG, neat ga crop cheyyi.
        </p>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          {signatureUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={signatureUrl} alt="Authorised signature" className="h-24 w-48 rounded-2xl border border-slate-200 bg-white object-contain p-2 shadow-sm" />
          ) : (
            <div className="flex h-24 w-48 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
              No signature uploaded
            </div>
          )}
          <div className="flex flex-col items-start gap-2">
            <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
              Upload Signature
              <input type="file" accept="image/*" className="hidden" onChange={onPickSignature} />
            </label>
            {signatureUrl && (
              <button type="button" onClick={() => setSignatureUrl('')} className="text-xs font-medium text-red-600 hover:underline">
                Remove signature
              </button>
            )}
            <Button type="button" size="lg" disabled={saving} onClick={onSaveSignature}>
              {saving ? 'Saving...' : 'Save Signature'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
