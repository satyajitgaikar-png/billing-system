import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";

const productSchema = z.object({
  name: z.string().min(2).max(100),
  sku: z.string().min(2).max(40),
  category_id: z.string().min(1),
  description: z.string().max(400).optional().default(""),
  image_url: z.string().max(500).optional().default(""),
  selling_price: z.number().min(0),
  cost_price: z.number().min(0).optional().default(0),
  tax_rate: z.number().min(0).max(100).optional().default(5),
  tax_category: z.string().max(30).optional().default("GST 5%"),
  is_available: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const includeArchived = searchParams.get("includeArchived") === "true";
  const db = readDb();

  const products = db.products.filter((p) => includeArchived || !p.is_archived);
  return NextResponse.json({
    products,
    categories: db.categories,
    tables: db.tables,
    settings: db.settings,
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = productSchema.safeParse({
    ...body,
    selling_price: Number(body.selling_price),
    cost_price: Number(body.cost_price ?? 0),
    tax_rate: Number(body.tax_rate ?? 5),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const created = await mutateDb((db) => {
    if (db.products.some((p) => p.sku.toLowerCase() === parsed.data.sku.toLowerCase())) {
      return "DUPLICATE";
    }
    const now = new Date().toISOString();
    const product = {
      id: generateId(),
      category_id: parsed.data.category_id,
      name: parsed.data.name.trim(),
      sku: parsed.data.sku.trim().toUpperCase(),
      description: parsed.data.description,
      image_url: parsed.data.image_url,
      selling_price: roundMoney(parsed.data.selling_price),
      cost_price: roundMoney(parsed.data.cost_price),
      tax_rate: parsed.data.tax_rate,
      tax_category: parsed.data.tax_category,
      is_available: parsed.data.is_available,
      is_archived: false,
      created_at: now,
      updated_at: now,
    };
    db.products.push(product);
    appendAuditLog(db, auth.user, "CREATE_PRODUCT", "PRODUCT", product.id, {
      name: product.name,
      price: product.selling_price,
    });
    return product;
  });

  if (created === "DUPLICATE") {
    return NextResponse.json({ error: "Product SKU already exists" }, { status: 409 });
  }
  return NextResponse.json({ product: created }, { status: 201 });
}
