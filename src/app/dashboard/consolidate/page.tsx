import {
  getActiveSessionContext,
  getRateConfig,
  listConsolidations,
  listParcelsForCustomer,
} from "@/lib/data/store";
import { isStripeConfigured } from "@/lib/stripe/config";
import { ConsolidationBuilder } from "@/components/consolidation-builder";

export const dynamic = "force-dynamic";

export default async function ConsolidatePage() {
  const session = await getActiveSessionContext();
  const parcels = listParcelsForCustomer(session.userId).filter(
    (p) => p.status === "STORED",
  );
  const consolidations = listConsolidations(session.userId);
  const rateConfig = getRateConfig();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          Consolidation &amp; Checkout Builder
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Bundle multiple parcels into one master carton, remove bulky shoeboxes,
          compare Air Express vs. Sea Cargo in real time, and submit customs
          declarations before checkout.
        </p>
      </div>

      <ConsolidationBuilder
        storedParcels={parcels}
        addresses={session.profile.savedPhAddresses}
        rateConfig={rateConfig}
        existingConsolidations={consolidations}
        isStripeLive={isStripeConfigured()}
      />
    </div>
  );
}
