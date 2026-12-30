import {
  getActiveSessionContext,
  listParcelRequests,
  listParcelsForCustomer,
} from "@/lib/data/store";
import { ParcelRequestsPanel } from "@/components/parcel-requests-panel";
import { StorageGallery } from "@/components/storage-gallery";

export const dynamic = "force-dynamic";

export default async function StoragePage() {
  const session = await getActiveSessionContext();
  const parcels = listParcelsForCustomer(session.userId);
  const requests = listParcelRequests(session.userId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          My Storage &amp; Intake Photos
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Every parcel received at {session.suiteId} gets 30 days of free
          storage, verified overhead inspection photos, and side-by-side actual
          vs. volumetric weight measurements.
        </p>
      </div>
      <StorageGallery parcels={parcels} />
      <ParcelRequestsPanel
        parcels={parcels}
        initialRequests={requests}
        role={session.role}
      />
    </div>
  );
}
