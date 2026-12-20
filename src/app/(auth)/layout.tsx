import { ReactNode } from 'react';
import { Receipt, BarChart3, PackageCheck, ShieldCheck } from 'lucide-react';
import { DEFAULT_LOGO_DATA_URL } from '@/lib/default-logo';

const FEATURES = [
  { icon: Receipt, title: 'GST Tax Invoices', text: 'Create, print and download professional invoices in seconds.' },
  { icon: PackageCheck, title: 'Stock & Purchases', text: 'Live inventory, low-stock alerts and supplier purchases.' },
  { icon: BarChart3, title: 'Reports & GST', text: 'Sales, profit and GST summaries ready for filing.' },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="brand-gradient relative hidden overflow-hidden text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="relative flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={DEFAULT_LOGO_DATA_URL} alt="Sri Vaishnavi Traders logo" className="h-12 w-12 rounded-2xl bg-white object-contain ring-1 ring-white/25" />
          <div>
            <p className="text-base font-extrabold tracking-wide">SRI VAISHNAVI</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-amber-300">Traders</p>
          </div>
        </div>
        <div className="relative max-w-lg">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">Billing, stock and GST —<br />all in one place.</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">Plumbing &amp; sanitary business management, built for fast counter billing and clean accounts.</p>
          <div className="mt-10 space-y-5">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <f.icon size={20} className="text-amber-300" />
                </div>
                <div>
                  <p className="font-bold">{f.title}</p>
                  <p className="mt-0.5 text-sm text-white/65">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="relative flex items-center gap-2 text-xs font-medium text-white/55">
          <ShieldCheck size={15} className="text-emerald-300" /> Secure operator sign-in
        </p>
      </aside>
      <main className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[420px]">{children}</div>
      </main>
    </div>
  );
}
