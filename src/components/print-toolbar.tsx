"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

export function PrintToolbar({
  backHref,
  backLabel = "Back",
  title,
}: {
  backHref: string;
  backLabel?: string;
  title: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e1d9] bg-white px-6 py-4 print:hidden">
      <div className="flex items-center gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e1d9] px-3 py-1.5 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel}
        </Link>
        <span className="text-sm font-bold text-[#0f223d]">{title}</span>
      </div>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0f223d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d3659]"
      >
        <Printer className="h-3.5 w-3.5" />
        Print / Save PDF
      </button>
    </div>
  );
}
