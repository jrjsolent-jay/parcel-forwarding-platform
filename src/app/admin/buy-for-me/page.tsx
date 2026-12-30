import { getActiveSessionContext, listBuyForMeRequests } from "@/lib/data/store";
import { BuyForMePanel } from "@/components/buy-for-me-panel";

export const dynamic = "force-dynamic";

export default async function AdminBuyForMePage() {
  const session = await getActiveSessionContext();
  const requests = listBuyForMeRequests();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0f223d]">
          Admin Buy-For-Me Concierge Queue
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Adjust US sales tax &amp; domestic shipping, send binding quotes, record merchant order numbers, and auto-link incoming tracking numbers into Expected Packages.
        </p>
      </div>
      <BuyForMePanel initialRequests={requests} currentRole={session.role} />
    </div>
  );
}
