import { notFound } from "next/navigation";
import {
  getBrandSettings,
  getConsolidationById,
  getRateConfig,
  listShipments,
} from "@/lib/data/store";
import { formatMoney, usdCentsToPhpCents } from "@/lib/domain/pricing";
import { getEffectivePhpPerUsd } from "@/config/brand";
import { PrintToolbar } from "@/components/print-toolbar";

export const dynamic = "force-dynamic";

export default async function CommercialInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const con = getConsolidationById(id);
  if (!con) notFound();
  const brand = getBrandSettings();
  const rateConfig = getRateConfig();
  const fx = getEffectivePhpPerUsd(
    rateConfig.phpPerUsd,
    brand.usdToPhpMarkupPercent,
  );
  const shipment = listShipments().find((s) => s.consolidationId === con.id);
  const totalDeclaredUsdCents = con.customsItems.reduce(
    (sum, item) => sum + item.declaredValueCents * item.quantity,
    0,
  );
  const totalDeclaredPhpCents = usdCentsToPhpCents(totalDeclaredUsdCents, fx);

  return (
    <div className="min-h-screen bg-[#f7f6f2] pb-12 print:bg-white print:pb-0">
      <PrintToolbar
        backHref="/dashboard/shipments"
        backLabel="Back to Shipments"
        title={`BOC Commercial Invoice & Packing List — ${con.referenceCode}`}
      />

      <div className="print-doc mx-auto max-w-3xl rounded-2xl border border-[#e4e1d9] bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0f223d] pb-5">
          <div>
            <h1 className="text-2xl font-extrabold text-[#0f223d]">
              COMMERCIAL INVOICE &amp; PACKING LIST
            </h1>
            <p className="mt-1 text-xs font-medium text-[#5b6472]">
              Philippine Bureau of Customs (BOC) Export Declaration ·{" "}
              {con.freightMethod === "AIR_EXPRESS" ? "Air Express" : "Sea Cargo"}
            </p>
          </div>
          <div className="text-right font-mono text-xs">
            <div className="font-bold text-[#0f223d]">
              REF: {con.referenceCode}
            </div>
            <div>AWB/BL: {shipment?.airwaybillOrBlNumber ?? "PENDING"}</div>
            <div>DATE: {con.createdAt.slice(0, 10)}</div>
            <div>FX: ₱{fx.toFixed(2)} / USD</div>
          </div>
        </div>

        <div className="mt-5 grid gap-6 border-b border-[#e4e1d9] pb-5 text-xs sm:grid-cols-2">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#7c8594] uppercase">
              Shipper / Exporter (US Hub)
            </div>
            <div className="mt-1 font-bold text-[#0f223d]">
              {brand.legalEntityName}
            </div>
            <div>{brand.warehouse.streetLine1}</div>
            <div>
              {brand.warehouse.city}, {brand.warehouse.state}{" "}
              {brand.warehouse.postalCode}, {brand.warehouse.country}
            </div>
            <div className="font-mono">{brand.warehouse.phone}</div>
            <div className="text-[#5b6472]">{brand.supportEmail}</div>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider text-[#7c8594] uppercase">
              Consignee / Importer (PH) — {con.suiteId}
            </div>
            <div className="mt-1 font-bold text-[#0f223d]">
              {con.deliveryAddress.recipientName}
            </div>
            <div>{con.deliveryAddress.streetAddress}</div>
            <div>
              Brgy. {con.deliveryAddress.barangay}, {con.deliveryAddress.city}
            </div>
            <div>
              {con.deliveryAddress.province} {con.deliveryAddress.postalCode},
              Philippines
            </div>
            <div className="font-mono">{con.deliveryAddress.phone}</div>
          </div>
        </div>

        <table className="mt-6 w-full text-left text-xs">
          <thead>
            <tr className="border-b-2 border-[#0f223d] text-[10px] font-bold tracking-wider text-[#5b6472] uppercase">
              <th className="py-2">HS Code</th>
              <th className="py-2">Item Description / Category</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Unit (USD)</th>
              <th className="py-2 text-right">Total (USD)</th>
              <th className="py-2 text-right">Total (PHP)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e1d9]">
            {con.customsItems.map((item, idx) => {
              const lineUsd = item.declaredValueCents * item.quantity;
              return (
                <tr key={idx}>
                  <td className="py-3 font-mono text-[#5b6472]">
                    {item.hsCodeHint ?? "9999.00"}
                  </td>
                  <td className="py-3">
                    <div className="font-semibold text-[#0f223d]">
                      {item.description}
                    </div>
                    {item.category && (
                      <div className="text-[10px] text-[#7c8594]">
                        {item.category}
                      </div>
                    )}
                  </td>
                  <td className="py-3 text-right font-mono">{item.quantity}</td>
                  <td className="py-3 text-right font-mono">
                    {formatMoney(item.declaredValueCents, "USD")}
                  </td>
                  <td className="py-3 text-right font-mono font-semibold">
                    {formatMoney(lineUsd, "USD")}
                  </td>
                  <td className="py-3 text-right font-mono text-[#5b6472]">
                    {formatMoney(usdCentsToPhpCents(lineUsd, fx), "PHP")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-6 flex flex-col justify-between gap-4 border-t-2 border-[#0f223d] pt-5 sm:flex-row">
          <div className="max-w-sm rounded-lg border border-[#e4e1d9] bg-[#faf9f6] p-3 text-xs">
            <div className="font-bold text-[#0f223d]">
              PH BOC De Minimis Classification (CAO 02-2016)
            </div>
            <div className="mt-1 text-[#5b6472]">
              Threshold: PHP {brand.bocDeMinimisPhp.toLocaleString("en-PH")} ·{" "}
              {con.exceedsDeMinimis ? (
                <strong className="text-amber-800">
                  FORMAL ENTRY REQUIRED (Exceeds PHP {brand.bocDeMinimisPhp.toLocaleString("en-PH")})
                </strong>
              ) : (
                <strong className="text-emerald-700">
                  DE MINIMIS EXEMPT (Duty &amp; VAT Free)
                </strong>
              )}
            </div>
            <div className="mt-1 font-mono text-[11px]">
              Gross Weight: {con.masterChargeableWeightLbs.toFixed(2)} lbs ·{" "}
              Cartons: 1 ({con.parcelIds.length} consolidated parcel(s))
            </div>
          </div>

          <div className="space-y-1.5 text-right font-mono text-xs">
            <div>
              <span className="text-[#5b6472]">Declared FOB (USD): </span>
              <strong className="text-base text-[#0f223d]">
                {formatMoney(totalDeclaredUsdCents, "USD")}
              </strong>
            </div>
            <div>
              <span className="text-[#5b6472]">Declared FOB (PHP): </span>
              <strong className="text-base text-[#0f223d]">
                {formatMoney(totalDeclaredPhpCents, "PHP")}
              </strong>
            </div>
            {con.exceedsDeMinimis && con.estimatedDutiesCents > 0 && (
              <div className="text-amber-800">
                Est. BOC Duties/VAT/Brokerage:{" "}
                <strong>{formatMoney(con.estimatedDutiesCents, "USD")}</strong>
              </div>
            )}
          </div>
        </div>

        <p className="mt-8 border-t border-[#e4e1d9] pt-4 text-[10px] text-[#7c8594]">
          I hereby certify that the information above is true and correct and that the goods listed are for personal consumption/non-restricted import into the Republic of the Philippines. Generated by {brand.brandName}.
        </p>
      </div>
    </div>
  );
}
