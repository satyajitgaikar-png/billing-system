"use client";

import React, { useEffect, useState } from "react";
import { Download, Printer, TrendingUp, IndianRupee, Wallet, Percent } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { LoadingState, PageHeader, StatCard } from "@/components/ui/primitives";
import { downloadCsv, formatCurrency } from "@/lib/utils";

interface ReportData {
  summary: {
    totalOrders: number;
    cancelledOrders: number;
    revenue: number;
    cogs: number;
    taxCollected: number;
    discountsGiven: number;
    totalExpenses: number;
    grossProfit: number;
    netProfit: number;
    cashCollections: number;
    upiCollections: number;
    cardCollections: number;
    refundTotal: number;
  };
  categorySales: { name: string; qty: number; revenue: number }[];
  productSales: { name: string; qty: number; revenue: number; cost: number; profit: number }[];
  staffSales: { name: string; orders: number; revenue: number }[];
}

export default function ReportsPage() {
  const [from, setFrom] = useState("2025-01-01");
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports?from=${from}&to=${to}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const exportCsv = () => {
    if (!data) return;
    downloadCsv(
      `basundi-sales-report-${from}-to-${to}.csv`,
      ["Product", "Qty Sold", "Revenue (INR)", "Cost (INR)", "Gross Profit (INR)"],
      data.productSales.map((p) => [p.name, p.qty, p.revenue, p.cost, p.profit])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Profit & Loss, category performance, GST summary & staff-wise sales."
        actions={
          <>
            <button
              onClick={() => window.print()}
              className="no-print flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:border-[#FF7900]/40"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <button
              onClick={exportCsv}
              className="no-print orange-glow-btn flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV / Excel
            </button>
          </>
        }
      />

      <div className="no-print glass-panel flex flex-wrap items-center gap-3 p-4">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span>From</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input-glass h-9 px-3 text-xs" />
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span>To</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input-glass h-9 px-3 text-xs" />
        </div>
        <button onClick={load} className="orange-glow-btn h-9 rounded-xl px-4 text-xs">
          Generate Report
        </button>
      </div>

      {loading || !data ? (
        <LoadingState label="Computing financial analytics..." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Revenue"
              value={formatCurrency(data.summary.revenue)}
              sublabel={`${data.summary.totalOrders} orders (${data.summary.cancelledOrders} cancelled)`}
              icon={<IndianRupee className="h-5 w-5" />}
              highlight
            />
            <StatCard
              label="Gross Profit"
              value={formatCurrency(data.summary.grossProfit)}
              sublabel={`COGS: ${formatCurrency(data.summary.cogs)}`}
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              label="Total Expenses"
              value={formatCurrency(data.summary.totalExpenses)}
              sublabel={`Net Profit: ${formatCurrency(data.summary.netProfit)}`}
              icon={<Wallet className="h-5 w-5" />}
            />
            <StatCard
              label="GST Collected"
              value={formatCurrency(data.summary.taxCollected)}
              sublabel={`Discounts: ${formatCurrency(data.summary.discountsGiven)}`}
              icon={<Percent className="h-5 w-5" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div className="glass-panel p-5">
              <h2 className="mb-4 text-base font-semibold text-white">Category-wise Revenue</h2>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.categorySales}>
                    <XAxis dataKey="name" stroke="#71717A" fontSize={11} />
                    <YAxis stroke="#71717A" fontSize={11} tickFormatter={(v) => `₹${v}`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#141414",
                        borderColor: "rgba(255,121,0,0.35)",
                        borderRadius: "10px",
                        fontSize: "12px",
                      }}
                      formatter={(v: number) => formatCurrency(v)}
                    />
                    <Bar dataKey="revenue" fill="#FF7900" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel p-5">
              <h2 className="mb-4 text-base font-semibold text-white">Staff-wise Sales</h2>
              <div className="space-y-3">
                {data.staffSales.map((s) => (
                  <div
                    key={s.name}
                    className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3"
                  >
                    <div>
                      <p className="font-semibold text-white">{s.name}</p>
                      <p className="text-xs text-zinc-400">{s.orders} invoices processed</p>
                    </div>
                    <span className="text-base font-bold text-[#FF9A2E]">
                      {formatCurrency(s.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-panel overflow-x-auto">
            <div className="border-b border-white/10 p-4">
              <h2 className="text-base font-semibold text-white">Product-wise Sales & Margin</h2>
            </div>
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                  <th className="p-4">Product</th>
                  <th className="p-4">Qty Sold</th>
                  <th className="p-4">Revenue</th>
                  <th className="p-4">Cost</th>
                  <th className="p-4 text-right">Gross Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {data.productSales.map((p) => (
                  <tr key={p.name} className="hover:bg-white/[0.03]">
                    <td className="p-4 font-medium text-white">{p.name}</td>
                    <td className="p-4 text-zinc-300">{p.qty}</td>
                    <td className="p-4 font-semibold text-white">{formatCurrency(p.revenue)}</td>
                    <td className="p-4 text-zinc-400">{formatCurrency(p.cost)}</td>
                    <td className="p-4 text-right font-bold text-emerald-400">
                      {formatCurrency(p.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
