import { NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import { createSupabaseServerClient, isServerSupabaseConfigured } from "@/lib/supabase/server";

const resendSchema = z.object({
  email: z.string().email("Valid email address is required"),
  type: z.enum(["signup", "recovery"]),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const limit = checkRateLimit(`resend:${email}`, 3, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Please wait ${limit.retryAfterSec}s before requesting another OTP.` },
        { status: 429 }
      );
    }

    if (!isServerSupabaseConfigured()) {
      return NextResponse.json(
        {
          error:
            "Supabase Auth is not configured yet. Configure Supabase & SMTP in .env.local to send live OTP emails.",
        },
        { status: 503 }
      );
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase client unavailable" }, { status: 500 });
    }

    if (parsed.data.type === "signup") {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    } else {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
      if (error) {
        // Generic message to prevent email enumeration
        return NextResponse.json({
          ok: true,
          message: "If an account exists for this email, a recovery OTP has been sent.",
        });
      }
    }

    return NextResponse.json({
      ok: true,
      message: "A new 6-digit OTP has been sent to your email.",
    });
  } catch {
    return NextResponse.json({ error: "Failed to resend OTP" }, { status: 500 });
  }
}
