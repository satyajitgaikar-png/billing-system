import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";

const customerSchema = z.object({
  id: z.string().optional(),
  full_name: z.string().min(2).max(100),
  phone: z.string().min(7).max(20),
  email: z.string().email().optional().or(z.literal("")),
  default_discount_pct: z.number().min(0).max(50).optional().default(0),
  notes: z.string().max(300).optional().default(""),
});

export async function GET(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const db = readDb();
  let customers = db.customers;
  if (q) {
    customers = customers.filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }
  return NextResponse.json({ customers });
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = customerSchema.safeParse({
    ...body,
    default_discount_pct: Number(body.default_discount_pct ?? 0),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const created = await mutateDb((db) => {
    if (db.customers.some((c) => c.phone === parsed.data.phone.trim())) {
      return null;
    }
    const now = new Date().toISOString();
    const customer = {
      id: generateId(),
      full_name: parsed.data.full_name.trim(),
      phone: parsed.data.phone.trim(),
      email: parsed.data.email || "",
      loyalty_points: 0,
      default_discount_pct: parsed.data.default_discount_pct,
      total_orders: 0,
      total_spent: 0,
      last_visit: null,
      notes: parsed.data.notes,
      created_at: now,
      updated_at: now,
    };
    db.customers.unshift(customer);
    appendAuditLog(db, auth.user, "CREATE_CUSTOMER", "CUSTOMER", customer.id, {
      name: customer.full_name,
    });
    return customer;
  });

  if (!created) {
    return NextResponse.json(
      { error: "Customer with this phone number already exists" },
      { status: 409 }
    );
  }
  return NextResponse.json({ customer: created }, { status: 201 });
}

export async function PUT(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = customerSchema.extend({ id: z.string().min(1) }).safeParse({
    ...body,
    default_discount_pct: Number(body.default_discount_pct ?? 0),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const updated = await mutateDb((db) => {
    const c = db.customers.find((item) => item.id === parsed.data.id);
    if (!c) return null;
    c.full_name = parsed.data.full_name.trim();
    c.phone = parsed.data.phone.trim();
    c.email = parsed.data.email || "";
    c.default_discount_pct = parsed.data.default_discount_pct;
    c.notes = parsed.data.notes;
    c.updated_at = new Date().toISOString();
    appendAuditLog(db, auth.user, "UPDATE_CUSTOMER", "CUSTOMER", c.id, {
      name: c.full_name,
    });
    return c;
  });

  if (!updated) return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  return NextResponse.json({ customer: updated });
}
