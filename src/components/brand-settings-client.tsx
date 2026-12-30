"use client";

import { useState } from "react";
import { Check, Settings, Warehouse } from "lucide-react";
import type { BrandSettings } from "@/lib/domain/types";

export function BrandSettingsClient({
  initialBrand,
  isAdmin,
}: {
  initialBrand: BrandSettings;
  isAdmin: boolean;
}) {
  const [form, setForm] = useState<BrandSettings>(initialBrand);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/brand", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as { brand?: BrandSettings; error?: string };
      if (!res.ok) {
        setFeedback({ ok: false, msg: data.error ?? "Failed to update settings." });
        return;
      }
      if (data.brand) setForm(data.brand);
      setFeedback({
        ok: true,
        msg: "White-label brand & NC warehouse settings saved! Reload routes to see changes everywhere.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0f223d]">
          White-Label Brand &amp; Warehouse Settings
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Centralize brand name, emails, USD→PHP FX markup, BOC De Minimis threshold, and North Carolina warehouse hub fields across all routes, emails, invoices, and thermal labels.
        </p>
      </div>

      {!isAdmin && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          Read-only preview — switch to the <strong>Admin</strong> role in the top banner to save changes.
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <Check className="h-4 w-4" />
          {feedback.msg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="card-surface p-6">
          <div className="mb-4 flex items-center gap-2 text-base font-bold text-[#0f223d]">
            <Settings className="h-4 w-4 text-[#d95d24]" />
            Brand Identity &amp; FX / Customs Policy
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Brand Name</label>
              <input
                value={form.brandName}
                onChange={(e) => setForm({ ...form, brandName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Short Prefix (AWB)</label>
              <input
                value={form.shortName}
                onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Logo Mark Text</label>
              <input
                value={form.logoMarkText}
                onChange={(e) => setForm({ ...form, logoMarkText: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Tagline</label>
              <input
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Legal Entity</label>
              <input
                value={form.legalEntityName}
                onChange={(e) => setForm({ ...form, legalEntityName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Domain</label>
              <input
                value={form.domain}
                onChange={(e) => setForm({ ...form, domain: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Support Email</label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Billing Email</label>
              <input
                type="email"
                value={form.billingEmail}
                onChange={(e) => setForm({ ...form, billingEmail: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Claims Email</label>
              <input
                type="email"
                value={form.claimsEmail}
                onChange={(e) => setForm({ ...form, claimsEmail: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                USD→PHP FX Markup (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={form.usdToPhpMarkupPercent}
                onChange={(e) =>
                  setForm({ ...form, usdToPhpMarkupPercent: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Free Storage Days
              </label>
              <input
                type="number"
                value={form.freeStorageDays}
                onChange={(e) =>
                  setForm({ ...form, freeStorageDays: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                BOC De Minimis (PHP)
              </label>
              <input
                type="number"
                value={form.bocDeMinimisPhp}
                onChange={(e) =>
                  setForm({ ...form, bocDeMinimisPhp: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="text-xs font-semibold text-[#0f223d]">
                Footer Attribution
              </label>
              <input
                value={form.footerAttribution}
                onChange={(e) =>
                  setForm({ ...form, footerAttribution: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="card-surface p-6">
          <div className="mb-4 flex items-center gap-2 text-base font-bold text-[#0f223d]">
            <Warehouse className="h-4 w-4 text-[#0e7490]" />
            North Carolina US Warehouse Hub
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Recipient Prefix</label>
              <input
                value={form.warehouse.recipientPrefix}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, recipientPrefix: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#0f223d]">Street Address</label>
              <input
                value={form.warehouse.streetLine1}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, streetLine1: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">City</label>
              <input
                value={form.warehouse.city}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, city: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">State</label>
              <input
                value={form.warehouse.state}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, state: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">ZIP Code</label>
              <input
                value={form.warehouse.postalCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, postalCode: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">US Phone</label>
              <input
                value={form.warehouse.phone}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, phone: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">IATA Origin</label>
              <input
                value={form.warehouse.iataOriginCode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, iataOriginCode: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Ocean Port</label>
              <input
                value={form.warehouse.oceanPortOrigin}
                onChange={(e) =>
                  setForm({
                    ...form,
                    warehouse: { ...form.warehouse, oceanPortOrigin: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy || !isAdmin}
            className="cursor-pointer rounded-lg bg-[#d95d24] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#be4d1a] disabled:opacity-50"
          >
            {busy ? "Saving Settings…" : "Save White-Label Brand Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
