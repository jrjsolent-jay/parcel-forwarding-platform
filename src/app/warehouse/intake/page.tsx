import {
  getActiveSessionContext,
  listAllParcels,
  listCustomers,
} from "@/lib/data/store";
import { WarehouseIntakeForm } from "@/components/warehouse-intake-form";

export const dynamic = "force-dynamic";

export default async function WarehouseIntakePage() {
  const session = await getActiveSessionContext();
  const customers = listCustomers();
  const parcels = listAllParcels();

  return (
    <WarehouseIntakeForm
      customers={customers}
      initialParcels={parcels}
      role={session.role}
    />
  );
}
