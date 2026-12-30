import { notFound } from "next/navigation";
import {
  getBrandSettings,
  getConsolidationById,
  getPaymentById,
} from "@/lib/data/store";
import { formatMoney } from "@/lib/domain/pricing";
import { PrintToolbar } from "@/components/print-toolbar";

export const dynamic = "force-dynamic";

export default async function OfficialReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const payment = getPaymentById(id);
  if (!payment) notFound();
  const con = getConsolidationById(payment.consolidationId);
  const brand = getBrandSettings();

  return (
    <div className="min-h-screen bg-[#f7f6f2] pb-12 print:bg-white print:pb-0">
      <PrintToolbar
        backHref="/dashboard/shipments"
        backLabel="Back to Shipments"
        title={`Official Billing Receipt — ${payment.receiptNumber}`}
      />

      <div className="print-doc mx-auto max-w-2xl rounded-2xl border border-[#e4e1d9] bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0f223d] pb-5">
          <div>
            <div className="text-xl font-extrabold text-[#0f223d]">
              {brand.brandName}
            </div>
            <div className="text-xs text-[#5b6472]">
              {brand.legalEntityName} · {brand.billingEmail}
            </div>
            <div className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              PAID — OFFICIAL RECEIPT
            </div>
          </div>
          <div className="text-right font-mono text-xs">
            <div className="text-sm font-bold text-[#0f223d]">
              {payment.receiptNumber}
            </div>
            <div>Suite: {payment.suiteId}</div>
            <div>Ref: {payment.consolidationRef}</div>
            <div>Paid: {(payment.paidAt ?? payment.createdAt).slice(0, 10)}</div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-lg bg-[#faf9f6] p-3">
            <div className="text-[10px] font-bold text-[#7c8594] uppercase">
              Payment Processor
            </div>
            <div className="mt-1 font-bold text-[#0f223d]">
              {payment.provider} · {payment.paymentMethodType}
            </div>
            <div className="font-mono text-[11px] text-[#5b6472]">
              Mode: {payment.mode}
            </div>
          </div>
          <div className="rounded-lg bg-[#faf9f6] p-3">
            <div className="text-[10px] font-bold text-[#7c8594] uppercase">
              Transaction Reference
            </div>
            <div className="mt-1 truncate font-mono text-[11px] text-[#0f223d]">
              {payment.stripePaymentIntentId}
            </div>
            <div className="truncate font-mono text-[10px] text-[#5b6472]">
              Session: {payment.stripeCheckoutSessionId}
            </div>
          </div>
        </div>

        <table className="mt-6 w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#e4e1d9] text-[10px] font-bold text-[#7c8594] uppercase">
              <th className="py-2">Description</th>
              <th className="py-2 text-right">Amount (USD)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4e1d9]">
            {con ? (
              <>
                <tr>
                  <td className="py-2.5">
                    International Freight ({con.freightMethod === "AIR_EXPRESS" ? "Air Express" : "Sea Cargo"} · {con.masterChargeableWeightLbs.toFixed(2)} lbs)
                  </td>
                  <td className="py-2.5 text-right font-mono">
                    {formatMoney(con.baseFreightCents, "USD")}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5">Handling, Repack &amp; Processing</td>
                  <td className="py-2.5 text-right font-mono">
                    {formatMoney(con.handlingCents, "USD")}
                  </td>
                </tr>
                {con.insuranceCents > 0 && (
                  <tr>
                    <td className="py-2.5">Cargo Protection Insurance</td>
                    <td className="py-2.5 text-right font-mono">
                      {formatMoney(con.insuranceCents, "USD")}
                    </td>
                  </tr>
                )}
                {con.overdueStorageCents > 0 && (
                  <tr>
                    <td className="py-2.5">Overdue Storage Fees</td>
                    <td className="py-2.5 text-right font-mono">
                      {formatMoney(con.overdueStorageCents, "USD")}
                    </td>
                  </tr>
                )}
                {con.discountCents > 0 && (
                  <tr className="text-emerald-700">
                    <td className="py-2.5">
                      Promo Discount ({con.promoCode})
                    </td>
                    <td className="py-2.5 text-right font-mono">
                      -{formatMoney(con.discountCents, "USD")}
                    </td>
                  </tr>
                )}
              </>
            ) : (
              <tr>
                <td className="py-2.5">{payment.description}</td>
                <td className="py-2.5 text-right font-mono">
                  {formatMoney(payment.amountCents, "USD")}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <div className="mt-5 flex items-end justify-between border-t-2 border-[#0f223d] pt-4">
          <div className="text-[11px] text-[#5b6472]">
            Thank you for shipping with {brand.brandName}.
          </div>
          <div className="text-right font-mono">
            <div className="text-xs text-[#5b6472]">Total Charged (USD)</div>
            <div className="text-2xl font-extrabold text-[#0f223d]">
              {formatMoney(payment.amountCents, "USD")}
            </div>
            {payment.amountPhpCents && (
              <div className="text-xs font-semibold text-[#0e7490]">
                PHP Equivalent: {formatMoney(payment.amountPhpCents, "PHP")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
