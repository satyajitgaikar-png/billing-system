"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, ShieldCheck, RefreshCw } from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";
import { OtpInput } from "@/components/auth/OtpInput";

const MAX_ATTEMPTS = 5;

function VerifyRecoveryContent() {
  const router = useRouter();
  const params = useSearchParams();
  const email = params.get("email") || "";
  const [otp, setOtp] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [cooldown, setCooldown] = useState(60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (attempts >= MAX_ATTEMPTS) {
      setError("Maximum attempts reached. Please resend a new recovery OTP.");
      return;
    }
    if (otp.length !== 6) {
      setError("Please enter the 6-digit recovery OTP.");
      return;
    }
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token: otp, type: "recovery" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAttempts((a) => a + 1);
        setError(data.error || "Invalid or expired recovery OTP.");
        setLoading(false);
        return;
      }
      router.replace("/reset-password");
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || !email) return;
    setResending(true);
    setError(null);
    setInfo(null);
    try {
      const res = await fetch("/api/auth/resend-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, type: "recovery" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to resend recovery OTP.");
      } else {
        setAttempts(0);
        setCooldown(60);
        setInfo("A new 6-digit recovery OTP has been sent.");
      }
    } catch {
      setError("Network error while resending OTP.");
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      title="Verify Recovery OTP"
      subtitle={email ? `Enter the 6-digit code sent to ${email}` : "Enter your 6-digit recovery OTP"}
      footer={
        <Link href="/forgot-password" className="text-[#FF9A2E] hover:underline">
          Change email address
        </Link>
      }
    >
      <form onSubmit={handleVerify} className="space-y-5">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF7900]/30 bg-[#FF7900]/15 text-[#FF9A2E]">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </div>

        <OtpInput value={otp} onChange={setOtp} disabled={loading || attempts >= MAX_ATTEMPTS} />

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
            {info}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || otp.length !== 6 || attempts >= MAX_ATTEMPTS}
          className="orange-glow-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & Continue"}
        </button>

        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Attempts: {attempts}/{MAX_ATTEMPTS}
          </span>
          <button
            type="button"
            disabled={cooldown > 0 || resending}
            onClick={handleResend}
            className="flex items-center gap-1.5 font-semibold text-[#FF9A2E] disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}

export default function VerifyRecoveryPage() {
  return (
    <Suspense fallback={null}>
      <VerifyRecoveryContent />
    </Suspense>
  );
}
