"use client";

import React from "react";
import Link from "next/link";
import { Clock, ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

export default function PendingApprovalPage() {
  return (
    <AuthShell
      title="Account Pending Approval"
      subtitle="Email verified! Waiting for administrator activation."
    >
      <div className="space-y-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/15 text-amber-400">
          <Clock className="h-8 w-8" />
        </div>
        <div className="space-y-2 text-sm text-zinc-300">
          <p>
            Your email has been verified. For security, new staff accounts require
            approval from an existing <strong>Admin</strong> before accessing the POS.
          </p>
          <p className="text-xs text-zinc-400">
            Please contact your cafe manager or administrator to activate your role.
          </p>
        </div>
        <Link
          href="/login"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-white transition hover:border-[#FF7900]/40"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Sign In
        </Link>
      </div>
    </AuthShell>
  );
}
