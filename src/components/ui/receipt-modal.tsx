"use client";

import React, { useState } from "react";
import { Printer, X, FileText, Receipt } from "lucide-react";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import type { CafeSettings, Order } from "@/types";

export function ReceiptModal({
  open,
  onClose,
  order,
  settings,
  mode: initialMode = "receipt",
}: {
  open: boolean;
  onClose: () => void;
  order: Order | null;
  settings?: CafeSettings | null;
  mode?: "receipt" | "kot";
}) {
  const [format, setFormat] = useState<"58mm" | "80mm" | "A4">(
    settings?.billing?.receiptWidth || "80mm"
  );
  const [mode, setMode] = useState<"receipt" | "kot">(initialMode);

  if (!open || !order) return null;

  const general = settings?.general ?? {
    cafeName: "BASUNDI TEA CAFE",
    tagline: "Artisan Chai & Royal Basundi",
    address: "Shop 12, Heritage Plaza, MG Road, Pune - 411001",
    phone: "+91 98230 45120",
    email: "hello@basunditeacafe.in",
    gstin: "27AABCB1234F1Z5",
    currencySymbol: "₹",
  };

  const thankYou =
    settings?.billing?.thankYouMessage ??
    "Thank you for visiting Basundi Tea Cafe!";

  const handlePrint = () => {
    window.print();
  };

  const cgst = Number((order.tax_total / 2).toFixed(2));
  const sgst = Number((order.tax_total / 2).toFixed(2));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="glass-surface-strong flex max-h-[92vh] w-full max-w-2xl flex-col rounded-2xl shadow-2xl">
        {/* Controls (Hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode("receipt")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "receipt"
                  ? "bg-[#FF7900] text-black"
                  : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <Receipt className="h-3.5 w-3.5" /> Tax Invoice
            </button>
            <button
              onClick={() => setMode("kot")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "kot"
                  ? "bg-[#FF7900] text-black"
                  : "bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Kitchen Ticket (KOT)
            </button>
          </div>

          <div className="flex items-center gap-2">
            {mode === "receipt" &&
              (["58mm", "80mm", "A4"] as const).map((w) => (
                <button
                  key={w}
                  onClick={() => setFormat(w)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    format === w
                      ? "border-[#FF7900]/60 bg-[#FF7900]/20 text-[#FF9A2E]"
                      : "border-white/10 text-zinc-400 hover:text-white"
                  }`}
                >
                  {w}
                </button>
              ))}
            <button
              onClick={handlePrint}
              className="orange-glow-btn flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable White Paper Preview (Always crisp B&W for thermal printers) */}
        <div className="overflow-y-auto bg-zinc-900/60 p-6 print:bg-white print:p-0">
          <div
            className={`mx-auto rounded-lg bg-white p-5 font-mono text-black shadow-lg print:rounded-none print:shadow-none ${
              format === "58mm"
                ? "max-w-[240px] text-[10px] thermal-58"
                : format === "A4"
                  ? "max-w-[680px] text-xs invoice-a4"
                  : "max-w-[330px] text-[11px] thermal-80"
            }`}
          >
            {mode === "kot" ? (
              <div>
                <div className="border-b-2 border-dashed border-black pb-2 text-center">
                  <div className="text-sm font-bold tracking-wider">
                    *** KITCHEN ORDER TICKET ***
                  </div>
                  <div className="mt-1 font-bold">{order.invoice_number}</div>
                  <div>
                    Type: {order.order_type.replace("_", " ")}
                    {order.table_number ? ` | Table: ${order.table_number}` : ""}
                  </div>
                  <div>{formatDateTime(order.created_at)}</div>
                </div>
                <table className="mt-3 w-full border-collapse">
                  <thead>
                    <tr className="border-b border-black text-left">
                      <th className="py-1">ITEM</th>
                      <th className="py-1 text-right">QTY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.id} className="border-b border-dashed border-zinc-300">
                        <td className="py-1.5 pr-2">
                          <div className="font-bold">{item.product_name}</div>
                          {item.notes && (
                            <div className="text-[10px] italic">Note: {item.notes}</div>
                          )}
                        </td>
                        <td className="py-1.5 text-right text-sm font-bold">
                          x{item.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {order.notes && (
                  <div className="mt-3 border-t border-dashed border-black pt-2 text-[10px]">
                    <strong>Order Note:</strong> {order.notes}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="border-b-2 border-dashed border-black pb-3 text-center">
                  <div className="text-base font-extrabold tracking-widest">
                    {general.cafeName}
                  </div>
                  <div className="text-[10px] text-zinc-700">{general.tagline}</div>
                  <div className="mt-1 text-[10px]">{general.address}</div>
                  <div className="text-[10px]">Ph: {general.phone}</div>
                  {general.gstin && (
                    <div className="text-[10px] font-semibold">
                      GSTIN: {general.gstin}
                    </div>
                  )}
                </div>

                <div className="mt-2.5 space-y-0.5 border-b border-dashed border-black pb-2 text-[10px]">
                  <div className="flex justify-between">
                    <span>Invoice:</span>
                    <span className="font-bold">{order.invoice_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{formatDateTime(order.created_at)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Type:</span>
                    <span>
                      {order.order_type.replace("_", " ")}
                      {order.table_number ? ` (${order.table_number})` : ""}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Customer:</span>
                    <span>{order.customer_name || "Walk-in Guest"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cashier:</span>
                    <span>{order.cashier_name || "Staff"}</span>
                  </div>
                </div>

                <table className="mt-2 w-full border-collapse">
                  <thead>
                    <tr className="border-b border-black text-left text-[10px]">
                      <th className="py-1">Item</th>
                      <th className="py-1 text-center">Qty</th>
                      <th className="py-1 text-right">Rate</th>
                      <th className="py-1 text-right">Amt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.id} className="border-b border-dotted border-zinc-300">
                        <td className="py-1 pr-1">
                          <div>{item.product_name}</div>
                          {item.discount_amount > 0 && (
                            <div className="text-[9px] text-zinc-600">
                              Disc: -{formatCurrency(item.discount_amount)}
                            </div>
                          )}
                        </td>
                        <td className="py-1 text-center">{item.quantity}</td>
                        <td className="py-1 text-right">{item.unit_price.toFixed(0)}</td>
                        <td className="py-1 text-right font-semibold">
                          {(item.unit_price * item.quantity - item.discount_amount).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-2.5 space-y-1 border-t border-dashed border-black pt-2">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatCurrency(order.subtotal)}</span>
                  </div>
                  {(order.item_discount_total + order.bill_discount) > 0 && (
                    <div className="flex justify-between">
                      <span>Discount</span>
                      <span>
                        -{formatCurrency(order.item_discount_total + order.bill_discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[10px] text-zinc-700">
                    <span>CGST</span>
                    <span>{formatCurrency(cgst)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-zinc-700">
                    <span>SGST</span>
                    <span>{formatCurrency(sgst)}</span>
                  </div>
                  <div className="flex justify-between border-t border-black pt-1.5 text-sm font-extrabold">
                    <span>GRAND TOTAL</span>
                    <span>{formatCurrency(order.grand_total)}</span>
                  </div>
                </div>

                <div className="mt-2.5 border-t border-dashed border-black pt-2 text-[10px]">
                  <div className="flex justify-between">
                    <span>Payment Mode:</span>
                    <span className="font-bold">{order.payment_method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className="font-bold">{order.payment_status}</span>
                  </div>
                </div>

                <div className="mt-4 border-t border-dashed border-black pt-2 text-center text-[10px]">
                  <p className="font-semibold">{thankYou}</p>
                  <p className="mt-1 text-[9px] text-zinc-500">
                    Powered by Basundi Tea Cafe POS
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
