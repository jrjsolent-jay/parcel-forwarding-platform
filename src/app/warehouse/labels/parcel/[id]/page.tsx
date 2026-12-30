import { notFound } from "next/navigation";
import { getBrandSettings, getParcelById } from "@/lib/data/store";
import { LinearBarcodeSvg, QrCodeImage } from "@/components/barcode-qr";
import { PrintToolbar } from "@/components/print-toolbar";

export const dynamic = "force-dynamic";

export default async function ParcelRackBinLabelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parcel = getParcelById(id);
  if (!parcel) notFound();
  const brand = getBrandSettings();

  return (
    <div className="min-h-screen bg-[#e9e6de] pb-12 print:bg-white print:pb-0">
      <PrintToolbar
        backHref="/warehouse/intake"
        backLabel="Back to Intake"
        title={`4×6" Warehouse Rack Bin Sticker — ${parcel.rackBinCode}`}
      />

      <div className="thermal-label-4x6 mx-auto w-full max-w-[4in] rounded-sm border-2 border-black bg-white p-4 text-black shadow-lg">
        <div className="flex items-start justify-between border-b-2 border-black pb-2">
          <div>
            <div className="text-lg font-extrabold tracking-tight uppercase">
              {brand.brandName}
            </div>
            <div className="text-[10px] font-bold uppercase">
              {brand.warehouse.city}, {brand.warehouse.state} HUB · INTERNAL BIN
            </div>
          </div>
          <div className="border-2 border-black bg-black px-2 py-1 text-center font-mono text-sm font-black text-white">
            {parcel.rackBinCode}
          </div>
        </div>

        <div className="my-3 flex items-center justify-between gap-2 border-b-2 border-black pb-3">
          <div>
            <div className="text-[9px] font-bold tracking-widest uppercase">
              Customer Suite ID
            </div>
            <div className="font-mono text-2xl font-black tracking-tight">
              {parcel.suiteId}
            </div>
            <div className="mt-1 font-mono text-[10px] font-bold">
              PARCEL: {parcel.id.toUpperCase()}
            </div>
            <div className="text-[10px] font-semibold">
              ARRIVED: {parcel.arrivedAt.slice(0, 10)}
            </div>
          </div>
          <QrCodeImage
            value={`${brand.domain}/warehouse/labels/parcel/${parcel.id}`}
            size={84}
            alt={`QR for ${parcel.id}`}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 border-b border-black pb-2 text-xs">
          <div>
            <div className="text-[9px] font-bold uppercase">Actual / Chargeable</div>
            <div className="font-mono text-sm font-black">
              {parcel.actualWeightLbs.toFixed(2)} / {parcel.chargeableWeightLbs.toFixed(2)} lbs
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold uppercase">Dimensions (in)</div>
            <div className="font-mono text-sm font-black">
              {parcel.lengthIn}×{parcel.widthIn}×{parcel.heightIn}&quot;
            </div>
          </div>
        </div>

        <div className="my-2 border-b border-black pb-2 text-[11px]">
          <div className="text-[9px] font-bold uppercase">Carrier / Merchant</div>
          <div className="font-bold">
            {parcel.carrier} — {parcel.merchantName}
          </div>
          <div className="mt-0.5 line-clamp-2 text-[10px]">{parcel.description}</div>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {parcel.isSeaCargoOnly && (
            <span className="border-2 border-black bg-black px-2 py-0.5 text-[10px] font-black text-white uppercase">
              SEA CARGO ONLY
            </span>
          )}
          {parcel.isFragile && (
            <span className="border border-black px-2 py-0.5 text-[10px] font-black uppercase">
              FRAGILE
            </span>
          )}
          {parcel.damagedOnArrival && (
            <span className="border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase">
              DAMAGED ON ARRIVAL
            </span>
          )}
          {parcel.isProhibited && (
            <span className="border-2 border-black bg-black px-2 py-0.5 text-[10px] font-black text-white uppercase">
              HAZMAT HOLD
            </span>
          )}
        </div>

        <div className="flex flex-col items-center pt-1">
          <LinearBarcodeSvg value={parcel.trackingNumber} height={58} />
          <div className="mt-2 text-[9px] font-semibold uppercase">
            30-Day Free Storage Until: {parcel.freeStorageExpiresAt.slice(0, 10)}
          </div>
        </div>
      </div>
    </div>
  );
}
