"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  CreditCard,
  Banknote,
  Smartphone,
  Split,
  Coffee,
  CheckCircle2,
  Loader2,
  UserPlus,
  UtensilsCrossed,
  ShoppingBag,
  Globe,
  WifiOff,
} from "lucide-react";
import { useCartStore } from "@/lib/billing/cart-store";
import {
  cacheProductsOffline,
  getCachedProductsOffline,
  queueOfflineOrder,
} from "@/lib/billing/offline-db";
import { LoadingState, Modal, Toast } from "@/components/ui/primitives";
import { ReceiptModal } from "@/components/ui/receipt-modal";
import { cn, formatCurrency } from "@/lib/utils";
import type {
  CafeSettings,
  Category,
  Customer,
  DiningTable,
  Order,
  OrderType,
  PaymentMethod,
  Product,
} from "@/types";

function BillingContent() {
  const searchParams = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<CafeSettings | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [loading, setLoading] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);

  // Payment modal state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [cashReceived, setCashReceived] = useState<string>("");
  const [txnRef, setTxnRef] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  // Receipt modal
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  const cart = useCartStore();
  const totals = cart.getTotals(settings?.billing?.taxInclusive ?? false);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [prodRes, custRes] = await Promise.all([
          fetch("/api/products"),
          fetch("/api/customers"),
        ]);
        if (prodRes.ok) {
          const d = await prodRes.json();
          setCategories(d.categories || []);
          setProducts(d.products || []);
          setTables(d.tables || []);
          setSettings(d.settings || null);
          cacheProductsOffline(d.products || []);
          setOfflineMode(false);
        } else {
          throw new Error("API unavailable");
        }
        if (custRes.ok) {
          const cd = await custRes.json();
          setCustomers(cd.customers || []);
        }
      } catch {
        const cached = await getCachedProductsOffline<Product>();
        if (cached.length > 0) {
          setProducts(cached);
          setOfflineMode(true);
          setToast({
            message: "Offline mode: Loaded cached menu catalog.",
            type: "info",
          });
        }
      } finally {
        setLoading(false);
      }
    };
    loadCatalog();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.is_archived) return false;
      if (activeCategory !== "ALL" && p.category_id !== activeCategory) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, activeCategory, search]);

  const openCheckout = () => {
    if (cart.items.length === 0) return;
    setCashReceived(String(Math.ceil(totals.grandTotal)));
    setTxnRef("");
    setCheckoutOpen(true);
  };

  const handleCompleteOrder = async () => {
    setSubmitting(true);
    const idempotencyKey = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const payload = {
      idempotency_key: idempotencyKey,
      order_type: cart.orderType,
      table_id: cart.orderType === "DINE_IN" ? cart.tableId : null,
      customer_id: cart.customerId,
      bill_discount: cart.billDiscount,
      payment_method: paymentMethod,
      cash_received: paymentMethod === "CASH" ? Number(cashReceived || totals.grandTotal) : null,
      transaction_ref: paymentMethod !== "CASH" ? txnRef.trim() || null : null,
      provider_verified: paymentMethod !== "CASH" && txnRef.trim().length >= 3,
      notes: cart.orderNotes,
      items: cart.items.map((i) => ({
        product_id: i.product_id,
        quantity: i.quantity,
        discount_amount: i.discount_amount,
        notes: i.notes,
      })),
    };

    try {
      if (!navigator.onLine) {
        await queueOfflineOrder({
          idempotency_key: idempotencyKey,
          created_at: new Date().toISOString(),
          payload,
          display_total: totals.grandTotal,
          item_count: totals.itemCount,
          sync_status: "PENDING",
        });
        setCheckoutOpen(false);
        cart.clearCart();
        setToast({
          message: "Saved offline in IndexedDB! Will sync when back online.",
          type: "info",
        });
        return;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ message: data.error || "Failed to place order", type: "error" });
        return;
      }

      setCompletedOrder(data.order);
      setCheckoutOpen(false);
      setReceiptOpen(true);
      cart.clearCart();
      setToast({
        message: `Bill ${data.order.invoice_number} saved & inventory updated!`,
        type: "success",
      });
    } catch {
      await queueOfflineOrder({
        idempotency_key: idempotencyKey,
        created_at: new Date().toISOString(),
        payload,
        display_total: totals.grandTotal,
        item_count: totals.itemCount,
        sync_status: "PENDING",
      });
      setCheckoutOpen(false);
      cart.clearCart();
      setToast({
        message: "Connection lost — order safely queued offline.",
        type: "info",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState label="Preparing POS terminal..." />;

  const cashNum = Number(cashReceived || 0);
  const changeDue = Math.max(0, cashNum - totals.grandTotal);

  return (
    <div className="flex flex-col gap-5 xl:h-[calc(100vh-112px)] xl:flex-row">
      {/* LEFT: Categories & Product Grid */}
      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden">
        {offlineMode && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
            <WifiOff className="h-4 w-4" />
            Offline mode active — bills will be stored locally and synced when reconnected.
          </div>
        )}

        {/* Search & Order Type Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chai, basundi, snacks or SKU..."
              className="input-glass h-11 w-full pl-10 pr-4 text-sm"
            />
          </div>

          <div className="flex shrink-0 rounded-xl border border-white/10 bg-white/[0.04] p-1">
            {(
              [
                { id: "DINE_IN", label: "Dine-in", icon: UtensilsCrossed },
                { id: "TAKEAWAY", label: "Takeaway", icon: ShoppingBag },
                { id: "ONLINE", label: "Online", icon: Globe },
              ] as { id: OrderType; label: string; icon: React.ComponentType<{ className?: string }> }[]
            ).map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  onClick={() => cart.setOrderType(opt.id)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                    cart.orderType === opt.id
                      ? "bg-[#FF7900] text-black"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveCategory("ALL")}
            className={cn(
              "shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition",
              activeCategory === "ALL"
                ? "border-[#FF7900] bg-[#FF7900]/20 text-[#FF9A2E]"
                : "border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25"
            )}
          >
            All Items
          </button>
          {categories
            .filter((c) => c.is_active)
            .map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition",
                  activeCategory === cat.id
                    ? "border-[#FF7900] bg-[#FF7900]/20 text-[#FF9A2E]"
                    : "border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25"
                )}
              >
                {cat.name}
              </button>
            ))}
        </div>

        {/* Product Grid */}
        <div className="grid flex-1 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
          {filteredProducts.map((product) => {
            const inCart = cart.items.find((i) => i.product_id === product.id);
            return (
              <button
                key={product.id}
                disabled={!product.is_available}
                onClick={() => cart.addItem(product)}
                className={cn(
                  "glass-panel-hover group relative flex flex-col justify-between p-3.5 text-left",
                  inCart && "border-[#FF7900]/60 bg-[#FF7900]/10",
                  !product.is_available && "cursor-not-allowed opacity-45"
                )}
              >
                <div>
                  {product.image_url ? (
                    <div className="mb-2.5 h-24 w-full overflow-hidden rounded-xl border border-white/[0.08] bg-black/40">
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="mb-2.5 flex h-24 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7900]/20 via-white/[0.04] to-transparent">
                      <Coffee className="h-7 w-7 text-[#FF9A2E] transition group-hover:scale-110" />
                    </div>
                  )}
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-white">
                    {product.name}
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    {product.sku}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="text-base font-bold text-[#FF9A2E]">
                    {formatCurrency(product.selling_price)}
                  </span>
                  {!product.is_available ? (
                    <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold text-red-400">
                      Out
                    </span>
                  ) : inCart ? (
                    <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#FF7900] px-1.5 text-xs font-bold text-black">
                      {inCart.quantity}
                    </span>
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 group-hover:border-[#FF7900] group-hover:text-[#FF9A2E]">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* RIGHT: Live Cart Panel */}
      <div className="glass-panel flex w-full shrink-0 flex-col p-4 xl:w-[390px]">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-[#FF7900]" />
            <h2 className="text-base font-bold text-white">Current Bill</h2>
            <span className="rounded-full bg-[#FF7900]/20 px-2 py-0.5 text-[11px] font-bold text-[#FF9A2E]">
              {totals.itemCount}
            </span>
          </div>
          {cart.items.length > 0 && (
            <button
              onClick={cart.clearCart}
              className="text-xs font-medium text-zinc-400 hover:text-red-400"
            >
              Clear
            </button>
          )}
        </div>

        {/* Table & Customer Selectors */}
        <div className="mb-3 grid grid-cols-2 gap-2">
          {cart.orderType === "DINE_IN" && (
            <select
              value={cart.tableId || ""}
              onChange={(e) => cart.setTableId(e.target.value || null)}
              className="input-glass h-9 px-2.5 text-xs"
            >
              <option value="">Select Table</option>
              {tables.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.table_number} ({t.status})
                </option>
              ))}
            </select>
          )}
          <select
            value={cart.customerId || ""}
            onChange={(e) => {
              const c = customers.find((item) => item.id === e.target.value);
              cart.setCustomer(c?.id || null, c?.full_name || "Walk-in Guest");
            }}
            className={cn(
              "input-glass h-9 px-2.5 text-xs",
              cart.orderType !== "DINE_IN" && "col-span-2"
            )}
          >
            <option value="">Walk-in Guest</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name} ({c.phone})
              </option>
            ))}
          </select>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
          {cart.items.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center text-center text-zinc-500">
              <Coffee className="mb-2 h-8 w-8 opacity-40" />
              <p className="text-sm font-medium text-zinc-400">Cart is empty</p>
              <p className="text-xs">Tap any menu item to start billing</p>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.key}
                className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {item.name}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {formatCurrency(item.unit_price)} × {item.quantity} ={" "}
                      <span className="font-semibold text-zinc-200">
                        {formatCurrency(item.unit_price * item.quantity - item.discount_amount)}
                      </span>
                    </p>
                  </div>
                  <button
                    onClick={() => cart.removeItem(item.key)}
                    className="rounded-lg p-1 text-zinc-500 hover:bg-red-500/15 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/40 p-0.5">
                    <button
                      onClick={() => cart.updateQuantity(item.key, -1)}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-300 hover:bg-white/10"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-6 text-center text-xs font-bold text-white">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => cart.updateQuantity(item.key, 1)}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-[#FF9A2E] hover:bg-[#FF7900]/20"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={item.notes}
                    onChange={(e) => cart.updateItemNotes(item.key, e.target.value)}
                    placeholder="Item note (e.g. less sugar)"
                    className="input-glass h-7 flex-1 px-2 text-[11px]"
                  />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Totals & Checkout */}
        <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Subtotal</span>
            <span className="font-medium text-zinc-200">
              {formatCurrency(totals.subtotal)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs text-zinc-400">
            <span>Bill Discount (₹)</span>
            <input
              type="number"
              min={0}
              value={cart.billDiscount || ""}
              onChange={(e) => cart.setBillDiscount(Number(e.target.value || 0))}
              placeholder="0"
              className="input-glass h-7 w-24 px-2 text-right text-xs"
            />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>GST (CGST + SGST)</span>
            <span className="font-medium text-zinc-200">
              {formatCurrency(totals.taxTotal)}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-2">
            <span className="text-sm font-bold text-white">Grand Total</span>
            <span className="text-2xl font-extrabold text-[#FF9A2E]">
              {formatCurrency(totals.grandTotal)}
            </span>
          </div>

          <button
            disabled={cart.items.length === 0}
            onClick={openCheckout}
            className="orange-glow-btn mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold"
          >
            <CheckCircle2 className="h-4 w-4" />
            Charge {formatCurrency(totals.grandTotal)}
          </button>
        </div>
      </div>

      {/* Payment Checkout Modal */}
      <Modal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Collect Payment"
        subtitle={`Total payable: ${formatCurrency(totals.grandTotal)} (Server-verified on submit)`}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(
            [
              { id: "CASH", label: "Cash", icon: Banknote },
              { id: "UPI", label: "UPI", icon: Smartphone },
              { id: "CARD", label: "Card", icon: CreditCard },
              { id: "SPLIT", label: "Split", icon: Split },
            ] as { id: PaymentMethod; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                onClick={() => setPaymentMethod(m.id)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition",
                  paymentMethod === m.id
                    ? "border-[#FF7900] bg-[#FF7900]/20 text-[#FF9A2E]"
                    : "border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25"
                )}
              >
                <Icon className="h-5 w-5" />
                {m.label}
              </button>
            );
          })}
        </div>

        {paymentMethod === "CASH" ? (
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Cash Received (₹)
              </label>
              <input
                type="number"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                className="input-glass h-11 w-full px-3 text-base font-bold text-[#FF9A2E]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[50, 100, 200, 500, 1000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setCashReceived(String(amt))}
                  className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-300 hover:border-[#FF7900]/40"
                >
                  ₹{amt}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3">
              <span className="text-sm font-medium text-emerald-300">Change Due</span>
              <span className="text-xl font-bold text-emerald-400">
                {formatCurrency(changeDue)}
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Transaction Reference / UTR (Required for instant verification)
              </label>
              <input
                type="text"
                value={txnRef}
                onChange={(e) => setTxnRef(e.target.value)}
                placeholder="e.g. UTR412890123456"
                className="input-glass h-11 w-full px-3 text-sm"
              />
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Leave blank to save the order as <strong>Pending Payment</strong> until verified.
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            onClick={() => setCheckoutOpen(false)}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-300"
          >
            Cancel
          </button>
          <button
            disabled={submitting}
            onClick={handleCompleteOrder}
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Complete & Generate Invoice
          </button>
        </div>
      </Modal>

      <ReceiptModal
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        order={completedOrder}
        settings={settings}
      />

      <Toast
        message={toast?.message || null}
        type={toast?.type}
        onClose={() => setToast(null)}
      />
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading POS Billing..." />}>
      <BillingContent />
    </Suspense>
  );
}
