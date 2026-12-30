import { getActiveSessionContext, listBuyForMeRequests } from "@/lib/data/store";
import { BuyForMePanel } from "@/components/buy-for-me-panel";

export const dynamic = "force-dynamic";

export default async function BuyForMePage() {
  const session = await getActiveSessionContext();
  const requests = listBuyForMeRequests(session.userId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          Buy-For-Me Concierge
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Let our US purchasing desk buy from merchants that decline non-US
          billing cards and automatically deliver into {session.suiteId}.
        </p>
      </div>
      <BuyForMePanel initialRequests={requests} currentRole={session.role} />
    </div>
  );
}
