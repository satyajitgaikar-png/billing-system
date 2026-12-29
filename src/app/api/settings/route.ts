import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";

export async function GET() {
  const auth = await requireRole(["ADMIN", "MANAGER", "CASHIER"]);
  if ("error" in auth) return auth.error;

  const db = readDb();
  return NextResponse.json({
    settings: db.settings,
    audit_logs: auth.user.role === "ADMIN" ? db.audit_logs.slice(0, 50) : [],
  });
}

export async function PUT(req: Request) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const updated = await mutateDb((db) => {
    if (body.general) db.settings.general = { ...db.settings.general, ...body.general };
    if (body.billing) db.settings.billing = { ...db.settings.billing, ...body.billing };
    if (body.business) db.settings.business = { ...db.settings.business, ...body.business };
    appendAuditLog(db, auth.user, "UPDATE_SETTINGS", "SETTINGS", "global");
    return db.settings;
  });

  return NextResponse.json({ settings: updated });
}
