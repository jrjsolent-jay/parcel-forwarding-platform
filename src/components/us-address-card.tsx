"use client";

import { useState } from "react";
import { Check, Copy, MapPin } from "lucide-react";
import { US_WAREHOUSE_ADDRESS } from "@/lib/domain/pricing";

interface UsAddressCardProps {
  customerName: string;
  suiteId: string;
}

export function UsAddressCard({ customerName, suiteId }: UsAddressCardProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fields = [
    { key: "name", label: "Full Name / Recipient", value: `${customerName}` },
    {
      key: "line1",
      label: "Address Line 1",
      value: US_WAREHOUSE_ADDRESS.streetLine1,
    },
    { key: "line2", label: "Address Line 2 (Suite ID)", value: suiteId },
    { key: "city", label: "City", value: US_WAREHOUSE_ADDRESS.city },
    { key: "state", label: "State", value: US_WAREHOUSE_ADDRESS.state },
    { key: "zip", label: "ZIP / Postal Code", value: US_WAREHOUSE_ADDRESS.postalCode },
    { key: "phone", label: "US Phone", value: US_WAREHOUSE_ADDRESS.phone },
  ];

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored in headless environments without clipboard permission
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  }

  const fullFormatted = `${customerName}\n${US_WAREHOUSE_ADDRESS.streetLine1}\n${suiteId}\n${US_WAREHOUSE_ADDRESS.city}, ${US_WAREHOUSE_ADDRESS.state} ${US_WAREHOUSE_ADDRESS.postalCode}\n${US_WAREHOUSE_ADDRESS.country}\n${US_WAREHOUSE_ADDRESS.phone}`;

  return (
    <div className="card-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e1d9] bg-[#0f223d] px-5 py-4 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
            <MapPin className="h-4 w-4 text-[#f29164]" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Your US Warehouse Address</h2>
            <p className="text-[11px] text-slate-300">
              North Carolina Hub · Always include{" "}
              <span className="font-mono font-semibold text-white">{suiteId}</span>{" "}
              on Address Line 2
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => copyText("all", fullFormatted)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95d24] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#be4d1a]"
        >
          {copiedKey === "all" ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Copied Full Address
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Full Address
            </>
          )}
        </button>
      </div>

      <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((field) => {
          const isSuite = field.key === "line2";
          const copied = copiedKey === field.key;
          return (
            <div
              key={field.key}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                isSuite
                  ? "border-[#d95d24]/40 bg-orange-50/50"
                  : "border-[#e4e1d9] bg-[#faf9f6]"
              }`}
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold tracking-wider text-[#7c8594] uppercase">
                  {field.label}
                </div>
                <div
                  className={`mt-0.5 truncate text-xs font-semibold ${
                    isSuite ? "font-mono text-[#be4d1a]" : "text-[#0f223d]"
                  }`}
                >
                  {field.value}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Copy ${field.label}`}
                onClick={() => copyText(field.key, field.value)}
                className="shrink-0 cursor-pointer rounded-md border border-[#e4e1d9] bg-white p-1.5 text-[#5b6472] transition hover:border-[#0f223d] hover:text-[#0f223d]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
