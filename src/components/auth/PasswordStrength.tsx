"use client";

import React from "react";
import { Check, X } from "lucide-react";

export function evaluatePasswordStrength(password: string) {
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const label =
    score <= 2 ? "Weak" : score === 3 ? "Fair" : score === 4 ? "Good" : "Strong";
  const color =
    score <= 2
      ? "bg-red-500"
      : score === 3
        ? "bg-amber-500"
        : score === 4
          ? "bg-[#FF9A2E]"
          : "bg-emerald-500";
  return { checks, score, label, color };
}

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const { checks, score, label, color } = evaluatePasswordStrength(password);

  return (
    <div className="mt-2 space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-400">Password strength</span>
        <span className="font-semibold text-white">{label}</span>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-full transition-all ${
              score >= n ? color : "bg-white/10"
            }`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1 text-[10px] text-zinc-400">
        <span className="flex items-center gap-1">
          {checks.length ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <X className="h-3 w-3 text-zinc-600" />
          )}
          8+ characters
        </span>
        <span className="flex items-center gap-1">
          {checks.upper ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <X className="h-3 w-3 text-zinc-600" />
          )}
          Uppercase letter
        </span>
        <span className="flex items-center gap-1">
          {checks.number ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <X className="h-3 w-3 text-zinc-600" />
          )}
          Number
        </span>
        <span className="flex items-center gap-1">
          {checks.special ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <X className="h-3 w-3 text-zinc-600" />
          )}
          Special char
        </span>
      </div>
    </div>
  );
}
