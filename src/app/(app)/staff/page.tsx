"use client";

import React, { useEffect, useState } from "react";
import { Plus, Shield } from "lucide-react";
import {
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/ui/primitives";
import { formatCurrency } from "@/lib/utils";
import type { StaffMember, UserRole } from "@/types";

export default function StaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    role: "CASHIER" as UserRole,
    salary: "",
    password: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/staff");
      if (res.status === 403) {
        setError("Admin role is required to access Staff Management.");
        return;
      }
      if (res.ok) {
        const d = await res.json();
        setStaff(d.staff || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, salary: Number(form.salary || 0) }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ message: d.error || "Failed to add staff", type: "error" });
      return;
    }
    setModalOpen(false);
    setForm({ full_name: "", email: "", phone: "", role: "CASHIER", salary: "", password: "" });
    setToast({ message: "Staff account created", type: "success" });
    load();
  };

  const toggleActive = async (member: StaffMember) => {
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: member.id, is_active: !member.is_active }),
    });
    if (res.ok) load();
  };

  if (error) {
    return (
      <div className="glass-panel flex flex-col items-center gap-3 p-10 text-center">
        <Shield className="h-10 w-10 text-red-400" />
        <p className="text-base font-semibold text-white">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff Management"
        subtitle="Manage roles (ADMIN, MANAGER, CASHIER) with server-enforced permissions."
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" /> Add Staff
          </button>
        }
      />

      {loading ? (
        <LoadingState label="Loading staff accounts..." />
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Code</th>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Salary</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {staff.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.03]">
                  <td className="p-4 font-mono text-xs text-[#FF9A2E]">{m.employee_code}</td>
                  <td className="p-4 font-semibold text-white">{m.full_name}</td>
                  <td className="p-4 text-xs text-zinc-300">{m.email}</td>
                  <td className="p-4"><StatusBadge status={m.role} /></td>
                  <td className="p-4 text-zinc-300">{formatCurrency(m.salary)}</td>
                  <td className="p-4">
                    <StatusBadge status={m.is_active ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => toggleActive(m)}
                      className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 hover:border-[#FF7900]/40"
                    >
                      {m.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Staff Account">
        <form onSubmit={handleCreate} className="space-y-4">
          <input
            required
            placeholder="Full Name *"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Email Address *"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <input
            placeholder="Phone Number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              className="input-glass h-10 px-3 text-sm"
            >
              <option value="CASHIER">Cashier</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
            <input
              type="number"
              placeholder="Monthly Salary (₹)"
              value={form.salary}
              onChange={(e) => setForm({ ...form, salary: e.target.value })}
              className="input-glass h-10 px-3 text-sm"
            />
          </div>
          <input
            required
            type="password"
            minLength={6}
            placeholder="Temporary Password (min 6 chars) *"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <button type="submit" className="orange-glow-btn h-10 w-full rounded-xl text-sm">
            Create Account
          </button>
        </form>
      </Modal>

      <Toast message={toast?.message || null} type={toast?.type} onClose={() => setToast(null)} />
    </div>
  );
}
