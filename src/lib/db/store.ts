import fs from "fs";
import path from "path";
import { generateId } from "@/lib/auth/crypto";
import { createInitialSeedData } from "@/lib/db/seed-data";
import { roundMoney } from "@/lib/utils";
import type { DatabaseSchema, SessionUser } from "@/types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "basundi-db.json");

let writeQueue: Promise<void> = Promise.resolve();

function ensureDbFile(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createInitialSeedData();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
  const raw = fs.readFileSync(DB_FILE, "utf8");
  return JSON.parse(raw) as DatabaseSchema;
}

export function readDb(): DatabaseSchema {
  return ensureDbFile();
}

export async function mutateDb<T>(
  fn: (db: DatabaseSchema) => T | Promise<T>
): Promise<T> {
  let result!: T;
  const run = async () => {
    const db = ensureDbFile();
    result = await fn(db);
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmpFile, DB_FILE);
  };
  writeQueue = writeQueue.then(run, run);
  await writeQueue;
  return result;
}

export function nextInvoiceNumber(db: DatabaseSchema): string {
  db.invoice_counter += 1;
  const prefix = db.settings.billing.invoicePrefix || "BTC";
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(db.invoice_counter).padStart(6, "0")}`;
}

export function appendAuditLog(
  db: DatabaseSchema,
  actor: SessionUser | null,
  action: string,
  entity_type: string,
  entity_id: string | null,
  details: Record<string, unknown> = {}
) {
  db.audit_logs.unshift({
    id: generateId(),
    actor_id: actor?.id ?? null,
    actor_name: actor?.full_name ?? "System",
    actor_role: actor?.role ?? null,
    action,
    entity_type,
    entity_id,
    details,
    created_at: new Date().toISOString(),
  });
  if (db.audit_logs.length > 500) {
    db.audit_logs = db.audit_logs.slice(0, 500);
  }
}

export function deductInventoryForOrder(
  db: DatabaseSchema,
  orderId: string,
  actorId: string | null
) {
  const order = db.orders.find((o) => o.id === orderId);
  if (!order || order.inventory_deducted) return;

  for (const item of order.items) {
    const recipes = db.product_recipes.filter((r) => r.product_id === item.product_id);
    for (const recipe of recipes) {
      const idemKey = `order:${order.id}:ing:${recipe.ingredient_id}`;
      if (db.stock_movements.some((m) => m.idempotency_key === idemKey)) continue;

      const ing = db.ingredients.find((i) => i.id === recipe.ingredient_id);
      if (!ing) continue;

      const deductQty = roundMoney(recipe.quantity_required * item.quantity);
      const before = ing.current_quantity;
      const after = Math.max(0, roundMoney(before - deductQty));
      ing.current_quantity = after;
      ing.updated_at = new Date().toISOString();

      db.stock_movements.unshift({
        id: generateId(),
        ingredient_id: ing.id,
        ingredient_name: ing.name,
        unit: ing.unit,
        movement_type: "SALE_DEDUCTION",
        quantity_change: -deductQty,
        quantity_before: before,
        quantity_after: after,
        reference_type: "ORDER",
        reference_id: order.id,
        idempotency_key: idemKey,
        notes: `Auto-deducted for invoice ${order.invoice_number}`,
        created_by: actorId,
        created_at: new Date().toISOString(),
      });
    }
  }

  order.inventory_deducted = true;
}
