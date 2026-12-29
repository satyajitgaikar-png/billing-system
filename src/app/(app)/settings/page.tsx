"use client";

import React, { useEffect, useState } from "react";
import { Save, Shield } from "lucide-react";
import { LoadingState, PageHeader, Toast } from "@/components/ui/primitives";
import { formatDateTime } from "@/lib/utils";
import type { AuditLog, CafeSettings } from "@/types";

export default function SettingsPage() {
  const [settings, setSettings] = useState<CafeSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setSettings(d.settings);
        if (d?.audit_logs) setAuditLogs(d.audit_logs);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setToast({ message: "Settings saved successfully", type: "success" });
      } else {
        setToast({ message: "Admin access required to update settings", type: "error" });
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) return <LoadingState label="Loading system settings..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        subtitle="Configure cafe identity, invoice numbering, GST rules, receipt format & audit trail."
        actions={
          <button
            onClick={handleSave}
            disabled={saving}
            className="orange-glow-btn flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
          >
            <Save className="h-4 w-4" /> Save Settings
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="glass-panel space-y-4 p-6">
          <h2 className="text-base font-bold text-white">General Cafe Profile</h2>
          <input
            value={settings.general.cafeName}
            onChange={(e) =>
              setSettings({
                ...settings,
                general: { ...settings.general, cafeName: e.target.value },
              })
            }
            placeholder="Cafe Name"
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <input
            value={settings.general.address}
            onChange={(e) =>
              setSettings({
                ...settings,
                general: { ...settings.general, address: e.target.value },
              })
            }
            placeholder="Address"
            className="input-glass h-10 w-full px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={settings.general.phone}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  general: { ...settings.general, phone: e.target.value },
                })
              }
              placeholder="Phone"
              className="input-glass h-10 px-3 text-sm"
            />
            <input
              value={settings.general.gstin}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  general: { ...settings.general, gstin: e.target.value },
                })
              }
              placeholder="GSTIN"
              className="input-glass h-10 px-3 text-sm"
            />
          </div>
          <input
            value={settings.general.email}
            onChange={(e) =>
              setSettings({
                ...settings,
                general: { ...settings.general, email: e.target.value },
              })
            }
            placeholder="Email"
            className="input-glass h-10 w-full px-3 text-sm"
          />
        </div>

        <div className="glass-panel space-y-4 p-6">
          <h2 className="text-base font-bold text-white">Billing, GST & Receipt Format</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Invoice Prefix</label>
              <input
                value={settings.billing.invoicePrefix}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    billing: { ...settings.billing, invoicePrefix: e.target.value },
                  })
                }
                className="input-glass h-10 w-full px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Receipt Paper Size</label>
              <select
                value={settings.billing.receiptWidth}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    billing: {
                      ...settings.billing,
                      receiptWidth: e.target.value as "58mm" | "80mm" | "A4",
                    },
                  })
                }
                className="input-glass h-10 w-full px-3 text-sm"
              >
                <option value="58mm">58mm Thermal</option>
                <option value="80mm">80mm Thermal</option>
                <option value="A4">A4 Invoice</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={settings.billing.taxInclusive}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  billing: { ...settings.billing, taxInclusive: e.target.checked },
                })
              }
              className="accent-[#FF7900]"
            />
            Prices are GST-inclusive
          </label>

          <div>
            <label className="mb-1 block text-xs text-zinc-400">Receipt Thank-you Message</label>
            <textarea
              rows={2}
              value={settings.billing.thankYouMessage}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  billing: { ...settings.billing, thankYouMessage: e.target.value },
                })
              }
              className="input-glass w-full p-3 text-sm"
            />
          </div>
        </div>
      </div>

      {auditLogs.length > 0 && (
        <div className="glass-panel p-5">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
            <Shield className="h-4 w-4 text-[#FF9A2E]" /> Recent Security Audit Logs
          </h2>
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-[#FF9A2E]">{log.action}</span>
                  <span className="mx-2 text-zinc-600">•</span>
                  <span className="text-zinc-300">{log.actor_name}</span>
                  <span className="ml-2 text-zinc-500">({log.actor_role})</span>
                </div>
                <span className="text-zinc-500">{formatDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Toast message={toast?.message || null} type={toast?.type} onClose={() => setToast(null)} />
    </div>
  );
}
