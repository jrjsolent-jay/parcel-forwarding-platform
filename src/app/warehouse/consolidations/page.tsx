import {
  getActiveSessionContext,
  listAllParcels,
  listConsolidations,
} from "@/lib/data/store";
import { ConsolidationPackingQueue } from "@/components/consolidation-packing-queue";

export const dynamic = "force-dynamic";

export default async function WarehouseConsolidationsPage() {
  const session = await getActiveSessionContext();
  const consolidations = listConsolidations();
  const parcels = listAllParcels();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          Consolidation Packing Queue
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Pick stored boxes from their exact rack bin locations, record final
          repacked master carton dimensions, verify savings, and release for
          customer payment/dispatch.
        </p>
      </div>
      <ConsolidationPackingQueue
        consolidations={consolidations}
        parcels={parcels}
        currentRole={session.role}
        isDemo={session.isDemo}
      />
    </div>
  );
}
