"use client";

import React from "react";
import { cn } from "@/lib/utils";

export function BasundiLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3 select-none", className)}>
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF7900] to-[#FF9A2E] shadow-[0_0_20px_rgba(255,121,0,0.35)]">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="text-[#080808]"
        >
          <path
            d="M4 10H17V15C17 18.3137 14.3137 21 11 21H10C6.68629 21 4 18.3137 4 15V10Z"
            fill="currentColor"
          />
          <path
            d="M17 11H18.5C20.1569 11 21.5 12.3431 21.5 14C21.5 15.6569 20.1569 17 18.5 17H17"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M8 6.5C8 5.2 9 4.5 9 3.5M12.5 6.5C12.5 5.2 13.5 4.5 13.5 3.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-bold tracking-[0.12em] text-white">
            BASUNDI
          </div>
          <div className="truncate text-[10px] font-semibold tracking-[0.2em] text-[#FF9A2E]">
            TEA CAFE POS
          </div>
        </div>
      )}
    </div>
  );
}
