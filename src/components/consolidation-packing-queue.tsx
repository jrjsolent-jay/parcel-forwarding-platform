"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, FileText, PackageCheck, Printer, ShieldAlert } from "lucide-react";
import {
  calculateChargeableWeightLbs,
  formatMoney,
} from "@/lib/domain/pricing";
import type {
  Consolidation,
  UserRole,
  WarehouseParcel,
} from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

interface PackingDraft {
  L: string;
  W: string;
  H: string;
  actual: string;
}

export function ConsolidationPackingQueue({
  consolidations,
  parcels,
  currentRole,
  isDemo,
}: {
  consolidations: Consolidation[];
  parcels: WarehouseParcel[];
  currentRole: UserRole;
  isDemo: boolean;
}) {
  const router = useRouter();
  const canPack = currentRole === "warehouse_staff" || currentRole === "admin";
  const [drafts, setDrafts] = useState<Record<string, PackingDraft>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  function getDraft(id: string): PackingDraft {
    return drafts[id] ?? { L: "14", W: "11", H: "7", actual: "4.2" };
  }

  function setDraftField(
    id: string,
    field: keyof PackingDraft,
    value: string,
  ) {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...getDraft(id), [field]: value },
    }));
  }

  async function enableWarehouseRole() {
    const res = await fetch("/api/demo-role", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "warehouse_staff" }),
    });
    if (res.ok) router.refresh();
  }

  async function markReadyForDispatch(con: Consolidation) {
    const d = getDraft(con.id);
    setBusyId(con.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/consolidations/${con.id}/pack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masterLengthIn: Number(d.L),
          masterWidthIn: Number(d.W),
          masterHeightIn: Number(d.H),
          masterActualWeightLbs: Number(d.actual),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to finalize packing.");
      }
      setFeedback({
        type: "success",
        message: `${con.referenceCode} marked READY FOR DISPATCH — saved ${data.consolidation.savedWeightLbs.toFixed(2)} lbs (${formatMoney(data.consolidation.totalCents)} final quote).`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Error packing order.",
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {!canPack && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-900">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-700" />
            <span>
              Viewing as <strong>{currentRole}</strong>. Switch to Warehouse
              Staff to finalize master cartons.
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

      <div className="space-y-4">
        {consolidations.map((con) => {
          const picked = parcels.filter((p) => con.parcelIds.includes(p.id));
          const draft = getDraft(con.id);
          const previewChargeable = calculateChargeableWeightLbs(
            Number(draft.actual) || 0,
            Number(draft.L) || 0,
            Number(draft.W) || 0,
            Number(draft.H) || 0,
          );
          const previewSavings = Math.max(
            0,
            con.originalChargeableWeightLbs - previewChargeable,
          );
          const editable =
            con.status === "REQUESTED" || con.status === "PACKING";

          return (
            <article key={con.id} className="card-surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e1d9] bg-[#faf9f6] px-6 py-4">
                <div className="flex items-center gap-3">
                  <ClipboardList className="h-5 w-5 text-[#d95d24]" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#0f223d]">
                        {con.referenceCode}
                      </span>
                      <span className="font-mono text-xs text-[#5b6472]">
                        {con.suiteId}
                      </span>
                    </div>
                    <div className="text-xs text-[#5b6472]">
                      {con.freightMethod === "AIR_EXPRESS"
                        ? "Air Express"
                        : "Sea Cargo"}{" "}
                      ·{" "}
                      {con.destinationRegion === "METRO_MANILA"
                        ? "Metro Manila"
                        : "Provincial"}{" "}
                      · {con.removeShoeboxesOption ? "Remove Shoeboxes · " : ""}
                      {con.repackOption ? "Full Repack" : "Standard"}
                    </div>
                  </div>
                </div>
                <StatusBadge status={con.status} />
              </div>

              <div className="grid gap-6 p-6 lg:grid-cols-12">
                {/* Rack Pick-List */}
                <div className="lg:col-span-6">
                  <h3 className="text-xs font-bold tracking-wider text-[#0f223d] uppercase">
                    Rack Pick-List ({con.parcelIds.length} parcel
                    {con.parcelIds.length === 1 ? "" : "s"})
                  </h3>
                  <div className="mt-2.5 space-y-2">
                    {picked.length > 0 ? (
                      picked.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl border border-[#eeece6] bg-[#faf9f6] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-mono rounded bg-[#0f223d] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              {p.rackBinCode}
                            </span>
                            <span className="ml-2 font-semibold text-[#0f223d]">
                              {p.merchantName}
                            </span>
                            <span className="ml-1.5 text-[#5b6472]">
                              ({p.lengthIn}×{p.widthIn}×{p.heightIn}&quot;)
                            </span>
                          </div>
                          <span className="font-numeric font-semibold text-[#0f223d]">
                            {p.chargeableWeightLbs.toFixed(2)} lbs
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-xl bg-[#faf9f6] p-3 text-xs text-[#5b6472]">
                        Historical parcel IDs: {con.parcelIds.join(", ")} ·
                        Original chargeable:{" "}
                        <span className="font-numeric font-semibold text-[#0f223d]">
                          {con.originalChargeableWeightLbs.toFixed(2)} lbs
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Master Carton Entry or Summary */}
                <div className="lg:col-span-6">
                  {editable ? (
                    <div className="space-y-3 rounded-xl border border-[#e4e1d9] bg-white p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold tracking-wider text-[#0f223d] uppercase">
                          Final Master Carton
                        </h3>
                        <span className="font-numeric text-xs font-bold text-emerald-700">
                          Saves {previewSavings.toFixed(2)} lbs
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {(["L", "W", "H", "actual"] as const).map((field) => (
                          <label key={field} className="block">
                            <span className="text-[10px] font-semibold text-[#5b6472]">
                              {field === "actual" ? "Wt (lbs)" : `${field} (in)`}
                            </span>
                            <input
                              type="number"
                              min="0.5"
                              step="0.1"
                              value={draft[field]}
                              onChange={(e) =>
                                setDraftField(con.id, field, e.target.value)
                              }
                              className="font-numeric mt-1 w-full rounded-md border border-[#d6d2c8] px-2 py-1.5 text-xs font-semibold text-[#0f223d]"
                            />
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span className="text-[#5b6472]">
                          New chargeable:{" "}
                          <strong className="font-numeric text-[#0f223d]">
                            {previewChargeable.toFixed(2)} lbs
                          </strong>{" "}
                          (was {con.originalChargeableWeightLbs.toFixed(2)})
                        </span>
                        <button
                          type="button"
                          disabled={!canPack || busyId === con.id}
                          onClick={() => markReadyForDispatch(con)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95d24] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#be4d1a] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <PackageCheck className="h-3.5 w-3.5" />
                          {busyId === con.id
                            ? "Saving..."
                            : "Mark Ready for Dispatch"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs">
                      <div className="font-bold text-emerald-900">
                        Master Carton Verified
                      </div>
                      <div className="font-numeric mt-1.5 text-[#0f223d]">
                        {con.masterLengthIn ?? "—"}×{con.masterWidthIn ?? "—"}×
                        {con.masterHeightIn ?? "—"}&quot; · Final Chargeable:{" "}
                        <strong>
                          {con.masterChargeableWeightLbs.toFixed(2)} lbs
                        </strong>
                      </div>
                      <div className="mt-1 font-semibold text-emerald-800">
                        Total weight saved: {con.savedWeightLbs.toFixed(2)} lbs
                        · Final Freight: {formatMoney(con.totalCents)}
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <Link
                          href={`/warehouse/labels/consolidation/${con.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#0f223d]/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f223d] hover:bg-[#f2f0ea]"
                        >
                          <Printer className="h-3 w-3 text-[#d95d24]" />
                          4×6&quot; Waybill
                        </Link>
                        <Link
                          href={`/documents/invoice/${con.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#0f223d]/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f223d] hover:bg-[#f2f0ea]"
                        >
                          <FileText className="h-3 w-3 text-[#0e7490]" />
                          BOC Invoice
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
