import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";
import { slugify } from "@/lib/utils";

const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2).max(60),
  description: z.string().max(200).optional().default(""),
  icon: z.string().max(40).optional().default("Coffee"),
  sort_order: z.number().int().min(0).optional().default(0),
  is_active: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const db = readDb();
  const categories = [...db.categories].sort((a, b) => a.sort_order - b.sort_order);
  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const now = new Date().toISOString();
  const category = await mutateDb((db) => {
    const slug = slugify(parsed.data.name);
    if (db.categories.some((c) => c.slug === slug)) {
      throw new Error("DUPLICATE");
    }
    const created = {
      id: generateId(),
      name: parsed.data.name.trim(),
      slug,
      description: parsed.data.description,
      icon: parsed.data.icon,
      sort_order: parsed.data.sort_order || db.categories.length + 1,
      is_active: parsed.data.is_active,
      created_at: now,
      updated_at: now,
    };
    db.categories.push(created);
    appendAuditLog(db, auth.user, "CREATE_CATEGORY", "CATEGORY", created.id, { name: created.name });
    return created;
  }).catch((e) => {
    if (e.message === "DUPLICATE") return null;
    throw e;
  });

  if (!category) {
    return NextResponse.json({ error: "Category already exists" }, { status: 409 });
  }

  return NextResponse.json({ category }, { status: 201 });
}

export async function PUT(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = categorySchema.extend({ id: z.string().min(1) }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const updated = await mutateDb((db) => {
    const cat = db.categories.find((c) => c.id === parsed.data.id);
    if (!cat) return null;
    cat.name = parsed.data.name.trim();
    cat.slug = slugify(parsed.data.name);
    cat.description = parsed.data.description;
    cat.icon = parsed.data.icon;
    cat.sort_order = parsed.data.sort_order;
    cat.is_active = parsed.data.is_active;
    cat.updated_at = new Date().toISOString();
    appendAuditLog(db, auth.user, "UPDATE_CATEGORY", "CATEGORY", cat.id, { name: cat.name });
    return cat;
  });

  if (!updated) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }
  return NextResponse.json({ category: updated });
}

export async function DELETE(req: Request) {
  const auth = await requireRole(["ADMIN", "MANAGER"]);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Category ID required" }, { status: 400 });

  const result = await mutateDb((db) => {
    const hasProducts = db.products.some((p) => p.category_id === id && !p.is_archived);
    if (hasProducts) return "IN_USE";
    const idx = db.categories.findIndex((c) => c.id === id);
    if (idx === -1) return "NOT_FOUND";
    const [removed] = db.categories.splice(idx, 1);
    appendAuditLog(db, auth.user, "DELETE_CATEGORY", "CATEGORY", id, { name: removed.name });
    return "OK";
  });

  if (result === "IN_USE") {
    return NextResponse.json(
      { error: "Cannot delete category that has active products" },
      { status: 409 }
    );
  }
  if (result === "NOT_FOUND") {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
