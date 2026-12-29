import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { roundMoney } from "@/lib/utils";

const ingredientSchema = z.object({
  name: z.string().min(2).max(100),
  sku: z.string().max(40).optional().default(""),
  unit: z.string().min(1).max(20),
  unit_cost: z.number().min(0).optional().default(0),
  min_stock_level: z.number().min(0).optional().default(0),
  current_quantity: z.number().min(0).optional().default(0),
});

const adjustmentSchema = z.object({
  ingredient_id: z.string().min(1),
  movement_type: z.enum(["PURCHASE", "ADJUSTMENT", "WASTAGE", "RETURN"]),
  quantity_change: z.number(),
  notes: z.string().max(250).optional().default(""),
});

const recipeSchema = z.object({
  product_id: z.string().min(1),
  ingredient_id: z.string().min(1),
  quantity_required: z.number().positive(),
  unit: z.string().min(1),
});

export async function GET() {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const db = readDb();
  return NextResponse.json({
    ingredients: db.ingredients,
    stock_movements: db.stock_movements.slice(0, 80),
    suppliers: db.suppliers,
    product_recipes: db.product_recipes,
    products: db.products.filter((p) => !p.is_archived),
  });
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();

  // Add/update recipe link
  if (body.action === "SAVE_RECIPE") {
    const parsed = recipeSchema.safeParse({
      ...body,
      quantity_required: Number(body.quantity_required),
    });
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const recipe = await mutateDb((db) => {
      const existing = db.product_recipes.find(
        (r) =>
          r.product_id === parsed.data.product_id &&
          r.ingredient_id === parsed.data.ingredient_id
      );
      if (existing) {
        existing.quantity_required = parsed.data.quantity_required;
        existing.unit = parsed.data.unit;
        return existing;
      }
      const created = { id: generateId(), ...parsed.data };
      db.product_recipes.push(created);
      appendAuditLog(db, auth.user, "UPSERT_RECIPE", "RECIPE", created.id, parsed.data);
      return created;
    });
    return NextResponse.json({ recipe }, { status: 201 });
  }

  // Stock adjustment / purchase
  if (body.action === "ADJUST_STOCK") {
    const parsed = adjustmentSchema.safeParse({
      ...body,
      quantity_change: Number(body.quantity_change),
    });
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const movement = await mutateDb((db) => {
      const ing = db.ingredients.find((i) => i.id === parsed.data.ingredient_id);
      if (!ing) return null;
      const delta =
        parsed.data.movement_type === "WASTAGE"
          ? -Math.abs(parsed.data.quantity_change)
          : parsed.data.movement_type === "PURCHASE"
            ? Math.abs(parsed.data.quantity_change)
            : parsed.data.quantity_change;
      const before = ing.current_quantity;
      const after = Math.max(0, roundMoney(before + delta));
      ing.current_quantity = after;
      if (parsed.data.movement_type === "PURCHASE") {
        ing.last_restocked_at = new Date().toISOString();
      }
      ing.updated_at = new Date().toISOString();

      const mov = {
        id: generateId(),
        ingredient_id: ing.id,
        ingredient_name: ing.name,
        unit: ing.unit,
        movement_type: parsed.data.movement_type,
        quantity_change: delta,
        quantity_before: before,
        quantity_after: after,
        reference_type: "MANUAL",
        reference_id: null,
        idempotency_key: null,
        notes: parsed.data.notes || `${parsed.data.movement_type} adjustment`,
        created_by: auth.user.id,
        created_at: new Date().toISOString(),
      };
      db.stock_movements.unshift(mov);
      appendAuditLog(db, auth.user, "ADJUST_STOCK", "INGREDIENT", ing.id, {
        name: ing.name,
        delta,
        after,
      });
      return mov;
    });
    if (!movement) return NextResponse.json({ error: "Ingredient not found" }, { status: 404 });
    return NextResponse.json({ movement }, { status: 201 });
  }

  // Create new ingredient
  const parsed = ingredientSchema.safeParse({
    ...body,
    unit_cost: Number(body.unit_cost ?? 0),
    min_stock_level: Number(body.min_stock_level ?? 0),
    current_quantity: Number(body.current_quantity ?? 0),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const ingredient = await mutateDb((db) => {
    const now = new Date().toISOString();
    const created = {
      id: generateId(),
      name: parsed.data.name.trim(),
      sku: parsed.data.sku || `ING-${db.ingredients.length + 1}`,
      unit: parsed.data.unit,
      unit_cost: parsed.data.unit_cost,
      min_stock_level: parsed.data.min_stock_level,
      current_quantity: parsed.data.current_quantity,
      last_restocked_at: now,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    db.ingredients.push(created);
    appendAuditLog(db, auth.user, "CREATE_INGREDIENT", "INGREDIENT", created.id, {
      name: created.name,
    });
    return created;
  });

  return NextResponse.json({ ingredient }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const recipeId = searchParams.get("recipeId");
  if (!recipeId) {
    return NextResponse.json({ error: "recipeId required" }, { status: 400 });
  }
  await mutateDb((db) => {
    db.product_recipes = db.product_recipes.filter((r) => r.id !== recipeId);
  });
  return NextResponse.json({ ok: true });
}
