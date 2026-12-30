import { getBrandSettings, getRateConfig } from "@/lib/data/store";
import { formatMoney } from "@/lib/domain/pricing";
import { getEffectivePhpPerUsd } from "@/config/brand";
import { PublicHeader } from "@/components/public-header";
import { ShippingCalculator } from "@/components/shipping-calculator";

export const dynamic = "force-dynamic";

export default function RatesPage() {
  const brand = getBrandSettings();
  const rateConfig = getRateConfig();
  const effectiveFx = getEffectivePhpPerUsd(
    rateConfig.phpPerUsd,
    brand.usdToPhpMarkupPercent,
  );

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <PublicHeader brand={brand} />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0f223d]">
            Air Express &amp; Sea Cargo Rate Matrix
          </h1>
          <p className="mt-2 text-sm text-[#5b6472]">
            Transparent integer-cent pricing from {brand.warehouse.city},{" "}
            {brand.warehouse.state} to Metro Manila &amp; Provincial PH. Live FX: ₱
            {effectiveFx.toFixed(2)}/USD (includes {brand.usdToPhpMarkupPercent}% markup).
          </p>
        </div>

        <div className="card-surface overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#0f223d] text-xs font-bold tracking-wider text-white uppercase">
              <tr>
                <th className="px-5 py-3.5">Freight Service</th>
                <th className="px-5 py-3.5">Metro Manila</th>
                <th className="px-5 py-3.5">Provincial PH</th>
                <th className="px-5 py-3.5">Minimum</th>
                <th className="px-5 py-3.5">Handling</th>
                <th className="px-5 py-3.5">Transit Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e1d9]">
              <tr>
                <td className="px-5 py-4 font-bold text-[#0f223d]">
                  Air Express (Volumetric ÷ {rateConfig.airVolumetricDivisor})
                </td>
                <td className="px-5 py-4 font-mono font-semibold text-[#d95d24]">
                  {formatMoney(rateConfig.airMetroManilaPerLbCents)}/lb
                </td>
                <td className="px-5 py-4 font-mono font-semibold text-[#d95d24]">
                  {formatMoney(rateConfig.airProvincialPerLbCents)}/lb
                </td>
                <td className="px-5 py-4 font-mono">
                  {rateConfig.airMinChargeLbs} lb
                </td>
                <td className="px-5 py-4 font-mono">
                  {formatMoney(rateConfig.airBaseHandlingCents)}
                </td>
                <td className="px-5 py-4 text-xs text-[#5b6472]">
                  {rateConfig.airTransitDaysMm} / {rateConfig.airTransitDaysProv}
                </td>
              </tr>
              <tr>
                <td className="px-5 py-4 font-bold text-[#0f223d]">
                  Sea Cargo (or {formatMoney(rateConfig.seaRatePerCbmCents)}/CBM)
                </td>
                <td className="px-5 py-4 font-mono font-semibold text-[#0e7490]">
                  {formatMoney(rateConfig.seaMetroManilaPerLbCents)}/lb
                </td>
                <td className="px-5 py-4 font-mono font-semibold text-[#0e7490]">
                  {formatMoney(rateConfig.seaProvincialPerLbCents)}/lb
                </td>
                <td className="px-5 py-4 font-mono">
                  {rateConfig.seaMinChargeLbs} lb
                </td>
                <td className="px-5 py-4 font-mono">
                  {formatMoney(rateConfig.seaBaseHandlingCents)}
                </td>
                <td className="px-5 py-4 text-xs text-[#5b6472]">
                  {rateConfig.seaTransitDaysMm} / {rateConfig.seaTransitDaysProv}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Free Storage Window", val: `${brand.freeStorageDays} Days` },
            {
              label: "Overdue Storage Fee",
              val: `${formatMoney(rateConfig.overdueStoragePerDayCents)}/day`,
            },
            {
              label: "Repack / Shoebox Removal",
              val: `${formatMoney(rateConfig.repackFeeCents)} / ${formatMoney(rateConfig.shoeboxRemovalFeeCents)}`,
            },
            {
              label: "PH BOC De Minimis Cap",
              val: `PHP ${rateConfig.bocDeMinimisPhp.toLocaleString("en-PH")}`,
            },
          ].map((item) => (
            <div key={item.label} className="card-surface p-5">
              <div className="text-[11px] font-bold tracking-wider text-[#7c8594] uppercase">
                {item.label}
              </div>
              <div className="mt-1 font-mono text-xl font-extrabold text-[#0f223d]">
                {item.val}
              </div>
            </div>
          ))}
        </div>

        <ShippingCalculator rateConfig={rateConfig} />
      </main>
    </div>
  );
}
