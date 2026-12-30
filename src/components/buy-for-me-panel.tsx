"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, ShoppingBag } from "lucide-react";
import { formatMoney } from "@/lib/domain/pricing";
import type { BuyForMeRequest } from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

export function BuyForMePanel({
  initialRequests,
}: {
  initialRequests: BuyForMeRequest[];
}) {
  const router = useRouter();
  const [productUrl, setProductUrl] = useState("");
  const [itemTitle, setItemTitle] = useState("");
  const [optionsNotes, setOptionsNotes] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [estimatedUnitPriceUsd, setEstimatedUnitPriceUsd] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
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
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to create request.");
      }
      setProductUrl("");
      setItemTitle("");
      setOptionsNotes("");
      setQuantity("1");
      setEstimatedUnitPriceUsd("");
      setFeedback({
        type: "success",
        message: `Concierge quote created for "${data.request.itemTitle}".`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to submit.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function approveQuote(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/buy-for-me/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "APPROVE" }),
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="card-surface space-y-4 p-5 lg:col-span-5"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-[#0f223d]">
          <ShoppingBag className="h-4 w-4 text-[#d95d24]" />
          New Buy-For-Me Request
        </div>
        <p className="text-xs text-[#5b6472]">
          Can&apos;t pay with a Philippine card at a US store? Paste the product
          link and our US shoppers purchase it for an 8% concierge fee ($5 min).
        </p>

        {feedback && (
          <div
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              feedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {feedback.message}
          </div>
        )}

        <label className="block">
          <span className="text-xs font-semibold text-[#3d4654]">
            US Product URL
          </span>
          <input
            required
            type="url"
            value={productUrl}
            onChange={(e) => setProductUrl(e.target.value)}
            placeholder="https://www.bestbuy.com/..."
            className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-[#3d4654]">
            Item Title
          </span>
          <input
            required
            value={itemTitle}
            onChange={(e) => setItemTitle(e.target.value)}
            placeholder="e.g. Yeti Rambler 30oz Tumbler"
            className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-semibold text-[#3d4654]">
              Quantity
            </span>
            <input
              required
              type="number"
              min="1"
              max="50"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#3d4654]">
              Est. Unit Price (USD)
            </span>
            <input
              required
              type="number"
              min="1"
              step="0.01"
              value={estimatedUnitPriceUsd}
              onChange={(e) => setEstimatedUnitPriceUsd(e.target.value)}
              placeholder="38.00"
              className="font-numeric mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-semibold text-[#3d4654]">
            Color, Size &amp; Substitution Notes
          </span>
          <textarea
            rows={2}
            value={optionsNotes}
            onChange={(e) => setOptionsNotes(e.target.value)}
            placeholder="Navy blue, cancel if out of stock"
            className="mt-1 w-full rounded-lg border border-[#d6d2c8] bg-white px-3 py-2 text-sm outline-none focus:border-[#d95d24]"
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full cursor-pointer rounded-xl bg-[#d95d24] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#be4d1a] disabled:opacity-50"
        >
          {submitting ? "Requesting Quote..." : "Request Concierge Quote"}
        </button>
      </form>

      <div className="card-surface overflow-hidden lg:col-span-7">
        <div className="border-b border-[#e4e1d9] px-5 py-4">
          <h2 className="text-sm font-bold text-[#0f223d]">
            Concierge Requests ({initialRequests.length})
          </h2>
        </div>
        <div className="divide-y divide-[#eeece6]">
          {initialRequests.map((req) => {
            const totalCents =
              req.unitPriceCents * req.quantity + req.serviceFeeCents;
            return (
              <div
                key={req.id}
                className="flex flex-wrap items-start justify-between gap-4 px-5 py-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#0f223d]">
                      {req.itemTitle}
                    </span>
                    <a
                      href={req.productUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#5b6472] hover:text-[#d95d24]"
                      aria-label={`Open link for ${req.itemTitle}`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  <div className="mt-1 text-xs text-[#5b6472]">
                    Qty {req.quantity} × {formatMoney(req.unitPriceCents)} +{" "}
                    {formatMoney(req.serviceFeeCents)} service fee
                  </div>
                  {req.optionsNotes && (
                    <div className="mt-1 text-xs text-[#7c8594]">
                      {req.optionsNotes}
                    </div>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={req.status} />
                  <span className="font-numeric text-sm font-bold text-[#0f223d]">
                    {formatMoney(totalCents)}
                  </span>
                  {req.status === "QUOTED" && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => approveQuote(req.id)}
                      className="cursor-pointer rounded-lg bg-[#0f223d] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1d3659]"
                    >
                      {busyId === req.id ? "Approving..." : "Approve Quote"}
                    </button>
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
