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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
          Warehouse Intake Workbench
        </h1>
        <p className="mt-1 text-sm text-[#5b6472]">
          Lookup customer suites, scan inbound US parcels, auto-calculate
          volumetric &amp; chargeable weight, assign rack bin codes, and flag
          prohibited goods.
        </p>
      </div>
      <WarehouseIntakeForm
        customers={customers}
        recentParcels={parcels}
        currentRole={session.role}
        isDemo={session.isDemo}
      />
    </div>
  );
}
