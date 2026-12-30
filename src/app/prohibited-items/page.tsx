import { AlertTriangle, CheckCircle2, ShieldBan, Ship } from "lucide-react";
import { getBrandSettings } from "@/lib/data/store";
import { PublicHeader } from "@/components/public-header";

const CATEGORIES = [
  {
    name: "Perfumes, Body Mists & Alcohol-Based Cosmetics",
    air: "Prohibited (Flammable)",
    sea: "Allowed (Sea Cargo Only)",
    level: "sea",
    notes: "Must be routed via Sea Cargo due to IATA flammable liquid rules.",
  },
  {
    name: "Aerosol Sprays, Nail Polish & Hair Spray",
    air: "Prohibited",
    sea: "Allowed (Limited Qty)",
    level: "sea",
    notes: "Pressurized cans require ocean container transit.",
  },
  {
    name: "Laptops, Phones & Sealed Lithium-Ion (<100Wh)",
    air: "Allowed (Max 2 batteries/box)",
    sea: "Allowed",
    level: "ok",
    notes: "Batteries installed inside devices are cleared for Air Express.",
  },
  {
    name: "Standalone Power Banks & Loose Li-Ion Cells",
    air: "Prohibited",
    sea: "Allowed (Sea Cargo Only)",
    level: "sea",
    notes: "Uninstalled lithium cells cannot fly passenger/cargo air.",
  },
  {
    name: "Supplements, Vitamins & Sealed Non-Perishable Food",
    air: "Allowed (Personal qty ≤ 6 bottles)",
    sea: "Allowed",
    level: "ok",
    notes: "Commercial quantities may require PH FDA clearance.",
  },
  {
    name: "Skincare Serums, Lotions & Non-Alcohol Liquids",
    air: "Allowed (Leak-sealed)",
    sea: "Allowed",
    level: "ok",
    notes: "Glass bottles are inspected and bubble-wrapped on intake.",
  },
  {
    name: "Firearms, Ammunition, Explosives & Illegal Drugs",
    air: "Strictly Prohibited",
    sea: "Strictly Prohibited",
    level: "ban",
    notes: "Immediately rejected and reported under US/PH federal law.",
  },
  {
    name: "Counterfeit Goods, Cash, Bullion & Live Animals",
    air: "Strictly Prohibited",
    sea: "Strictly Prohibited",
    level: "ban",
    notes: "Seized by US CBP or PH Bureau of Customs.",
  },
];

export default function ProhibitedItemsPage() {
  const brand = getBrandSettings();
  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <PublicHeader brand={brand} />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0f223d]">
            Air-Prohibited vs. Sea-Allowed Items Guide
          </h1>
          <p className="mt-2 text-sm text-[#5b6472]">
            Compliance guide for shipping electronics, liquids, cosmetics, perfumes, and supplements from the US to the Philippines.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {CATEGORIES.map((item) => (
            <div key={item.name} className="card-surface p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-sm font-bold text-[#0f223d]">{item.name}</h2>
                {item.level === "ok" && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                )}
                {item.level === "sea" && (
                  <Ship className="h-5 w-5 shrink-0 text-[#0e7490]" />
                )}
                {item.level === "ban" && (
                  <ShieldBan className="h-5 w-5 shrink-0 text-red-600" />
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold">
                <span
                  className={`rounded px-2 py-0.5 ${
                    item.level === "ok"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-red-50 text-red-800"
                  }`}
                >
                  Air: {item.air}
                </span>
                <span
                  className={`rounded px-2 py-0.5 ${
                    item.level === "ban"
                      ? "bg-red-50 text-red-800"
                      : "bg-cyan-50 text-cyan-800"
                  }`}
                >
                  Sea: {item.sea}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#5b6472]">{item.notes}</p>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <strong>Unsure about a product?</strong> Email {brand.supportEmail} with
            the US product link before ordering. Any restricted item arriving at our{" "}
            {brand.warehouse.city}, {brand.warehouse.state} hub is safely placed on
            HOLD and routed to Sea Cargo or returned to sender at your choice.
          </div>
        </div>
      </main>
    </div>
  );
}
