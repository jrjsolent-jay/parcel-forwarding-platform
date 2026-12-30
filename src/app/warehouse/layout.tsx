import { getActiveSessionContext, getBrandSettings } from "@/lib/data/store";
import { PortalShell } from "@/components/portal-shell";

export const dynamic = "force-dynamic";

export default async function WarehouseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getActiveSessionContext();
  const brand = getBrandSettings();

  return (
    <PortalShell
      currentRole={session.role}
      suiteId={session.suiteId}
      userName={session.profile.fullName}
      isDemo={session.isDemo}
      brand={brand}
    >
      {children}
    </PortalShell>
  );
}
