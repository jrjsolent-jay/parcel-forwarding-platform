import { getActiveSessionContext, getBrandSettings } from "@/lib/data/store";
import { AccountClient } from "@/components/account-client";
import { PortalShell } from "@/components/portal-shell";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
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
      <AccountClient initialProfile={session.profile} isDemo={session.isDemo} />
    </PortalShell>
  );
}
