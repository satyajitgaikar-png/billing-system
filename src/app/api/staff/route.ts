import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId, hashPassword } from "@/lib/auth/crypto";
import { requireRole } from "@/lib/auth/session";
import { appendAuditLog, mutateDb, readDb } from "@/lib/db/store";

const staffSchema = z.object({
  full_name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(20).optional().default(""),
  role: z.enum(["ADMIN", "MANAGER", "CASHIER"]),
  salary: z.number().min(0).optional().default(0),
  joining_date: z.string().optional(),
  password: z.string().min(6).max(64),
});

export async function GET() {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const db = readDb();
  const safeStaff = db.staff.map(({ password_hash: _ph, ...rest }) => rest);
  return NextResponse.json({ staff: safeStaff });
}

export async function POST(req: Request) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const parsed = staffSchema.safeParse({ ...body, salary: Number(body.salary ?? 0) });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  }

  const created = await mutateDb((db) => {
    const email = parsed.data.email.trim().toLowerCase();
    if (db.staff.some((s) => s.email.toLowerCase() === email)) {
      return null;
    }
    const now = new Date().toISOString();
    const member = {
      id: generateId(),
      employee_code: `BTC-${String(db.staff.length + 1).padStart(3, "0")}`,
      full_name: parsed.data.full_name.trim(),
      email,
      phone: parsed.data.phone,
      role: parsed.data.role,
      salary: parsed.data.salary,
      joining_date: parsed.data.joining_date || now.slice(0, 10),
      password_hash: hashPassword(parsed.data.password),
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    db.staff.push(member);
    appendAuditLog(db, auth.user, "CREATE_STAFF", "STAFF", member.id, {
      email,
      role: member.role,
    });
    const { password_hash: _ph, ...safe } = member;
    return safe;
  });

  if (!created) {
    return NextResponse.json({ error: "Email already exists" }, { status: 409 });
  }
  return NextResponse.json({ staff: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const auth = await requireRole(["ADMIN"]);
  if ("error" in auth) return auth.error;

  const body = await req.json();
  const { id, is_active, role, salary } = body;
  if (!id) return NextResponse.json({ error: "Staff ID required" }, { status: 400 });

  const updated = await mutateDb((db) => {
    const member = db.staff.find((s) => s.id === id);
    if (!member) return null;
    if (typeof is_active === "boolean") member.is_active = is_active;
    if (role && ["ADMIN", "MANAGER", "CASHIER"].includes(role)) member.role = role;
    if (salary !== undefined) member.salary = Math.max(0, Number(salary));
    member.updated_at = new Date().toISOString();
    appendAuditLog(db, auth.user, "UPDATE_STAFF", "STAFF", member.id, {
      role: member.role,
      is_active: member.is_active,
    });
    const { password_hash: _ph, ...safe } = member;
    return safe;
  });

  if (!updated) return NextResponse.json({ error: "Staff not found" }, { status: 404 });
  return NextResponse.json({ staff: updated });
}
