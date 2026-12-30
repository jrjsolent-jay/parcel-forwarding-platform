"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Scale, ScanBarcode, ShieldAlert } from "lucide-react";
import {
  calculateChargeableWeightLbs,
  calculateVolumetricWeightLbs,
} from "@/lib/domain/pricing";
import type { Profile, UserRole, WarehouseParcel } from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

const SAMPLE_PHOTOS = [
  { label: "Sneakers Box", url: "/images/intake-sneakers.jpg" },
  { label: "Electronics", url: "/images/intake-electronics.jpg" },
  { label: "Skincare", url: "/images/intake-skincare.jpg" },
  { label: "Apparel", url: "/images/intake-apparel.jpg" },
];

export function WarehouseIntakeForm({
  customers,
  recentParcels,
  currentRole,
  isDemo,
}: {
  customers: Profile[];
  recentParcels: WarehouseParcel[];
  currentRole: UserRole;
  isDemo: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [suiteId, setSuiteId] = useState(customers[0]?.suiteId ?? "SUITE-10042");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("UPS");
  const [merchantName, setMerchantName] = useState("");
  const [description, setDescription] = useState("");
  const [declaredValueUsd, setDeclaredValueUsd] = useState("95");
  const [actualWeightLbs, setActualWeightLbs] = useState("2.5");
  const [lengthIn, setLengthIn] = useState("14");
  const [widthIn, setWidthIn] = useState("10");
  const [heightIn, setHeightIn] = useState("6");
  const [rackBinCode, setRackBinCode] = useState("RACK-A-18");
  const [photoUrl, setPhotoUrl] = useState(SAMPLE_PHOTOS[0]!.url);
  const [isFragile, setIsFragile] = useState(false);
  const [isProhibited, setIsProhibited] = useState(false);
  const [intakeNotes, setIntakeNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const canWrite = currentRole === "warehouse_staff" || currentRole === "admin";

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.suiteId.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const volWeight = calculateVolumetricWeightLbs(
    Number(lengthIn) || 0,
    Number(widthIn) || 0,
    Number(heightIn) || 0,
  );
  const chargeableWeight = calculateChargeableWeightLbs(
    Number(actualWeightLbs) || 0,
    Number(lengthIn) || 0,
    Number(widthIn) || 0,
    Number(heightIn) || 0,
  );

  async function enableWarehouseRole() {
    const res = await fetch("/api/demo-role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "warehouse_staff" }),
    });
    if (res.ok) router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/parcels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          suiteId,
          trackingNumber,
          carrier,
          merchantName,
          description,
          declaredValueUsd: Number(declaredValueUsd) || 0,
          actualWeightLbs: Number(actualWeightLbs),
          lengthIn: Number(lengthIn),
          widthIn: Number(widthIn),
          heightIn: Number(heightIn),
          rackBinCode,
          intakePhotoUrls: photoUrl ? [photoUrl] : [],
          isFragile,
          isProhibited,
          intakeNotes: intakeNotes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to log parcel.");
      }

      setTrackingNumber("");
      setMerchantName("");
      setDescription("");
      setIntakeNotes("");
      setIsFragile(false);
      setIsProhibited(false);
      setFeedback({
        type: "success",
        message: `Logged ${data.parcel.trackingNumber} -> ${data.parcel.suiteId} (${data.parcel.rackBinCode}, ${data.parcel.chargeableWeightLbs.toFixed(2)} lbs chargeable).`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Intake error.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {!canWrite && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <span>
              Viewing as <strong>{currentRole}</strong>. Switch to Warehouse
              Staff to log new parcel intake scans.
            </span>
          </div>
          {isDemo && (
            <button
              type="button"
              onClick={enableWarehouseRole}
              className="cursor-pointer rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d3659]"
            >
              Switch to Warehouse Staff
            </button>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="card-surface space-y-4 p-6 lg:col-span-7"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#0f223d]">
            <ScanBarcode className="h-4 w-4 text-[#d95d24]" />
            Receiving Bay Scan &amp; Dimension Entry
          </div>

          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Customer lookup */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Search Customer / Suite
              </span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Type SUITE-10042 or Maria..."
                className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Assigned Suite ID
              </span>
              <select
                value={suiteId}
                onChange={(e) => setSuiteId(e.target.value)}
                className="font-mono mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              >
                {filteredCustomers.map((c) => (
                  <option key={c.userId} value={c.suiteId}>
                    {c.suiteId} — {c.fullName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block sm:col-span-2">
              <span className="text-xs font-semibold text-[#3d4654]">
                Scanned Tracking Number
              </span>
              <input
                required
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="1Z999AA10..."
                className="font-mono mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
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
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Merchant
              </span>
              <input
                required
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                placeholder="Nike US"
                className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Rack Bin Code
              </span>
              <input
                required
                value={rackBinCode}
                onChange={(e) => setRackBinCode(e.target.value)}
                placeholder="RACK-A-14"
                className="font-mono mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm uppercase outline-none focus:border-[#d95d24]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Est. Value (USD)
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={declaredValueUsd}
                onChange={(e) => setDeclaredValueUsd(e.target.value)}
                className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-[#3d4654]">
              Inspected Item Description
            </span>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Men's Running Shoes (original retail shoebox)"
              className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
            />
          </label>

          {/* Dimensions & Weight */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Length (in)
              </span>
              <input
                required
                type="number"
                min="0.5"
                step="0.1"
                value={lengthIn}
                onChange={(e) => setLengthIn(e.target.value)}
                className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Width (in)
              </span>
              <input
                required
                type="number"
                min="0.5"
                step="0.1"
                value={widthIn}
                onChange={(e) => setWidthIn(e.target.value)}
                className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Height (in)
              </span>
              <input
                required
                type="number"
                min="0.5"
                step="0.1"
                value={heightIn}
                onChange={(e) => setHeightIn(e.target.value)}
                className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Actual Wt (lbs)
              </span>
              <input
                required
                type="number"
                min="0.1"
                step="0.1"
                value={actualWeightLbs}
                onChange={(e) => setActualWeightLbs(e.target.value)}
                className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
              />
            </label>
          </div>

          {/* Photo Attachment */}
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3d4654]">
              <Camera className="h-3.5 w-3.5 text-[#d95d24]" />
              Intake Photo URL (or select sample bench capture)
            </span>
            <input
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="/images/intake-sneakers.jpg"
              className="font-mono mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-xs outline-none focus:border-[#d95d24]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SAMPLE_PHOTOS.map((sample) => (
                <button
                  key={sample.url}
                  type="button"
                  onClick={() => setPhotoUrl(sample.url)}
                  className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                    photoUrl === sample.url
                      ? "border-[#0f223d] bg-[#0f223d] text-white"
                      : "border-[#e4e1d9] bg-[#faf9f6] text-[#3d4654]"
                  }`}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {/* Compliance Checkboxes */}
          <div className="flex flex-wrap gap-5 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#3d4654]">
              <input
                type="checkbox"
                checked={isFragile}
                onChange={(e) => setIsFragile(e.target.checked)}
                className="accent-amber-600"
              />
              Fragile / Glass / Delicate
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-rose-700">
              <input
                type="checkbox"
                checked={isProhibited}
                onChange={(e) => setIsProhibited(e.target.checked)}
                className="accent-rose-600"
              />
              Prohibited / Air-Restricted (Auto HOLD)
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-[#3d4654]">
              Inspection Notes
            </span>
            <textarea
              rows={2}
              value={intakeNotes}
              onChange={(e) => setIntakeNotes(e.target.value)}
              placeholder="Battery label check, outer carton condition..."
              className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
            />
          </label>

          <button
            type="submit"
            disabled={submitting || !canWrite}
            className="w-full cursor-pointer rounded-xl bg-[#d95d24] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#be4d1a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? "Saving Intake Scan..."
              : isProhibited
                ? "Log Parcel & Place on HOLD"
                : "Log Parcel into Storage"}
          </button>
        </form>

        {/* Live Weight Calculation Panel */}
        <div className="space-y-5 lg:col-span-5">
          <div className="card-surface p-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#0f223d] uppercase">
              <Scale className="h-4 w-4 text-[#d95d24]" />
              Live Chargeable Weight Readout
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-[#eeece6] bg-[#faf9f6] p-3">
                <div className="text-[10px] font-bold text-[#7c8594] uppercase">
                  Actual
                </div>
                <div className="font-numeric mt-1 text-lg font-bold text-[#0f223d]">
                  {(Number(actualWeightLbs) || 0).toFixed(2)}
                </div>
                <div className="text-[10px] text-[#7c8594]">lbs</div>
              </div>
              <div className="rounded-xl border border-[#eeece6] bg-[#faf9f6] p-3">
                <div className="text-[10px] font-bold text-[#7c8594] uppercase">
                  Vol. ÷166
                </div>
                <div className="font-numeric mt-1 text-lg font-bold text-[#0f223d]">
                  {volWeight.toFixed(2)}
                </div>
                <div className="text-[10px] text-[#7c8594]">lbs</div>
              </div>
              <div className="rounded-xl border border-[#d95d24]/40 bg-orange-50 p-3">
                <div className="text-[10px] font-bold text-[#be4d1a] uppercase">
                  Chargeable
                </div>
                <div className="font-numeric mt-1 text-lg font-bold text-[#be4d1a]">
                  {chargeableWeight.toFixed(2)}
                </div>
                <div className="text-[10px] text-[#be4d1a]">lbs</div>
              </div>
            </div>
          </div>

          <div className="card-surface overflow-hidden">
            <div className="border-b border-[#e4e1d9] px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#0f223d]">
                Recent Receiving Log ({recentParcels.length})
              </h2>
            </div>
            <div className="max-h-[420px] divide-y divide-[#eeece6] overflow-y-auto">
              {recentParcels.slice(0, 8).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#0f223d]">
                      {p.suiteId} · {p.merchantName}
                    </div>
                    <div className="font-mono text-[11px] text-[#5b6472]">
                      {p.rackBinCode} · {p.trackingNumber}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={p.status} />
                    <span className="font-numeric text-[11px] font-semibold text-[#0f223d]">
                      {p.chargeableWeightLbs.toFixed(2)} lbs
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
