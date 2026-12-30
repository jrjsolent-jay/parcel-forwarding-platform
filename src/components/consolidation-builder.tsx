"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  PackageCheck,
  Plane,
  QrCode,
  Receipt,
  ShieldCheck,
  Ship,
  Tag,
  X,
} from "lucide-react";
import {
  calculateFreightQuote,
  calculateOverdueStorageFees,
  estimateRepackedMasterBox,
  formatMoney,
} from "@/lib/domain/pricing";
import type {
  Consolidation,
  FreightMethod,
  FreightRateConfig,
  PaymentMethodType,
  PhAddress,
  PromoVoucher,
  WarehouseParcel,
} from "@/lib/domain/types";
import { QrCodeImage } from "./barcode-qr";
import { StatusBadge } from "./status-badge";

interface ConsolidationBuilderProps {
  storedParcels: WarehouseParcel[];
  addresses: PhAddress[];
  rateConfig: FreightRateConfig;
  existingConsolidations: Consolidation[];
  isStripeLive: boolean;
}

interface QrModalState {
  consolidationId: string;
  referenceCode: string;
  paymentMethodType: PaymentMethodType;
  qrPayload: string;
  amountCents: number;
  amountPhpCents: number;
  effectivePhpPerUsd: number;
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
  const [promoInput, setPromoInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<PromoVoucher | null>(
    null,
  );
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<QrModalState | null>(null);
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

  const overdueSummary = useMemo(
    () =>
      calculateOverdueStorageFees(
        selectedParcels,
        rateConfig.overdueStoragePerDayCents,
      ),
    [selectedParcels, rateConfig.overdueStoragePerDayCents],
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
        overrideVolumeCbm: estimate.estimatedVolumeCbm,
        freightMethod: "AIR_EXPRESS",
        destinationRegion,
        rateConfig,
        declaredValueCents: totalDeclaredCents,
        includeInsurance: insurance,
        includeRepack: repack,
        includeShoeboxRemoval: removeShoeboxes,
        overdueStorageCents: overdueSummary.overdueFeeCents,
        promoVoucher: appliedVoucher,
      }),
    [
      estimate,
      destinationRegion,
      rateConfig,
      totalDeclaredCents,
      insurance,
      repack,
      removeShoeboxes,
      overdueSummary.overdueFeeCents,
      appliedVoucher,
    ],
  );

  const seaQuote = useMemo(
    () =>
      calculateFreightQuote({
        actualWeightLbs: estimate.estimatedActualWeightLbs,
        overrideChargeableWeightLbs: estimate.estimatedChargeableWeightLbs,
        overrideVolumeCbm: estimate.estimatedVolumeCbm,
        freightMethod: "SEA_CARGO",
        destinationRegion,
        rateConfig,
        declaredValueCents: totalDeclaredCents,
        includeInsurance: insurance,
        includeRepack: repack,
        includeShoeboxRemoval: removeShoeboxes,
        overdueStorageCents: overdueSummary.overdueFeeCents,
        promoVoucher: appliedVoucher,
      }),
    [
      estimate,
      destinationRegion,
      rateConfig,
      totalDeclaredCents,
      insurance,
      repack,
      removeShoeboxes,
      overdueSummary.overdueFeeCents,
      appliedVoucher,
    ],
  );

  const activeQuote = freightMethod === "AIR_EXPRESS" ? airQuote : seaQuote;
  const customs = activeQuote.customsAssessment;

  function toggleParcel(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function applyPromo() {
    setPromoMsg(null);
    if (!promoInput.trim()) {
      setAppliedVoucher(null);
      return;
    }
    const subtotal =
      activeQuote.baseFreightCents +
      activeQuote.handlingCents +
      activeQuote.repackFeeCents +
      activeQuote.shoeboxRemovalFeeCents;
    const res = await fetch("/api/promos/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: promoInput.trim().toUpperCase(),
        subtotalCents: subtotal,
        freightMethod,
      }),
    });
    const data = (await res.json()) as {
      valid?: boolean;
      code?: string;
      description?: string;
      discountCents?: number;
      message?: string;
    };
    if (!res.ok || !data.valid) {
      setAppliedVoucher(null);
      setPromoMsg(data.message ?? "Invalid promo code.");
      return;
    }
    setAppliedVoucher({
      code: data.code!,
      description: data.description ?? "",
      discountType: "FIXED_CENTS",
      discountValue: data.discountCents ?? 0,
      minOrderCents: 0,
      maxDiscountCents: null,
      validMethods: "ALL",
      active: true,
      usesCount: 0,
      maxUses: null,
      expiresAt: null,
    });
    setPromoMsg(
      `Applied ${data.code}: -${formatMoney(data.discountCents ?? 0, "USD")}`,
    );
  }

  async function handleSubmit() {
    if (selectedIds.length === 0 || !addressId) {
      setFeedback({
        type: "error",
        message: "Select at least one parcel and a Philippine delivery address.",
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
          destinationRegion,
          deliveryAddressId: addressId,
          promoCode: appliedVoucher?.code,
          customsItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Failed to create consolidation.",
        });
        return;
      }
      setFeedback({
        type: "success",
        message: `Created ${data.consolidation.referenceCode}! You can now pay below via Stripe (USD) or PayMongo QRPh/GCash/Maya (PHP).`,
      });
      setSelectedIds([]);
      setAppliedVoucher(null);
      setPromoInput("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePay(
    con: Consolidation,
    provider: "STRIPE" | "PAYMONGO",
    paymentMethodType: PaymentMethodType = provider === "PAYMONGO"
      ? "QRPH"
      : "CARD_USD",
    simulateConfirm = false,
  ) {
    setPayingId(con.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consolidationId: con.id,
          provider,
          paymentMethodType,
          promoCode: con.promoCode ?? undefined,
          simulateConfirm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error ?? "Checkout initialization failed.",
        });
        return;
      }
      if (data.mode === "PAYMONGO_DEMO_MODAL") {
        setQrModal({
          consolidationId: con.id,
          referenceCode: data.referenceCode,
          paymentMethodType: data.paymentMethodType,
          qrPayload: data.qrPayload,
          amountCents: data.amountCents,
          amountPhpCents: data.amountPhpCents,
          effectivePhpPerUsd: data.effectivePhpPerUsd,
        });
        return;
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setQrModal(null);
      if (data.redirectUrl) {
        router.push(data.redirectUrl);
        router.refresh();
      }
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "border-red-200 bg-red-50 text-red-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback.message}
        </div>
      )}

      {/* Interactive Simulated PayMongo QRPh Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0e7490] uppercase">
                  PayMongo PHP Fallback · {qrModal.paymentMethodType}
                </span>
                <h3 className="mt-2 text-lg font-bold text-[#0f223d]">
                  Scan to Pay via {qrModal.paymentMethodType}
                </h3>
                <p className="text-xs text-[#5b6472]">
                  {qrModal.referenceCode} · FX ₱
                  {qrModal.effectivePhpPerUsd.toFixed(2)}/USD
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="cursor-pointer rounded-lg p-1 text-[#5b6472] hover:bg-[#f2f0ea]"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-5 flex flex-col items-center rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-5">
              <QrCodeImage
                value={qrModal.qrPayload}
                size={180}
                alt="QRPh payment code"
              />
              <div className="mt-3 font-mono text-2xl font-extrabold text-[#0f223d]">
                {formatMoney(qrModal.amountPhpCents, "PHP")}
              </div>
              <div className="font-mono text-xs text-[#5b6472]">
                ({formatMoney(qrModal.amountCents, "USD")} USD equivalent)
              </div>
              <p className="mt-2 text-center text-[11px] text-[#7c8594]">
                Compatible with GCash, Maya, BPI, BDO, UnionBank, and all QRPh apps.
                Simulated confirmation runs when live PayMongo keys are absent.
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="flex-1 cursor-pointer rounded-lg border border-[#e4e1d9] py-2.5 text-xs font-semibold text-[#3d4654]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={payingId !== null}
                onClick={() => {
                  const con = existingConsolidations.find(
                    (c) => c.id === qrModal.consolidationId,
                  );
                  if (con) {
                    void handlePay(
                      con,
                      "PAYMONGO",
                      qrModal.paymentMethodType,
                      true,
                    );
                  }
                }}
                className="flex-1 cursor-pointer rounded-lg bg-[#0e7490] py-2.5 text-xs font-bold text-white hover:bg-[#0b5e75]"
              >
                {payingId ? "Settling…" : "Simulate QRPh Paid ✓"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Builder Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Parcel Selection */}
          <div className="card-surface p-5">
            <h2 className="text-base font-bold text-[#0f223d]">
              1. Select Stored Parcels ({selectedIds.length} selected)
            </h2>
            {storedParcels.length === 0 ? (
              <p className="mt-3 text-sm text-[#5b6472]">
                No parcels currently in STORED status. Log a parcel in Warehouse Intake first.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {storedParcels.map((p) => {
                  const checked = selectedIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                        checked
                          ? "border-[#0f223d] bg-[#faf9f6]"
                          : "border-[#e4e1d9] bg-white"
                      }`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParcel(p.id)}
                          className="mt-1 h-4 w-4 rounded accent-[#d95d24]"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#0f223d]">
                              {p.merchantName}
                            </span>
                            <span className="font-mono text-[11px] text-[#5b6472]">
                              {p.trackingNumber}
                            </span>
                            {p.isSeaCargoOnly && (
                              <span className="rounded bg-cyan-50 px-1.5 py-0.5 text-[10px] font-bold text-cyan-800">
                                Sea Only
                              </span>
                            )}
                          </div>
                          <div className="truncate text-xs text-[#5b6472]">
                            {p.description}
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-[#7c8594]">
                            Actual: {p.actualWeightLbs} lb · Vol:{" "}
                            {p.volumetricWeightLbs} lb · Chg:{" "}
                            <strong className="text-[#0f223d]">
                              {p.chargeableWeightLbs} lb
                            </strong>
                          </div>
                        </div>
                      </label>
                      {checked && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-[#5b6472]">
                            Declared $
                          </span>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={
                              declaredOverrides[p.id] ??
                              String(p.declaredValueCents / 100)
                            }
                            onChange={(e) =>
                              setDeclaredOverrides((prev) => ({
                                ...prev,
                                [p.id]: e.target.value,
                              }))
                            }
                            className="w-20 rounded-md border border-[#e4e1d9] bg-white px-2 py-1 font-mono text-xs"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* PH Customs PHP 10,000 De Minimis Alert */}
          {selectedIds.length > 0 && (
            <div
              className={`rounded-2xl border p-4 text-xs ${
                customs.exceedsDeMinimis
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-emerald-200 bg-emerald-50 text-emerald-950"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {customs.exceedsDeMinimis ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                ) : (
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                )}
                <div className="flex-1">
                  <div className="font-bold">
                    {customs.exceedsDeMinimis
                      ? `Exceeds PHP ${rateConfig.bocDeMinimisPhp.toLocaleString("en-PH")} BOC De Minimis Threshold`
                      : `De Minimis Duty-Free Qualified (≤ PHP ${rateConfig.bocDeMinimisPhp.toLocaleString("en-PH")})`}
                  </div>
                  <p className="mt-1">{customs.explanation}</p>
                  <div className="mt-2 flex flex-wrap gap-4 font-mono text-[11px]">
                    <span>
                      Declared FOB:{" "}
                      <strong>
                        {formatMoney(customs.declaredValueUsdCents, "USD")} (
                        {formatMoney(customs.declaredValuePhpCents, "PHP")})
                      </strong>
                    </span>
                    {customs.exceedsDeMinimis && (
                      <>
                        <span>
                          Est. Duty:{" "}
                          <strong>
                            {formatMoney(customs.estimatedDutyCents, "USD")}
                          </strong>
                        </span>
                        <span>
                          Est. 12% VAT:{" "}
                          <strong>
                            {formatMoney(customs.estimatedVatCents, "USD")}
                          </strong>
                        </span>
                        <span>
                          Brokerage:{" "}
                          <strong>
                            {formatMoney(customs.brokerageFeeCents, "USD")}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Options & Delivery Address */}
          <div className="card-surface space-y-4 p-5">
            <h2 className="text-base font-bold text-[#0f223d]">
              2. Packing Options &amp; PH Delivery Hub
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  checked: repack,
                  onChange: setRepack,
                  title: "Consolidate & Repack",
                  fee: formatMoney(rateConfig.repackFeeCents, "USD"),
                },
                {
                  checked: removeShoeboxes,
                  onChange: setRemoveShoeboxes,
                  title: "Remove Shoeboxes",
                  fee: formatMoney(rateConfig.shoeboxRemovalFeeCents, "USD"),
                },
                {
                  checked: insurance,
                  onChange: setInsurance,
                  title: `Cargo Protection (${(rateConfig.insuranceRateBps / 100).toFixed(1)}%)`,
                  fee: formatMoney(activeQuote.insuranceCents, "USD"),
                },
              ].map((opt) => (
                <label
                  key={opt.title}
                  className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3 ${
                    opt.checked
                      ? "border-[#d95d24] bg-orange-50/40"
                      : "border-[#e4e1d9]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-[#0f223d]">
                      {opt.title}
                    </span>
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => opt.onChange(e.target.checked)}
                      className="accent-[#d95d24]"
                    />
                  </div>
                  <span className="mt-2 font-mono text-[11px] font-semibold text-[#5b6472]">
                    +{opt.fee}
                  </span>
                </label>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#0f223d]">
                  Philippine Delivery Address
                </label>
                <Link
                  href="/dashboard/addresses"
                  className="text-xs font-semibold text-[#d95d24] hover:underline"
                >
                  Manage addresses →
                </Link>
              </div>
              <select
                value={addressId}
                onChange={(e) => setAddressId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              >
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} — {a.city}, {a.province} ({a.region === "METRO_MANILA" ? "Metro Manila Rate" : "Provincial Rate"})
                  </option>
                ))}
              </select>
            </div>

            {/* Freight Mode Selection */}
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  mode: "AIR_EXPRESS" as const,
                  title: "Air Express",
                  icon: Plane,
                  quote: airQuote,
                  accent: "#d95d24",
                },
                {
                  mode: "SEA_CARGO" as const,
                  title: "Sea Cargo",
                  icon: Ship,
                  quote: seaQuote,
                  accent: "#0e7490",
                },
              ].map(({ mode, title, icon: Icon, quote }) => {
                const active = freightMethod === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFreightMethod(mode)}
                    className={`flex cursor-pointer flex-col rounded-xl border-2 p-4 text-left transition ${
                      active
                        ? "border-[#0f223d] bg-[#0f223d] text-white"
                        : "border-[#e4e1d9] bg-white text-[#0f223d] hover:border-[#0f223d]/40"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                        <Icon className="h-4 w-4" />
                        {title}
                      </span>
                      <span className="font-mono text-base font-extrabold">
                        {formatMoney(quote.totalCents, "USD")}
                      </span>
                    </div>
                    <div
                      className={`mt-1 flex w-full items-center justify-between text-[11px] ${
                        active ? "text-slate-300" : "text-[#5b6472]"
                      }`}
                    >
                      <span>{quote.transitDays}</span>
                      <span className="font-mono">
                        ≈ {formatMoney(quote.totalPhpCents, "PHP")}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Summary & Promo Sidebar */}
        <div className="space-y-4">
          <div className="card-surface p-5">
            <h2 className="text-base font-bold text-[#0f223d]">
              Estimated Quote Breakdown
            </h2>
            <div className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#5b6472]">Original Combined Weight</span>
                <span className="font-mono">
                  {estimate.originalChargeableWeightLbs.toFixed(2)} lb
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5b6472]">Est. Repacked Weight</span>
                <span className="font-mono font-bold text-[#0f223d]">
                  {estimate.estimatedChargeableWeightLbs.toFixed(2)} lb
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Est. Weight Savings</span>
                <span className="font-mono font-bold">
                  -{estimate.savedWeightLbs.toFixed(2)} lb
                </span>
              </div>
              {freightMethod === "SEA_CARGO" && (
                <div className="flex justify-between text-[#0e7490]">
                  <span>Est. Ocean Volume</span>
                  <span className="font-mono">
                    {estimate.estimatedVolumeCbm.toFixed(4)} CBM
                  </span>
                </div>
              )}
              <hr className="border-[#e4e1d9]" />
              <div className="flex justify-between">
                <span className="text-[#5b6472]">
                  Base Freight ({activeQuote.billedWeightLbs.toFixed(2)} lb billed)
                </span>
                <span className="font-mono">
                  {formatMoney(activeQuote.baseFreightCents, "USD")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5b6472]">Handling &amp; Repack</span>
                <span className="font-mono">
                  {formatMoney(
                    activeQuote.handlingCents +
                      activeQuote.repackFeeCents +
                      activeQuote.shoeboxRemovalFeeCents,
                    "USD",
                  )}
                </span>
              </div>
              {activeQuote.insuranceCents > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#5b6472]">Cargo Protection</span>
                  <span className="font-mono">
                    {formatMoney(activeQuote.insuranceCents, "USD")}
                  </span>
                </div>
              )}
              {activeQuote.overdueStorageCents > 0 && (
                <div className="flex justify-between text-amber-800">
                  <span>Overdue Storage ({overdueSummary.overdueDays}d)</span>
                  <span className="font-mono">
                    {formatMoney(activeQuote.overdueStorageCents, "USD")}
                  </span>
                </div>
              )}
              {activeQuote.discountCents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Promo ({activeQuote.promoCode})</span>
                  <span className="font-mono font-bold">
                    -{formatMoney(activeQuote.discountCents, "USD")}
                  </span>
                </div>
              )}
              <hr className="border-[#e4e1d9]" />
              <div className="flex items-end justify-between pt-1">
                <span className="font-bold text-[#0f223d]">Total Due</span>
                <div className="text-right font-mono">
                  <div className="text-xl font-extrabold text-[#0f223d]">
                    {formatMoney(activeQuote.totalCents, "USD")}
                  </div>
                  <div className="text-[11px] font-semibold text-[#0e7490]">
                    {formatMoney(activeQuote.totalPhpCents, "PHP")} (FX ₱
                    {activeQuote.effectivePhpPerUsd.toFixed(2)})
                  </div>
                </div>
              </div>
            </div>

            {/* Promo Code Input */}
            <div className="mt-4 border-t border-[#e4e1d9] pt-4">
              <label className="flex items-center gap-1 text-[11px] font-semibold text-[#5b6472]">
                <Tag className="h-3 w-3 text-[#d95d24]" />
                Promo / Referral Code (try WELCOME5, AIR10, SEASAVE10)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="WELCOME5"
                  className="min-w-0 flex-1 rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-2.5 py-1.5 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={applyPromo}
                  className="cursor-pointer rounded-lg border border-[#0f223d] px-3 py-1.5 text-xs font-semibold text-[#0f223d] hover:bg-[#f2f0ea]"
                >
                  Apply
                </button>
              </div>
              {promoMsg && (
                <p className="mt-1 text-[11px] font-medium text-[#0e7490]">
                  {promoMsg}
                </p>
              )}
            </div>

            <button
              type="button"
              disabled={submitting || selectedIds.length === 0}
              onClick={handleSubmit}
              className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#d95d24] py-3 text-sm font-bold text-white transition hover:bg-[#be4d1a] disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PackageCheck className="h-4 w-4" />
              )}
              Request Consolidation
            </button>
          </div>
        </div>
      </div>

      {/* Existing Consolidations — Dual Payment Checkout */}
      <div className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e1d9] px-5 py-4">
          <h2 className="text-base font-bold text-[#0f223d]">
            My Consolidations &amp; Dual Checkout (USD + PHP QRPh)
          </h2>
          <span className="text-[11px] text-[#5b6472]">
            Stripe: {isStripeLive ? "LIVE" : "Demo Fallback"} · PayMongo: QRPh /
            GCash / Maya
          </span>
        </div>
        <div className="divide-y divide-[#e4e1d9]">
          {existingConsolidations.map((con) => {
            const payable =
              con.status === "REQUESTED" || con.status === "READY_FOR_DISPATCH";
            return (
              <div
                key={con.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#0f223d]">
                      {con.referenceCode}
                    </span>
                    <StatusBadge status={con.status} />
                    <span className="rounded bg-[#f2f0ea] px-2 py-0.5 font-mono text-[10px] font-semibold">
                      {con.freightMethod === "AIR_EXPRESS" ? "AIR" : "SEA"}
                    </span>
                    {con.exceedsDeMinimis && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        &gt;₱10k Formal BOC
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#5b6472]">
                    {con.masterChargeableWeightLbs.toFixed(2)} lbs (saved{" "}
                    {con.savedWeightLbs.toFixed(2)} lbs) →{" "}
                    {con.deliveryAddress.city}, {con.deliveryAddress.province}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href={`/documents/invoice/${con.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0e7490] hover:underline"
                    >
                      <FileText className="h-3 w-3" />
                      BOC Invoice
                    </Link>
                    <Link
                      href={`/warehouse/labels/consolidation/${con.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5b6472] hover:underline"
                    >
                      <Receipt className="h-3 w-3" />
                      4×6 Waybill
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="mr-2 text-right font-mono">
                    <div className="text-sm font-extrabold text-[#0f223d]">
                      {formatMoney(con.totalCents, "USD")}
                    </div>
                    <div className="text-[11px] text-[#0e7490]">
                      {formatMoney(con.totalPhpCents, "PHP")}
                    </div>
                  </div>
                  {payable && (
                    <>
                      <button
                        type="button"
                        disabled={payingId === con.id}
                        onClick={() => handlePay(con, "STRIPE", "CARD_USD")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0f223d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d3659]"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Pay USD
                      </button>
                      <button
                        type="button"
                        disabled={payingId === con.id}
                        onClick={() => handlePay(con, "PAYMONGO", "QRPH")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0e7490] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0b5e75]"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        QRPh / GCash
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
