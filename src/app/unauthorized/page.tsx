"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

export default function UnauthorizedPage() {
  return (
    <AuthShell
      title="Unauthorized Access"
      subtitle="You do not have permission to view this resource."
    >
      <div className="space-y-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/15 text-red-400">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <p className="text-sm text-zinc-300">
          Your current role does not grant access to this section. If you believe this is
          an error, ask an Administrator to review your permissions.
        </p>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/dashboard"
            className="orange-glow-btn flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm"
          >
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <Link
            href="/login"
            className="flex h-11 flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-white"
          >
            Switch Account
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
