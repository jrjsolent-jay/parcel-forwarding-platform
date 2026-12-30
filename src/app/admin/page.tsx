import {
  getActiveSessionContext,
  getDemoStore,
  getRateConfig,
  listBuyForMeRequests,
  listPayments,
} from "@/lib/data/store";
import { AdminConsole } from "@/components/admin-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getActiveSessionContext();
  const rateConfig = getRateConfig();
  const payments = listPayments();
  const buyForMeRequests = listBuyForMeRequests();
  const webhookEvents = getDemoStore().webhookEvents;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          Admin Operations Console
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Configure integer-cent Air Express and Sea Cargo freight rates, export
          shipment manifests, approve Buy-For-Me quotes, and audit Stripe
          webhook idempotency.
        </p>
      </div>
      <AdminConsole
        initialRates={rateConfig}
        payments={payments}
        webhookEvents={webhookEvents}
        buyForMeRequests={buyForMeRequests}
        currentRole={session.role}
        isDemo={session.isDemo}
      />
    </div>
  );
}
