import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/crypto";
import { createSessionResponse } from "@/lib/auth/session";
import { appendAuditLog, mutateDb } from "@/lib/db/store";

const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;

    const user = await mutateDb((db) => {
      const staff = db.staff.find(
        (s) => s.email.toLowerCase() === email && s.is_active
      );
      if (!staff || !staff.password_hash) return null;
      if (!verifyPassword(password, staff.password_hash)) return null;

      const sessionUser = {
        id: staff.id,
        employee_code: staff.employee_code,
        full_name: staff.full_name,
        email: staff.email,
        role: staff.role,
      };
      appendAuditLog(db, sessionUser, "LOGIN", "STAFF", staff.id, { email });
      return sessionUser;
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    return createSessionResponse({ user }, user);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to process login request" },
      { status: 500 }
    );
  }
}
