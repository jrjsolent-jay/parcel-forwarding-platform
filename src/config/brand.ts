export interface UsWarehouseConfig {
  recipientPrefix: string;
  hubName: string;
  streetLine1: string;
  streetLine2Hint: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
  iataOriginCode: string;
  oceanPortOrigin: string;
}

export interface BrandConfig {
  brandName: string;
  shortName: string;
  tagline: string;
  legalEntityName: string;
  domain: string;
  supportEmail: string;
  billingEmail: string;
  claimsEmail: string;
  supportPhonePh: string;
  footerAttribution: string;
  logoMarkText: string;
  accentColorHex: string;
  primaryColorHex: string;
  usdToPhpMarkupPercent: number;
  freeStorageDays: number;
  overdueStorageFeePerDayCents: number;
  bocDeMinimisPhp: number;
  phHubCity: string;
  phAirportHub: string;
  phSeaPortHub: string;
  warehouse: UsWarehouseConfig;
}

/**
 * Single source of truth for white-label branding and North Carolina warehouse
 * details. Override defaults at runtime via Admin Brand Settings (stored in
 * Supabase `brand_settings` table or demo store).
 */
export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  brandName: "ManilaPort",
  shortName: "MP",
  tagline: "US → PH Forwarding",
  legalEntityName: "ManilaPort Logistics LLC",
  domain: "manilaport.ph",
  supportEmail: "support@manilaport.ph",
  billingEmail: "billing@manilaport.ph",
  claimsEmail: "claims@manilaport.ph",
  supportPhonePh: "+63 (2) 8555-0190",
  footerAttribution: "Morrisville, NC ↔ Metro Manila & Provincial PH",
  logoMarkText: "MP",
  accentColorHex: "#d95d24",
  primaryColorHex: "#0f223d",
  usdToPhpMarkupPercent: 1.5,
  freeStorageDays: 30,
  overdueStorageFeePerDayCents: 100, // $1.00/day after 30 free days
  bocDeMinimisPhp: 10000,
  phHubCity: "Parañaque / Pasay, Metro Manila",
  phAirportHub: "NAIA Paircargo (MNL)",
  phSeaPortHub: "MICP Port of Manila",
  warehouse: {
    recipientPrefix: "ManilaPort Forwarding",
    hubName: "North Carolina Consolidation Hub",
    streetLine1: "2815 Gateway Commerce Pkwy",
    streetLine2Hint: "Always include your SUITE-XXXXX on Address Line 2",
    city: "Morrisville",
    state: "NC",
    postalCode: "27560",
    country: "United States",
    phone: "+1 (919) 555-0148",
    iataOriginCode: "RDU",
    oceanPortOrigin: "Port of Norfolk, VA",
  },
};

export function formatFullUsWarehouseAddress(
  customerName: string,
  suiteId: string,
  config: BrandConfig = DEFAULT_BRAND_CONFIG,
): string {
  const w = config.warehouse;
  return [
    customerName,
    `${w.recipientPrefix} (${w.streetLine1})`,
    suiteId,
    `${w.city}, ${w.state} ${w.postalCode}`,
    w.country,
    w.phone,
  ].join("\n");
}

export function getEffectivePhpPerUsd(
  basePhpPerUsd: number,
  markupPercent: number = DEFAULT_BRAND_CONFIG.usdToPhpMarkupPercent,
): number {
  const multiplier = 1 + Math.max(0, markupPercent) / 100;
  return Math.round(basePhpPerUsd * multiplier * 100) / 100;
}
