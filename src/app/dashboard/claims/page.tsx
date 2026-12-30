import {
  getActiveSessionContext,
  listInsuranceClaims,
  listShipments,
} from "@/lib/data/store";
import { ClaimsClient } from "@/components/claims-client";

export const dynamic = "force-dynamic";

export default async function ClaimsPage() {
  const session = await getActiveSessionContext();
  const claims =
    session.role === "customer"
      ? listInsuranceClaims(session.userId)
      : listInsuranceClaims();
  const shipments =
    session.role === "customer"
      ? listShipments(session.userId)
      : listShipments();

  return (
    <ClaimsClient
      initialClaims={claims}
      shipments={shipments}
      role={session.role}
    />
  );
}
