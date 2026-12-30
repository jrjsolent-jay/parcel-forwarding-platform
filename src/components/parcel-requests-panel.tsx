"use client";

import { useState } from "react";
import { Camera, CheckCircle2, RotateCcw, Scissors, Trash2 } from "lucide-react";
import { formatMoney } from "@/lib/domain/pricing";
import type {
  ParcelRequestType,
  ParcelServiceRequest,
  UserRole,
  WarehouseParcel,
} from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

const REQUEST_OPTIONS: {
  type: ParcelRequestType;
  label: string;
  feeLabel: string;
  icon: typeof Camera;
}[] = [
  { type: "EXTRA_PHOTOS", label: "Extra Inspection Photos", feeLabel: "$3.00", icon: Camera },
  { type: "SPLIT_REPACK", label: "Split / Repack Package", feeLabel: "$4.50", icon: Scissors },
  { type: "RETURN_TO_SENDER", label: "Return to Sender (US Label)", feeLabel: "$5.00", icon: RotateCcw },
  { type: "ABANDON_DISPOSE", label: "Abandon / Dispose", feeLabel: "Free", icon: Trash2 },
];

export function ParcelRequestsPanel({
  parcels,
  initialRequests,
  role,
}: {
  parcels: WarehouseParcel[];
  initialRequests: ParcelServiceRequest[];
  role: UserRole;
}) {
  const eligible = parcels.filter(
    (p) => p.status === "STORED" || p.status === "HOLD",
  );
  const [requests, setRequests] = useState<ParcelServiceRequest[]>(initialRequests);
  const [parcelId, setParcelId] = useState(eligible[0]?.id ?? "");
  const [type, setType] = useState<ParcelRequestType>("EXTRA_PHOTOS");
  const [instructions, setInstructions] = useState("");
  const [returnLabelUrl, setReturnLabelUrl] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/parcel-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        parcelId,
        type,
        instructions,
        returnLabelUrl: type === "RETURN_TO_SENDER" ? returnLabelUrl || undefined : undefined,
      }),
    });
    const data = (await res.json()) as {
      request?: ParcelServiceRequest;
      error?: string;
    };
    if (!res.ok) {
      setFeedback(data.error ?? "Unable to submit request.");
      return;
    }
    if (data.request) {
      setRequests((prev) => [data.request!, ...prev]);
      setInstructions("");
      setReturnLabelUrl("");
      setFeedback(`Submitted ${type.replaceAll("_", " ")} request for ${data.request.trackingNumber}.`);
    }
  }

  async function completeRequest(id: string) {
    const res = await fetch(`/api/parcel-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "COMPLETED",
        resolutionNotes: "Completed by NC warehouse operations.",
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { request: ParcelServiceRequest };
      setRequests((prev) =>
        prev.map((r) => (r.id === data.request.id ? data.request : r)),
      );
    }
  }

  return (
    <div className="space-y-4">
      <div className="card-surface space-y-4 p-5">
        <div>
          <h2 className="text-base font-bold text-[#0f223d]">
            Special Parcel Requests
          </h2>
          <p className="text-xs text-[#5b6472]">
            Request extra inspection photos, package splits, US merchant returns, or disposal on stored items.
          </p>
        </div>

        {feedback && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {feedback}
          </div>
        )}

        {eligible.length > 0 && (
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="text-[11px] font-semibold text-[#5b6472]">
                Stored / Hold Parcel
              </label>
              <select
                value={parcelId}
                onChange={(e) => setParcelId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-2.5 py-2 text-xs"
              >
                {eligible.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.merchantName} ({p.trackingNumber.slice(-8)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#5b6472]">
                Request Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ParcelRequestType)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-2.5 py-2 text-xs"
              >
                {REQUEST_OPTIONS.map((opt) => (
                  <option key={opt.type} value={opt.type}>
                    {opt.label} ({opt.feeLabel})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-[#5b6472]">
                Instructions
              </label>
              <input
                required
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g., Photo of serial sticker, or split clothing from electronics"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-2.5 py-2 text-xs"
              />
            </div>
            {type === "RETURN_TO_SENDER" && (
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="text-[11px] font-semibold text-[#5b6472]">
                  Prepaid US Merchant Return Label URL (PDF/PNG)
                </label>
                <input
                  value={returnLabelUrl}
                  onChange={(e) => setReturnLabelUrl(e.target.value)}
                  placeholder="https://returns.amazon.com/label/..."
                  className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-2.5 py-2 text-xs"
                />
              </div>
            )}
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full cursor-pointer rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d3659]"
              >
                Submit Request
              </button>
            </div>
          </form>
        )}

        {requests.length > 0 && (
          <div className="divide-y divide-[#e4e1d9] border-t border-[#e4e1d9] pt-2">
            {requests.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0f223d]">
                      {r.type.replaceAll("_", " ")}
                    </span>
                    <span className="font-mono text-[#5b6472]">
                      {r.trackingNumber}
                    </span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-[#5b6472]">{r.instructions}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-[#0f223d]">
                    {r.feeCents > 0 ? formatMoney(r.feeCents, "USD") : "Free"}
                  </span>
                  {(role === "warehouse_staff" || role === "admin") &&
                    r.status !== "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => completeRequest(r.id)}
                        className="cursor-pointer rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Mark Done
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
