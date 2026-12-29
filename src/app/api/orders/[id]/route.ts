import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import {
  appendAuditLog,
  deductInventoryForOrder,
  mutateDb,
  readDb,
} from "@/lib/db/store";

const updateOrderSchema = z.object({
  status: z
    .enum(["PENDING", "CONFIRMED", "PREPARING", "READY", "COMPLETED", "CANCELLED"])
    .optional(),
  cancel_reason: z.string().max(300).optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const { id } = await params;
  const db = readDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json({ order, settings: db.settings });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const { id } = await params;
  const body = await req.json();
  const parsed = updateOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const updated = await mutateDb((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) return null;

    if (parsed.data.status) {
      order.status = parsed.data.status;
      if (parsed.data.status === "CANCELLED") {
        order.cancel_reason = parsed.data.cancel_reason || "Cancelled by staff";
      }
      if (parsed.data.status === "COMPLETED" && order.payment_status === "SUCCESSFUL") {
        deductInventoryForOrder(db, order.id, auth.user.id);
      }
      // Free table on completion or cancellation
      if (
        order.table_id &&
        (parsed.data.status === "COMPLETED" || parsed.data.status === "CANCELLED")
      ) {
        const tbl = db.tables.find((t) => t.id === order.table_id);
        if (tbl && tbl.current_order_id === order.id) {
          tbl.status = "AVAILABLE";
          tbl.current_order_id = null;
        }
      }
    }
    order.updated_at = new Date().toISOString();
    appendAuditLog(db, auth.user, "UPDATE_ORDER_STATUS", "ORDER", order.id, {
      invoice_number: order.invoice_number,
      status: order.status,
      cancel_reason: order.cancel_reason,
    });
    return order;
  });

  if (!updated) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json({ order: updated });
}
