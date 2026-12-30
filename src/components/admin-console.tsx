"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Save,
  ShieldAlert,
  Webhook,
} from "lucide-react";
import { formatMoney } from "@/lib/domain/pricing";
import type {
  BuyForMeRequest,
  FreightRateConfig,
  Payment,
  StripeWebhookEventLog,
  UserRole,
} from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

export function AdminConsole({
  initialRates,
  payments,
  webhookEvents,
  buyForMeRequests,
  currentRole,
  isDemo,
}: {
  initialRates: FreightRateConfig;
  payments: Payment[];
  webhookEvents: StripeWebhookEventLog[];
  buyForMeRequests: BuyForMeRequest[];
  currentRole: UserRole;
  isDemo: boolean;
}) {
  const router = useRouter();
  const isAdmin = currentRole === "admin";
  const [rates, setRates] = useState({
    phpPerUsd: String(initialRates.phpPerUsd),
    airMetroManilaPerLbCents: String(initialRates.airMetroManilaPerLbCents),
    airProvincialPerLbCents: String(initialRates.airProvincialPerLbCents),
    airMinChargeLbs: String(initialRates.airMinChargeLbs),
    airBaseHandlingCents: String(initialRates.airBaseHandlingCents),
    seaMetroManilaPerLbCents: String(initialRates.seaMetroManilaPerLbCents),
    seaProvincialPerLbCents: String(initialRates.seaProvincialPerLbCents),
    seaMinChargeLbs: String(initialRates.seaMinChargeLbs),
    seaBaseHandlingCents: String(initialRates.seaBaseHandlingCents),
    repackFeeCents: String(initialRates.repackFeeCents),
    shoeboxRemovalFeeCents: String(initialRates.shoeboxRemovalFeeCents),
    insuranceRateBps: String(initialRates.insuranceRateBps),
  });
  const [saving, setSaving] = useState(false);
  const [busyBfmId, setBusyBfmId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function enableAdminRole() {
    const res = await fetch("/api/demo-role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "admin" }),
    });
    if (res.ok) router.refresh();
  }

  async function saveRates(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const payload = Object.fromEntries(
        Object.entries(rates).map(([k, v]) => [k, Number(v)]),
      );
      const res = await fetch("/api/admin/rates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to update rates.");
      }
      setFeedback({
        type: "success",
        message:
          "Freight rate table updated! Live calculator & checkout now reflect new integer-cent rates.",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Rate save failed.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function updateBuyForMe(
    id: string,
    action: "APPROVE" | "MARK_PURCHASED" | "MARK_ARRIVED",
  ) {
    setBusyBfmId(id);
    try {
      const res = await fetch(`/api/buy-for-me/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusyBfmId(null);
    }
  }

  const rateFields: { key: keyof typeof rates; label: string; isCents?: boolean }[] = [
    { key: "airMetroManilaPerLbCents", label: "Air MM / lb (cents)", isCents: true },
    { key: "airProvincialPerLbCents", label: "Air Prov / lb (cents)", isCents: true },
    { key: "airBaseHandlingCents", label: "Air Handling (cents)", isCents: true },
    { key: "airMinChargeLbs", label: "Air Min Weight (lbs)" },
    { key: "seaMetroManilaPerLbCents", label: "Sea MM / lb (cents)", isCents: true },
    { key: "seaProvincialPerLbCents", label: "Sea Prov / lb (cents)", isCents: true },
    { key: "seaBaseHandlingCents", label: "Sea Handling (cents)", isCents: true },
    { key: "seaMinChargeLbs", label: "Sea Min Weight (lbs)" },
    { key: "repackFeeCents", label: "Repack Fee (cents)", isCents: true },
    { key: "shoeboxRemovalFeeCents", label: "Shoebox Fee (cents)", isCents: true },
    { key: "insuranceRateBps", label: "Insurance (bps)" },
    { key: "phpPerUsd", label: "FX PHP per USD" },
  ];

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <span>
              Viewing as <strong>{currentRole}</strong>. Switch to Admin to edit
              rate tables, export manifests, or manage concierge orders.
            </span>
          </div>
          {isDemo && (
            <button
              type="button"
              onClick={enableAdminRole}
              className="cursor-pointer rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d3659]"
            >
              Switch to Admin
            </button>
          )}
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Rate Table Editor + Manifest Export */}
      <form onSubmit={saveRates} className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e1d9] bg-[#faf9f6] px-6 py-4">
          <div>
            <h2 className="text-sm font-bold text-[#0f223d]">
              Air Express &amp; Sea Cargo Rate Card (Integer Cents)
            </h2>
            <p className="text-xs text-[#5b6472]">
              Server-authoritative pricing stored as integer cents to prevent
              floating-point rounding drift.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <a
                href="/api/admin/manifest"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-xs font-semibold text-[#0f223d] transition hover:bg-[#f0eee8]"
              >
                <Download className="h-3.5 w-3.5 text-[#0e7490]" />
                Export Manifest CSV
              </a>
            )}
            <button
              type="submit"
              disabled={!isAdmin || saving}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95d24] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#be4d1a] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Rate Card"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
          {rateFields.map((field) => {
            const numericVal = Number(rates[field.key]) || 0;
            return (
              <label key={field.key} className="block">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#3d4654]">
                  <span>{field.label}</span>
                  {field.isCents && (
                    <span className="font-mono text-[#7c8594]">
                      {formatMoney(numericVal)}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step={field.key === "phpPerUsd" ? "0.01" : "1"}
                  value={rates[field.key]}
                  disabled={!isAdmin}
                  onChange={(e) =>
                    setRates((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                  className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm text-[#0f223d] disabled:bg-[#f7f6f2]"
                />
              </label>
            );
          })}
        </div>
      </form>

      {/* Buy-For-Me Review Queue */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#e4e1d9] px-6 py-4">
          <h2 className="text-sm font-bold text-[#0f223d]">
            Buy-For-Me Concierge Queue ({buyForMeRequests.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e4e1d9] bg-[#faf9f6] text-[10px] font-bold tracking-wider text-[#5b6472] uppercase">
              <tr>
                <th className="px-6 py-3">Suite</th>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Qty</th>
                <th className="px-4 py-3">Total (incl. Fee)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eeece6]">
              {buyForMeRequests.map((req) => (
                <tr key={req.id}>
                  <td className="px-6 py-3 font-mono font-semibold text-[#0f223d]">
                    {req.suiteId}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#0f223d]">
                    {req.itemTitle}
                  </td>
                  <td className="px-4 py-3 font-numeric">{req.quantity}</td>
                  <td className="px-4 py-3 font-numeric font-semibold text-[#0f223d]">
                    {formatMoney(
                      req.unitPriceCents * req.quantity + req.serviceFeeCents,
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={req.status} />
                  </td>
                  <td className="px-6 py-3 text-right">
                    {req.status === "QUOTED" && (
                      <button
                        type="button"
                        disabled={!isAdmin || busyBfmId === req.id}
                        onClick={() => updateBuyForMe(req.id, "APPROVE")}
                        className="cursor-pointer rounded-md bg-[#0f223d] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                      >
                        Approve
                      </button>
                    )}
                    {req.status === "APPROVED" && (
                      <button
                        type="button"
                        disabled={!isAdmin || busyBfmId === req.id}
                        onClick={() => updateBuyForMe(req.id, "MARK_PURCHASED")}
                        className="cursor-pointer rounded-md bg-[#d95d24] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                      >
                        Mark Purchased
                      </button>
                    )}
                    {req.status === "PURCHASED" && (
                      <button
                        type="button"
                        disabled={!isAdmin || busyBfmId === req.id}
                        onClick={() => updateBuyForMe(req.id, "MARK_ARRIVED")}
                        className="cursor-pointer rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                      >
                        Mark Arrived
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stripe Payments & Webhook Idempotency Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface overflow-hidden">
          <div className="border-b border-[#e4e1d9] px-5 py-4">
            <h2 className="text-sm font-bold text-[#0f223d]">
              Stripe Payments Ledger ({payments.length})
            </h2>
          </div>
          <div className="divide-y divide-[#eeece6]">
            {payments.map((pay) => (
              <div
                key={pay.id}
                className="flex items-start justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-[#0f223d]">
                    {pay.consolidationRef} · {pay.suiteId}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-[#5b6472]">
                    {pay.stripePaymentIntentId}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7c8594]">
                    {pay.description}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-numeric text-sm font-bold text-[#0f223d]">
                    {formatMoney(pay.amountCents)}
                  </span>
                  <StatusBadge status={pay.status} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="flex items-center gap-2 border-b border-[#e4e1d9] px-5 py-4">
            <Webhook className="h-4 w-4 text-[#d95d24]" />
            <h2 className="text-sm font-bold text-[#0f223d]">
              Webhook Event &amp; Idempotency Log ({webhookEvents.length})
            </h2>
          </div>
          <div className="divide-y divide-[#eeece6]">
            {webhookEvents.map((evt, idx) => (
              <div
                key={`${evt.eventId}-${idx}`}
                className="flex items-start justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-[#0f223d]">
                    {evt.eventType}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#5b6472]">
                    {evt.eventId}
                  </div>
                  <div className="mt-1 text-[11px] text-[#7c8594]">
                    {evt.summary}
                  </div>
                </div>
                <StatusBadge status={evt.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
