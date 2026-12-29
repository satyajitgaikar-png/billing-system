"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Printer,
  FileText,
  XCircle,
  ClipboardList,
} from "lucide-react";
import {
  EmptyState,
  LoadingState,
  Modal,
  PageHeader,
  StatusBadge,
  Toast,
} from "@/components/ui/primitives";
import { ReceiptModal } from "@/components/ui/receipt-modal";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type { CafeSettings, Order, OrderStatus } from "@/types";

const STATUS_OPTIONS: ("ALL" | OrderStatus)[] = [
  "ALL",
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLED",
];

function OrdersContent() {
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<CafeSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"ALL" | OrderStatus>("ALL");
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [dateFilter, setDateFilter] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [receiptMode, setReceiptMode] = useState<"receipt" | "kot">("receipt");
  const [receiptOpen, setReceiptOpen] = useState(false);

  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const loadOrders = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (search.trim()) params.set("q", search.trim());
    if (dateFilter) params.set("date", dateFilter);

    try {
      const res = await fetch(`/api/orders?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setOrders(d.orders || []);
        setSettings(d.settings || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter, dateFilter]);

  const updateStatus = async (orderId: string, status: OrderStatus, reason?: string) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, cancel_reason: reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setToast({ message: data.error || "Failed to update order", type: "error" });
      return;
    }
    setToast({ message: `Order updated to ${status}`, type: "success" });
    setCancelOrder(null);
    setCancelReason("");
    loadOrders();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders & Kitchen Tickets"
        subtitle="Track live orders, update preparation status, print thermal receipts & KOTs."
      />

      <div className="glass-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadOrders()}
            placeholder="Search invoice number or customer..."
            className="input-glass h-10 w-full pl-9 pr-3 text-sm"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="input-glass h-10 px-3 text-xs"
        />
        <button
          onClick={loadOrders}
          className="orange-glow-btn h-10 rounded-xl px-4 text-xs"
        >
          Apply Filter
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {STATUS_OPTIONS.map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === st
                ? "border-[#FF7900] bg-[#FF7900]/20 text-[#FF9A2E]"
                : "border-white/10 bg-white/[0.04] text-zinc-400 hover:text-white"
            }`}
          >
            {st.replace("_", " ")}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="No orders found"
          description="Try clearing your filters or create a new bill from the POS terminal."
        />
      ) : (
        <div className="glass-panel overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="p-4">Invoice</th>
                <th className="p-4">Type</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Items</th>
                <th className="p-4">Total</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-white/[0.03]">
                  <td className="p-4 font-mono text-xs font-bold text-[#FF9A2E]">
                    {order.invoice_number}
                    <div className="font-sans text-[11px] font-normal text-zinc-500">
                      {formatDateTime(order.created_at)}
                    </div>
                  </td>
                  <td className="p-4 text-xs text-zinc-300">
                    {order.order_type.replace("_", " ")}
                    {order.table_number && (
                      <div className="text-[11px] text-zinc-500">{order.table_number}</div>
                    )}
                  </td>
                  <td className="p-4 text-sm text-zinc-200">
                    {order.customer_name || "Walk-in Guest"}
                  </td>
                  <td className="p-4 text-xs text-zinc-300">
                    {order.items.reduce((s, i) => s + i.quantity, 0)} items
                  </td>
                  <td className="p-4 font-bold text-white">
                    {formatCurrency(order.grand_total)}
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-1">
                      <StatusBadge status={order.payment_method} />
                      <StatusBadge status={order.payment_status} />
                    </div>
                  </td>
                  <td className="p-4">
                    <select
                      value={order.status}
                      disabled={order.status === "CANCELLED"}
                      onChange={(e) => {
                        const val = e.target.value as OrderStatus;
                        if (val === "CANCELLED") {
                          setCancelOrder(order);
                        } else {
                          updateStatus(order.id, val);
                        }
                      }}
                      className="input-glass h-8 px-2 text-xs"
                    >
                      {["PENDING", "CONFIRMED", "PREPARING", "READY", "COMPLETED", "CANCELLED"].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => {
                          setSelectedOrder(order);
                          setReceiptMode("receipt");
                          setReceiptOpen(true);
                        }}
                        title="Print Tax Invoice"
                        className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-300 hover:border-[#FF7900]/40 hover:text-[#FF9A2E]"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedOrder(order);
                          setReceiptMode("kot");
                          setReceiptOpen(true);
                        }}
                        title="Kitchen Order Ticket"
                        className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-300 hover:border-[#FF7900]/40 hover:text-[#FF9A2E]"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                      {order.status !== "CANCELLED" && (
                        <button
                          onClick={() => setCancelOrder(order)}
                          title="Cancel Order"
                          className="rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20"
                        >
                          <XCircle className="h-4 w-4" />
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

      {/* Cancel Order Modal */}
      <Modal
        open={Boolean(cancelOrder)}
        onClose={() => setCancelOrder(null)}
        title={`Cancel ${cancelOrder?.invoice_number}`}
        subtitle="Provide a reason for audit traceability. Records remain permanently stored."
      >
        <textarea
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
          rows={3}
          placeholder="Reason for cancellation..."
          className="input-glass w-full p-3 text-sm"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={() => setCancelOrder(null)}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-zinc-300"
          >
            Back
          </button>
          <button
            onClick={() =>
              cancelOrder &&
              updateStatus(cancelOrder.id, "CANCELLED", cancelReason || "Cancelled by staff")
            }
            className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-600"
          >
            Confirm Cancellation
          </button>
        </div>
      </Modal>

      <ReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        order={selectedOrder}
        settings={settings}
        mode={receiptMode}
      />

      <Toast
        message={toast?.message || null}
        type={toast?.type}
        onClose={() => setToast(null)}
      />
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading orders..." />}>
      <OrdersContent />
    </Suspense>
  );
}
