import { getBrandSettings, getPublicTrackingInfo } from "@/lib/data/store";
import { PublicHeader } from "@/components/public-header";
import { PublicTrackingClient } from "@/components/public-tracking-client";

export const dynamic = "force-dynamic";

export default async function PublicTrackPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const brand = getBrandSettings();
  const { code = "" } = await searchParams;
  const initialResult = code ? getPublicTrackingInfo(code) : null;

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <PublicHeader brand={brand} />
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0f223d]">
          Track Your Shipment
        </h1>
        <p className="mt-2 text-sm text-[#5b6472]">
          Real-time 6-stage tracking from our {brand.warehouse.city}, {brand.warehouse.state} hub through Philippine BOC customs to your doorstep. Recipient names and suite IDs are privacy-masked.
        </p>
        <div className="mt-6">
          <PublicTrackingClient
            initialCode={code}
            initialResult={initialResult}
          />
        </div>
      </main>
    </div>
  );
}
