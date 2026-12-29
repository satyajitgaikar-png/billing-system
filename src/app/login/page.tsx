"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Eye,
  EyeOff,
} from "lucide-react";
import { AuthShell } from "@/components/auth/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@basunditeacafe.in");
  const [password, setPassword] = useState("admin123");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(false);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Invalid email or password";
        if (msg.toLowerCase().includes("verify")) {
          setUnverifiedEmail(true);
          setError("Please verify your email address before logging in.");
        } else {
          setError(msg);
        }
        setLoading(false);
        return;
      }
      router.replace("/dashboard");
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const quickFill = (roleEmail: string, rolePass: string) => {
    setEmail(roleEmail);
    setPassword(rolePass);
    setError(null);
    setUnverifiedEmail(false);
  };

  return (
    <AuthShell
      title="Staff Sign In"
      subtitle="BASUNDI TEA CAFE — POS & Management Portal"
      footer={
        <span>
          New staff member?{" "}
          <Link href="/register" className="font-semibold text-[#FF9A2E] hover:underline">
            Create an account
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Email Address
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="email"
              required
              suppressHydrationWarning
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@basunditeacafe.in"
              className="input-glass h-11 w-full pl-10 pr-4 text-sm"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300">Password</label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#FF9A2E] hover:underline"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type={showPassword ? "text" : "password"}
              required
              suppressHydrationWarning
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-glass h-11 w-full pl-10 pr-10 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-400">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="accent-[#FF7900]"
          />
          Remember me on this terminal
        </label>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
            <p>{error}</p>
            {unverifiedEmail && (
              <Link
                href={`/verify-email?email=${encodeURIComponent(email)}`}
                className="mt-1.5 inline-block font-semibold text-[#FF9A2E] underline"
              >
                Resend verification OTP →
              </Link>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="orange-glow-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              Sign In to POS <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-white/10 pt-5">
        <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          <ShieldCheck className="h-3.5 w-3.5 text-[#FF9A2E]" /> Quick Demo Accounts
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => quickFill("admin@basunditeacafe.in", "admin123")}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-2 text-xs font-medium text-zinc-300 transition hover:border-[#FF7900]/40 hover:text-[#FF9A2E]"
          >
            Admin
          </button>
          <button
            type="button"
            onClick={() => quickFill("manager@basunditeacafe.in", "manager123")}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-2 text-xs font-medium text-zinc-300 transition hover:border-[#FF7900]/40 hover:text-[#FF9A2E]"
          >
            Manager
          </button>
          <button
            type="button"
            onClick={() => quickFill("cashier@basunditeacafe.in", "cashier123")}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-2 text-xs font-medium text-zinc-300 transition hover:border-[#FF7900]/40 hover:text-[#FF9A2E]"
          >
            Cashier
          </button>
        </div>
      </div>
    </AuthShell>
  );
}
