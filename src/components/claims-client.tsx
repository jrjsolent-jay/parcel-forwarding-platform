"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus } from "lucide-react";
import { formatMoney } from "@/lib/domain/pricing";
import type {
  ClaimReason,
  InsuranceClaim,
  Shipment,
  UserRole,
} from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

export function ClaimsClient({
  initialClaims,
  shipments,
  role,
}: {
  initialClaims: InsuranceClaim[];
  shipments: Shipment[];
  role: UserRole;
}) {
  const [claims, setClaims] = useState<InsuranceClaim[]>(initialClaims);
  const [showForm, setShowForm] = useState(false);
  const [shipmentId, setShipmentId] = useState(shipments[0]?.id ?? "");
  const [reason, setReason] = useState<ClaimReason>("DAMAGED_IN_TRANSIT");
  const [claimedAmountUsd, setClaimedAmountUsd] = useState("45");
  const [description, setDescription] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/claims", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shipmentId,
        reason,
        claimedAmountUsd: Number(claimedAmountUsd),
        description,
        evidencePhotoUrls: [],
      }),
    });
    const data = (await res.json()) as {
      claim?: InsuranceClaim;
      error?: string;
    };
    if (!res.ok) {
      setFeedback(data.error ?? "Failed to submit claim.");
      return;
    }
    if (data.claim) {
      setClaims((prev) => [data.claim!, ...prev]);
      setShowForm(false);
      setDescription("");
      setFeedback(`Submitted insurance claim ${data.claim.claimNumber}.`);
    }
  }

  async function resolveClaim(
    claim: InsuranceClaim,
    status: "UNDER_REVIEW" | "APPROVED_REFUND" | "DENIED" | "PAID",
  ) {
    setBusyId(claim.id);
    try {
      const res = await fetch(`/api/claims/${claim.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          approvedAmountUsd:
            status === "APPROVED_REFUND" || status === "PAID"
              ? claim.claimedAmountCents / 100
              : undefined,
          adminResolutionNotes: `Admin updated status to ${status.replaceAll("_", " ")}.`,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { claim: InsuranceClaim };
        setClaims((prev) =>
          prev.map((c) => (c.id === data.claim.id ? data.claim : c)),
        );
        setFeedback(`Claim ${claim.claimNumber} moved to ${status}.`);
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
            Damage &amp; Loss Insurance Claims
          </h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            File Cargo Protection claims on insured shipments and track resolution status.
          </p>
        </div>
        {shipments.length > 0 && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95d24] px-4 py-2 text-xs font-semibold text-white hover:bg-[#be4d1a]"
          >
            <Plus className="h-4 w-4" />
            File New Claim
          </button>
        )}
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4" />
          {feedback}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="card-surface space-y-4 p-6">
          <h2 className="text-base font-bold text-[#0f223d]">
            Submit Insurance Claim
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Shipment</label>
              <select
                value={shipmentId}
                onChange={(e) => setShipmentId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-xs"
              >
                {shipments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.airwaybillOrBlNumber} ({s.currentMilestone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as ClaimReason)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-xs"
              >
                <option value="DAMAGED_IN_TRANSIT">Damaged in Transit</option>
                <option value="MISSING_ITEM">Missing Item</option>
                <option value="LOST_SHIPMENT">Lost Shipment</option>
                <option value="WRONG_ITEM">Wrong Item Delivered</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Claimed Amount (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={claimedAmountUsd}
                onChange={(e) => setClaimedAmountUsd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="text-xs font-semibold text-[#0f223d]">
                Incident Description
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe damage, missing items, or courier POD discrepancy..."
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            className="cursor-pointer rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white"
          >
            Submit Claim
          </button>
        </form>
      )}

      <div className="space-y-4">
        {claims.map((claim) => (
          <article key={claim.id} className="card-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#d95d24]" />
                  <span className="font-mono text-sm font-bold text-[#0f223d]">
                    {claim.claimNumber}
                  </span>
                  <StatusBadge status={claim.status} />
                </div>
                <div className="mt-1 font-mono text-xs text-[#5b6472]">
                  {claim.airwaybillOrBlNumber} · {claim.suiteId} ·{" "}
                  {claim.reason.replaceAll("_", " ")}
                </div>
                <p className="mt-2 text-sm text-[#3d4654]">{claim.description}</p>
                {claim.adminResolutionNotes && (
                  <p className="mt-2 rounded bg-[#faf9f6] px-3 py-1.5 text-xs text-[#0f223d]">
                    <strong>Admin Note:</strong> {claim.adminResolutionNotes}
                  </p>
                )}
              </div>
              <div className="text-right font-mono">
                <div className="text-[10px] text-[#7c8594] uppercase">Claimed</div>
                <div className="text-lg font-extrabold text-[#0f223d]">
                  {formatMoney(claim.claimedAmountCents, "USD")}
                </div>
                {claim.approvedAmountCents !== null && (
                  <div className="text-xs font-bold text-emerald-700">
                    Approved: {formatMoney(claim.approvedAmountCents, "USD")}
                  </div>
                )}
              </div>
            </div>

            {role === "admin" &&
              (claim.status === "SUBMITTED" || claim.status === "UNDER_REVIEW") && (
                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#e4e1d9] pt-3">
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => resolveClaim(claim, "APPROVED_REFUND")}
                    className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Approve Refund
                  </button>
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => resolveClaim(claim, "DENIED")}
                    className="cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700"
                  >
                    Deny Claim
                  </button>
                </div>
              )}
          </article>
        ))}
      </div>
    </div>
  );
}
