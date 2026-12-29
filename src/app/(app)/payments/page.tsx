"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, RotateCcw } from "lucide-react";
import {
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/ui/primitives";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type { Payment } from "@/types";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifyTarget, setVerifyTarget] = useState<Payment | null>(null);
  const [refundTarget, setRefundTarget] = useState<Payment | null>(null);
  const [txnRef, setTxnRef] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/payments");
      if (res.ok) {
        const d = await res.json();
        setPayments(d.payments || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "VERIFY",
        payment_id: verifyTarget.id,
        transaction_ref: txnRef,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ message: d.error || "Verification failed", type: "error" });
      return;
    }
    setVerifyTarget(null);
    setTxnRef("");
    setToast({ message: "Payment verified & order completed!", type: "success" });
    load();
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "REFUND",
        payment_id: refundTarget.id,
        amount: Number(refundAmount),
        reason: refundReason,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setToast({ message: d.error || "Refund failed", type: "error" });
      return;
    }
    setRefundTarget(null);
    setRefundAmount("");
    setRefundReason("");
    setToast({ message: "Refund recorded permanently", type: "success" });
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payments & Reconciliation"
        subtitle="Immutable transaction ledger supporting verification & controlled refund workflows."
      />

      {loading ? (
        <LoadingState label="Loading payment transactions..." />
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Invoice</th>
                <th className="p-4">Date & Time</th>
                <th className="p-4">Cashier</th>
                <th className="p-4">Method</th>
                <th className="p-4">Ref / UTR</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.03]">
                  <td className="p-4 font-mono text-xs font-bold text-[#FF9A2E]">
                    {p.invoice_number || "—"}
                  </td>
                  <td className="p-4 text-xs text-zinc-400">{formatDateTime(p.created_at)}</td>
                  <td className="p-4 text-zinc-300">{p.cashier_name || "Staff"}</td>
                  <td className="p-4"><StatusBadge status={p.method} /></td>
                  <td className="p-4 font-mono text-xs text-zinc-400">
                    {p.transaction_ref || "Unverified"}
                  </td>
                  <td className="p-4 font-bold text-white">{formatCurrency(p.amount)}</td>
                  <td className="p-4"><StatusBadge status={p.status} /></td>
                  <td className="p-4">
                    <div className="flex justify-end gap-1.5">
                      {p.status === "PENDING" && (
                        <button
                          onClick={() => setVerifyTarget(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-400"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" /> Verify
                        </button>
                      )}
                      {p.status === "SUCCESSFUL" && (
                        <button
                          onClick={() => {
                            setRefundTarget(p);
                            setRefundAmount(String(p.amount));
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/20 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-400"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Refund
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(verifyTarget)} onClose={() => setVerifyTarget(null)} title="Verify Online Payment">
        <form onSubmit={handleVerify} className="space-y-4">
          <p className="text-sm text-zinc-300">
            Enter confirmed gateway / UPI UTR reference for{" "}
            <strong className="text-[#FF9A2E]">{formatCurrency(verifyTarget?.amount || 0)}</strong>.
          </p>
          <input
            required
            placeholder="Transaction Reference / UTR"
            value={txnRef}
            onChange={(e) => setTxnRef(e.target.value)}
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <button type="submit" className="orange-glow-btn h-10 w-full rounded-xl text-sm">
            Confirm Verified Payment
          </button>
        </form>
      </Modal>

      <Modal open={Boolean(refundTarget)} onClose={() => setRefundTarget(null)} title="Process Refund">
        <form onSubmit={handleRefund} className="space-y-4">
          <input
            required
            type="number"
            step="0.01"
            max={refundTarget?.amount}
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
            placeholder="Refund Amount (₹)"
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <textarea
            required
            rows={2}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Reason for refund..."
            className="input-glass w-full p-3 text-sm"
          />
          <button type="submit" className="h-10 w-full rounded-xl bg-red-500 text-sm font-semibold text-white hover:bg-red-600">
            Record Refund
          </button>
        </form>
      </Modal>

      <Toast message={toast?.message || null} type={toast?.type} onClose={() => setToast(null)} />
    </div>
  );
}
