"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Wallet } from "lucide-react";
import {
  ConfirmDialog,
  LoadingState,
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  Toast,
} from "@/components/ui/primitives";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Expense, ExpenseCategory } from "@/types";

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const [form, setForm] = useState({
    category_id: "",
    title: "",
    description: "",
    amount: "",
    expense_date: new Date().toISOString().slice(0, 10),
    payment_method: "CASH",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/expenses");
      if (res.ok) {
        const d = await res.json();
        setExpenses(d.expenses || []);
        setCategories(d.categories || []);
        if (!form.category_id && d.categories?.length) {
          setForm((f) => ({ ...f, category_id: d.categories[0].id }));
        }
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
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: Number(form.amount) }),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({
        category_id: categories[0]?.id || "",
        title: "",
        description: "",
        amount: "",
        expense_date: new Date().toISOString().slice(0, 10),
        payment_method: "CASH",
      });
      setToast({ message: "Expense recorded", type: "success" });
      load();
    } else {
      setToast({ message: "Failed to save expense", type: "error" });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await fetch(`/api/expenses?id=${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null);
    setToast({ message: "Expense removed", type: "success" });
    load();
  };

  const totalAmount = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expense Management"
        subtitle="Track milk purchases, utilities, rent, packaging & staff salaries for true net profit."
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Recorded Expenses"
          value={formatCurrency(totalAmount)}
          icon={<Wallet className="h-5 w-5" />}
          highlight
        />
        <StatCard
          label="Entries Count"
          value={String(expenses.length)}
          icon={<Wallet className="h-5 w-5" />}
        />
        <StatCard
          label="Categories"
          value={String(categories.length)}
          icon={<Wallet className="h-5 w-5" />}
        />
      </div>

      {loading ? (
        <LoadingState label="Loading expenses..." />
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Date</th>
                <th className="p-4">Title</th>
                <th className="p-4">Category</th>
                <th className="p-4">Method</th>
                <th className="p-4">Amount</th>
                <th className="p-4 text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {expenses.map((e) => (
                <tr key={e.id} className="hover:bg-white/[0.03]">
                  <td className="p-4 text-xs text-zinc-400">{formatDate(e.expense_date)}</td>
                  <td className="p-4">
                    <div className="font-semibold text-white">{e.title}</div>
                    {e.description && (
                      <div className="text-xs text-zinc-400">{e.description}</div>
                    )}
                  </td>
                  <td className="p-4 text-xs text-zinc-300">{e.category_name}</td>
                  <td className="p-4"><StatusBadge status={e.payment_method} /></td>
                  <td className="p-4 font-bold text-[#FF9A2E]">{formatCurrency(e.amount)}</td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => setDeleteTarget(e)}
                      className="rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record New Expense">
        <form onSubmit={handleSave} className="space-y-4">
          <select
            value={form.category_id}
            onChange={(e) => setForm({ ...form, category_id: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Title (e.g. Morning Milk Delivery)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="number"
              step="0.01"
              placeholder="Amount (₹)"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              className="input-glass h-10 px-3 text-sm"
            />
            <input
              required
              type="date"
              value={form.expense_date}
              onChange={(e) => setForm({ ...form, expense_date: e.target.value })}
              className="input-glass h-10 px-3 text-sm"
            />
          </div>
          <select
            value={form.payment_method}
            onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          >
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="OTHER">Other</option>
          </select>
          <textarea
            rows={2}
            placeholder="Description / Bill reference"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-glass w-full p-3 text-sm"
          />
          <button type="submit" className="orange-glow-btn h-10 w-full rounded-xl text-sm">
            Save Expense
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense"
        description={`Delete "${deleteTarget?.title}" (${formatCurrency(deleteTarget?.amount || 0)})?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />

      <Toast message={toast?.message || null} type={toast?.type} onClose={() => setToast(null)} />
    </div>
  );
}
