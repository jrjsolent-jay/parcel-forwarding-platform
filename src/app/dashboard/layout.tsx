import { getActiveSessionContext } from "@/lib/data/store";
import { PortalShell } from "@/components/portal-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getActiveSessionContext();

  return (
    <PortalShell
      currentRole={session.role}
      suiteId={session.suiteId}
      userName={session.profile.fullName}
      isDemo={session.isDemo}
    >
      {children}
    </PortalShell>
  );
}
