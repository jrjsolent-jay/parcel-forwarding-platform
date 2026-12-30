import { notFound } from "next/navigation";
import {
  getBrandSettings,
  getConsolidationById,
  listShipments,
} from "@/lib/data/store";
import { LinearBarcodeSvg, QrCodeImage } from "@/components/barcode-qr";
import { PrintToolbar } from "@/components/print-toolbar";

export const dynamic = "force-dynamic";

export default async function MasterConsolidationWaybillLabelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const con = getConsolidationById(id);
  if (!con) notFound();
  const brand = getBrandSettings();
  const shipment = listShipments().find((s) => s.consolidationId === con.id);
  const trackingCode = shipment?.airwaybillOrBlNumber ?? con.referenceCode;
  const isAir = con.freightMethod === "AIR_EXPRESS";
  const destHub = isAir ? brand.phAirportHub : brand.phSeaPortHub;

  return (
    <div className="min-h-screen bg-[#e9e6de] pb-12 print:bg-white print:pb-0">
      <PrintToolbar
        backHref="/warehouse/consolidations"
        backLabel="Back to Packing Queue"
        title={`4×6" Master Waybill Label — ${trackingCode}`}
      />

      <div className="thermal-label-4x6 mx-auto w-full max-w-[4in] rounded-sm border-2 border-black bg-white p-4 text-black shadow-lg">
        {/* Service Mode Header */}
        <div className="flex items-center justify-between border-b-2 border-black pb-2">
          <div>
            <div className="text-base font-extrabold uppercase">{brand.brandName}</div>
            <div className="text-[9px] font-bold uppercase">
              {brand.warehouse.iataOriginCode} →{" "}
              {isAir ? "MNL AIR" : "MICP SEA"}
            </div>
          </div>
          <div
            className={`border-2 border-black px-2.5 py-1 text-center font-mono text-xs font-black uppercase ${
              isAir ? "bg-black text-white" : "bg-white text-black"
            }`}
          >
            {isAir ? "AIR EXPRESS" : "SEA CARGO"}
          </div>
        </div>

        {/* Routing Banner */}
        <div className="grid grid-cols-2 border-b-2 border-black py-2 text-center font-mono">
          <div className="border-r-2 border-black pr-2">
            <div className="text-[9px] font-bold uppercase">Origin</div>
            <div className="text-lg font-black">{brand.warehouse.state}-US</div>
            <div className="text-[9px]">{brand.warehouse.city}</div>
          </div>
          <div className="pl-2">
            <div className="text-[9px] font-bold uppercase">Destination Hub</div>
            <div className="text-lg font-black">
              {con.destinationRegion === "METRO_MANILA" ? "MNL-NCR" : "PH-PROV"}
            </div>
            <div className="truncate text-[9px]">{destHub}</div>
          </div>
        </div>

        {/* Ship To Block */}
        <div className="flex items-start justify-between gap-2 border-b-2 border-black py-2.5">
          <div className="text-xs leading-snug">
            <div className="text-[9px] font-bold tracking-wider uppercase">
              Deliver To ({con.suiteId})
            </div>
            <div className="mt-0.5 text-sm font-black uppercase">
              {con.deliveryAddress.recipientName}
            </div>
            <div>{con.deliveryAddress.streetAddress}</div>
            <div>
              Brgy. {con.deliveryAddress.barangay}, {con.deliveryAddress.city}
            </div>
            <div className="font-bold">
              {con.deliveryAddress.province} {con.deliveryAddress.postalCode}, PH
            </div>
            <div className="font-mono text-[10px] font-bold">
              {con.deliveryAddress.phone}
            </div>
          </div>
          <QrCodeImage
            value={`https://${brand.domain}/track?code=${trackingCode}`}
            size={76}
            alt={`Track ${trackingCode}`}
          />
        </div>

        {/* Weight & Customs Flags */}
        <div className="grid grid-cols-3 border-b-2 border-black py-2 text-center font-mono text-xs">
          <div className="border-r border-black">
            <div className="text-[8px] font-bold uppercase">Chargeable</div>
            <div className="font-black">
              {con.masterChargeableWeightLbs.toFixed(2)} lb
            </div>
          </div>
          <div className="border-r border-black">
            <div className="text-[8px] font-bold uppercase">Carton</div>
            <div className="font-black">
              {con.masterLengthIn ?? "—"}×{con.masterWidthIn ?? "—"}×
              {con.masterHeightIn ?? "—"}&quot;
            </div>
          </div>
          <div>
            <div className="text-[8px] font-bold uppercase">BOC Entry</div>
            <div className="text-[10px] font-black">
              {con.exceedsDeMinimis ? "FORMAL" : "DE MINIMIS"}
            </div>
          </div>
        </div>

        {/* Barcode */}
        <div className="flex flex-col items-center pt-3">
          <div className="mb-1 text-[9px] font-bold tracking-widest uppercase">
            Master AWB / BL Tracking
          </div>
          <LinearBarcodeSvg value={trackingCode} height={64} />
          <div className="mt-2 flex w-full justify-between font-mono text-[9px] font-bold uppercase">
            <span>REF: {con.referenceCode}</span>
            <span>PKGS: {con.parcelIds.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
