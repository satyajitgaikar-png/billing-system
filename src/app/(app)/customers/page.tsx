"use client";

import React, { useEffect, useState } from "react";
import { Plus, Pencil, Search, Award } from "lucide-react";
import {
  LoadingState,
  Modal,
  PageHeader,
  Toast,
} from "@/components/ui/primitives";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Customer } from "@/types";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    email: "",
    default_discount_pct: "0",
    notes: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers?q=${encodeURIComponent(search)}`);
      if (res.ok) {
        const d = await res.json();
        setCustomers(d.customers || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/customers", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editing ? { id: editing.id } : {}),
        ...form,
        default_discount_pct: Number(form.default_discount_pct || 0),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ message: d.error || "Failed to save customer", type: "error" });
      return;
    }
    setModalOpen(false);
    setToast({ message: editing ? "Customer updated" : "Customer added", type: "success" });
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Directory"
        subtitle="Track loyal guests, purchase history & optional discounts. Walk-ins never require signup."
        actions={
          <button
            onClick={() => {
              setEditing(null);
              setForm({ full_name: "", phone: "", email: "", default_discount_pct: "0", notes: "" });
              setModalOpen(true);
            }}
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" /> Add Customer
          </button>
        }
      />

      <div className="flex max-w-md gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search name, phone or email..."
            className="input-glass h-10 w-full pl-9 pr-3 text-sm"
          />
        </div>
        <button onClick={load} className="rounded-xl border border-white/10 bg-white/5 px-4 text-xs font-medium text-white">
          Search
        </button>
      </div>

      {loading ? (
        <LoadingState label="Loading customers..." />
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Customer</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Orders</th>
                <th className="p-4">Total Spending</th>
                <th className="p-4">Loyalty Points</th>
                <th className="p-4">Last Visit</th>
                <th className="p-4 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-white/[0.03]">
                  <td className="p-4">
                    <div className="font-semibold text-white">{c.full_name}</div>
                    <div className="text-xs text-zinc-400">{c.email || "No email"}</div>
                  </td>
                  <td className="p-4 font-mono text-xs text-zinc-300">{c.phone}</td>
                  <td className="p-4 text-zinc-200">{c.total_orders}</td>
                  <td className="p-4 font-bold text-[#FF9A2E]">{formatCurrency(c.total_spent)}</td>
                  <td className="p-4">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FF7900]/15 px-2.5 py-0.5 text-xs font-semibold text-[#FF9A2E]">
                      <Award className="h-3 w-3" /> {c.loyalty_points} pts
                    </span>
                  </td>
                  <td className="p-4 text-xs text-zinc-400">
                    {c.last_visit ? formatDate(c.last_visit) : "—"}
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => {
                        setEditing(c);
                        setForm({
                          full_name: c.full_name,
                          phone: c.phone,
                          email: c.email,
                          default_discount_pct: String(c.default_discount_pct),
                          notes: c.notes,
                        });
                        setModalOpen(true);
                      }}
                      className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-300 hover:text-[#FF9A2E]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Customer" : "Add Customer"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <input
            required
            placeholder="Full Name *"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <input
            required
            placeholder="Mobile Number *"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <input
            type="email"
            placeholder="Email (optional)"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <input
            type="number"
            min="0"
            max="50"
            placeholder="Default Discount %"
            value={form.default_discount_pct}
            onChange={(e) => setForm({ ...form, default_discount_pct: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Customer preferences / notes"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="input-glass w-full p-3 text-sm"
          />
          <button type="submit" className="orange-glow-btn h-10 w-full rounded-xl text-sm">
            Save Customer
          </button>
        </form>
      </Modal>

      <Toast message={toast?.message || null} type={toast?.type} onClose={() => setToast(null)} />
    </div>
  );
}
