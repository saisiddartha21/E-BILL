"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Receipt, FilePlus2, Users, Truck, Package, Warehouse,
  ShoppingCart, RotateCcw, RotateCw, CreditCard,
  BarChart3, Settings, LogOut, Menu, X, Plus, Wallet, BookOpenCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_LOGO_DATA_URL } from "@/lib/default-logo";

type User = { id: string; name: string; role: string; username?: string; avatarUrl?: string };

const NAV: { section: string; items: { name: string; href: string; icon: any }[] }[] = [
  { section: "Overview", items: [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
  ]},
  { section: "Sales", items: [
    { name: "Invoices", href: "/invoices", icon: Receipt },
    { name: "New Invoice", href: "/invoices/new", icon: FilePlus2 },
    { name: "Customers", href: "/customers", icon: Users },
    { name: "Sales Returns", href: "/sales-returns", icon: RotateCcw },
  ]},
  { section: "Inventory", items: [
    { name: "Products", href: "/products", icon: Package },
    { name: "Stock", href: "/stock", icon: Warehouse },
    { name: "Purchases", href: "/purchases", icon: ShoppingCart },
    { name: "Purchase Returns", href: "/purchase-returns", icon: RotateCw },
    { name: "Suppliers", href: "/suppliers", icon: Truck },
  ]},
  { section: "Finance & Compliance", items: [
    { name: "Payments", href: "/payments", icon: CreditCard },
    { name: "Party Ledger", href: "/ledger", icon: BookOpenCheck },
    { name: "Expenses", href: "/expenses", icon: Wallet },
    { name: "Reports", href: "/reports", icon: BarChart3 },
  ]},
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [companyLogo, setCompanyLogo] = useState(DEFAULT_LOGO_DATA_URL);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    const fetchUser = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (cancelled) return;
        if (res.status === 401 || res.status === 403) {
          // Stale/invalid session (e.g. cookie from before the Turso DB
          // switch). Clear it server-side, then do a full-page replace.
          // A client router.push('/login') here looped: middleware saw
          // the surviving cookie and bounced straight back to '/'.
          try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
          window.location.replace("/login");
          return;
        }
        if (!res.ok) {
          // DB/server error: stay put with a stable error screen.
          // Redirecting to /login on 5xx is what made the site blink.
          setAuthError("Server / database is not responding. Please retry in a moment.");
          setIsLoading(false);
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        setUser(data.user);
        setIsLoading(false);
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to fetch user", error);
        setAuthError("Network error. Please check your connection and retry.");
        setIsLoading(false);
      }
    };
    fetchUser();
    const fetchLogo = () => {
      fetch("/api/settings", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => { if (!cancelled) setCompanyLogo(data?.logoUrl || DEFAULT_LOGO_DATA_URL); })
        .catch(() => {});
    };
    fetchLogo();
    const refreshUser = () => { fetchUser(); };
    window.addEventListener("profile-updated", refreshUser);
    window.addEventListener("company-logo-updated", fetchLogo);
    return () => {
      cancelled = true;
      window.removeEventListener("profile-updated", refreshUser);
      window.removeEventListener("company-logo-updated", fetchLogo);
    };
  }, []);

  const handleLogout = async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    window.location.replace("/login");
  };

  const sections = user?.role === "ADMIN"
    ? [...NAV, { section: "System", items: [{ name: "Settings", href: "/settings", icon: Settings }] }]
    : NAV;
  const allItems = sections.flatMap((s) => s.items);
  const matching = allItems.filter((n) => n.href === "/" ? pathname === "/" : pathname === n.href || pathname.startsWith(n.href + "/"));
  const activeHref = matching.sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const pageTitle = allItems.find((n) => n.href === activeHref)?.name || "SRI VAISHNAVI TRADERS";

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={companyLogo} alt="Company logo" className="h-14 w-14 rounded-2xl bg-white object-contain shadow-lg" />
          <div className="h-1.5 w-32 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-700" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Loading…</p>
        </div>
      </div>
    );
  }
  if (authError) {
    return (
      <div className="flex h-screen items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={companyLogo} alt="Company logo" className="mx-auto mb-4 h-14 w-14 rounded-2xl bg-white object-contain" />
          <h1 className="text-base font-bold text-slate-900">Could not load your session</h1>
          <p className="mt-2 text-sm text-slate-500">{authError}</p>
          <div className="mt-5 flex gap-2">
            <button onClick={() => window.location.reload()}
              className="flex-1 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">
              Retry
            </button>
            <button onClick={handleLogout}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Go to Login
            </button>
          </div>
        </div>
      </div>
    );
  }
  if (!user) return null;

  return (
    <div className="flex h-screen overflow-hidden text-slate-800">
      {isSidebarOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      <aside className={cn(
        "brand-gradient fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col text-white shadow-2xl transition-transform duration-300 lg:static lg:translate-x-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex items-center justify-between px-5 pb-5 pt-6">
          <div className="flex items-center gap-3">
            {companyLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={companyLogo} alt="Company logo" className="h-11 w-11 rounded-xl bg-white object-contain p-0.5 ring-1 ring-white/25" />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-base font-extrabold ring-1 ring-white/25 backdrop-blur">SV</div>
            )}
            <div>
              <span className="block text-[15px] font-extrabold leading-tight tracking-wide">SRI VAISHNAVI</span>
              <span className="block text-[10px] font-bold uppercase tracking-[0.32em] text-amber-300">Traders</span>
            </div>
          </div>
          <button aria-label="Close menu" onClick={() => setIsSidebarOpen(false)} className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden">
            <X size={20} />
          </button>
        </div>
        <div className="gold-line mx-5 h-px opacity-70" />

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {sections.map((group) => (
            <div key={group.section}>
              <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-white/45">{group.section}</p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeHref === item.href;
                  return (
                    <Link key={item.href} href={item.href} onClick={() => setIsSidebarOpen(false)}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all",
                        isActive ? "bg-white text-blue-900 shadow-lg" : "text-white/75 hover:bg-white/10 hover:text-white"
                      )}>
                      {isActive && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-amber-400" />}
                      <Icon size={18} className={isActive ? "text-blue-800" : "text-white/55 group-hover:text-amber-300"} />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="m-3 rounded-2xl bg-white/[.07] p-3 ring-1 ring-white/10">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt={user.name} className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-amber-400/70" />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-extrabold text-blue-950">
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold">{user.name}</p>
                <p className="text-[11px] font-medium uppercase tracking-wider text-white/55">{user.role}</p>
              </div>
            </div>
            <button onClick={handleLogout} title="Logout" aria-label="Logout"
              className="rounded-lg p-2 text-white/60 transition hover:bg-rose-500/20 hover:text-rose-200">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-xl lg:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setIsSidebarOpen(true)} aria-label="Open menu"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-sm lg:hidden">
              <Menu size={20} />
            </button>
            <div>
              <p className="text-[15px] font-bold leading-tight text-slate-900">{pageTitle}</p>
              <p className="hidden text-xs text-slate-500 sm:block">Sri Vaishnavi Traders · Billing & Inventory</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {companyLogo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={companyLogo} alt="Company logo" className="hidden h-9 w-9 rounded-lg border border-slate-200 bg-white object-contain p-0.5 sm:block" />
            )}
            <span className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 py-1 pl-1 pr-3 text-xs font-semibold text-emerald-700 md:inline-flex">
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatarUrl} alt={user.name} className="h-6 w-6 rounded-full object-cover" />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-extrabold text-white">{user.name.charAt(0).toUpperCase()}</span>
              )}
              {user.name} · {user.role}
            </span>
            <Link href="/invoices/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-blue-700 to-blue-800 px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,.55)] transition hover:from-blue-600 hover:to-blue-800 active:scale-[.98]">
              <Plus size={16} /> New Invoice
            </Link>
          </div>
        </header>

        <main className="page-enter flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
