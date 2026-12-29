"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ShoppingBag,
  TrendingUp,
  Coffee,
  AlertTriangle,
  Wallet,
  Banknote,
  Smartphone,
  ArrowUpRight,
  ShoppingCart,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui/primitives";
import { formatCurrency, formatDateTime } from "@/lib/utils";

const PIE_COLORS = ["#FF7900", "#FF9A2E", "#22C55E", "#71717A"];

interface DashboardData {
  stats: {
    todaySales: number;
    todayOrders: number;
    avgOrderValue: number;
    totalProducts: number;
    lowStockCount: number;
    totalExpenses: number;
    todayExpenses: number;
    estimatedGrossProfit: number;
    estimatedNetProfit: number;
    cashCollections: number;
    upiCollections: number;
    pendingOrdersCount: number;
    failedPaymentsCount: number;
  };
  salesChart: { label: string; sales: number; orders: number }[];
  bestSellers: { name: string; qty: number; revenue: number }[];
  paymentDistribution: { name: string; value: number }[];
  recentOrders: {
    id: string;
    invoice_number: string;
    customer_name: string | null;
    grand_total: number;
    payment_method: string;
    status: string;
    created_at: string;
  }[];
  alerts: { type: string; title: string; message: string }[];
}

export default function DashboardPage() {
  const [range, setRange] = useState<"daily" | "weekly" | "monthly" | "yearly">("weekly");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/dashboard?range=${range}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d);
      })
      .finally(() => setLoading(false));
  }, [range]);

  if (loading && !data) {
    return <LoadingState label="Loading live business analytics..." />;
  }

  if (!data) {
    return (
      <div className="glass-panel p-8 text-center text-sm text-red-400">
        Unable to load dashboard metrics. Please refresh the page.
      </div>
    );
  }

  const { stats } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Overview"
        subtitle="Real-time sales, collections, profit & operational alerts from your database."
        actions={
          <Link
            href="/billing"
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <ShoppingCart className="h-4 w-4" /> Open POS Billing
          </Link>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Today's Total Sales"
          value={formatCurrency(stats.todaySales)}
          sublabel={`${stats.todayOrders} orders billed today`}
          icon={<IndianRupee className="h-5 w-5" />}
          highlight
        />
        <StatCard
          label="Average Order Value"
          value={formatCurrency(stats.avgOrderValue)}
          sublabel="Per completed invoice today"
          icon={<ShoppingBag className="h-5 w-5" />}
        />
        <StatCard
          label="Estimated Gross Profit"
          value={formatCurrency(stats.estimatedGrossProfit)}
          sublabel={`Net: ${formatCurrency(stats.estimatedNetProfit)} after expenses`}
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Low-Stock Alerts"
          value={String(stats.lowStockCount)}
          sublabel={`${stats.totalProducts} active menu products`}
          icon={<AlertTriangle className="h-5 w-5" />}
        />
      </div>

      {/* Secondary Collections & Expenses */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Cash Collections (Today)"
          value={formatCurrency(stats.cashCollections)}
          icon={<Banknote className="h-5 w-5" />}
        />
        <StatCard
          label="UPI Collections (Today)"
          value={formatCurrency(stats.upiCollections)}
          icon={<Smartphone className="h-5 w-5" />}
        />
        <StatCard
          label="Total Expenses"
          value={formatCurrency(stats.totalExpenses)}
          sublabel={`Today: ${formatCurrency(stats.todayExpenses)}`}
          icon={<Wallet className="h-5 w-5" />}
        />
        <StatCard
          label="Active Menu Items"
          value={String(stats.totalProducts)}
          sublabel={`${stats.pendingOrdersCount} orders in queue`}
          icon={<Coffee className="h-5 w-5" />}
        />
      </div>

      {/* Sales Chart & Payment Distribution */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="glass-panel p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Sales Trend</h2>
              <p className="text-xs text-zinc-400">Revenue across completed & active orders</p>
            </div>
            <div className="flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
              {(["daily", "weekly", "monthly", "yearly"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition ${
                    range === r
                      ? "bg-[#FF7900] text-black font-semibold"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesChart}>
                <defs>
                  <linearGradient id="orangeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF7900" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#FF7900" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  stroke="#71717A"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#71717A"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#141414",
                    borderColor: "rgba(255,121,0,0.35)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => [formatCurrency(value), "Sales"]}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#FF7900"
                  strokeWidth={2.5}
                  fill="url(#orangeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel flex flex-col p-5">
          <h2 className="text-base font-semibold text-white">Payment Distribution</h2>
          <p className="text-xs text-zinc-400">Breakdown by tender method</p>

          <div className="my-2 h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.paymentDistribution.filter((p) => p.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={4}
                >
                  {data.paymentDistribution.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#141414",
                    borderColor: "rgba(255,255,255,0.12)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => formatCurrency(value)}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-auto grid grid-cols-2 gap-2">
            {data.paymentDistribution.map((item, idx) => (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-xs"
              >
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {item.name}
                </span>
                <span className="font-semibold text-white">
                  {formatCurrency(item.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Best Sellers, Recent Orders, Business Alerts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="glass-panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Best-Selling Products</h2>
            <Link href="/reports" className="flex items-center gap-1 text-xs text-[#FF9A2E] hover:underline">
              Report <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="space-y-3">
            {data.bestSellers.map((p, idx) => (
              <div
                key={p.name}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FF7900]/15 text-xs font-bold text-[#FF9A2E]">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{p.name}</p>
                    <p className="text-xs text-zinc-400">{p.qty} units sold</p>
                  </div>
                </div>
                <span className="ml-2 shrink-0 text-sm font-semibold text-[#FF9A2E]">
                  {formatCurrency(p.revenue)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recent Orders</h2>
            <Link href="/orders" className="flex items-center gap-1 text-xs text-[#FF9A2E] hover:underline">
              View All <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                  <th className="pb-2.5 pr-3">Invoice</th>
                  <th className="pb-2.5 pr-3">Customer</th>
                  <th className="pb-2.5 pr-3">Method</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-white/[0.03]">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#FF9A2E]">
                      {order.invoice_number}
                      <div className="font-sans text-[10px] font-normal text-zinc-500">
                        {formatDateTime(order.created_at)}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-zinc-200">
                      {order.customer_name || "Walk-in Guest"}
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge status={order.payment_method} />
                    </td>
                    <td className="py-3 pr-3">
                      <StatusBadge status={order.status} />
                    </td>
                    <td className="py-3 text-right font-semibold text-white">
                      {formatCurrency(order.grand_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Business Alerts */}
      {data.alerts.length > 0 && (
        <div className="glass-panel p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-white">
            <AlertTriangle className="h-4 w-4 text-amber-400" /> Business Alerts
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data.alerts.map((alert, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5"
              >
                <p className="text-xs font-bold text-amber-300">{alert.title}</p>
                <p className="mt-0.5 text-xs text-zinc-300">{alert.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
