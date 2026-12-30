"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Plane, Scale, Ship } from "lucide-react";
import { calculateFreightQuote, formatMoney } from "@/lib/domain/pricing";
import type { DestinationRegion, FreightRateConfig } from "@/lib/domain/types";

interface ShippingCalculatorProps {
  rateConfig: FreightRateConfig;
  ctaHref?: string;
}

export function ShippingCalculator({
  rateConfig,
  ctaHref = "/dashboard/consolidate",
}: ShippingCalculatorProps) {
  const [lengthIn, setLengthIn] = useState<string>("14");
  const [widthIn, setWidthIn] = useState<string>("10");
  const [heightIn, setHeightIn] = useState<string>("8");
  const [actualWeightLbs, setActualWeightLbs] = useState<string>("5.0");
  const [region, setRegion] = useState<DestinationRegion>("METRO_MANILA");

  const parsed = {
    L: Math.max(0, Number(lengthIn) || 0),
    W: Math.max(0, Number(widthIn) || 0),
    H: Math.max(0, Number(heightIn) || 0),
    actual: Math.max(0, Number(actualWeightLbs) || 0),
  };

  const airQuote = useMemo(
    () =>
      calculateFreightQuote({
        actualWeightLbs: parsed.actual,
        lengthIn: parsed.L,
        widthIn: parsed.W,
        heightIn: parsed.H,
        freightMethod: "AIR_EXPRESS",
        destinationRegion: region,
        rateConfig,
      }),
    [parsed.actual, parsed.L, parsed.W, parsed.H, region, rateConfig],
  );

  const seaQuote = useMemo(
    () =>
      calculateFreightQuote({
        actualWeightLbs: parsed.actual,
        lengthIn: parsed.L,
        widthIn: parsed.W,
        heightIn: parsed.H,
        freightMethod: "SEA_CARGO",
        destinationRegion: region,
        rateConfig,
      }),
    [parsed.actual, parsed.L, parsed.W, parsed.H, region, rateConfig],
  );

  const isVolumetricHigher =
    airQuote.volumetricWeightLbs > airQuote.actualWeightLbs;

  return (
    <div className="card-surface overflow-hidden">
      <div className="border-b border-[#e4e1d9] bg-[#faf9f6] px-6 py-5 sm:flex sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#0f223d]">
            Air Express vs. Sea Cargo Rate Calculator
          </h3>
          <p className="mt-1 text-sm text-[#5b6472]">
            Volumetric weight uses the standard divisor{" "}
            <span className="font-mono font-semibold text-[#0f223d]">
              (L × W × H) ÷ 166
            </span>
            . Rates shown at ₱{rateConfig.phpPerUsd.toFixed(2)} / USD.
          </p>
        </div>

        <div
          className="mt-3 inline-flex rounded-xl border border-[#e4e1d9] bg-white p-1 sm:mt-0"
          role="group"
          aria-label="Destination region"
        >
          <button
            type="button"
            onClick={() => setRegion("METRO_MANILA")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              region === "METRO_MANILA"
                ? "bg-[#0f223d] text-white"
                : "text-[#5b6472] hover:text-[#0f223d]"
            }`}
          >
            Metro Manila
          </button>
          <button
            type="button"
            onClick={() => setRegion("PROVINCIAL")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              region === "PROVINCIAL"
                ? "bg-[#0f223d] text-white"
                : "text-[#5b6472] hover:text-[#0f223d]"
            }`}
          >
            Provincial
          </button>
        </div>
      </div>

      <div className="grid gap-6 p-6 lg:grid-cols-12">
        {/* Input Controls */}
        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Length (in)
              </span>
              <input
                type="number"
                min="1"
                step="0.5"
                value={lengthIn}
                onChange={(e) => setLengthIn(e.target.value)}
                className="font-numeric mt-1.5 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#d95d24] focus:ring-2 focus:ring-[#d95d24]/15"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Width (in)
              </span>
              <input
                type="number"
                min="1"
                step="0.5"
                value={widthIn}
                onChange={(e) => setWidthIn(e.target.value)}
                className="font-numeric mt-1.5 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#d95d24] focus:ring-2 focus:ring-[#d95d24]/15"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3d4654]">
                Height (in)
              </span>
              <input
                type="number"
                min="1"
                step="0.5"
                value={heightIn}
                onChange={(e) => setHeightIn(e.target.value)}
                className="font-numeric mt-1.5 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm text-[#0f223d] outline-none focus:border-[#d95d24] focus:ring-2 focus:ring-[#d95d24]/15"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-[#3d4654]">
              Actual Scale Weight (lbs)
            </span>
            <input
              type="number"
              min="0.1"
              step="0.1"
              value={actualWeightLbs}
              onChange={(e) => setActualWeightLbs(e.target.value)}
              className="font-numeric mt-1.5 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2.5 text-sm text-[#0f223d] outline-none focus:border-[#d95d24] focus:ring-2 focus:ring-[#d95d24]/15"
            />
          </label>

          <div className="rounded-xl border border-[#e4e1d9] bg-[#f7f6f2] p-4">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[#0f223d] uppercase">
              <Scale className="h-3.5 w-3.5 text-[#d95d24]" />
              Weight Calculation
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#5b6472]">Actual Weight</dt>
                <dd className="font-numeric font-semibold text-[#0f223d]">
                  {airQuote.actualWeightLbs.toFixed(2)} lbs
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#5b6472]">Volumetric (÷ 166)</dt>
                <dd className="font-numeric font-semibold text-[#0f223d]">
                  {airQuote.volumetricWeightLbs.toFixed(2)} lbs
                </dd>
              </div>
              <div className="flex justify-between border-t border-[#e4e1d9] pt-2">
                <dt className="font-semibold text-[#0f223d]">
                  Chargeable Weight
                </dt>
                <dd className="font-numeric font-bold text-[#d95d24]">
                  {airQuote.rawChargeableWeightLbs.toFixed(2)} lbs
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-[#5b6472]">
              {isVolumetricHigher
                ? "Dimensional weight applies — consolidating & removing shoeboxes cuts this dramatically."
                : "Actual scale weight applies since your parcel is compact and dense."}
            </p>
          </div>
        </div>

        {/* Comparison Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          {/* Air Express */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e1d9] bg-white p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#d95d24] uppercase">
                  <Plane className="h-4 w-4" />
                  Air Express
                </span>
                <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#be4d1a]">
                  Fastest
                </span>
              </div>
              <div className="mt-4">
                <div className="font-numeric text-3xl font-bold tracking-tight text-[#0f223d]">
                  {formatMoney(airQuote.totalCents, "USD")}
                </div>
                <div className="font-numeric mt-0.5 text-sm font-medium text-[#5b6472]">
                  ≈ {formatMoney(airQuote.totalPhpCents, "PHP")}
                </div>
              </div>
              <dl className="mt-5 space-y-2 border-t border-[#eeece6] pt-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">Transit time</dt>
                  <dd className="font-semibold text-[#0f223d]">
                    {airQuote.transitDays}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">Billed weight</dt>
                  <dd className="font-numeric font-semibold text-[#0f223d]">
                    {airQuote.billedWeightLbs.toFixed(2)} lbs
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">Rate / lb</dt>
                  <dd className="font-numeric font-semibold text-[#0f223d]">
                    {formatMoney(airQuote.ratePerLbCents, "USD")}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">Base handling</dt>
                  <dd className="font-numeric font-semibold text-[#0f223d]">
                    {formatMoney(airQuote.handlingCents, "USD")}
                  </dd>
                </div>
              </dl>
            </div>
            <Link
              href={ctaHref}
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#d95d24] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#be4d1a]"
            >
              Ship via Air Express
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Sea Cargo */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e1d9] bg-white p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#0e7490] uppercase">
                  <Ship className="h-4 w-4" />
                  Sea Cargo
                </span>
                <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0e7490]">
                  Best Value
                </span>
              </div>
              <div className="mt-4">
                <div className="font-numeric text-3xl font-bold tracking-tight text-[#0f223d]">
                  {formatMoney(seaQuote.totalCents, "USD")}
                </div>
                <div className="font-numeric mt-0.5 text-sm font-medium text-[#5b6472]">
                  ≈ {formatMoney(seaQuote.totalPhpCents, "PHP")}
                </div>
              </div>
              <dl className="mt-5 space-y-2 border-t border-[#eeece6] pt-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">Transit time</dt>
                  <dd className="font-semibold text-[#0f223d]">
                    {seaQuote.transitDays}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">
                    Billed weight (min {rateConfig.seaMinChargeLbs} lb)
                  </dt>
                  <dd className="font-numeric font-semibold text-[#0f223d]">
                    {seaQuote.billedWeightLbs.toFixed(2)} lbs
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">Rate / lb</dt>
                  <dd className="font-numeric font-semibold text-[#0f223d]">
                    {formatMoney(seaQuote.ratePerLbCents, "USD")}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#5b6472]">Base handling</dt>
                  <dd className="font-numeric font-semibold text-[#0f223d]">
                    {formatMoney(seaQuote.handlingCents, "USD")}
                  </dd>
                </div>
              </dl>
            </div>
            <Link
              href={ctaHref}
              className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f223d] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1d3659]"
            >
              Ship via Sea Cargo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
