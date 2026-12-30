import { getActiveSessionContext, listExpectedPackages } from "@/lib/data/store";
import { PreAlertPanel } from "@/components/pre-alert-panel";

export const dynamic = "force-dynamic";

export default async function PreAlertPage() {
  const session = await getActiveSessionContext();
  const items = listExpectedPackages(session.userId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          Pre-Alert Incoming Package
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Notify our Morrisville, NC receiving team ahead of delivery for
          faster check-in and automatic tracking match.
        </p>
      </div>
      <PreAlertPanel initialItems={items} />
    </div>
  );
}
