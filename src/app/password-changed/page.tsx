"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

export default function PasswordChangedPage() {
  return (
    <AuthShell
      title="Password Changed Successfully"
      subtitle="Your BASUNDI TEA CAFE account password has been updated securely."
    >
      <div className="space-y-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <p className="text-sm text-zinc-300">
          You can now sign in to the POS terminal using your new password.
        </p>
        <Link
          href="/login"
          className="orange-glow-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm"
        >
          Continue to Sign In <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </AuthShell>
  );
}
