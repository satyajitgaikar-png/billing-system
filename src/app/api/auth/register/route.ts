import { NextResponse } from "next/server";
import { z } from "zod";
import { generateId, hashPassword } from "@/lib/auth/crypto";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { appendAuditLog, mutateDb } from "@/lib/db/store";
import { createSupabaseServerClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

const registerSchema = z.object({
  full_name: z.string().min(2, "Full name must be at least 2 characters").max(100),
  email: z.string().email("Valid email address is required"),
  phone: z.string().max(20).optional().default(""),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  accept_terms: z.literal(true, {
    errorMap: () => ({ message: "You must accept the Terms and Conditions" }),
  }),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`register:${ip}`, 5, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many registration attempts. Try again in ${limit.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const fullName = parsed.data.full_name.trim();
    const phone = parsed.data.phone.trim();

    if (isServerSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: parsed.data.password,
          options: {
            data: {
              full_name: fullName,
              phone,
              role: "CASHIER",
              approval_status: "PENDING",
            },
          },
        });

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }

        if (data.user && data.user.identities && data.user.identities.length === 0) {
          return NextResponse.json(
            { error: "An account with this email is already registered." },
            { status: 409 }
          );
        }

        return NextResponse.json(
          {
            ok: true,
            email,
            requiresVerification: true,
            message: "Verification OTP sent to your email address.",
          },
          { status: 201 }
        );
      }
    }

    // Local fallback when Supabase env vars are not configured
    const result = await mutateDb((db) => {
      if (db.staff.some((s) => s.email.toLowerCase() === email)) {
        return { duplicate: true as const };
      }
      const now = new Date().toISOString();
      const staff = {
        id: generateId(),
        employee_code: `BTC-${String(db.staff.length + 1).padStart(3, "0")}`,
        full_name: fullName,
        email,
        phone,
        role: "CASHIER" as const,
        salary: 0,
        joining_date: now.slice(0, 10),
        password_hash: hashPassword(parsed.data.password),
        is_active: false, // Pending email verification & admin approval
        created_at: now,
        updated_at: now,
      };
      db.staff.push(staff);
      appendAuditLog(db, null, "REGISTER_ACCOUNT", "STAFF", staff.id, {
        email,
        role: "CASHIER",
      });
      return { duplicate: false as const, staff };
    });

    if (result.duplicate) {
      return NextResponse.json(
        { error: "An account with this email is already registered." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        email,
        requiresVerification: true,
        message: "Account created. Please verify your email OTP.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to process registration." },
      { status: 500 }
    );
  }
}
