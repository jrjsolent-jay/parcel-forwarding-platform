"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PackagePlus } from "lucide-react";
import { formatMoney } from "@/lib/domain/pricing";
import type { ExpectedPackage } from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

export function PreAlertPanel({
  initialItems,
}: {
  initialItems: ExpectedPackage[];
}) {
  const router = useRouter();
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("UPS");
  const [merchantName, setMerchantName] = useState("");
  const [declaredItems, setDeclaredItems] = useState("");
  const [declaredValueUsd, setDeclaredValueUsd] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/pre-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackingNumber,
          carrier,
          merchantName,
          declaredItems,
          declaredValueUsd: Number(declaredValueUsd),
          notes: notes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to register pre-alert.");
      }

      setTrackingNumber("");
      setMerchantName("");
      setDeclaredItems("");
      setDeclaredValueUsd("");
      setNotes("");
      setFeedback({
        type: "success",
        message: `Pre-alert registered for ${data.preAlert.trackingNumber}. Warehouse staff will auto-match it on arrival.`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to submit.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="card-surface space-y-4 p-5 lg:col-span-5"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#0f223d]">
          <PackagePlus className="h-4 w-4 text-[#d95d24]" />
          Register Incoming Tracking
        </div>

        {feedback && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              feedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {feedback.message}
          </div>
        )}

        <label className="block">
          <span className="text-xs font-semibold text-[#3d4654]">
            Tracking Number
          </span>
          <input
            required
            value={trackingNumber}
            onChange={(e) => setTrackingNumber(e.target.value)}
            placeholder="e.g. 1Z999AA10199988877"
            className="font-mono mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-semibold text-[#3d4654]">
              Carrier
            </span>
            <select
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
            >
              <option value="UPS">UPS</option>
              <option value="FedEx">FedEx</option>
              <option value="USPS">USPS</option>
              <option value="Amazon Logistics">Amazon Logistics</option>
              <option value="DHL eCommerce">DHL eCommerce</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#3d4654]">
              Declared Value (USD)
            </span>
            <input
              required
              type="number"
              min="1"
              step="0.01"
              value={declaredValueUsd}
              onChange={(e) => setDeclaredValueUsd(e.target.value)}
              placeholder="125.00"
              className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-semibold text-[#3d4654]">
            US Merchant / Store
          </span>
          <input
            required
            value={merchantName}
            onChange={(e) => setMerchantName(e.target.value)}
            placeholder="e.g. Amazon US, Apple, Nordstrom"
            className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-[#3d4654]">
            Declared Items
          </span>
          <input
            required
            value={declaredItems}
            onChange={(e) => setDeclaredItems(e.target.value)}
            placeholder="e.g. 2x Linen Shirts, 1x Leather Belt"
            className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-[#3d4654]">
            Handling Notes (Optional)
          </span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Fragile item, keep invoice copy, etc."
            className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full cursor-pointer rounded-xl bg-[#d95d24] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#be4d1a] disabled:opacity-50"
        >
          {submitting ? "Saving..." : "Submit Pre-Alert"}
        </button>
      </form>

      <div className="card-surface overflow-hidden lg:col-span-7">
        <div className="border-b border-[#e4e1d9] px-5 py-4">
          <h2 className="text-sm font-bold text-[#0f223d]">
            Expected Packages ({initialItems.length})
          </h2>
        </div>
        <div className="divide-y divide-[#eeece6]">
          {initialItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
            >
              <div>
                <div className="text-sm font-bold text-[#0f223d]">
                  {item.merchantName} — {item.declaredItems}
                </div>
                <div className="mt-1 font-mono text-xs text-[#5b6472]">
                  {item.carrier} · {item.trackingNumber}
                </div>
                {item.notes && (
                  <p className="mt-1 text-xs text-[#7c8594]">{item.notes}</p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <StatusBadge status={item.status} />
                <span className="font-numeric text-xs font-semibold text-[#0f223d]">
                  {formatMoney(item.declaredValueCents)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
