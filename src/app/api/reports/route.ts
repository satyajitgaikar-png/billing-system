import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { readDb } from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";

export async function GET(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from") || "2000-01-01";
  const to = searchParams.get("to") || "2099-12-31";

  const db = readDb();
  const allOrders = db.orders.filter((o) => {
    const d = o.created_at.slice(0, 10);
    return d >= from && d <= to;
  });
  const validOrders = allOrders.filter((o) => o.status !== "CANCELLED");
  const cancelledOrders = allOrders.filter((o) => o.status === "CANCELLED");

  const revenue = roundMoney(validOrders.reduce((s, o) => s + o.grand_total, 0));
  const taxCollected = roundMoney(validOrders.reduce((s, o) => s + o.tax_total, 0));
  const discountsGiven = roundMoney(
    validOrders.reduce((s, o) => s + o.item_discount_total + o.bill_discount, 0)
  );
  const cogs = roundMoney(
    validOrders.reduce(
      (s, o) => s + o.items.reduce((isum, i) => isum + i.unit_cost * i.quantity, 0),
      0
    )
  );
  const expenses = db.expenses.filter(
    (e) => e.expense_date >= from && e.expense_date <= to
  );
  const totalExpenses = roundMoney(expenses.reduce((s, e) => s + e.amount, 0));
  const grossProfit = roundMoney(revenue - cogs);
  const netProfit = roundMoney(grossProfit - totalExpenses);

  // Category-wise sales
  const catMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of validOrders) {
    for (const item of o.items) {
      const prod = db.products.find((p) => p.id === item.product_id);
      const catName =
        db.categories.find((c) => c.id === prod?.category_id)?.name || "Other";
      const cur = catMap.get(catName) || { name: catName, qty: 0, revenue: 0 };
      cur.qty += item.quantity;
      cur.revenue = roundMoney(cur.revenue + item.line_total);
      catMap.set(catName, cur);
    }
  }

  // Product-wise sales
  const prodMap = new Map<
    string,
    { name: string; qty: number; revenue: number; cost: number; profit: number }
  >();
  for (const o of validOrders) {
    for (const item of o.items) {
      const cur = prodMap.get(item.product_id) || {
        name: item.product_name,
        qty: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      cur.qty += item.quantity;
      cur.revenue = roundMoney(cur.revenue + item.line_total);
      cur.cost = roundMoney(cur.cost + item.unit_cost * item.quantity);
      cur.profit = roundMoney(cur.revenue - cur.cost);
      prodMap.set(item.product_id, cur);
    }
  }

  // Staff-wise sales
  const staffMap = new Map<string, { name: string; orders: number; revenue: number }>();
  for (const o of validOrders) {
    const key = o.cashier_name || "Staff";
    const cur = staffMap.get(key) || { name: key, orders: 0, revenue: 0 };
    cur.orders += 1;
    cur.revenue = roundMoney(cur.revenue + o.grand_total);
    staffMap.set(key, cur);
  }

  const cashCollections = roundMoney(
    validOrders
      .filter((o) => o.payment_method === "CASH")
      .reduce((s, o) => s + o.grand_total, 0)
  );
  const upiCollections = roundMoney(
    validOrders
      .filter((o) => o.payment_method === "UPI")
      .reduce((s, o) => s + o.grand_total, 0)
  );
  const cardCollections = roundMoney(
    validOrders
      .filter((o) => o.payment_method === "CARD")
      .reduce((s, o) => s + o.grand_total, 0)
  );

  const refundTotal = roundMoney(
    db.payment_refunds
      .filter((r) => {
        const d = r.created_at.slice(0, 10);
        return d >= from && d <= to;
      })
      .reduce((s, r) => s + r.amount, 0)
  );

  return NextResponse.json({
    summary: {
      totalOrders: validOrders.length,
      cancelledOrders: cancelledOrders.length,
      revenue,
      cogs,
      taxCollected,
      discountsGiven,
      totalExpenses,
      grossProfit,
      netProfit,
      cashCollections,
      upiCollections,
      cardCollections,
      refundTotal,
    },
    categorySales: Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue),
    productSales: Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue),
    staffSales: Array.from(staffMap.values()).sort((a, b) => b.revenue - a.revenue),
    orders: allOrders,
  });
}
