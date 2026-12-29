import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import {
  appendAuditLog,
  deductInventoryForOrder,
  mutateDb,
  readDb,
} from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";

const refundSchema = z.object({
  action: z.literal("REFUND"),
  payment_id: z.string().min(1),
  amount: z.number().positive(),
  reason: z.string().min(3).max(300),
});

const verifySchema = z.object({
  action: z.literal("VERIFY"),
  payment_id: z.string().min(1),
  transaction_ref: z.string().min(3).max(100),
});

export async function GET() {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const db = readDb();
  const payments =
    auth.user.role === "CASHIER"
      ? db.payments.filter((p) => p.cashier_id === auth.user.id || !p.cashier_id)
      : db.payments;

  return NextResponse.json({ payments, refunds: db.payment_refunds });
}

export async function POST(req: Request) {
  const body = await req.json();

  if (body.action === "VERIFY") {
    const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
    if ("error" in auth) return auth.error;

    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const updated = await mutateDb((db) => {
      const payment = db.payments.find((p) => p.id === parsed.data.payment_id);
      if (!payment) return null;
      payment.status = "SUCCESSFUL";
      payment.provider_verified = true;
      payment.transaction_ref = parsed.data.transaction_ref.trim();
      payment.paid_at = new Date().toISOString();

      const order = db.orders.find((o) => o.id === payment.order_id);
      if (order) {
        order.payment_status = "SUCCESSFUL";
        order.status = "COMPLETED";
        order.updated_at = new Date().toISOString();
        deductInventoryForOrder(db, order.id, auth.user.id);
      }
      appendAuditLog(db, auth.user, "VERIFY_PAYMENT", "PAYMENT", payment.id, {
        ref: payment.transaction_ref,
        amount: payment.amount,
      });
      return payment;
    });

    if (!updated) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    return NextResponse.json({ payment: updated });
  }

  if (body.action === "REFUND") {
    const auth = await requireRole(["ADMIN", "MANAGER"]);
    if ("error" in auth) return auth.error;

    const parsed = refundSchema.safeParse({ ...body, amount: Number(body.amount) });
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const result = await mutateDb((db) => {
      const payment = db.payments.find((p) => p.id === parsed.data.payment_id);
      if (!payment) return { error: "Payment not found", status: 404 };
      const alreadyRefunded = db.payment_refunds
        .filter((r) => r.payment_id === payment.id)
        .reduce((s, r) => s + r.amount, 0);
      if (roundMoney(alreadyRefunded + parsed.data.amount) > payment.amount) {
        return { error: "Refund exceeds original payment amount", status: 400 };
      }

      const refund = {
        id: generateId(),
        payment_id: payment.id,
        order_id: payment.order_id,
        amount: roundMoney(parsed.data.amount),
        reason: parsed.data.reason.trim(),
        processed_by: auth.user.id,
        refund_ref: `REF-${Date.now().toString().slice(-6)}`,
        created_at: new Date().toISOString(),
      };
      db.payment_refunds.unshift(refund);

      const newTotalRefunded = roundMoney(alreadyRefunded + refund.amount);
      payment.status =
        newTotalRefunded >= payment.amount ? "REFUNDED" : "PARTIALLY_REFUNDED";

      const order = db.orders.find((o) => o.id === payment.order_id);
      if (order) {
        order.payment_status = payment.status;
        order.updated_at = new Date().toISOString();
      }
      appendAuditLog(db, auth.user, "PROCESS_REFUND", "PAYMENT", payment.id, {
        amount: refund.amount,
        reason: refund.reason,
      });
      return { refund, payment };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported payment action" }, { status: 400 });
}
