"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Plane,
  Plus,
  Ship,
  Truck,
} from "lucide-react";
import { formatMoney } from "@/lib/domain/pricing";
import type {
  Consolidation,
  DispatchManifest,
  FreightMethod,
  LastMileCourier,
  ManifestStatus,
} from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

const NEXT_STATUS: Record<ManifestStatus, ManifestStatus | null> = {
  DRAFT: "DEPARTED_US_HUB",
  DEPARTED_US_HUB: "ARRIVED_MNL_PORT",
  ARRIVED_MNL_PORT: "BOC_CLEARED",
  BOC_CLEARED: "HANDED_TO_COURIER",
  HANDED_TO_COURIER: "CLOSED",
  CLOSED: null,
};

export function ManifestsClient({
  initialManifests,
  eligibleConsolidations,
  isAdmin,
}: {
  initialManifests: DispatchManifest[];
  eligibleConsolidations: Consolidation[];
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [manifests, setManifests] = useState<DispatchManifest[]>(initialManifests);
  const [showForm, setShowForm] = useState(false);
  const [manifestNumber, setManifestNumber] = useState("MAWB-180-20260499");
  const [freightMethod, setFreightMethod] = useState<FreightMethod>("AIR_EXPRESS");
  const [carrierName, setCarrierName] = useState("Korean Air Cargo");
  const [flightOrVessel, setFlightOrVessel] = useState("KE-0268");
  const [departureDate, setDepartureDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [etaDate, setEtaDate] = useState(() =>
    new Date(Date.now() + 9 * 24 * 3600 * 1000).toISOString().slice(0, 10),
  );
  const [selectedConIds, setSelectedConIds] = useState<string[]>(
    eligibleConsolidations.slice(0, 2).map((c) => c.id),
  );
  const [courier, setCourier] = useState<LastMileCourier>("LBC");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function createManifest(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/admin/manifests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        manifestNumber,
        freightMethod,
        carrierName,
        flightOrVesselNumber: flightOrVessel,
        departureDate,
        etaDate,
        consolidationIds: selectedConIds,
      }),
    });
    const data = (await res.json()) as {
      manifest?: DispatchManifest;
      error?: string;
    };
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to create manifest.");
      return;
    }
    if (data.manifest) {
      setManifests((prev) => [data.manifest!, ...prev]);
      setShowForm(false);
      setFeedback(`Created batch manifest ${data.manifest.manifestNumber}.`);
      router.refresh();
    }
  }

  async function advanceManifest(m: DispatchManifest) {
    const next = NEXT_STATUS[m.status];
    if (!next) return;
    setBusyId(m.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/manifests/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nextStatus: next,
          lastMileCourier: next === "HANDED_TO_COURIER" ? courier : undefined,
          lastMileTrackingPrefix:
            courier === "LBC"
              ? "LBC"
              : courier === "J&T Express"
                ? "JT"
                : courier === "NinjaVan"
                  ? "NV"
                  : "MP",
        }),
      });
      const data = (await res.json()) as {
        manifest?: DispatchManifest;
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error ?? "Unable to advance manifest.");
        return;
      }
      if (data.manifest) {
        setManifests((prev) =>
          prev.map((item) => (item.id === data.manifest!.id ? data.manifest! : item)),
        );
        setFeedback(
          `Bulk-advanced ${data.manifest.manifestNumber} to ${data.manifest.status.replaceAll("_", " ")} and notified linked customers.`,
        );
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0f223d]">
            Master Manifests &amp; PH Last-Mile Dispatch
          </h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            Group ready consolidations into MAWB flights or ocean containers, bulk-advance customs milestones, and assign LBC / J&amp;T / NinjaVan last-mile tracking.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/manifest"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
          >
            <Download className="h-3.5 w-3.5 text-[#0e7490]" />
            Export BOC Manifest CSV
          </a>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95d24] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#be4d1a]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Batch Manifest
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4" />
          {feedback}
        </div>
      )}

      {showForm && (
        <form onSubmit={createManifest} className="card-surface space-y-4 p-6">
          <h2 className="text-base font-bold text-[#0f223d]">
            Build Master Airwaybill (MAWB) / Ocean Container BL
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                MAWB / Master BL #
              </label>
              <input
                required
                value={manifestNumber}
                onChange={(e) => setManifestNumber(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Mode</label>
              <select
                value={freightMethod}
                onChange={(e) => setFreightMethod(e.target.value as FreightMethod)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-xs"
              >
                <option value="AIR_EXPRESS">Air Express (MAWB)</option>
                <option value="SEA_CARGO">Sea Cargo (Ocean Container BL)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Carrier Name
              </label>
              <input
                required
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Flight / Vessel #
              </label>
              <input
                required
                value={flightOrVessel}
                onChange={(e) => setFlightOrVessel(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Departure Date
              </label>
              <input
                type="date"
                required
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">ETA Date</label>
              <input
                type="date"
                required
                value={etaDate}
                onChange={(e) => setEtaDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold text-[#0f223d]">
              Include Consolidations ({selectedConIds.length} selected)
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {eligibleConsolidations.map((c) => {
                const checked = selectedConIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                      checked ? "border-[#0f223d] bg-[#faf9f6]" : "border-[#e4e1d9]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedConIds((prev) =>
                            prev.includes(c.id)
                              ? prev.filter((id) => id !== c.id)
                              : [...prev, c.id],
                          )
                        }
                      />
                      <span className="font-mono font-bold">{c.referenceCode}</span>
                      <span className="text-[#5b6472]">({c.suiteId})</span>
                    </span>
                    <span className="font-mono">{c.masterChargeableWeightLbs} lb</span>
                  </label>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={selectedConIds.length === 0}
            className="cursor-pointer rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Create Manifest Batch
          </button>
        </form>
      )}

      <div className="space-y-4">
        {manifests.map((m) => {
          const next = NEXT_STATUS[m.status];
          return (
            <article key={m.id} className="card-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${
                      m.freightMethod === "AIR_EXPRESS"
                        ? "bg-[#d95d24]"
                        : "bg-[#0e7490]"
                    }`}
                  >
                    {m.freightMethod === "AIR_EXPRESS" ? (
                      <Plane className="h-5 w-5" />
                    ) : (
                      <Ship className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0f223d]">
                        {m.manifestNumber}
                      </span>
                      <StatusBadge status={m.status} />
                    </div>
                    <div className="mt-0.5 text-xs text-[#5b6472]">
                      {m.carrierName} · {m.flightOrVesselNumber} · {m.originHub}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[#7c8594]">
                      Depart: {m.departureDate} · ETA: {m.etaDate} ·{" "}
                      {m.consolidationIds.length} carton(s) ·{" "}
                      {m.totalChargeableWeightLbs.toFixed(2)} lbs · Declared{" "}
                      {formatMoney(m.totalDeclaredValueCents, "USD")}
                    </div>
                  </div>
                </div>

                {isAdmin && next && (
                  <div className="flex flex-wrap items-center gap-2">
                    {next === "HANDED_TO_COURIER" && (
                      <select
                        value={courier}
                        onChange={(e) =>
                          setCourier(e.target.value as LastMileCourier)
                        }
                        className="rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-2.5 py-1.5 text-xs"
                      >
                        <option value="LBC">LBC Express</option>
                        <option value="J&T Express">J&amp;T Express</option>
                        <option value="NinjaVan">NinjaVan PH</option>
                        <option value="2GO Express">2GO Express</option>
                        <option value="In-House Fleet">In-House Fleet</option>
                      </select>
                    )}
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => advanceManifest(m)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0f223d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1d3659]"
                    >
                      <Truck className="h-3.5 w-3.5 text-[#f29164]" />
                      {busyId === m.id
                        ? "Updating…"
                        : `Bulk → ${next.replaceAll("_", " ")}`}
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
