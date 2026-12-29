import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb } from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";

const updateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  sku: z.string().min(2).max(40).optional(),
  category_id: z.string().min(1).optional(),
  description: z.string().max(400).optional(),
  image_url: z.string().max(500).optional(),
  selling_price: z.number().min(0).optional(),
  cost_price: z.number().min(0).optional(),
  tax_rate: z.number().min(0).max(100).optional(),
  tax_category: z.string().max(30).optional(),
  is_available: z.boolean().optional(),
  is_archived: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const { id } = await params;
  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const updated = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === id);
    if (!product) return null;
    if (parsed.data.name !== undefined) product.name = parsed.data.name.trim();
    if (parsed.data.sku !== undefined) product.sku = parsed.data.sku.trim().toUpperCase();
    if (parsed.data.category_id !== undefined) product.category_id = parsed.data.category_id;
    if (parsed.data.description !== undefined) product.description = parsed.data.description;
    if (parsed.data.image_url !== undefined) product.image_url = parsed.data.image_url;
    if (parsed.data.selling_price !== undefined) product.selling_price = roundMoney(parsed.data.selling_price);
    if (parsed.data.cost_price !== undefined) product.cost_price = roundMoney(parsed.data.cost_price);
    if (parsed.data.tax_rate !== undefined) product.tax_rate = parsed.data.tax_rate;
    if (parsed.data.tax_category !== undefined) product.tax_category = parsed.data.tax_category;
    if (parsed.data.is_available !== undefined) product.is_available = parsed.data.is_available;
    if (parsed.data.is_archived !== undefined) product.is_archived = parsed.data.is_archived;
    product.updated_at = new Date().toISOString();

    appendAuditLog(db, auth.user, "UPDATE_PRODUCT", "PRODUCT", product.id, {
      name: product.name,
      selling_price: product.selling_price,
    });
    return product;
  });

  if (!updated) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ product: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const { id } = await params;
  // Soft archive to preserve historical invoice integrity
  const updated = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === id);
    if (!product) return null;
    product.is_archived = true;
    product.is_available = false;
    product.updated_at = new Date().toISOString();
    appendAuditLog(db, auth.user, "ARCHIVE_PRODUCT", "PRODUCT", product.id, {
      name: product.name,
    });
    return product;
  });

  if (!updated) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, product: updated });
}
