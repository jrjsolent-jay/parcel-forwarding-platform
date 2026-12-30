import React from "react";

const TONES: Record<string, string> = {
  STORED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  IN_CONSOLIDATION: "bg-sky-50 text-sky-800 border-sky-200",
  SHIPPED: "bg-slate-100 text-slate-700 border-slate-200",
  HOLD: "bg-rose-50 text-rose-800 border-rose-200",
  REQUESTED: "bg-amber-50 text-amber-800 border-amber-200",
  PACKING: "bg-sky-50 text-sky-800 border-sky-200",
  READY_FOR_DISPATCH: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PAID: "bg-emerald-50 text-emerald-800 border-emerald-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
  AWAITING_ARRIVAL: "bg-amber-50 text-amber-800 border-amber-200",
  RECEIVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  QUOTED: "bg-amber-50 text-amber-800 border-amber-200",
  APPROVED: "bg-sky-50 text-sky-800 border-sky-200",
  PURCHASED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  ARRIVED_AT_WAREHOUSE: "bg-emerald-50 text-emerald-800 border-emerald-200",
  SUCCEEDED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PROCESSED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  DUPLICATE_IGNORED: "bg-amber-50 text-amber-800 border-amber-200",
  FAILED: "bg-rose-50 text-rose-800 border-rose-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  IN_PROGRESS: "bg-sky-50 text-sky-800 border-sky-200",
  COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECTED: "bg-rose-50 text-rose-800 border-rose-200",
  RETURNED: "bg-slate-100 text-slate-700 border-slate-200",
  DISPOSED: "bg-slate-200 text-slate-700 border-slate-300",
  SUBMITTED: "bg-amber-50 text-amber-800 border-amber-200",
  UNDER_REVIEW: "bg-sky-50 text-sky-800 border-sky-200",
  APPROVED_REFUND: "bg-emerald-50 text-emerald-800 border-emerald-200",
  DENIED: "bg-rose-50 text-rose-800 border-rose-200",
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  DEPARTED_US_HUB: "bg-indigo-50 text-indigo-800 border-indigo-200",
  ARRIVED_MNL_PORT: "bg-cyan-50 text-cyan-800 border-cyan-200",
  BOC_CLEARED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  HANDED_TO_COURIER: "bg-sky-50 text-sky-800 border-sky-200",
  CLOSED: "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const tone =
    TONES[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  const text = label ?? status.replaceAll("_", " ");
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${tone}`}
    >
      {text}
    </span>
  );
}
