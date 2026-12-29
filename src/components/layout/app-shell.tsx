"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  ClipboardList,
  Coffee,
  Tags,
  Boxes,
  Users,
  CreditCard,
  Wallet,
  BarChart3,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  Bell,
  Wifi,
  WifiOff,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { BasundiLogo } from "@/components/ui/logo";
import {
  getPendingOfflineOrders,
  removeOfflineOrder,
} from "@/lib/billing/offline-db";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, roles: ["ADMIN", "MANAGER", "CASHIER"] },
  { href: "/billing", label: "New Billing", icon: ShoppingCart, roles: ["ADMIN", "MANAGER", "CASHIER"] },
  { href: "/orders", label: "Orders", icon: ClipboardList, roles: ["ADMIN", "MANAGER", "CASHIER"] },
  { href: "/products", label: "Products", icon: Coffee, roles: ["ADMIN", "MANAGER"] },
  { href: "/categories", label: "Categories", icon: Tags, roles: ["ADMIN", "MANAGER"] },
  { href: "/inventory", label: "Inventory", icon: Boxes, roles: ["ADMIN", "MANAGER"] },
  { href: "/customers", label: "Customers", icon: Users, roles: ["ADMIN", "MANAGER", "CASHIER"] },
  { href: "/payments", label: "Payments", icon: CreditCard, roles: ["ADMIN", "MANAGER", "CASHIER"] },
  { href: "/expenses", label: "Expenses", icon: Wallet, roles: ["ADMIN", "MANAGER"] },
  { href: "/reports", label: "Reports & Analytics", icon: BarChart3, roles: ["ADMIN", "MANAGER"] },
  { href: "/staff", label: "Staff Management", icon: UserCog, roles: ["ADMIN"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [clock, setClock] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
        } else {
          router.replace("/login");
        }
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleString("en-IN", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        })
      );
    };
    updateClock();
    const id = setInterval(updateClock, 30000);
    return () => clearInterval(id);
  }, []);

  const syncOfflineQueue = async () => {
    if (typeof window === "undefined" || !navigator.onLine) return;
    const pending = await getPendingOfflineOrders();
    setPendingSyncCount(pending.length);
    if (pending.length === 0) return;

    setSyncing(true);
    let synced = 0;
    for (const item of pending) {
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...item.payload,
            idempotency_key: item.idempotency_key,
            is_offline_synced: true,
          }),
        });
        if (res.ok || res.status === 409) {
          await removeOfflineOrder(item.idempotency_key);
          synced += 1;
        }
      } catch {
        break;
      }
    }
    const remaining = await getPendingOfflineOrders();
    setPendingSyncCount(remaining.length);
    setSyncing(false);
    if (synced > 0) router.refresh();
  };

  useEffect(() => {
    setOnline(navigator.onLine);
    getPendingOfflineOrders().then((list) => setPendingSyncCount(list.length));

    const handleOnline = () => {
      setOnline(true);
      syncOfflineQueue();
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    if (q.toUpperCase().startsWith("BTC-")) {
      router.push(`/orders?q=${encodeURIComponent(q)}`);
    } else {
      router.push(`/billing?q=${encodeURIComponent(q)}`);
    }
  };

  const allowedNav = NAV_ITEMS.filter(
    (item) => !user || item.roles.includes(user.role)
  );

  return (
    <div className="flex min-h-screen bg-transparent">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "no-print fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-white/[0.08] bg-[#0B0B0B]/90 backdrop-blur-2xl transition-all duration-200 lg:flex",
          collapsed ? "w-[76px]" : "w-[252px]"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
          <Link href="/dashboard" className="min-w-0">
            <BasundiLogo compact={collapsed} />
          </Link>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 hover:border-[#FF7900]/40 hover:text-white lg:flex"
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "border border-[#FF7900]/40 bg-[#FF7900]/15 text-[#FF9A2E] shadow-[0_0_20px_rgba(255,121,0,0.12)]"
                    : "border border-transparent text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                )}
              >
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] shrink-0",
                    active ? "text-[#FF7900]" : "text-zinc-400 group-hover:text-white"
                  )}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.08] p-3">
          {!collapsed && user && (
            <div className="mb-2.5 flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.04] p-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FF7900]/20 text-xs font-bold text-[#FF9A2E]">
                {user.full_name
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {user.full_name}
                </p>
                <p className="truncate text-[10px] font-medium uppercase tracking-wider text-[#FF9A2E]">
                  {user.role}
                </p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm font-medium text-zinc-400 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative flex h-full w-[264px] flex-col border-r border-white/10 bg-[#0B0B0B]">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
              <BasundiLogo />
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                      active
                        ? "border border-[#FF7900]/40 bg-[#FF7900]/15 text-[#FF9A2E]"
                        : "text-zinc-400 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-white/10 p-3">
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 py-2.5 text-sm font-medium text-red-400"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div
        className={cn(
          "flex min-h-screen flex-1 flex-col transition-all duration-200",
          collapsed ? "lg:pl-[76px]" : "lg:pl-[252px]"
        )}
      >
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#080808]/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-300 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <form onSubmit={handleGlobalSearch} className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search menu or BTC invoice..."
                className="input-glass h-9 w-64 pl-9 pr-3 text-xs md:w-80"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="hidden text-xs font-medium text-zinc-400 md:inline">
              {clock}
            </span>

            {pendingSyncCount > 0 && (
              <button
                onClick={syncOfflineQueue}
                disabled={syncing || !online}
                className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300"
              >
                <RefreshCw className={cn("h-3 w-3", syncing && "animate-spin")} />
                {pendingSyncCount} pending
              </button>
            )}

            <div
              className={cn(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                online
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-red-500/30 bg-red-500/10 text-red-400"
              )}
            >
              {online ? (
                <>
                  <Wifi className="h-3 w-3" /> Online
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" /> Offline
                </>
              )}
            </div>

            <Link
              href="/inventory"
              className="relative rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 transition hover:border-[#FF7900]/40 hover:text-white"
              title="Alerts & Inventory"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <Link
              href="/billing"
              className="orange-glow-btn hidden items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:flex"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> New Bill
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
