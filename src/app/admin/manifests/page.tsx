import {
  getActiveSessionContext,
  listConsolidations,
  listManifests,
} from "@/lib/data/store";
import { ManifestsClient } from "@/components/manifests-client";

export const dynamic = "force-dynamic";

export default async function AdminManifestsPage() {
  const session = await getActiveSessionContext();
  const manifests = listManifests();
  const eligible = listConsolidations().filter(
    (c) =>
      c.status === "READY_FOR_DISPATCH" ||
      c.status === "PAID" ||
      c.status === "SHIPPED",
  );

  return (
    <ManifestsClient
      initialManifests={manifests}
      eligibleConsolidations={eligible}
      isAdmin={session.role === "admin"}
    />
  );
}
