"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import { formatMoney } from "@/lib/domain/pricing";
import type { BuyForMeRequest, UserRole } from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

export function BuyForMePanel({
  initialRequests,
  currentRole,
}: {
  initialRequests: BuyForMeRequest[];
  currentRole: UserRole;
}) {
  const router = useRouter();
  const [requests, setRequests] = useState<BuyForMeRequest[]>(initialRequests);
  const [productUrl, setProductUrl] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [optionsNotes, setOptionsNotes] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [estimatedUnitPriceUsd, setEstimatedUnitPriceUsd] = useState("49");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [orderDrafts, setOrderDrafts] = useState<
    Record<string, { orderNo: string; tracking: string; taxUsd: string; shipUsd: string; note: string }>
  >({});

  const isOps = currentRole === "admin" || currentRole === "warehouse_staff";

  function getDraft(req: BuyForMeRequest) {
    return (
      orderDrafts[req.id] ?? {
        orderNo: req.merchantOrderNumber ?? "",
        tracking: req.incomingTrackingNumber ?? "",
        taxUsd: (req.usSalesTaxCents / 100).toFixed(2),
        shipUsd: (req.domesticShippingCents / 100).toFixed(2),
        note: req.adminNotes ?? "",
      }
    );
  }

  function updateDraft(id: string, req: BuyForMeRequest, patch: Partial<ReturnType<typeof getDraft>>) {
    setOrderDrafts((prev) => ({
      ...prev,
      [id]: { ...getDraft(req), ...patch },
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/buy-for-me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productUrl,
          itemTitle,
          optionsNotes,
          quantity: Number(quantity),
          estimatedUnitPriceUsd: Number(estimatedUnitPriceUsd),
        }),
      });
      const data = (await res.json()) as {
        request?: BuyForMeRequest;
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error ?? "Failed to submit request.");
        return;
      }
      if (data.request) {
        setRequests((prev) => [data.request!, ...prev]);
        setProductUrl("");
        setItemTitle("");
        setOptionsNotes("");
        setFeedback("Submitted to our US shopping concierge for binding quote review.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAction(
    req: BuyForMeRequest,
    action: "SEND_QUOTE" | "APPROVE" | "MARK_PURCHASED" | "MARK_ARRIVED" | "CANCEL",
  ) {
    setBusyId(req.id);
    setFeedback(null);
    const draft = getDraft(req);
    try {
      const payload: Record<string, unknown> = { action };
      if (action === "SEND_QUOTE") {
        payload.unitPriceCents = req.unitPriceCents;
        payload.usSalesTaxCents = Math.round((Number(draft.taxUsd) || 0) * 100);
        payload.domesticShippingCents = Math.round(
          (Number(draft.shipUsd) || 0) * 100,
        );
        payload.adminNotes = draft.note || undefined;
      }
      if (action === "MARK_PURCHASED") {
        payload.merchantOrderNumber = draft.orderNo || `ORD-${Date.now().toString().slice(-5)}`;
        payload.incomingTrackingNumber = draft.tracking || undefined;
      }

      const res = await fetch(`/api/buy-for-me/${req.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        request?: BuyForMeRequest;
        error?: string;
      };
      if (!res.ok) {
        setFeedback(data.error ?? "Action failed.");
        return;
      }
      if (data.request) {
        setRequests((prev) =>
          prev.map((r) => (r.id === data.request!.id ? data.request! : r)),
        );
        setFeedback(
          action === "MARK_PURCHASED" && data.request.linkedExpectedPackageId
            ? `Marked PURCHASED and auto-linked tracking ${data.request.incomingTrackingNumber} to Expected Packages!`
            : `Updated "${data.request.itemTitle}" to ${data.request.status}.`,
        );
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback}
        </div>
      )}

      {!isOps && (
        <form onSubmit={handleCreate} className="card-surface space-y-4 p-6">
          <div className="flex items-center gap-2 text-base font-bold text-[#0f223d]">
            <ShoppingBag className="h-4 w-4 text-[#d95d24]" />
            Request a US Purchase (Buy-For-Me Concierge)
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#0f223d]">
                US Store Product URL
              </label>
              <input
                type="url"
                required
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="https://www.amazon.com/dp/..."
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#0f223d]">
                Item Title
              </label>
              <input
                required
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="e.g., Apple AirPods Pro (USB-C)"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">Qty</label>
              <input
                type="number"
                min="1"
                max="50"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0f223d]">
                Est. Unit Price (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={estimatedUnitPriceUsd}
                onChange={(e) => setEstimatedUnitPriceUsd(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#0f223d]">
                Size / Color / Substitution Notes
              </label>
              <input
                value={optionsNotes}
                onChange={(e) => setOptionsNotes(e.target.value)}
                placeholder="Color, size, or cancel if out of stock"
                className="mt-1 w-full rounded-lg border border-[#e4e1d9] bg-[#faf9f6] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="cursor-pointer rounded-lg bg-[#d95d24] px-5 py-2 text-sm font-semibold text-white hover:bg-[#be4d1a]"
          >
            {submitting ? "Submitting…" : "Submit for Binding Quote"}
          </button>
        </form>
      )}

      <div className="space-y-4">
        {requests.map((req) => {
          const draft = getDraft(req);
          const subtotal = req.unitPriceCents * req.quantity;
          return (
            <article key={req.id} className="card-surface space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#5b6472]">
                      {req.suiteId}
                    </span>
                    <StatusBadge status={req.status} />
                  </div>
                  <h3 className="mt-1 text-base font-bold text-[#0f223d]">
                    {req.quantity}× {req.itemTitle}
                  </h3>
                  <a
                    href={req.productUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0e7490] hover:underline"
                  >
                    Merchant Product Link
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  {req.optionsNotes && (
                    <p className="mt-1 text-xs text-[#5b6472]">
                      Notes: {req.optionsNotes}
                    </p>
                  )}
                  {req.adminNotes && (
                    <p className="mt-1 rounded bg-[#faf9f6] px-2.5 py-1 text-xs text-[#0f223d]">
                      <strong>Concierge Note:</strong> {req.adminNotes}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-3 text-right font-mono text-xs">
                  <div className="text-[#5b6472]">
                    Items: {formatMoney(subtotal, "USD")}
                  </div>
                  <div className="text-[#5b6472]">
                    US Tax: {formatMoney(req.usSalesTaxCents, "USD")} · Ship:{" "}
                    {formatMoney(req.domesticShippingCents, "USD")}
                  </div>
                  <div className="text-[#5b6472]">
                    Concierge (8%): {formatMoney(req.serviceFeeCents, "USD")}
                  </div>
                  <div className="mt-1 border-t border-[#e4e1d9] pt-1 text-sm font-extrabold text-[#0f223d]">
                    Total: {formatMoney(req.totalCents, "USD")}
                  </div>
                </div>
              </div>

              {(req.merchantOrderNumber || req.incomingTrackingNumber) && (
                <div className="flex flex-wrap items-center gap-4 rounded-lg bg-emerald-50/70 px-3 py-2 font-mono text-xs text-emerald-900">
                  {req.merchantOrderNumber && (
                    <span>Order #{req.merchantOrderNumber}</span>
                  )}
                  {req.incomingTrackingNumber && (
                    <span>Tracking: {req.incomingTrackingNumber}</span>
                  )}
                  {req.linkedExpectedPackageId && (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-200/70 px-2 py-0.5 text-[10px] font-bold">
                      <PackageCheck className="h-3 w-3" />
                      Linked to Expected Packages
                    </span>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#e4e1d9] pt-3">
                {isOps && (req.status === "SUBMITTED" || req.status === "QUOTED") && (
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="text-[10px] font-semibold text-[#5b6472]">
                      NC Tax ($)
                      <input
                        type="number"
                        step="0.01"
                        value={draft.taxUsd}
                        onChange={(e) => updateDraft(req.id, req, { taxUsd: e.target.value })}
                        className="mt-0.5 block w-20 rounded border border-[#e4e1d9] px-2 py-1 font-mono text-xs"
                      />
                    </label>
                    <label className="text-[10px] font-semibold text-[#5b6472]">
                      US Ship ($)
                      <input
                        type="number"
                        step="0.01"
                        value={draft.shipUsd}
                        onChange={(e) => updateDraft(req.id, req, { shipUsd: e.target.value })}
                        className="mt-0.5 block w-20 rounded border border-[#e4e1d9] px-2 py-1 font-mono text-xs"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req, "SEND_QUOTE")}
                      className="cursor-pointer rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Send Binding Quote
                    </button>
                  </div>
                )}

                {isOps && req.status === "APPROVED" && (
                  <div className="flex flex-wrap items-end gap-2">
                    <input
                      value={draft.orderNo}
                      onChange={(e) => updateDraft(req.id, req, { orderNo: e.target.value })}
                      placeholder="Merchant Order #"
                      className="rounded border border-[#e4e1d9] px-2.5 py-1.5 font-mono text-xs"
                    />
                    <input
                      value={draft.tracking}
                      onChange={(e) => updateDraft(req.id, req, { tracking: e.target.value.toUpperCase() })}
                      placeholder="US Tracking # (auto-links)"
                      className="rounded border border-[#e4e1d9] px-2.5 py-1.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req, "MARK_PURCHASED")}
                      className="cursor-pointer rounded-lg bg-[#0e7490] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Record Purchase &amp; Link Tracking
                    </button>
                  </div>
                )}

                <div className="flex gap-2">
                  {req.status === "QUOTED" && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req, "APPROVE")}
                      className="cursor-pointer rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Approve &amp; Pay Invoice
                    </button>
                  )}
                  {isOps && req.status === "PURCHASED" && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req, "MARK_ARRIVED")}
                      className="cursor-pointer rounded-lg bg-[#d95d24] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Mark Arrived at Hub
                    </button>
                  )}
                  {(req.status === "SUBMITTED" ||
                    req.status === "QUOTED" ||
                    req.status === "APPROVED") && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req, "CANCEL")}
                      className="cursor-pointer rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Cancel
                    </button>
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
