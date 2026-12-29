"use client";

import React from "react";
import { Loader2, X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = status.toUpperCase();
  let tone = "bg-white/10 text-zinc-300 border-white/15";

  if (
    ["COMPLETED", "SUCCESSFUL", "AVAILABLE", "ACTIVE", "READY"].includes(s)
  ) {
    tone = "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  } else if (
    ["PENDING", "PREPARING", "RESERVED", "PARTIALLY_REFUNDED", "LOW"].includes(s)
  ) {
    tone = "bg-amber-500/15 text-amber-400 border-amber-500/30";
  } else if (["CONFIRMED", "OCCUPIED", "UPI", "CARD"].includes(s)) {
    tone = "bg-orange-500/15 text-orange-400 border-orange-500/30";
  } else if (["CANCELLED", "FAILED", "REFUNDED", "INACTIVE", "OUT"].includes(s)) {
    tone = "bg-red-500/15 text-red-400 border-red-500/30";
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        tone,
        className
      )}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && (
          <p className="mt-0.5 text-sm text-zinc-400">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  highlight = false,
}: {
  label: string;
  value: string;
  sublabel?: string;
  icon: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "glass-panel-hover relative overflow-hidden p-5",
        highlight && "border-[#FF7900]/35 bg-[#FF7900]/[0.07]"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
            {label}
          </p>
          <p
            className={cn(
              "mt-2 truncate text-2xl font-bold tracking-tight",
              highlight ? "text-[#FF9A2E]" : "text-white"
            )}
          >
            {value}
          </p>
          {sublabel && (
            <p className="mt-1 truncate text-xs text-zinc-400">{sublabel}</p>
          )}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
            highlight
              ? "border-[#FF7900]/40 bg-[#FF7900]/20 text-[#FF9A2E]"
              : "border-white/10 bg-white/5 text-zinc-300"
          )}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md no-print">
      <div
        className={cn(
          "glass-surface-strong relative max-h-[90vh] w-full overflow-y-auto rounded-2xl p-6 shadow-2xl",
          maxWidth
        )}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  danger = false,
  loading = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
            danger
              ? "border-red-500/30 bg-red-500/15 text-red-400"
              : "border-orange-500/30 bg-orange-500/15 text-orange-400"
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="text-sm leading-relaxed text-zinc-300">{description}</p>
      </div>
      <div className="mt-6 flex justify-end gap-2.5">
        <button
          onClick={onClose}
          disabled={loading}
          className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-white/10"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className={cn(
            "flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition",
            danger
              ? "bg-red-500 text-white hover:bg-red-600"
              : "orange-glow-btn"
          )}
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 text-zinc-400">
      <Loader2 className="h-7 w-7 animate-spin text-[#FF7900]" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="glass-panel flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-zinc-400">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-zinc-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Toast({
  message,
  type = "success",
  onClose,
}: {
  message: string | null;
  type?: "success" | "error" | "info";
  onClose: () => void;
}) {
  if (!message) return null;
  const styles =
    type === "error"
      ? "border-red-500/40 bg-red-950/90 text-red-200"
      : type === "info"
        ? "border-orange-500/40 bg-orange-950/90 text-orange-200"
        : "border-emerald-500/40 bg-emerald-950/90 text-emerald-200";
  return (
    <div
      className={cn(
        "fixed bottom-5 right-5 z-[60] flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl no-print",
        styles
      )}
    >
      <span>{message}</span>
      <button onClick={onClose} className="opacity-70 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
