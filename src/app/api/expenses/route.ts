import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";

const expenseSchema = z.object({
  id: z.string().optional(),
  category_id: z.string().min(1),
  title: z.string().min(2).max(120),
  description: z.string().max(400).optional().default(""),
  amount: z.number().positive(),
  expense_date: z.string().min(8),
  payment_method: z.enum(["CASH", "UPI", "CARD", "SPLIT", "OTHER"]).default("CASH"),
  receipt_url: z.string().max(400).optional().default(""),
});

export async function GET() {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const db = readDb();
  const expenses = db.expenses.map((e) => ({
    ...e,
    category_name:
      db.expense_categories.find((c) => c.id === e.category_id)?.name || "Other",
  }));
  return NextResponse.json({
    expenses,
    categories: db.expense_categories,
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = expenseSchema.safeParse({ ...body, amount: Number(body.amount) });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const created = await mutateDb((db) => {
    const now = new Date().toISOString();
    const expense = {
      id: generateId(),
      category_id: parsed.data.category_id,
      title: parsed.data.title.trim(),
      description: parsed.data.description,
      amount: roundMoney(parsed.data.amount),
      expense_date: parsed.data.expense_date,
      payment_method: parsed.data.payment_method,
      receipt_url: parsed.data.receipt_url,
      created_by: auth.user.id,
      created_at: now,
      updated_at: now,
    };
    db.expenses.unshift(expense);
    appendAuditLog(db, auth.user, "CREATE_EXPENSE", "EXPENSE", expense.id, {
      title: expense.title,
      amount: expense.amount,
    });
    return expense;
  });

  return NextResponse.json({ expense: created }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Expense ID required" }, { status: 400 });

  await mutateDb((db) => {
    const idx = db.expenses.findIndex((e) => e.id === id);
    if (idx !== -1) {
      const [removed] = db.expenses.splice(idx, 1);
      appendAuditLog(db, auth.user, "DELETE_EXPENSE", "EXPENSE", id, {
        title: removed.title,
        amount: removed.amount,
      });
    }
  });
  return NextResponse.json({ ok: true });
}
