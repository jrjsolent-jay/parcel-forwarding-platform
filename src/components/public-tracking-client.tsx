"use client";

import { useState } from "react";
import { CheckCircle2, Circle, ExternalLink, Plane, Search, Ship } from "lucide-react";
import type { DestinationRegion, FreightMethod, ShipmentMilestone } from "@/lib/domain/types";

interface PublicShipmentInfo {
  airwaybillOrBlNumber: string;
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  destinationCity: string;
  maskedRecipient: string;
  maskedSuiteId: string;
  chargeableWeightLbs: number;
  currentMilestone: string;
  milestoneEvents: ShipmentMilestone[];
  lastMileCourier: string | null;
  lastMileTrackingCode: string | null;
  lastMileTrackingUrl: string | null;
  etaDate: string;
}

export function PublicTrackingClient({
  initialCode = "",
  initialResult = null,
}: {
  initialCode?: string;
  initialResult?: PublicShipmentInfo | null;
}) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<PublicShipmentInfo | null>(initialResult);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function lookup(trackingCode: string) {
    const trimmed = trackingCode.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/track?code=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as {
        shipment?: PublicShipmentInfo;
        error?: string;
      };
      if (!res.ok || !data.shipment) {
        setResult(null);
        setError(data.error ?? "Tracking code not found.");
        return;
      }
      setResult(data.shipment);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(code);
        }}
        className="card-surface flex flex-col gap-3 p-5 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7c8594]" />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Enter AWB / BL number (e.g., MP-AIR-8841209 or MP-SEA-3019442)"
            className="w-full rounded-xl border border-[#e4e1d9] bg-[#faf9f6] py-3 pr-4 pl-10 font-mono text-sm text-[#0f223d] outline-none focus:border-[#d95d24]"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="cursor-pointer rounded-xl bg-[#0f223d] px-6 py-3 text-sm font-bold text-white hover:bg-[#1d3659]"
        >
          {busy ? "Searching…" : "Track Shipment"}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5b6472]">
        <span>Sample tracking codes:</span>
        {["MP-AIR-8841209", "MP-SEA-3019442"].map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => {
              setCode(sample);
              void lookup(sample);
            }}
            className="cursor-pointer rounded-md border border-[#e4e1d9] bg-white px-2.5 py-1 font-mono font-semibold text-[#0f223d] hover:border-[#d95d24]"
          >
            {sample}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {result && (
        <article className="card-surface overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e1d9] bg-[#0f223d] px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  result.freightMethod === "AIR_EXPRESS"
                    ? "bg-[#d95d24]"
                    : "bg-[#0e7490]"
                }`}
              >
                {result.freightMethod === "AIR_EXPRESS" ? (
                  <Plane className="h-5 w-5" />
                ) : (
                  <Ship className="h-5 w-5" />
                )}
              </div>
              <div>
                <div className="font-mono text-lg font-extrabold">
                  {result.airwaybillOrBlNumber}
                </div>
                <div className="text-xs text-slate-300">
                  Recipient: {result.maskedRecipient} ({result.maskedSuiteId}) ·{" "}
                  {result.destinationCity}
                </div>
              </div>
            </div>
            <div className="text-right font-mono text-xs">
              <div className="text-slate-300">Estimated Arrival</div>
              <div className="text-base font-bold text-[#f29164]">
                {result.etaDate}
              </div>
              <div className="text-slate-300">
                {result.chargeableWeightLbs.toFixed(2)} lbs ·{" "}
                {result.freightMethod === "AIR_EXPRESS" ? "AIR" : "SEA"}
              </div>
            </div>
          </div>

          <div className="p-6">
            {result.lastMileCourier && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-xs">
                <div>
                  <strong>Last-Mile PH Courier:</strong> {result.lastMileCourier}{" "}
                  {result.lastMileTrackingCode && (
                    <span className="font-mono">
                      (#{result.lastMileTrackingCode})
                    </span>
                  )}
                </div>
                {result.lastMileTrackingUrl && (
                  <a
                    href={result.lastMileTrackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#0e7490] hover:underline"
                  >
                    Open Courier Tracker <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            <ol className="relative space-y-5 border-l-2 border-[#e4e1d9] pl-6">
              {result.milestoneEvents.map((ev) => (
                <li key={ev.title} className="relative">
                  <span
                    className={`absolute -left-[33px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full ${
                      ev.completed
                        ? "bg-emerald-600 text-white"
                        : "bg-white text-slate-300 ring-2 ring-[#e4e1d9]"
                    }`}
                  >
                    {ev.completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Circle className="h-3 w-3" />
                    )}
                  </span>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3
                      className={`text-sm font-bold ${
                        ev.completed ? "text-[#0f223d]" : "text-[#7c8594]"
                      }`}
                    >
                      {ev.title}
                    </h3>
                    {ev.timestamp && (
                      <span className="font-mono text-[11px] text-[#5b6472]">
                        {new Date(ev.timestamp).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-medium text-[#5b6472]">
                    {ev.location}
                  </div>
                  <p className="text-xs text-[#7c8594]">{ev.note}</p>
                </li>
              ))}
            </ol>
          </div>
        </article>
      )}
    </div>
  );
}
