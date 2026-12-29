"use client";

import React from "react";
import { BasundiLogo } from "@/components/ui/logo";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4 py-10">
      {/* Animated Liquid Glass Spotlight & Floating Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 top-1/4 h-72 w-72 animate-pulse rounded-full bg-[#FF7900]/15 blur-[90px]" />
        <div className="absolute -right-24 bottom-1/4 h-80 w-80 animate-pulse rounded-full bg-[#FF9A2E]/12 blur-[100px]" />
      </div>

      <div className="relative w-full max-w-md">
        {/* Animated Glowing Border Frame */}
        <div className="group relative rounded-[22px] p-[1px] bg-gradient-to-br from-[#FF7900]/50 via-white/15 to-[#FF9A2E]/30 shadow-[0_0_50px_rgba(255,121,0,0.14)] transition-all duration-500 hover:shadow-[0_0_65px_rgba(255,121,0,0.22)]">
          <div className="relative overflow-hidden rounded-[21px] bg-[#0B0B0B]/92 p-7 backdrop-blur-2xl sm:p-8">
            {/* Subtle top-right liquid sheen */}
            <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-[#FF7900]/20 blur-3xl transition-transform duration-700 group-hover:scale-125" />

            <div className="relative mb-6 flex flex-col items-center text-center">
              <BasundiLogo className="mb-4 scale-110" />
              <h1 className="text-xl font-bold tracking-tight text-white">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
              )}
            </div>

            <div className="relative">{children}</div>

            {footer && (
              <div className="relative mt-6 border-t border-white/10 pt-5 text-center text-xs text-zinc-400">
                {footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
