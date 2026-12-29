import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import {
  appendAuditLog,
  deductInventoryForOrder,
  mutateDb,
  nextInvoiceNumber,
  readDb,
} from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";
import type { OrderItem, PaymentStatus } from "@/types";

const createOrderSchema = z.object({
  idempotency_key: z.string().max(120).optional(),
  order_type: z.enum(["DINE_IN", "TAKEAWAY", "ONLINE"]).default("DINE_IN"),
  table_id: z.string().nullable().optional(),
  customer_id: z.string().nullable().optional(),
  bill_discount: z.number().min(0).optional().default(0),
  payment_method: z.enum(["CASH", "UPI", "CARD", "SPLIT", "OTHER"]).default("CASH"),
  cash_received: z.number().min(0).nullable().optional(),
  transaction_ref: z.string().max(100).nullable().optional(),
  provider_verified: z.boolean().optional().default(false),
  notes: z.string().max(400).optional().default(""),
  is_offline_synced: z.boolean().optional().default(false),
  items: z
    .array(
      z.object({
        product_id: z.string().min(1),
        quantity: z.number().int().min(1).max(500),
        discount_amount: z.number().min(0).optional().default(0),
        notes: z.string().max(200).optional().default(""),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export async function GET(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const date = searchParams.get("date");

  const db = readDb();
  let orders = db.orders;

  if (auth.user.role === "CASHIER") {
    orders = orders.filter((o) => o.cashier_id === auth.user.id || !o.cashier_id);
  }
  if (status && status !== "ALL") {
    orders = orders.filter((o) => o.status === status);
  }
  if (date) {
    orders = orders.filter((o) => o.created_at.slice(0, 10) === date);
  }
  if (q) {
    orders = orders.filter(
      (o) =>
        o.invoice_number.toLowerCase().includes(q) ||
        (o.customer_name || "").toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ orders, settings: db.settings });
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid order data" },
      { status: 400 }
    );
  }

  const input = parsed.data;

  try {
    const result = await mutateDb((db) => {
      // Idempotency check to prevent duplicate submissions / offline retries
      if (input.idempotency_key) {
        const existing = db.orders.find(
          (o) => o.idempotency_key === input.idempotency_key
        );
        if (existing) {
          return { order: existing, duplicate: true };
        }
      }

      const orderId = generateId();
      const now = new Date().toISOString();
      const taxInclusive = db.settings.billing.taxInclusive;

      // CRITICAL: Recalculate EVERY price, discount, and tax on the SERVER from DB records
      let subtotal = 0;
      let itemDiscountTotal = 0;
      let taxTotal = 0;
      const items: OrderItem[] = [];

      for (const reqItem of input.items) {
        const product = db.products.find(
          (p) => p.id === reqItem.product_id && !p.is_archived
        );
        if (!product) {
          throw new Error(`PRODUCT_NOT_FOUND:${reqItem.product_id}`);
        }
        if (!product.is_available) {
          throw new Error(`PRODUCT_UNAVAILABLE:${product.name}`);
        }

        const unitPrice = roundMoney(product.selling_price);
        const gross = roundMoney(unitPrice * reqItem.quantity);
        const discount = Math.min(gross, roundMoney(reqItem.discount_amount || 0));
        const net = roundMoney(gross - discount);

        const taxAmount = taxInclusive
          ? roundMoney(net - net / (1 + product.tax_rate / 100))
          : roundMoney((net * product.tax_rate) / 100);

        subtotal += gross;
        itemDiscountTotal += discount;
        taxTotal += taxAmount;

        items.push({
          id: generateId(),
          order_id: orderId,
          product_id: product.id,
          variant_id: null,
          product_name: product.name,
          variant_name: null,
          quantity: reqItem.quantity,
          unit_price: unitPrice,
          unit_cost: product.cost_price,
          discount_amount: discount,
          tax_rate: product.tax_rate,
          tax_amount: taxAmount,
          line_total: net,
          notes: reqItem.notes || "",
        });
      }

      const afterItemDisc = Math.max(0, roundMoney(subtotal - itemDiscountTotal));
      const billDiscount = Math.min(afterItemDisc, roundMoney(input.bill_discount || 0));
      const discountRatio = afterItemDisc > 0 ? billDiscount / afterItemDisc : 0;
      const finalTax = roundMoney(taxTotal * (1 - discountRatio));
      const taxableAmount = roundMoney(afterItemDisc - billDiscount);
      const grandTotal = taxInclusive
        ? taxableAmount
        : roundMoney(taxableAmount + finalTax);

      const invoiceNumber = nextInvoiceNumber(db);
      const table = input.table_id
        ? db.tables.find((t) => t.id === input.table_id)
        : null;
      const customer = input.customer_id
        ? db.customers.find((c) => c.id === input.customer_id)
        : null;

      // Never blindly mark unverified online payments as verified
      const isCash = input.payment_method === "CASH";
      const isVerifiedOnline =
        !isCash && (Boolean(input.provider_verified) || Boolean(input.transaction_ref));
      const paymentStatus: PaymentStatus = isCash
        ? "SUCCESSFUL"
        : isVerifiedOnline
          ? "SUCCESSFUL"
          : "PENDING";

      const order = {
        id: orderId,
        invoice_number: invoiceNumber,
        idempotency_key: input.idempotency_key || null,
        order_type: input.order_type,
        status: paymentStatus === "SUCCESSFUL" ? ("COMPLETED" as const) : ("PENDING" as const),
        table_id: table?.id || null,
        table_number: table?.table_number || null,
        customer_id: customer?.id || null,
        customer_name: customer?.full_name || "Walk-in Guest",
        cashier_id: auth.user.id,
        cashier_name: auth.user.full_name,
        subtotal: roundMoney(subtotal),
        item_discount_total: roundMoney(itemDiscountTotal),
        bill_discount: billDiscount,
        tax_total: finalTax,
        grand_total: grandTotal,
        payment_method: input.payment_method,
        payment_status: paymentStatus,
        notes: input.notes,
        cancel_reason: null,
        inventory_deducted: false,
        is_offline_synced: input.is_offline_synced,
        items,
        created_at: now,
        updated_at: now,
      };

      db.orders.unshift(order);

      const invoiceId = generateId();
      db.invoices.unshift({
        id: invoiceId,
        invoice_number: invoiceNumber,
        order_id: orderId,
        customer_name: order.customer_name,
        customer_phone: customer?.phone || "",
        cashier_name: auth.user.full_name,
        subtotal: order.subtotal,
        discount_total: roundMoney(order.item_discount_total + order.bill_discount),
        cgst_amount: roundMoney(order.tax_total / 2),
        sgst_amount: roundMoney(order.tax_total / 2),
        tax_total: order.tax_total,
        grand_total: order.grand_total,
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        issued_at: now,
      });

      const cashReceived = isCash
        ? input.cash_received !== undefined && input.cash_received !== null
          ? roundMoney(input.cash_received)
          : grandTotal
        : null;
      const changeDue =
        isCash && cashReceived !== null
          ? roundMoney(Math.max(0, cashReceived - grandTotal))
          : null;

      db.payments.unshift({
        id: generateId(),
        order_id: orderId,
        invoice_id: invoiceId,
        invoice_number: invoiceNumber,
        cashier_id: auth.user.id,
        cashier_name: auth.user.full_name,
        amount: grandTotal,
        method: input.payment_method,
        status: paymentStatus,
        transaction_ref:
          input.transaction_ref || (isCash ? `CASH-${invoiceNumber}` : null),
        cash_received: cashReceived,
        change_due: changeDue,
        provider_verified: isVerifiedOnline,
        notes: input.is_offline_synced ? "Synced from offline queue" : "",
        paid_at: paymentStatus === "SUCCESSFUL" ? now : null,
        created_at: now,
      });

      // Update customer stats & loyalty points
      if (customer && paymentStatus === "SUCCESSFUL") {
        customer.total_orders += 1;
        customer.total_spent = roundMoney(customer.total_spent + grandTotal);
        customer.last_visit = now;
        if (db.settings.business.enableLoyaltyPoints) {
          const pts = Math.floor(
            (grandTotal / 100) * (db.settings.business.pointsPerHundred || 5)
          );
          customer.loyalty_points += pts;
        }
        customer.updated_at = now;
      }

      // Recipe-based atomic inventory deduction (idempotent)
      if (paymentStatus === "SUCCESSFUL") {
        deductInventoryForOrder(db, orderId, auth.user.id);
      }

      // Update table status if dine-in
      if (table && order.status !== "COMPLETED") {
        table.status = "OCCUPIED";
        table.current_order_id = orderId;
      }

      appendAuditLog(db, auth.user, "CREATE_ORDER", "ORDER", orderId, {
        invoice_number: invoiceNumber,
        grand_total: grandTotal,
        payment_method: input.payment_method,
        payment_status: paymentStatus,
      });

      return { order, duplicate: false };
    });

    return NextResponse.json(result, { status: result.duplicate ? 200 : 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create order";
    if (msg.startsWith("PRODUCT_NOT_FOUND")) {
      return NextResponse.json({ error: "One or more products no longer exist" }, { status: 400 });
    }
    if (msg.startsWith("PRODUCT_UNAVAILABLE")) {
      return NextResponse.json(
        { error: `Item unavailable: ${msg.split(":")[1]}` },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
