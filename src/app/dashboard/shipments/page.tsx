import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Plane,
  Printer,
  Receipt,
  Ship,
} from "lucide-react";
import {
  getActiveSessionContext,
  getBrandSettings,
  listPayments,
  listShipments,
} from "@/lib/data/store";
import { formatMoney } from "@/lib/domain/pricing";

export const dynamic = "force-dynamic";

export default async function ShipmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ checkout?: string; awb?: string; receipt?: string }>;
}) {
  const session = await getActiveSessionContext();
  const brand = getBrandSettings();
  const shipments = listShipments(session.userId);
  const payments = listPayments(session.userId);
  const query = await searchParams;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          Shipment Tracking Timeline
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Real-time Air Express airwaybills and Sea Cargo bills of lading from{" "}
          {brand.warehouse.city}, {brand.warehouse.state} to your Philippine doorstep.
        </p>
      </div>

      {query.checkout && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <span className="font-bold">Payment confirmed!</span>{" "}
              {query.awb
                ? `Issued tracking number ${query.awb} and queued for outbound dispatch.`
                : "Your shipment has been booked for outbound dispatch."}
            </div>
          </div>
          {query.receipt && (
            <Link
              href={`/documents/receipt/${query.receipt}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Receipt className="h-3.5 w-3.5" />
              View Official Receipt
            </Link>
          )}
        </div>
      )}

      <div className="space-y-6">
        {shipments.map((shp) => {
          const payment = payments.find(
            (p) => p.consolidationId === shp.consolidationId,
          );
          return (
            <article key={shp.id} className="card-surface overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e1d9] bg-[#faf9f6] px-6 py-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-white ${
                      shp.freightMethod === "AIR_EXPRESS"
                        ? "bg-[#d95d24]"
                        : "bg-[#0e7490]"
                    }`}
                  >
                    {shp.freightMethod === "AIR_EXPRESS" ? (
                      <Plane className="h-5 w-5" />
                    ) : (
                      <Ship className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="font-mono text-sm font-bold text-[#0f223d]">
                      {shp.airwaybillOrBlNumber}
                    </div>
                    <div className="text-xs text-[#5b6472]">
                      {shp.recipientName} · {shp.deliverySummary}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 text-xs">
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-[#7c8594] uppercase">
                      Chargeable Wt
                    </div>
                    <div className="font-numeric font-bold text-[#0f223d]">
                      {shp.chargeableWeightLbs.toFixed(2)} lbs
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-[#7c8594] uppercase">
                      Declared Value
                    </div>
                    <div className="font-numeric font-bold text-[#0f223d]">
                      {formatMoney(shp.declaredTotalCents)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold tracking-wider text-[#7c8594] uppercase">
                      Est. Arrival
                    </div>
                    <div className="font-numeric font-bold text-[#0f223d]">
                      {shp.etaDate}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 p-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <ol className="relative space-y-4 border-l-2 border-[#e4e1d9] pl-6">
                    {shp.milestoneEvents.map((event) => (
                      <li key={event.title} className="relative">
                        <span
                          className={`absolute -left-[33px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full ${
                            event.completed
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-slate-300 ring-2 ring-[#e4e1d9]"
                          }`}
                        >
                          {event.completed ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <Circle className="h-3 w-3" />
                          )}
                        </span>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3
                            className={`text-sm font-bold ${
                              event.completed ? "text-[#0f223d]" : "text-[#7c8594]"
                            }`}
                          >
                            {event.title}
                          </h3>
                          {event.timestamp && (
                            <span className="font-mono text-[11px] text-[#5b6472]">
                              {new Date(event.timestamp).toLocaleDateString(
                                "en-US",
                                {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                },
                              )}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-medium text-[#5b6472]">
                          {event.location}
                        </div>
                        <p className="mt-0.5 text-xs text-[#7c8594]">
                          {event.note}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-4 lg:col-span-4">
                  {shp.lastMileCourier && (
                    <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-4 text-xs">
                      <div className="text-[10px] font-bold tracking-wider text-cyan-900 uppercase">
                        PH Last-Mile Courier
                      </div>
                      <div className="mt-1 font-bold text-[#0f223d]">
                        {shp.lastMileCourier}
                      </div>
                      {shp.lastMileTrackingCode && (
                        <div className="mt-0.5 font-mono text-[11px] text-[#0e7490]">
                          #{shp.lastMileTrackingCode}
                        </div>
                      )}
                      {shp.lastMileTrackingUrl && (
                        <a
                          href={shp.lastMileTrackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 font-semibold text-[#0e7490] hover:underline"
                        >
                          Track on {shp.lastMileCourier}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="rounded-xl border border-[#eeece6] bg-[#faf9f6] p-4">
                    <h4 className="text-xs font-bold tracking-wider text-[#0f223d] uppercase">
                      Customs Declaration
                    </h4>
                    <ul className="mt-3 space-y-2 text-xs">
                      {shp.customsDeclarationItems.map((item, idx) => (
                        <li
                          key={`${shp.id}-item-${idx}`}
                          className="flex justify-between gap-2"
                        >
                          <span className="text-[#3d4654]">
                            {item.quantity}× {item.description}
                          </span>
                          <span className="font-numeric shrink-0 font-semibold text-[#0f223d]">
                            {formatMoney(item.declaredValueCents)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-col gap-2">
                    {payment && (
                      <Link
                        href={`/documents/receipt/${payment.id}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3 py-2 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
                      >
                        <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                        Official Receipt ({payment.receiptNumber})
                      </Link>
                    )}
                    <Link
                      href={`/documents/invoice/${shp.consolidationId}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3 py-2 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#0e7490]" />
                      BOC Commercial Invoice
                    </Link>
                    <Link
                      href={`/warehouse/labels/consolidation/${shp.consolidationId}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3 py-2 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
                    >
                      <Printer className="h-3.5 w-3.5 text-[#d95d24]" />
                      4×6&quot; Master Waybill
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
