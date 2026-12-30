"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  PackageCheck,
  Plane,
  ShieldCheck,
  Ship,
} from "lucide-react";
import {
  calculateFreightQuote,
  estimateRepackedMasterBox,
  formatMoney,
} from "@/lib/domain/pricing";
import type {
  Consolidation,
  FreightMethod,
  FreightRateConfig,
  PhAddress,
  WarehouseParcel,
} from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

interface ConsolidationBuilderProps {
  storedParcels: WarehouseParcel[];
  addresses: PhAddress[];
  rateConfig: FreightRateConfig;
  existingConsolidations: Consolidation[];
  isStripeLive: boolean;
}

export function ConsolidationBuilder({
  storedParcels,
  addresses,
  rateConfig,
  existingConsolidations,
  isStripeLive,
}: ConsolidationBuilderProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>(
    storedParcels.slice(0, 2).map((p) => p.id),
  );
  const [removeShoeboxes, setRemoveShoeboxes] = useState(true);
  const [repack, setRepack] = useState(true);
  const [insurance, setInsurance] = useState(true);
  const [freightMethod, setFreightMethod] =
    useState<FreightMethod>("AIR_EXPRESS");
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "");
  const [declaredOverrides, setDeclaredOverrides] = useState<
    Record<string, string>
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const selectedAddress =
    addresses.find((a) => a.id === addressId) ?? addresses[0];
  const destinationRegion = selectedAddress?.region ?? "METRO_MANILA";

  const selectedParcels = useMemo(
    () => storedParcels.filter((p) => selectedIds.includes(p.id)),
    [storedParcels, selectedIds],
  );

  const customsItems = useMemo(
    () =>
      selectedParcels.map((p) => {
        const override = declaredOverrides[p.id];
        const dollars =
          override !== undefined
            ? Math.max(1, Number(override) || 1)
            : p.declaredValueCents / 100;
        return {
          description: `${p.merchantName}: ${p.description}`.slice(0, 120),
          quantity: 1,
          declaredValueCents: Math.round(dollars * 100),
        };
      }),
    [selectedParcels, declaredOverrides],
  );

  const totalDeclaredCents = customsItems.reduce(
    (sum, item) => sum + item.declaredValueCents * item.quantity,
    0,
  );

  const estimate = useMemo(
    () => estimateRepackedMasterBox(selectedParcels, removeShoeboxes, repack),
    [selectedParcels, removeShoeboxes, repack],
  );

  const airQuote = useMemo(
    () =>
      calculateFreightQuote({
        actualWeightLbs: estimate.estimatedActualWeightLbs,
        overrideChargeableWeightLbs: estimate.estimatedChargeableWeightLbs,
        freightMethod: "AIR_EXPRESS",
        destinationRegion,
        rateConfig,
        declaredValueCents: totalDeclaredCents,
        includeInsurance: insurance,
        includeRepack: repack,
        includeShoeboxRemoval: removeShoeboxes,
      }),
    [
      estimate,
      destinationRegion,
      rateConfig,
      totalDeclaredCents,
      insurance,
      repack,
      removeShoeboxes,
    ],
  );

  const seaQuote = useMemo(
    () =>
      calculateFreightQuote({
        actualWeightLbs: estimate.estimatedActualWeightLbs,
        overrideChargeableWeightLbs: estimate.estimatedChargeableWeightLbs,
        freightMethod: "SEA_CARGO",
        destinationRegion,
        rateConfig,
        declaredValueCents: totalDeclaredCents,
        includeInsurance: insurance,
        includeRepack: repack,
        includeShoeboxRemoval: removeShoeboxes,
      }),
    [
      estimate,
      destinationRegion,
      rateConfig,
      totalDeclaredCents,
      insurance,
      repack,
      removeShoeboxes,
    ],
  );

  const activeQuote = freightMethod === "AIR_EXPRESS" ? airQuote : seaQuote;

  function toggleParcel(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmitAndCheckout(payImmediately: boolean) {
    if (selectedParcels.length === 0 || !selectedAddress) {
      setFeedback({
        type: "error",
        message: "Select at least one stored parcel and a delivery address.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/consolidations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parcelIds: selectedIds,
          removeShoeboxesOption: removeShoeboxes,
          repackOption: repack,
          insuranceOption: insurance,
          freightMethod,
          destinationRegion: selectedAddress.region,
          deliveryAddressId: selectedAddress.id,
          customsItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to create consolidation.");
      }

      if (payImmediately) {
        await triggerCheckout(data.consolidation.id);
        return;
      }

      setFeedback({
        type: "success",
        message: `Created ${data.consolidation.referenceCode} and queued it for warehouse packing.`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function triggerCheckout(consolidationId: string) {
    setPayingId(consolidationId);
    setFeedback(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ consolidationId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Checkout failed.");
      }

      if (data.mode === "STRIPE" && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      router.push(data.redirectUrl ?? "/dashboard/shipments?checkout=demo_success");
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Checkout failed.",
      });
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="space-y-6">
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Parcel Selector + Options + Customs */}
        <div className="space-y-5 lg:col-span-7">
          <div className="card-surface p-5">
            <h2 className="text-sm font-bold text-[#0f223d]">
              1. Select Stored Parcels ({selectedIds.length} selected)
            </h2>
            {storedParcels.length === 0 ? (
              <p className="mt-3 rounded-xl bg-[#f7f6f2] p-4 text-sm text-[#5b6472]">
                All available parcels are already in consolidation or shipped.
                Log a new parcel via Warehouse Intake to test adding more!
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {storedParcels.map((parcel) => {
                  const checked = selectedIds.includes(parcel.id);
                  return (
                    <label
                      key={parcel.id}
                      className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                        checked
                          ? "border-[#d95d24] bg-orange-50/40"
                          : "border-[#e4e1d9] bg-white hover:bg-[#faf9f6]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParcel(parcel.id)}
                          className="mt-1 h-4 w-4 accent-[#d95d24]"
                        />
                        <div>
                          <div className="text-sm font-semibold text-[#0f223d]">
                            {parcel.merchantName} — {parcel.description}
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-[#5b6472]">
                            {parcel.rackBinCode} · {parcel.lengthIn}×
                            {parcel.widthIn}×{parcel.heightIn}&quot; ·{" "}
                            {parcel.chargeableWeightLbs.toFixed(2)} lbs
                            chargeable
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-numeric text-xs font-semibold text-[#0f223d]">
                          {formatMoney(parcel.declaredValueCents)}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card-surface p-5">
            <h2 className="text-sm font-bold text-[#0f223d]">
              2. Repack, Value-Added Services &amp; PH Address
            </h2>

            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-3">
                <input
                  type="checkbox"
                  checked={repack}
                  onChange={(e) => setRepack(e.target.checked)}
                  className="mt-0.5 accent-[#d95d24]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#0f223d]">
                    Consolidate &amp; Repack
                  </div>
                  <div className="text-[#5b6472]">
                    +{formatMoney(rateConfig.repackFeeCents)} · cuts air void
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-3">
                <input
                  type="checkbox"
                  checked={removeShoeboxes}
                  onChange={(e) => setRemoveShoeboxes(e.target.checked)}
                  className="mt-0.5 accent-[#d95d24]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#0f223d]">
                    Remove Shoeboxes
                  </div>
                  <div className="text-[#5b6472]">
                    +{formatMoney(rateConfig.shoeboxRemovalFeeCents)} · saves
                    vol. wt
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-3">
                <input
                  type="checkbox"
                  checked={insurance}
                  onChange={(e) => setInsurance(e.target.checked)}
                  className="mt-0.5 accent-[#d95d24]"
                />
                <div className="text-xs">
                  <div className="font-semibold text-[#0f223d]">
                    Cargo Protection
                  </div>
                  <div className="text-[#5b6472]">
                    {(rateConfig.insuranceRateBps / 100).toFixed(1)}% of
                    declared
                  </div>
                </div>
              </label>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#3d4654]">
                Philippine Delivery Address
              </label>
              <select
                value={addressId}
                onChange={(e) => setAddressId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#d95d24]"
              >
                {addresses.map((addr) => (
                  <option key={addr.id} value={addr.id}>
                    {addr.label} — {addr.city}, {addr.province} (
                    {addr.region === "METRO_MANILA"
                      ? "Metro Manila"
                      : "Provincial"}
                    )
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="card-surface p-5">
            <h2 className="text-sm font-bold text-[#0f223d]">
              3. Customs Declaration Values (USD)
            </h2>
            <p className="mt-1 text-xs text-[#5b6472]">
              Declared total:{" "}
              <span className="font-numeric font-bold text-[#0f223d]">
                {formatMoney(totalDeclaredCents)}
              </span>{" "}
              (PHP De Minimis threshold is approx. ₱10,000 / ~
              {formatMoney(Math.round((10000 / rateConfig.phpPerUsd) * 100))})
            </p>
            <div className="mt-3 space-y-2.5">
              {selectedParcels.map((parcel) => (
                <div
                  key={parcel.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#eeece6] bg-[#faf9f6] px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1 text-xs font-medium text-[#0f223d]">
                    <div className="truncate">
                      {parcel.merchantName} — {parcel.description}
                    </div>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs">
                    <span className="text-[#5b6472]">$</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={
                        declaredOverrides[parcel.id] ??
                        String(Math.round(parcel.declaredValueCents / 100))
                      }
                      onChange={(e) =>
                        setDeclaredOverrides((prev) => ({
                          ...prev,
                          [parcel.id]: e.target.value,
                        }))
                      }
                      className="font-numeric w-24 rounded-md border border-[#d6d2c8] bg-white px-2 py-1 text-right text-xs font-semibold text-[#0f223d]"
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Side-by-side Live Quote & Checkout */}
        <div className="space-y-5 lg:col-span-5">
          <div className="card-surface sticky top-6 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0f223d]">
                Live Shipping Estimate
              </h2>
              {estimate.savedWeightLbs > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                  <PackageCheck className="h-3.5 w-3.5" />
                  Est. -{estimate.savedWeightLbs.toFixed(2)} lbs saved
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFreightMethod("AIR_EXPRESS")}
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${
                  freightMethod === "AIR_EXPRESS"
                    ? "border-[#d95d24] bg-orange-50/60"
                    : "border-[#e4e1d9] bg-white hover:bg-[#faf9f6]"
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#d95d24] uppercase">
                  <Plane className="h-3.5 w-3.5" />
                  Air Express
                </div>
                <div className="font-numeric mt-2 text-lg font-bold text-[#0f223d]">
                  {formatMoney(airQuote.totalCents)}
                </div>
                <div className="text-[11px] text-[#5b6472]">
                  {airQuote.transitDays}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFreightMethod("SEA_CARGO")}
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${
                  freightMethod === "SEA_CARGO"
                    ? "border-[#0e7490] bg-cyan-50/60"
                    : "border-[#e4e1d9] bg-white hover:bg-[#faf9f6]"
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0e7490] uppercase">
                  <Ship className="h-3.5 w-3.5" />
                  Sea Cargo
                </div>
                <div className="font-numeric mt-2 text-lg font-bold text-[#0f223d]">
                  {formatMoney(seaQuote.totalCents)}
                </div>
                <div className="text-[11px] text-[#5b6472]">
                  {seaQuote.transitDays}
                </div>
              </button>
            </div>

            <dl className="mt-4 space-y-2 border-t border-[#eeece6] pt-4 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#5b6472]">Original combined weight</dt>
                <dd className="font-numeric line-through text-[#7c8594]">
                  {estimate.originalChargeableWeightLbs.toFixed(2)} lbs
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5b6472]">Est. repacked chargeable</dt>
                <dd className="font-numeric font-semibold text-[#0f223d]">
                  {activeQuote.billedWeightLbs.toFixed(2)} lbs
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5b6472]">Base freight</dt>
                <dd className="font-numeric text-[#0f223d]">
                  {formatMoney(activeQuote.baseFreightCents)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5b6472]">
                  Handling + repack + shoeboxes
                </dt>
                <dd className="font-numeric text-[#0f223d]">
                  {formatMoney(
                    activeQuote.handlingCents +
                      activeQuote.repackFeeCents +
                      activeQuote.shoeboxRemovalFeeCents,
                  )}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5b6472]">Cargo protection</dt>
                <dd className="font-numeric text-[#0f223d]">
                  {formatMoney(activeQuote.insuranceCents)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#e4e1d9] pt-2.5 text-sm font-bold">
                <dt className="text-[#0f223d]">Estimated Total</dt>
                <dd className="text-right">
                  <div className="font-numeric text-[#0f223d]">
                    {formatMoney(activeQuote.totalCents)}
                  </div>
                  <div className="font-numeric text-[11px] font-medium text-[#5b6472]">
                    ≈ {formatMoney(activeQuote.totalPhpCents, "PHP")}
                  </div>
                </dd>
              </div>
            </dl>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                disabled={submitting || selectedIds.length === 0}
                onClick={() => handleSubmitAndCheckout(true)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#d95d24] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#be4d1a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting || payingId ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
                {isStripeLive
                  ? "Consolidate & Pay via Stripe"
                  : "Consolidate & Demo Checkout"}
              </button>
              <button
                type="button"
                disabled={submitting || selectedIds.length === 0}
                onClick={() => handleSubmitAndCheckout(false)}
                className="w-full cursor-pointer rounded-xl border border-[#d6d2c8] bg-white px-4 py-2.5 text-xs font-semibold text-[#0f223d] transition hover:bg-[#f0eee8] disabled:opacity-50"
              >
                Queue for Warehouse Repacking First
              </button>
            </div>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#7c8594]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {isStripeLive
                ? "Prices recomputed server-side before Stripe Checkout"
                : "Demo fallback settles instantly & generates an AWB"}
            </div>
          </div>
        </div>
      </div>

      {/* Existing Consolidations Table */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-[#e4e1d9] px-5 py-4">
          <h2 className="text-sm font-bold text-[#0f223d]">
            Your Consolidations
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#e4e1d9] bg-[#faf9f6] text-[10px] font-bold tracking-wider text-[#5b6472] uppercase">
              <tr>
                <th className="px-5 py-3">Reference</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Parcels</th>
                <th className="px-4 py-3">Weight Saved</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eeece6]">
              {existingConsolidations.map((con) => {
                const canPay =
                  con.status === "REQUESTED" ||
                  con.status === "READY_FOR_DISPATCH";
                return (
                  <tr key={con.id} className="hover:bg-[#faf9f6]">
                    <td className="px-5 py-3 font-mono font-bold text-[#0f223d]">
                      {con.referenceCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#3d4654]">
                      {con.freightMethod === "AIR_EXPRESS"
                        ? "Air Express"
                        : "Sea Cargo"}
                    </td>
                    <td className="px-4 py-3 font-numeric">
                      {con.parcelIds.length}
                    </td>
                    <td className="px-4 py-3 font-numeric text-emerald-700">
                      -{con.savedWeightLbs.toFixed(2)} lbs
                    </td>
                    <td className="px-4 py-3 font-numeric font-semibold text-[#0f223d]">
                      {formatMoney(con.totalCents)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={con.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      {canPay ? (
                        <button
                          type="button"
                          disabled={payingId === con.id}
                          onClick={() => triggerCheckout(con.id)}
                          className="cursor-pointer rounded-lg bg-[#0f223d] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#1d3659] disabled:opacity-50"
                        >
                          {payingId === con.id ? "Processing..." : "Pay Now"}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Dispatched
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
