import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { readDb } from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";

export async function GET(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") || "weekly";

  const db = readDb();
  const todayStr = new Date().toISOString().slice(0, 10);

  const validOrders = db.orders.filter((o) => o.status !== "CANCELLED");
  const todayOrders = validOrders.filter((o) => o.created_at.slice(0, 10) === todayStr);

  const todaySales = roundMoney(todayOrders.reduce((s, o) => s + o.grand_total, 0));
  const avgOrderValue =
    todayOrders.length > 0 ? roundMoney(todaySales / todayOrders.length) : 0;

  const cashCollections = roundMoney(
    todayOrders
      .filter((o) => o.payment_method === "CASH" && o.payment_status === "SUCCESSFUL")
      .reduce((s, o) => s + o.grand_total, 0)
  );
  const upiCollections = roundMoney(
    todayOrders
      .filter((o) => o.payment_method === "UPI" && o.payment_status === "SUCCESSFUL")
      .reduce((s, o) => s + o.grand_total, 0)
  );

  const totalExpenses = roundMoney(db.expenses.reduce((s, e) => s + e.amount, 0));
  const todayExpenses = roundMoney(
    db.expenses
      .filter((e) => e.expense_date === todayStr)
      .reduce((s, e) => s + e.amount, 0)
  );

  const totalCogs = roundMoney(
    validOrders.reduce(
      (s, o) =>
        s + o.items.reduce((isum, i) => isum + i.unit_cost * i.quantity, 0),
      0
    )
  );
  const totalRevenue = roundMoney(validOrders.reduce((s, o) => s + o.grand_total, 0));
  const estimatedGrossProfit = roundMoney(totalRevenue - totalCogs);
  const estimatedNetProfit = roundMoney(estimatedGrossProfit - totalExpenses);

  const lowStockItems = db.ingredients.filter(
    (i) => i.is_active && i.current_quantity <= i.min_stock_level
  );

  // Payment distribution
  const payDistMap: Record<string, number> = { CASH: 0, UPI: 0, CARD: 0, OTHER: 0 };
  for (const o of validOrders) {
    const key =
      o.payment_method === "CASH" ||
      o.payment_method === "UPI" ||
      o.payment_method === "CARD"
        ? o.payment_method
        : "OTHER";
    payDistMap[key] = roundMoney((payDistMap[key] || 0) + o.grand_total);
  }
  const paymentDistribution = Object.entries(payDistMap).map(([name, value]) => ({
    name,
    value,
  }));

  // Best-selling products
  const prodMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of validOrders) {
    for (const item of o.items) {
      const existing = prodMap.get(item.product_id) || {
        name: item.product_name,
        qty: 0,
        revenue: 0,
      };
      existing.qty += item.quantity;
      existing.revenue = roundMoney(existing.revenue + item.line_total);
      prodMap.set(item.product_id, existing);
    }
  }
  const bestSellers = Array.from(prodMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // Sales chart series
  const salesChart: { label: string; sales: number; orders: number }[] = [];
  const days = range === "daily" ? 1 : range === "monthly" ? 30 : range === "yearly" ? 12 : 7;

  if (range === "yearly") {
    const now = new Date();
    for (let m = 11; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const ym = d.toISOString().slice(0, 7);
      const matched = validOrders.filter((o) => o.created_at.slice(0, 7) === ym);
      salesChart.push({
        label: d.toLocaleDateString("en-IN", { month: "short" }),
        sales: roundMoney(matched.reduce((s, o) => s + o.grand_total, 0)),
        orders: matched.length,
      });
    }
  } else {
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const matched = validOrders.filter((o) => o.created_at.slice(0, 10) === dateStr);
      salesChart.push({
        label:
          days === 1
            ? "Today"
            : d.toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
              }),
        sales: roundMoney(matched.reduce((s, o) => s + o.grand_total, 0)),
        orders: matched.length,
      });
    }
  }

  const pendingOrdersCount = db.orders.filter((o) =>
    ["PENDING", "CONFIRMED", "PREPARING", "READY"].includes(o.status)
  ).length;
  const failedPaymentsCount = db.payments.filter((p) => p.status === "FAILED").length;

  return NextResponse.json({
    stats: {
      todaySales,
      todayOrders: todayOrders.length,
      avgOrderValue,
      totalProducts: db.products.filter((p) => !p.is_archived).length,
      lowStockCount: lowStockItems.length,
      totalExpenses,
      todayExpenses,
      estimatedGrossProfit,
      estimatedNetProfit,
      cashCollections,
      upiCollections,
      pendingOrdersCount,
      failedPaymentsCount,
    },
    salesChart,
    bestSellers,
    paymentDistribution,
    recentOrders: db.orders.slice(0, 8),
    lowStockItems: lowStockItems.slice(0, 6),
    alerts: [
      ...lowStockItems.map((i) => ({
        type: "LOW_STOCK",
        title: `Low Stock: ${i.name}`,
        message: `${i.current_quantity} ${i.unit} left (min ${i.min_stock_level} ${i.unit})`,
      })),
      ...(pendingOrdersCount > 0
        ? [
            {
              type: "PENDING_ORDERS",
              title: `${pendingOrdersCount} Active Order(s)`,
              message: "Orders currently in kitchen / preparation queue",
            },
          ]
        : []),
      ...(failedPaymentsCount > 0
        ? [
            {
              type: "FAILED_PAYMENT",
              title: `${failedPaymentsCount} Failed Payment(s)`,
              message: "Review payment records for reconciliation",
            },
          ]
        : []),
    ],
  });
}
