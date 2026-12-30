import { getActiveSessionContext, getBrandSettings } from "@/lib/data/store";
import { BrandSettingsClient } from "@/components/brand-settings-client";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = await getActiveSessionContext();
  const brand = getBrandSettings();
  return <BrandSettingsClient initialBrand={brand} isAdmin={session.role === "admin"} />;
}
