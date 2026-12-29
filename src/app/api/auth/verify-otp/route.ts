import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { createSupabaseServerClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

const verifySchema = z.object({
  email: z.string().email(),
  token: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit numeric OTP"),
  type: z.enum(["signup", "recovery"]),
});

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const limit = checkRateLimit(`verify:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many verification attempts. Try again in ${limit.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid OTP" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const { token, type } = parsed.data;

    if (!isServerSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local for live email OTP verification.",
        },
        { status: 503 }
      );
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase client unavailable" }, { status: 500 });
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("expired")) {
        return NextResponse.json(
          { error: "This OTP has expired. Please request a new code." },
          { status: 400 }
        );
      }
      return NextResponse.json(
        { error: "Invalid OTP code. Please check your email and try again." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      verified: true,
      user: data.user ? { id: data.user.id, email: data.user.email } : null,
    });
  } catch {
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
