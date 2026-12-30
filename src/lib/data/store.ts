import "server-only";
import { cookies } from "next/headers";
import {
  buildConsolidationReadyEmail,
  buildMilestoneEmail,
  buildParcelArrivedEmail,
  buildPaymentConfirmedEmail,
  dispatchTransactionalEmail,
} from "@/lib/notifications/email-templates";
import { maskRecipientName, maskSuiteId } from "@/lib/domain/barcodes";
import { classifyPhDestinationRegion, normalizePhMobile } from "@/lib/domain/ph-locations";
import {
  calculateChargeableWeightLbs,
  calculateConsolidationSavings,
  calculateFreightQuote,
  calculateOverdueStorageFees,
  calculateVolumetricWeightLbs,
  estimateRepackedMasterBox,
  formatMoney,
} from "@/lib/domain/pricing";
import {
  assertBuyForMeTransition,
  assertClaimTransition,
  assertConsolidationTransition,
  assertManifestTransition,
  assertParcelRequestTransition,
  assertParcelTransition,
  SHIPMENT_MILESTONE_ORDER,
} from "@/lib/domain/state-machines";
import type {
  BrandSettings,
  BuyForMeRequest,
  ClaimReason,
  ClaimStatus,
  Consolidation,
  CustomsLineItem,
  DestinationRegion,
  DispatchManifest,
  EmailOutboxEntry,
  ExpectedPackage,
  FreightMethod,
  FreightRateConfig,
  InsuranceClaim,
  LastMileCourier,
  ManifestStatus,
  NotificationItem,
  ParcelCondition,
  ParcelRequestStatus,
  ParcelRequestType,
  ParcelServiceRequest,
  Payment,
  PaymentMethodType,
  PaymentProvider,
  PhAddress,
  Profile,
  PromoVoucher,
  Shipment,
  UserRole,
  WarehouseParcel,
} from "@/lib/domain/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createInitialDemoState, DEMO_CUSTOMER_ID, type DemoStoreState } from "./mock-seed";

export const DEMO_ROLE_COOKIE = "manilaport_demo_role";
export const DEMO_USER_COOKIE = "manilaport_demo_user";

declare global {
  var __manilaportDemoStore: DemoStoreState | undefined;
}

export function getDemoStore(): DemoStoreState {
  const existing = globalThis.__manilaportDemoStore;
  if (
    !existing ||
    !existing.brandSettings ||
    !existing.promoVouchers ||
    !existing.manifests ||
    !existing.notifications
  ) {
    const fresh = createInitialDemoState();
    globalThis.__manilaportDemoStore = fresh;
    return fresh;
  }
  return existing;
}

export function isDemoMode(): boolean {
  return !isSupabaseConfigured();
}

export async function getActiveSessionContext(): Promise<{
  userId: string;
  role: UserRole;
  suiteId: string;
  profile: Profile;
  isDemo: boolean;
}> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const appRole = user.app_metadata?.role;
        const role: UserRole =
          appRole === "admin" || appRole === "warehouse_staff"
            ? appRole
            : "customer";

        const { data: dbProfile } = await supabase
          .from("profiles")
          .select("*")
          .eq("user_id", user.id)
          .single();

        if (dbProfile) {
          const row = dbProfile as {
            user_id: string;
            email: string;
            full_name: string;
            phone: string | null;
            suite_id: string;
            role: UserRole;
            saved_ph_addresses: unknown;
            created_at: string;
          };
          const profile: Profile = {
            userId: row.user_id,
            email: row.email,
            fullName: row.full_name,
            phone: row.phone ?? "",
            suiteId: row.suite_id,
            role,
            savedPhAddresses: Array.isArray(row.saved_ph_addresses)
              ? (row.saved_ph_addresses as Profile["savedPhAddresses"])
              : [],
            createdAt: row.created_at,
          };
          return {
            userId: user.id,
            role,
            suiteId: row.suite_id,
            profile,
            isDemo: false,
          };
        }
      }
    }
  }

  const store = getDemoStore();
  let role: UserRole = "customer";
  let selectedUserId: string | undefined;
  try {
    const cookieStore = await cookies();
    const rawRole = cookieStore.get(DEMO_ROLE_COOKIE)?.value;
    if (
      rawRole === "customer" ||
      rawRole === "warehouse_staff" ||
      rawRole === "admin"
    ) {
      role = rawRole;
    }
    selectedUserId = cookieStore.get(DEMO_USER_COOKIE)?.value;
  } catch {
    // Non-request context fallback
  }

  const matchedProfile =
    store.profiles.find((p) => p.userId === selectedUserId) ??
    store.profiles.find((p) => p.userId === DEMO_CUSTOMER_ID) ??
    store.profiles[0]!;

  return {
    userId: matchedProfile.userId,
    role,
    suiteId: matchedProfile.suiteId,
    profile: { ...matchedProfile, role },
    isDemo: true,
  };
}

// ============================================================================
// BRAND SETTINGS (White-Label Single Source of Truth)
// ============================================================================

export function getBrandSettings(): BrandSettings {
  return getDemoStore().brandSettings;
}

export function updateBrandSettings(
  updates: BrandSettings,
  actorId: string,
  actorRole: UserRole,
): BrandSettings {
  const store = getDemoStore();
  store.brandSettings = {
    ...store.brandSettings,
    ...updates,
    warehouse: {
      ...store.brandSettings.warehouse,
      ...updates.warehouse,
    },
  };
  store.rateConfig.bocDeMinimisPhp = store.brandSettings.bocDeMinimisPhp;
  store.rateConfig.overdueStoragePerDayCents =
    store.brandSettings.overdueStorageFeePerDayCents;
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId,
    actorRole,
    entityType: "brand_settings",
    entityId: "default",
    action: "UPDATE_BRAND",
    summary: `Updated white-label brand config to "${store.brandSettings.brandName}" (${store.brandSettings.warehouse.city}, ${store.brandSettings.warehouse.state})`,
    createdAt: new Date().toISOString(),
  });
  return store.brandSettings;
}

// ============================================================================
// AUTH DEMO REGISTRATION / SUITE ID GENERATOR
// ============================================================================

export function generateUniqueSuiteId(): string {
  const store = getDemoStore();
  const existing = new Set(store.profiles.map((p) => p.suiteId.toUpperCase()));
  for (let attempt = 0; attempt < 50; attempt++) {
    const num = Math.floor(10200 + Math.random() * 89000);
    const candidate = `SUITE-${num}`;
    if (!existing.has(candidate)) {
      return candidate;
    }
  }
  return `SUITE-${Date.now().toString().slice(-6)}`;
}

export function registerDemoCustomer(input: {
  email: string;
  fullName: string;
  phone: string;
}): Profile {
  const store = getDemoStore();
  const existing = store.profiles.find(
    (p) => p.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (existing) {
    throw new Error("An account with this email already exists.");
  }
  const suiteId = generateUniqueSuiteId();
  const profile: Profile = {
    userId: `demo-user-${Date.now()}`,
    email: input.email.trim().toLowerCase(),
    fullName: input.fullName.trim(),
    phone: normalizePhMobile(input.phone),
    suiteId,
    role: "customer",
    savedPhAddresses: [],
    createdAt: new Date().toISOString(),
  };
  store.profiles.push(profile);
  pushNotification({
    customerId: profile.userId,
    suiteId: profile.suiteId,
    type: "PARCEL_ARRIVED",
    title: `Welcome to ${store.brandSettings.brandName}! Suite ${suiteId} Ready`,
    body: `Your personal ${store.brandSettings.warehouse.state} US warehouse address is live. Add a Philippine delivery address to start consolidating.`,
    href: "/dashboard/addresses",
  });
  return profile;
}

// ============================================================================
// CUSTOMER PROFILE & MULTI-ADDRESS BOOK
// ============================================================================

export function listAddressesForCustomer(customerId: string): PhAddress[] {
  const profile = getDemoStore().profiles.find((p) => p.userId === customerId);
  return profile?.savedPhAddresses ?? [];
}

export function savePhAddressForCustomer(
  customerId: string,
  input: Omit<PhAddress, "id" | "region"> & { id?: string },
): PhAddress[] {
  const store = getDemoStore();
  const profile = store.profiles.find((p) => p.userId === customerId);
  if (!profile) throw new Error("Customer profile not found");

  const region = classifyPhDestinationRegion(
    input.province,
    input.city,
    input.regionGroup,
  );
  const normalizedPhone = normalizePhMobile(input.phone);

  const address: PhAddress = {
    id: input.id ?? `addr-${Date.now().toString().slice(-6)}`,
    label: input.label,
    recipientName: input.recipientName,
    phone: normalizedPhone,
    streetAddress: input.streetAddress,
    barangay: input.barangay,
    city: input.city,
    province: input.province,
    regionGroup: input.regionGroup,
    postalCode: input.postalCode,
    region,
    isDefault: input.isDefault || profile.savedPhAddresses.length === 0,
  };

  if (address.isDefault) {
    profile.savedPhAddresses = profile.savedPhAddresses.map((a) => ({
      ...a,
      isDefault: false,
    }));
  }

  const idx = profile.savedPhAddresses.findIndex((a) => a.id === address.id);
  if (idx >= 0) {
    profile.savedPhAddresses[idx] = address;
  } else {
    profile.savedPhAddresses.push(address);
  }

  return profile.savedPhAddresses;
}

export function deletePhAddressForCustomer(
  customerId: string,
  addressId: string,
): PhAddress[] {
  const profile = getDemoStore().profiles.find((p) => p.userId === customerId);
  if (!profile) throw new Error("Customer profile not found");
  profile.savedPhAddresses = profile.savedPhAddresses.filter(
    (a) => a.id !== addressId,
  );
  if (
    profile.savedPhAddresses.length > 0 &&
    !profile.savedPhAddresses.some((a) => a.isDefault)
  ) {
    profile.savedPhAddresses[0]!.isDefault = true;
  }
  return profile.savedPhAddresses;
}

export function setDefaultPhAddressForCustomer(
  customerId: string,
  addressId: string,
): PhAddress[] {
  const profile = getDemoStore().profiles.find((p) => p.userId === customerId);
  if (!profile) throw new Error("Customer profile not found");
  profile.savedPhAddresses = profile.savedPhAddresses.map((a) => ({
    ...a,
    isDefault: a.id === addressId,
  }));
  return profile.savedPhAddresses;
}

export function updateCustomerProfile(
  customerId: string,
  updates: { fullName: string; phone: string },
): Profile {
  const profile = getDemoStore().profiles.find((p) => p.userId === customerId);
  if (!profile) throw new Error("Customer profile not found");
  profile.fullName = updates.fullName.trim();
  profile.phone = normalizePhMobile(updates.phone);
  return profile;
}

// ============================================================================
// NOTIFICATIONS & TRANSACTIONAL EMAIL OUTBOX
// ============================================================================

export function pushNotification(input: {
  customerId: string;
  suiteId: string;
  type: NotificationItem["type"];
  title: string;
  body: string;
  href?: string | null;
}): NotificationItem {
  const store = getDemoStore();
  const item: NotificationItem = {
    id: `ntf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    customerId: input.customerId,
    suiteId: input.suiteId,
    type: input.type,
    title: input.title,
    body: input.body,
    href: input.href ?? null,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  store.notifications.unshift(item);
  return item;
}

function logEmailOutbox(input: {
  toEmail: string;
  subject: string;
  templateName: string;
  html: string;
  relatedEntityId?: string | null;
}): void {
  const store = getDemoStore();
  const entry: EmailOutboxEntry = {
    id: `eml-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    toEmail: input.toEmail,
    subject: input.subject,
    templateName: input.templateName,
    htmlPreview: input.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220),
    provider: process.env.RESEND_API_KEY ? "RESEND" : "CONSOLE_DEMO",
    status: process.env.RESEND_API_KEY ? "SENT" : "LOGGED_DEMO",
    relatedEntityId: input.relatedEntityId ?? null,
    createdAt: new Date().toISOString(),
  };
  store.emailOutbox.unshift(entry);
  // Fire-and-forget real Resend call if configured
  if (process.env.RESEND_API_KEY) {
    void dispatchTransactionalEmail({
      toEmail: input.toEmail,
      template: {
        subject: input.subject,
        templateName: input.templateName,
        html: input.html,
      },
    });
  }
}

export function listNotifications(customerId?: string): NotificationItem[] {
  const all = getDemoStore().notifications;
  const filtered = customerId
    ? all.filter((n) => n.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function markNotificationRead(id: string, customerId: string): void {
  const found = getDemoStore().notifications.find(
    (n) => n.id === id && n.customerId === customerId,
  );
  if (found) found.isRead = true;
}

export function markAllNotificationsRead(customerId: string): void {
  for (const n of getDemoStore().notifications) {
    if (n.customerId === customerId) {
      n.isRead = true;
    }
  }
}

export function listEmailOutbox(): EmailOutboxEntry[] {
  return [...getDemoStore().emailOutbox].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

// ============================================================================
// FREIGHT RATES & PROMO VOUCHERS
// ============================================================================

export function getRateConfig(): FreightRateConfig {
  return getDemoStore().rateConfig;
}

export function updateRateConfig(
  updates: Partial<FreightRateConfig>,
  actorId: string,
  actorRole: UserRole,
): FreightRateConfig {
  const store = getDemoStore();
  store.rateConfig = {
    ...store.rateConfig,
    ...updates,
    id: "default",
    currency: "USD",
    updatedAt: new Date().toISOString(),
  };
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId,
    actorRole,
    entityType: "freight_rate_config",
    entityId: "default",
    action: "UPDATE_RATES",
    summary: `Updated rates — Air MM $${(store.rateConfig.airMetroManilaPerLbCents / 100).toFixed(2)}/lb, Sea MM $${(store.rateConfig.seaMetroManilaPerLbCents / 100).toFixed(2)}/lb, BOC De Minimis ₱${store.rateConfig.bocDeMinimisPhp}`,
    createdAt: new Date().toISOString(),
  });
  return store.rateConfig;
}

export function listPromoVouchers(): PromoVoucher[] {
  return getDemoStore().promoVouchers;
}

export function findPromoVoucher(code?: string | null): PromoVoucher | null {
  if (!code?.trim()) return null;
  const upper = code.trim().toUpperCase();
  return (
    getDemoStore().promoVouchers.find((v) => v.code.toUpperCase() === upper) ??
    null
  );
}

// ============================================================================
// CUSTOMERS & PARCELS
// ============================================================================

export function listCustomers(search?: string): Profile[] {
  const store = getDemoStore();
  const query = search?.trim().toLowerCase();
  if (!query) return store.profiles;
  return store.profiles.filter(
    (p) =>
      p.suiteId.toLowerCase().includes(query) ||
      p.fullName.toLowerCase().includes(query) ||
      p.email.toLowerCase().includes(query),
  );
}

export function listParcelsForCustomer(customerId: string): WarehouseParcel[] {
  return getDemoStore()
    .parcels.filter((p) => p.customerId === customerId)
    .sort((a, b) => b.arrivedAt.localeCompare(a.arrivedAt));
}

export function listAllParcels(): WarehouseParcel[] {
  return [...getDemoStore().parcels].sort((a, b) =>
    b.arrivedAt.localeCompare(a.arrivedAt),
  );
}

export function getParcelById(id: string): WarehouseParcel | undefined {
  return getDemoStore().parcels.find((p) => p.id === id);
}

export function intakeNewParcel(input: {
  suiteId: string;
  trackingNumber: string;
  carrier: string;
  merchantName: string;
  description: string;
  declaredValueUsd: number;
  actualWeightLbs: number;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  rackBinCode: string;
  intakePhotoUrls: string[];
  isProhibited: boolean;
  prohibitedReason?: string;
  isSeaCargoOnly?: boolean;
  isFragile: boolean;
  damagedOnArrival?: boolean;
  condition?: ParcelCondition;
  intakeNotes?: string;
  actorId: string;
  actorRole: UserRole;
}): WarehouseParcel {
  const store = getDemoStore();
  const owner = store.profiles.find(
    (p) => p.suiteId.toUpperCase() === input.suiteId.toUpperCase(),
  );
  if (!owner) {
    throw new Error(`No customer suite found matching ${input.suiteId}`);
  }

  const duplicate = store.parcels.find(
    (p) => p.trackingNumber.toLowerCase() === input.trackingNumber.toLowerCase(),
  );
  if (duplicate) {
    throw new Error(`Tracking number ${input.trackingNumber} is already logged`);
  }

  const arrivedAt = new Date().toISOString();
  const freeStorageDays = store.brandSettings.freeStorageDays;
  const freeStorageExpiresAt = new Date(
    Date.now() + freeStorageDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  const shouldHold = input.isProhibited || Boolean(input.damagedOnArrival);

  const parcel: WarehouseParcel = {
    id: `pcl-${Date.now().toString().slice(-6)}`,
    customerId: owner.userId,
    suiteId: owner.suiteId,
    trackingNumber: input.trackingNumber.toUpperCase(),
    carrier: input.carrier,
    merchantName: input.merchantName,
    description: input.description,
    declaredValueCents: Math.round(input.declaredValueUsd * 100),
    currency: "USD",
    actualWeightLbs: input.actualWeightLbs,
    lengthIn: input.lengthIn,
    widthIn: input.widthIn,
    heightIn: input.heightIn,
    volumetricWeightLbs: calculateVolumetricWeightLbs(
      input.lengthIn,
      input.widthIn,
      input.heightIn,
      store.rateConfig.airVolumetricDivisor,
    ),
    chargeableWeightLbs: calculateChargeableWeightLbs(
      input.actualWeightLbs,
      input.lengthIn,
      input.widthIn,
      input.heightIn,
      {
        useVolumetric: store.rateConfig.airUseVolumetric,
        divisor: store.rateConfig.airVolumetricDivisor,
      },
    ),
    intakePhotoUrls:
      input.intakePhotoUrls.length > 0
        ? input.intakePhotoUrls
        : ["/images/intake-apparel.jpg"],
    arrivedAt,
    freeStorageExpiresAt,
    rackBinCode: input.rackBinCode.toUpperCase(),
    isProhibited: input.isProhibited,
    prohibitedReason: input.prohibitedReason ?? null,
    isSeaCargoOnly: input.isSeaCargoOnly ?? input.isProhibited,
    isFragile: input.isFragile,
    damagedOnArrival: input.damagedOnArrival ?? false,
    condition: input.condition ?? (input.damagedOnArrival ? "DAMAGED_ON_ARRIVAL" : "INTACT"),
    status: shouldHold ? "HOLD" : "STORED",
    intakeNotes: input.intakeNotes ?? null,
    receivedBy: input.actorId,
  };

  store.parcels.unshift(parcel);

  const preAlert = store.expectedPackages.find(
    (e) =>
      e.trackingNumber.toLowerCase() === input.trackingNumber.toLowerCase() &&
      e.status === "AWAITING_ARRIVAL",
  );
  if (preAlert) {
    preAlert.status = "RECEIVED";
  }

  pushNotification({
    customerId: owner.userId,
    suiteId: owner.suiteId,
    type: "PARCEL_ARRIVED",
    title: shouldHold
      ? `Parcel Arrived on Hold — ${parcel.merchantName}`
      : `Parcel Arrived — ${parcel.merchantName}`,
    body: `${parcel.trackingNumber} (${parcel.chargeableWeightLbs} lbs) logged at ${parcel.rackBinCode}.${shouldHold ? " Review hazmat/condition notice." : ` ${freeStorageDays} days free storage started.`}`,
    href: "/dashboard/storage",
  });

  const email = buildParcelArrivedEmail(
    {
      customerName: owner.fullName,
      suiteId: owner.suiteId,
      trackingNumber: parcel.trackingNumber,
      merchantName: parcel.merchantName,
      weightLbs: parcel.chargeableWeightLbs,
      rackBinCode: parcel.rackBinCode,
      isHold: shouldHold,
    },
    store.brandSettings,
  );
  logEmailOutbox({
    toEmail: owner.email,
    subject: email.subject,
    templateName: email.templateName,
    html: email.html,
    relatedEntityId: parcel.id,
  });

  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId: input.actorId,
    actorRole: input.actorRole,
    entityType: "warehouse_parcel",
    entityId: parcel.id,
    action: shouldHold ? "INTAKE_HOLD" : "INTAKE_STORED",
    summary: `Received ${parcel.trackingNumber} for ${parcel.suiteId} at ${parcel.rackBinCode} (${parcel.chargeableWeightLbs} lbs chargeable)`,
    createdAt: arrivedAt,
  });

  return parcel;
}

export function listExpectedPackages(customerId?: string): ExpectedPackage[] {
  const all = getDemoStore().expectedPackages;
  const filtered = customerId
    ? all.filter((e) => e.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createExpectedPackage(input: {
  customerId: string;
  suiteId: string;
  trackingNumber: string;
  carrier: string;
  merchantName: string;
  declaredItems: string;
  declaredValueUsd: number;
  notes?: string;
}): ExpectedPackage {
  const store = getDemoStore();
  const entry: ExpectedPackage = {
    id: `exp-${Date.now().toString().slice(-6)}`,
    customerId: input.customerId,
    suiteId: input.suiteId,
    trackingNumber: input.trackingNumber.toUpperCase(),
    carrier: input.carrier,
    merchantName: input.merchantName,
    declaredItems: input.declaredItems,
    declaredValueCents: Math.round(input.declaredValueUsd * 100),
    currency: "USD",
    notes: input.notes ?? null,
    status: "AWAITING_ARRIVAL",
    createdAt: new Date().toISOString(),
  };
  store.expectedPackages.unshift(entry);
  return entry;
}

// ============================================================================
// CONSOLIDATIONS (with PH De Minimis, Promos, Overdue Storage)
// ============================================================================

export function listConsolidations(customerId?: string): Consolidation[] {
  const all = getDemoStore().consolidations;
  const filtered = customerId
    ? all.filter((c) => c.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getConsolidationById(id: string): Consolidation | undefined {
  return getDemoStore().consolidations.find((c) => c.id === id);
}

export function createConsolidationRequest(input: {
  customerId: string;
  suiteId: string;
  parcelIds: string[];
  removeShoeboxesOption: boolean;
  repackOption: boolean;
  insuranceOption: boolean;
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  deliveryAddressId: string;
  promoCode?: string;
  customsItems: CustomsLineItem[];
}): Consolidation {
  const store = getDemoStore();
  const profile = store.profiles.find((p) => p.userId === input.customerId);
  if (!profile) throw new Error("Customer profile not found");

  const address = profile.savedPhAddresses.find(
    (a) => a.id === input.deliveryAddressId,
  );
  if (!address) {
    throw new Error("Selected Philippine delivery address not found");
  }

  const uniqueParcelIds = Array.from(new Set(input.parcelIds));
  const selectedParcels = uniqueParcelIds.map((pid) => {
    const found = store.parcels.find((p) => p.id === pid);
    if (!found) throw new Error(`Parcel ${pid} not found`);
    if (found.customerId !== input.customerId) {
      throw new Error(`Unauthorized access to parcel ${pid}`);
    }
    if (
      (found.isProhibited || found.isSeaCargoOnly) &&
      input.freightMethod === "AIR_EXPRESS"
    ) {
      throw new Error(
        `Parcel ${found.trackingNumber} is restricted to Sea Cargo only — switch freight mode to Sea Cargo`,
      );
    }
    assertParcelTransition(found.status, "IN_CONSOLIDATION");
    return found;
  });

  const estimate = estimateRepackedMasterBox(
    selectedParcels,
    input.removeShoeboxesOption,
    input.repackOption,
  );

  const overdue = calculateOverdueStorageFees(
    selectedParcels,
    store.rateConfig.overdueStoragePerDayCents,
  );

  const declaredValueCents = input.customsItems.reduce(
    (sum, item) => sum + item.declaredValueCents * item.quantity,
    0,
  );

  const promoVoucher = findPromoVoucher(input.promoCode);

  const quote = calculateFreightQuote({
    actualWeightLbs: estimate.estimatedActualWeightLbs,
    overrideChargeableWeightLbs: estimate.estimatedChargeableWeightLbs,
    overrideVolumeCbm: estimate.estimatedVolumeCbm,
    freightMethod: input.freightMethod,
    destinationRegion: address.region,
    rateConfig: store.rateConfig,
    declaredValueCents,
    includeInsurance: input.insuranceOption,
    includeRepack: input.repackOption,
    includeShoeboxRemoval: input.removeShoeboxesOption,
    overdueStorageCents: overdue.overdueFeeCents,
    promoVoucher,
    phpMarkupPercent: store.brandSettings.usdToPhpMarkupPercent,
  });

  if (quote.promoCode && promoVoucher) {
    promoVoucher.usesCount += 1;
  }

  const now = new Date().toISOString();
  const seq = Math.floor(1000 + Math.random() * 8999);
  const consolidation: Consolidation = {
    id: `con-${Date.now().toString().slice(-6)}`,
    referenceCode: `CON-2026-${seq}`,
    customerId: input.customerId,
    suiteId: input.suiteId,
    parcelIds: uniqueParcelIds,
    removeShoeboxesOption: input.removeShoeboxesOption,
    repackOption: input.repackOption,
    insuranceOption: input.insuranceOption,
    customsItems: input.customsItems,
    deliveryAddress: address,
    originalChargeableWeightLbs: estimate.originalChargeableWeightLbs,
    masterLengthIn: null,
    masterWidthIn: null,
    masterHeightIn: null,
    masterActualWeightLbs: null,
    masterChargeableWeightLbs: estimate.estimatedChargeableWeightLbs,
    savedWeightLbs: estimate.savedWeightLbs,
    freightMethod: input.freightMethod,
    destinationRegion: address.region,
    baseFreightCents: quote.baseFreightCents,
    handlingCents:
      quote.handlingCents + quote.repackFeeCents + quote.shoeboxRemovalFeeCents,
    insuranceCents: quote.insuranceCents,
    overdueStorageCents: quote.overdueStorageCents,
    estimatedDutiesCents: quote.customsAssessment.totalEstimatedDutiesAndFeesCents,
    promoCode: quote.promoCode,
    discountCents: quote.discountCents,
    totalCents: quote.totalCents,
    totalPhpCents: quote.totalPhpCents,
    declaredValuePhpCents: quote.customsAssessment.declaredValuePhpCents,
    exceedsDeMinimis: quote.customsAssessment.exceedsDeMinimis,
    currency: "USD",
    status: "REQUESTED",
    packedBy: null,
    packedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  for (const parcel of selectedParcels) {
    parcel.status = "IN_CONSOLIDATION";
  }

  store.consolidations.unshift(consolidation);
  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId: input.customerId,
    actorRole: "customer",
    entityType: "consolidation",
    entityId: consolidation.id,
    action: "CREATE_CONSOLIDATION",
    summary: `Created ${consolidation.referenceCode} (${selectedParcels.length} parcels, ${consolidation.freightMethod}, ${formatMoney(consolidation.totalCents, "USD")}${consolidation.exceedsDeMinimis ? " [>₱10k BOC Duty Flag]" : ""})`,
    createdAt: now,
  });

  return consolidation;
}

export function packConsolidationAndMarkReady(input: {
  consolidationId: string;
  masterLengthIn: number;
  masterWidthIn: number;
  masterHeightIn: number;
  masterActualWeightLbs: number;
  actorId: string;
  actorRole: UserRole;
}): Consolidation {
  const store = getDemoStore();
  const con = store.consolidations.find((c) => c.id === input.consolidationId);
  if (!con) throw new Error("Consolidation not found");

  assertConsolidationTransition(con.status, "READY_FOR_DISPATCH");

  const parcels = store.parcels.filter((p) => con.parcelIds.includes(p.id));
  const savings = calculateConsolidationSavings(
    parcels.length > 0
      ? parcels
      : [
          {
            actualWeightLbs: con.originalChargeableWeightLbs,
            chargeableWeightLbs: con.originalChargeableWeightLbs,
          },
        ],
    input.masterActualWeightLbs,
    input.masterLengthIn,
    input.masterWidthIn,
    input.masterHeightIn,
    con.freightMethod === "AIR_EXPRESS"
      ? store.rateConfig.airVolumetricDivisor
      : store.rateConfig.seaVolumetricDivisor,
  );

  const declaredValueCents = con.customsItems.reduce(
    (sum, item) => sum + item.declaredValueCents * item.quantity,
    0,
  );

  const quote = calculateFreightQuote({
    actualWeightLbs: input.masterActualWeightLbs,
    lengthIn: input.masterLengthIn,
    widthIn: input.masterWidthIn,
    heightIn: input.masterHeightIn,
    freightMethod: con.freightMethod,
    destinationRegion: con.destinationRegion,
    rateConfig: store.rateConfig,
    declaredValueCents,
    includeInsurance: con.insuranceOption,
    includeRepack: con.repackOption,
    includeShoeboxRemoval: con.removeShoeboxesOption,
    overdueStorageCents: con.overdueStorageCents,
    promoVoucher: findPromoVoucher(con.promoCode),
    phpMarkupPercent: store.brandSettings.usdToPhpMarkupPercent,
  });

  const now = new Date().toISOString();
  con.masterLengthIn = input.masterLengthIn;
  con.masterWidthIn = input.masterWidthIn;
  con.masterHeightIn = input.masterHeightIn;
  con.masterActualWeightLbs = input.masterActualWeightLbs;
  con.masterChargeableWeightLbs = savings.masterChargeableWeightLbs;
  con.savedWeightLbs = savings.savedWeightLbs;
  con.baseFreightCents = quote.baseFreightCents;
  con.handlingCents =
    quote.handlingCents + quote.repackFeeCents + quote.shoeboxRemovalFeeCents;
  con.insuranceCents = quote.insuranceCents;
  con.estimatedDutiesCents = quote.customsAssessment.totalEstimatedDutiesAndFeesCents;
  con.discountCents = quote.discountCents;
  con.totalCents = quote.totalCents;
  con.totalPhpCents = quote.totalPhpCents;
  con.declaredValuePhpCents = quote.customsAssessment.declaredValuePhpCents;
  con.exceedsDeMinimis = quote.customsAssessment.exceedsDeMinimis;
  con.status = "READY_FOR_DISPATCH";
  con.packedBy = input.actorId;
  con.packedAt = now;
  con.updatedAt = now;

  const owner = store.profiles.find((p) => p.userId === con.customerId);
  if (owner) {
    pushNotification({
      customerId: owner.userId,
      suiteId: owner.suiteId,
      type: "CONSOLIDATION_READY",
      title: `Consolidation Packed — ${con.referenceCode}`,
      body: `Final box weighs ${savings.masterChargeableWeightLbs} lbs (saved ${savings.savedWeightLbs} lbs!). Amount due: ${formatMoney(con.totalCents, "USD")}.`,
      href: "/dashboard/consolidate",
    });
    const email = buildConsolidationReadyEmail(
      {
        customerName: owner.fullName,
        referenceCode: con.referenceCode,
        finalWeightLbs: savings.masterChargeableWeightLbs,
        savedWeightLbs: savings.savedWeightLbs,
        totalFormatted: `${formatMoney(con.totalCents, "USD")} (${formatMoney(con.totalPhpCents, "PHP")})`,
      },
      store.brandSettings,
    );
    logEmailOutbox({
      toEmail: owner.email,
      subject: email.subject,
      templateName: email.templateName,
      html: email.html,
      relatedEntityId: con.id,
    });
  }

  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId: input.actorId,
    actorRole: input.actorRole,
    entityType: "consolidation",
    entityId: con.id,
    action: "MARK_READY_FOR_DISPATCH",
    summary: `Packed ${con.referenceCode} -> ${input.masterLengthIn}x${input.masterWidthIn}x${input.masterHeightIn}" (${savings.masterChargeableWeightLbs} lbs, saved ${savings.savedWeightLbs} lbs)`,
    createdAt: now,
  });

  return con;
}

// ============================================================================
// PAYMENTS (DUAL: STRIPE USD + PAYMONGO PHP QRPh/GCash/Maya)
// ============================================================================

export function settleConsolidationPayment(params: {
  consolidationId: string;
  checkoutSessionId: string;
  paymentIntentId: string;
  mode: "LIVE" | "TEST" | "DEMO";
  provider?: PaymentProvider;
  paymentMethodType?: PaymentMethodType;
  amountCents?: number;
  amountPhpCents?: number;
  currency?: "USD" | "PHP";
}): { consolidation: Consolidation; payment: Payment; shipment: Shipment } {
  const store = getDemoStore();
  const con = store.consolidations.find((c) => c.id === params.consolidationId);
  if (!con) throw new Error("Consolidation not found");

  // Idempotent safeguard if payment already settled
  const existingShipment = store.shipments.find(
    (s) => s.consolidationId === con.id,
  );
  const existingPayment = store.payments.find(
    (p) => p.consolidationId === con.id && p.status === "SUCCEEDED",
  );
  if (existingShipment && existingPayment) {
    return {
      consolidation: con,
      payment: existingPayment,
      shipment: existingShipment,
    };
  }

  const now = new Date().toISOString();
  con.status = "SHIPPED";
  con.updatedAt = now;

  for (const pid of con.parcelIds) {
    const parcel = store.parcels.find((p) => p.id === pid);
    if (parcel && parcel.status !== "SHIPPED") {
      parcel.status = "SHIPPED";
    }
  }

  const seqNum = String(10000 + store.payments.length + 1).slice(-5);
  const receiptNumber = `OR-2026-${seqNum}`;
  const provider: PaymentProvider = params.provider ?? (params.mode === "DEMO" ? "DEMO" : "STRIPE");
  const paymentMethodType: PaymentMethodType =
    params.paymentMethodType ?? (provider === "PAYMONGO" ? "QRPH" : "CARD_USD");
  const authoritativeAmountCents = params.amountCents ?? con.totalCents;
  const authoritativePhpCents = params.amountPhpCents ?? con.totalPhpCents;

  const payment: Payment = {
    id: `pay-${Date.now().toString().slice(-6)}`,
    consolidationId: con.id,
    consolidationRef: con.referenceCode,
    customerId: con.customerId,
    suiteId: con.suiteId,
    provider,
    paymentMethodType,
    stripeCheckoutSessionId: params.checkoutSessionId,
    stripePaymentIntentId: params.paymentIntentId,
    amountCents: authoritativeAmountCents,
    amountPhpCents: authoritativePhpCents,
    currency: params.currency ?? (provider === "PAYMONGO" ? "PHP" : "USD"),
    status: "SUCCEEDED",
    mode: params.mode,
    receiptNumber,
    description: `${con.freightMethod === "AIR_EXPRESS" ? "Air Express" : "Sea Cargo"} (${con.destinationRegion === "METRO_MANILA" ? "Metro Manila" : "Provincial"}) — ${con.masterChargeableWeightLbs} lbs [${paymentMethodType}]`,
    paidAt: now,
    createdAt: now,
  };
  store.payments.unshift(payment);

  const shortPrefix = store.brandSettings.shortName.toUpperCase();
  const prefix =
    con.freightMethod === "AIR_EXPRESS"
      ? `${shortPrefix}-AIR`
      : `${shortPrefix}-SEA`;
  const awb = `${prefix}-${Math.floor(1000000 + Math.random() * 8999999)}`;
  const transitOffsetDays =
    con.freightMethod === "AIR_EXPRESS"
      ? con.destinationRegion === "METRO_MANILA"
        ? 9
        : 13
      : con.destinationRegion === "METRO_MANILA"
        ? 50
        : 60;

  const w = store.brandSettings.warehouse;
  const shipment: Shipment = {
    id: `shp-${Date.now().toString().slice(-6)}`,
    consolidationId: con.id,
    customerId: con.customerId,
    suiteId: con.suiteId,
    airwaybillOrBlNumber: awb,
    freightMethod: con.freightMethod,
    destinationRegion: con.destinationRegion,
    recipientName: con.deliveryAddress.recipientName,
    deliverySummary: `${con.deliveryAddress.city}, ${con.deliveryAddress.province} ${con.deliveryAddress.postalCode}`,
    chargeableWeightLbs: con.masterChargeableWeightLbs,
    customsDeclarationItems: con.customsItems,
    declaredTotalCents: con.customsItems.reduce(
      (sum, item) => sum + item.declaredValueCents * item.quantity,
      0,
    ),
    currency: "USD",
    currentMilestone: "Consolidated & Repacked",
    manifestId: null,
    lastMileCourier: null,
    lastMileTrackingCode: null,
    lastMileTrackingUrl: null,
    milestoneEvents: SHIPMENT_MILESTONE_ORDER.map((title, idx) => ({
      title,
      location:
        idx <= 1
          ? `${w.city}, ${w.state} Hub`
          : idx === 2
            ? `${w.iataOriginCode} / ${w.oceanPortOrigin}`
            : idx === 3
              ? con.freightMethod === "AIR_EXPRESS"
                ? store.brandSettings.phAirportHub
                : store.brandSettings.phSeaPortHub
              : `${con.deliveryAddress.city}`,
      timestamp: idx <= 1 ? now : null,
      completed: idx <= 1,
      note:
        idx === 0
          ? "All parcels verified and photographed."
          : idx === 1
            ? `Payment settled via ${paymentMethodType} (${params.mode}); queued for outbound dispatch.`
            : "Pending next logistics scan.",
    })),
    etaDate: new Date(Date.now() + transitOffsetDays * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
    dispatchedAt: null,
    deliveredAt: null,
    createdAt: now,
  };
  store.shipments.unshift(shipment);

  const owner = store.profiles.find((p) => p.userId === con.customerId);
  if (owner) {
    pushNotification({
      customerId: owner.userId,
      suiteId: owner.suiteId,
      type: "PAYMENT_CONFIRMED",
      title: `Payment Confirmed — ${receiptNumber}`,
      body: `Paid via ${paymentMethodType}. Waybill ${awb} generated and queued for ${w.city} dispatch.`,
      href: "/dashboard/shipments",
    });
    const email = buildPaymentConfirmedEmail(
      {
        customerName: owner.fullName,
        referenceCode: con.referenceCode,
        awb,
        receiptNumber,
        amountFormatted:
          payment.currency === "PHP"
            ? formatMoney(authoritativePhpCents, "PHP")
            : formatMoney(authoritativeAmountCents, "USD"),
        methodLabel: `${provider} / ${paymentMethodType}`,
      },
      store.brandSettings,
    );
    logEmailOutbox({
      toEmail: owner.email,
      subject: email.subject,
      templateName: email.templateName,
      html: email.html,
      relatedEntityId: payment.id,
    });
  }

  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId: con.customerId,
    actorRole: "customer",
    entityType: "payment",
    entityId: payment.id,
    action: "PAYMENT_SETTLED",
    summary: `Settled ${formatMoney(payment.amountCents, "USD")} (${provider}/${paymentMethodType}) for ${con.referenceCode}; issued ${awb} & ${receiptNumber}`,
    createdAt: now,
  });

  return { consolidation: con, payment, shipment };
}

export function listShipments(customerId?: string): Shipment[] {
  const all = getDemoStore().shipments;
  const filtered = customerId
    ? all.filter((s) => s.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getShipmentById(id: string): Shipment | undefined {
  return getDemoStore().shipments.find((s) => s.id === id);
}

export function getPublicTrackingInfo(rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  const shipment = getDemoStore().shipments.find(
    (s) =>
      s.airwaybillOrBlNumber.toUpperCase() === code ||
      s.lastMileTrackingCode?.toUpperCase() === code,
  );
  if (!shipment) return null;
  return {
    airwaybillOrBlNumber: shipment.airwaybillOrBlNumber,
    freightMethod: shipment.freightMethod,
    destinationRegion: shipment.destinationRegion,
    destinationCity: shipment.deliverySummary.split(",").slice(0, 2).join(", ").trim(),
    maskedRecipient: maskRecipientName(shipment.recipientName),
    maskedSuiteId: maskSuiteId(shipment.suiteId),
    chargeableWeightLbs: shipment.chargeableWeightLbs,
    currentMilestone: shipment.currentMilestone,
    milestoneEvents: shipment.milestoneEvents,
    lastMileCourier: shipment.lastMileCourier ?? null,
    lastMileTrackingCode: shipment.lastMileTrackingCode ?? null,
    lastMileTrackingUrl: shipment.lastMileTrackingUrl ?? null,
    etaDate: shipment.etaDate,
  };
}

export function listPayments(customerId?: string): Payment[] {
  const all = getDemoStore().payments;
  const filtered = customerId
    ? all.filter((p) => p.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getPaymentById(id: string): Payment | undefined {
  return getDemoStore().payments.find((p) => p.id === id);
}

// ============================================================================
// BUY-FOR-ME CONCIERGE (Full Quote -> Pay -> Order -> Link Expected Package)
// ============================================================================

export function listBuyForMeRequests(customerId?: string): BuyForMeRequest[] {
  const all = getDemoStore().buyForMeRequests;
  const filtered = customerId
    ? all.filter((r) => r.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createBuyForMeRequest(input: {
  customerId: string;
  suiteId: string;
  productUrl: string;
  itemTitle: string;
  optionsNotes: string;
  quantity: number;
  estimatedUnitPriceUsd: number;
}): BuyForMeRequest {
  const store = getDemoStore();
  const unitPriceCents = Math.round(input.estimatedUnitPriceUsd * 100);
  const subtotalCents = unitPriceCents * input.quantity;
  const usSalesTaxCents = Math.round(subtotalCents * 0.0725); // 7.25% NC default estimate
  const serviceFeeCents = Math.max(500, Math.round(subtotalCents * 0.08));
  const totalCents = subtotalCents + usSalesTaxCents + serviceFeeCents;
  const now = new Date().toISOString();

  const request: BuyForMeRequest = {
    id: `bfm-${Date.now().toString().slice(-6)}`,
    customerId: input.customerId,
    suiteId: input.suiteId,
    productUrl: input.productUrl,
    itemTitle: input.itemTitle,
    optionsNotes: input.optionsNotes,
    quantity: input.quantity,
    unitPriceCents,
    usSalesTaxCents,
    domesticShippingCents: 0,
    serviceFeeCents,
    totalCents,
    currency: "USD",
    status: "SUBMITTED",
    adminNotes: null,
    merchantOrderNumber: null,
    incomingTrackingNumber: null,
    linkedExpectedPackageId: null,
    paidAt: null,
    createdAt: now,
    updatedAt: now,
  };
  store.buyForMeRequests.unshift(request);
  return request;
}

export function transitionBuyForMeRequest(input: {
  id: string;
  action: "SEND_QUOTE" | "APPROVE" | "MARK_PURCHASED" | "MARK_ARRIVED" | "CANCEL";
  unitPriceCents?: number;
  usSalesTaxCents?: number;
  domesticShippingCents?: number;
  adminNotes?: string;
  merchantOrderNumber?: string;
  incomingTrackingNumber?: string;
  actorId: string;
  actorRole: UserRole;
}): BuyForMeRequest {
  const store = getDemoStore();
  const req = store.buyForMeRequests.find((r) => r.id === input.id);
  if (!req) throw new Error("Buy-For-Me request not found");

  const targetStatusMap = {
    SEND_QUOTE: "QUOTED",
    APPROVE: "APPROVED",
    MARK_PURCHASED: "PURCHASED",
    MARK_ARRIVED: "ARRIVED_AT_WAREHOUSE",
    CANCEL: "CANCELLED",
  } as const;
  const nextStatus = targetStatusMap[input.action];

  assertBuyForMeTransition(req.status, nextStatus);

  if (input.unitPriceCents !== undefined) req.unitPriceCents = input.unitPriceCents;
  if (input.usSalesTaxCents !== undefined) req.usSalesTaxCents = input.usSalesTaxCents;
  if (input.domesticShippingCents !== undefined) {
    req.domesticShippingCents = input.domesticShippingCents;
  }
  const subtotal = req.unitPriceCents * req.quantity;
  req.serviceFeeCents = Math.max(500, Math.round(subtotal * 0.08));
  req.totalCents =
    subtotal + req.usSalesTaxCents + req.domesticShippingCents + req.serviceFeeCents;

  if (input.adminNotes !== undefined) req.adminNotes = input.adminNotes;
  if (input.merchantOrderNumber !== undefined) {
    req.merchantOrderNumber = input.merchantOrderNumber;
  }
  if (input.incomingTrackingNumber !== undefined) {
    req.incomingTrackingNumber = input.incomingTrackingNumber.toUpperCase();
  }
  if (input.action === "APPROVE") {
    req.paidAt = new Date().toISOString();
  }

  // Link incoming tracking directly to expected_packages when purchased
  if (
    input.action === "MARK_PURCHASED" &&
    req.incomingTrackingNumber &&
    !req.linkedExpectedPackageId
  ) {
    const exp = createExpectedPackage({
      customerId: req.customerId,
      suiteId: req.suiteId,
      trackingNumber: req.incomingTrackingNumber,
      carrier: "UPS",
      merchantName: "Buy-For-Me Concierge",
      declaredItems: `${req.quantity}x ${req.itemTitle}`,
      declaredValueUsd: (req.unitPriceCents * req.quantity) / 100,
      notes: `Auto-linked from BFM ${req.id} (Order #${req.merchantOrderNumber ?? "N/A"})`,
    });
    req.linkedExpectedPackageId = exp.id;
  }

  req.status = nextStatus;
  req.updatedAt = new Date().toISOString();

  pushNotification({
    customerId: req.customerId,
    suiteId: req.suiteId,
    type: "BUY_FOR_ME",
    title: `Buy-For-Me Updated: ${nextStatus.replaceAll("_", " ")}`,
    body: `${req.itemTitle} — ${formatMoney(req.totalCents, "USD")}${req.incomingTrackingNumber ? ` · Tracking ${req.incomingTrackingNumber}` : ""}`,
    href: "/dashboard/buy-for-me",
  });

  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId: input.actorId,
    actorRole: input.actorRole,
    entityType: "buy_for_me_request",
    entityId: req.id,
    action: input.action,
    summary: `Moved ${req.itemTitle} to ${nextStatus}`,
    createdAt: req.updatedAt,
  });

  return req;
}

// ============================================================================
// SPECIAL PARCEL REQUESTS & INSURANCE CLAIMS
// ============================================================================

export function listParcelRequests(customerId?: string): ParcelServiceRequest[] {
  const all = getDemoStore().parcelRequests;
  const filtered = customerId
    ? all.filter((r) => r.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createParcelServiceRequest(input: {
  parcelId: string;
  customerId: string;
  suiteId: string;
  type: ParcelRequestType;
  instructions: string;
  returnLabelUrl?: string;
}): ParcelServiceRequest {
  const store = getDemoStore();
  const parcel = store.parcels.find((p) => p.id === input.parcelId);
  if (!parcel) throw new Error("Parcel not found");
  if (parcel.customerId !== input.customerId) {
    throw new Error("Unauthorized access to parcel");
  }

  const feeMap: Record<ParcelRequestType, number> = {
    EXTRA_PHOTOS: 300,
    RETURN_TO_SENDER: 500,
    ABANDON_DISPOSE: 0,
    SPLIT_REPACK: 450,
  };
  const now = new Date().toISOString();
  const req: ParcelServiceRequest = {
    id: `preq-${Date.now().toString().slice(-6)}`,
    parcelId: parcel.id,
    trackingNumber: parcel.trackingNumber,
    customerId: input.customerId,
    suiteId: input.suiteId,
    type: input.type,
    status: "PENDING",
    instructions: input.instructions,
    returnLabelUrl: input.returnLabelUrl ?? null,
    feeCents: feeMap[input.type],
    resolutionNotes: null,
    handledBy: null,
    createdAt: now,
    updatedAt: now,
  };
  store.parcelRequests.unshift(req);
  return req;
}

export function updateParcelServiceRequest(input: {
  id: string;
  status: ParcelRequestStatus;
  resolutionNotes?: string;
  actorId: string;
  actorRole: UserRole;
}): ParcelServiceRequest {
  const store = getDemoStore();
  const req = store.parcelRequests.find((r) => r.id === input.id);
  if (!req) throw new Error("Parcel request not found");
  assertParcelRequestTransition(req.status, input.status);

  req.status = input.status;
  req.resolutionNotes = input.resolutionNotes ?? req.resolutionNotes;
  req.handledBy = input.actorId;
  req.updatedAt = new Date().toISOString();

  if (input.status === "COMPLETED") {
    const parcel = store.parcels.find((p) => p.id === req.parcelId);
    if (parcel && (parcel.status === "STORED" || parcel.status === "HOLD")) {
      if (req.type === "RETURN_TO_SENDER") parcel.status = "RETURNED";
      if (req.type === "ABANDON_DISPOSE") parcel.status = "DISPOSED";
    }
  }

  return req;
}

export function listInsuranceClaims(customerId?: string): InsuranceClaim[] {
  const all = getDemoStore().insuranceClaims;
  const filtered = customerId
    ? all.filter((c) => c.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createInsuranceClaim(input: {
  customerId: string;
  suiteId: string;
  shipmentId: string;
  reason: ClaimReason;
  claimedAmountUsd: number;
  description: string;
  evidencePhotoUrls: string[];
}): InsuranceClaim {
  const store = getDemoStore();
  const shipment = store.shipments.find((s) => s.id === input.shipmentId);
  if (!shipment) throw new Error("Shipment not found");
  if (shipment.customerId !== input.customerId) {
    throw new Error("Unauthorized access to shipment");
  }
  const now = new Date().toISOString();
  const claim: InsuranceClaim = {
    id: `clm-${Date.now().toString().slice(-6)}`,
    claimNumber: `CLM-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId: input.customerId,
    suiteId: input.suiteId,
    shipmentId: shipment.id,
    airwaybillOrBlNumber: shipment.airwaybillOrBlNumber,
    reason: input.reason,
    claimedAmountCents: Math.round(input.claimedAmountUsd * 100),
    approvedAmountCents: null,
    currency: "USD",
    description: input.description,
    evidencePhotoUrls: input.evidencePhotoUrls,
    status: "SUBMITTED",
    adminResolutionNotes: null,
    resolvedBy: null,
    createdAt: now,
    updatedAt: now,
  };
  store.insuranceClaims.unshift(claim);
  return claim;
}

export function updateInsuranceClaim(input: {
  id: string;
  status: ClaimStatus;
  approvedAmountUsd?: number;
  adminResolutionNotes?: string;
  actorId: string;
}): InsuranceClaim {
  const store = getDemoStore();
  const claim = store.insuranceClaims.find((c) => c.id === input.id);
  if (!claim) throw new Error("Claim not found");
  assertClaimTransition(claim.status, input.status);

  claim.status = input.status;
  if (input.approvedAmountUsd !== undefined) {
    claim.approvedAmountCents = Math.round(input.approvedAmountUsd * 100);
  }
  if (input.adminResolutionNotes !== undefined) {
    claim.adminResolutionNotes = input.adminResolutionNotes;
  }
  claim.resolvedBy = input.actorId;
  claim.updatedAt = new Date().toISOString();

  pushNotification({
    customerId: claim.customerId,
    suiteId: claim.suiteId,
    type: "CLAIM_UPDATE",
    title: `Claim ${claim.claimNumber}: ${claim.status.replaceAll("_", " ")}`,
    body:
      claim.adminResolutionNotes ??
      `Your claim for ${claim.airwaybillOrBlNumber} was updated.`,
    href: "/dashboard/claims",
  });

  return claim;
}

// ============================================================================
// DISPATCH MANIFESTS (MAWB / OCEAN BL) & BULK MILESTONE PROGRESSION
// ============================================================================

export function listManifests(): DispatchManifest[] {
  return [...getDemoStore().manifests].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function createDispatchManifest(input: {
  manifestNumber: string;
  freightMethod: FreightMethod;
  carrierName: string;
  flightOrVesselNumber: string;
  departureDate: string;
  etaDate: string;
  consolidationIds: string[];
  notes?: string;
  actorId: string;
}): DispatchManifest {
  const store = getDemoStore();
  const selectedCons = store.consolidations.filter((c) =>
    input.consolidationIds.includes(c.id),
  );
  if (selectedCons.length === 0) {
    throw new Error("Select at least one valid consolidation");
  }

  const shipmentIds: string[] = [];
  for (const con of selectedCons) {
    const existingShipment = store.shipments.find(
      (s) => s.consolidationId === con.id,
    );
    if (existingShipment) {
      shipmentIds.push(existingShipment.id);
    }
  }

  const totalChargeableWeightLbs = selectedCons.reduce(
    (sum, c) => sum + c.masterChargeableWeightLbs,
    0,
  );
  const totalDeclaredValueCents = selectedCons.reduce(
    (sum, c) =>
      sum +
      c.customsItems.reduce(
        (s, item) => s + item.declaredValueCents * item.quantity,
        0,
      ),
    0,
  );

  const w = store.brandSettings.warehouse;
  const now = new Date().toISOString();
  const manifest: DispatchManifest = {
    id: `mnf-${Date.now().toString().slice(-6)}`,
    manifestNumber: input.manifestNumber.toUpperCase(),
    freightMethod: input.freightMethod,
    carrierName: input.carrierName,
    flightOrVesselNumber: input.flightOrVesselNumber,
    originHub:
      input.freightMethod === "AIR_EXPRESS"
        ? `${w.iataOriginCode} → MNL`
        : `${w.oceanPortOrigin} → MICP`,
    destinationPort:
      input.freightMethod === "AIR_EXPRESS"
        ? store.brandSettings.phAirportHub
        : store.brandSettings.phSeaPortHub,
    departureDate: input.departureDate,
    etaDate: input.etaDate,
    consolidationIds: selectedCons.map((c) => c.id),
    shipmentIds,
    totalChargeableWeightLbs: Math.round(totalChargeableWeightLbs * 100) / 100,
    totalDeclaredValueCents,
    status: "DRAFT",
    notes: input.notes ?? null,
    createdBy: input.actorId,
    createdAt: now,
    updatedAt: now,
  };

  for (const sid of shipmentIds) {
    const shp = store.shipments.find((s) => s.id === sid);
    if (shp) shp.manifestId = manifest.id;
  }

  store.manifests.unshift(manifest);
  return manifest;
}

const COURIER_TRACKING_URLS: Record<LastMileCourier, (code: string) => string | null> = {
  LBC: (c) => `https://www.lbcexpress.com/track/?tracking_no=${encodeURIComponent(c)}`,
  "J&T Express": (c) => `https://www.jtexpress.ph/trajectoryQuery?waybillNo=${encodeURIComponent(c)}`,
  NinjaVan: (c) => `https://www.ninjavan.co/en-ph/tracking?id=${encodeURIComponent(c)}`,
  "2GO Express": (c) => `https://express.2go.com.ph/tracking/${encodeURIComponent(c)}`,
  "In-House Fleet": () => null,
};

export function advanceDispatchManifest(input: {
  id: string;
  nextStatus: ManifestStatus;
  lastMileCourier?: LastMileCourier;
  lastMileTrackingPrefix?: string;
  note?: string;
  actorId: string;
}): DispatchManifest {
  const store = getDemoStore();
  const manifest = store.manifests.find((m) => m.id === input.id);
  if (!manifest) throw new Error("Manifest not found");
  assertManifestTransition(manifest.status, input.nextStatus);

  const now = new Date().toISOString();
  manifest.status = input.nextStatus;
  manifest.updatedAt = now;

  const targetMilestoneIdx: Record<ManifestStatus, number> = {
    DRAFT: 1,
    DEPARTED_US_HUB: 2,
    ARRIVED_MNL_PORT: 3,
    BOC_CLEARED: 3,
    HANDED_TO_COURIER: 4,
    CLOSED: 5,
  };
  const milestoneIdx = targetMilestoneIdx[input.nextStatus];
  const milestoneTitle = SHIPMENT_MILESTONE_ORDER[milestoneIdx]!;

  for (const shp of store.shipments) {
    if (
      shp.manifestId !== manifest.id &&
      !manifest.shipmentIds.includes(shp.id)
    ) {
      continue;
    }

    shp.currentMilestone = milestoneTitle;
    if (input.nextStatus === "DEPARTED_US_HUB") shp.dispatchedAt = now;
    if (input.nextStatus === "CLOSED") shp.deliveredAt = now;

    if (input.nextStatus === "HANDED_TO_COURIER" && input.lastMileCourier) {
      const code = `${input.lastMileTrackingPrefix || "PH"}-${Math.floor(100000 + Math.random() * 899999)}`;
      shp.lastMileCourier = input.lastMileCourier;
      shp.lastMileTrackingCode = code;
      shp.lastMileTrackingUrl = COURIER_TRACKING_URLS[input.lastMileCourier](code);
    }

    shp.milestoneEvents = shp.milestoneEvents.map((ev, idx) => {
      if (idx <= milestoneIdx) {
        return {
          ...ev,
          completed: true,
          timestamp: ev.timestamp ?? now,
          note:
            idx === milestoneIdx
              ? input.note ||
                `Manifest ${manifest.manifestNumber} — ${input.nextStatus.replaceAll("_", " ")}${shp.lastMileCourier ? ` (${shp.lastMileCourier} ${shp.lastMileTrackingCode})` : ""}`
              : ev.note,
        };
      }
      return ev;
    });

    const owner = store.profiles.find((p) => p.userId === shp.customerId);
    if (owner) {
      pushNotification({
        customerId: owner.userId,
        suiteId: owner.suiteId,
        type:
          input.nextStatus === "DEPARTED_US_HUB"
            ? "DEPARTED_US"
            : input.nextStatus === "BOC_CLEARED"
              ? "CUSTOMS_CLEARED"
              : input.nextStatus === "HANDED_TO_COURIER"
                ? "OUT_FOR_DELIVERY"
                : input.nextStatus === "CLOSED"
                  ? "DELIVERED"
                  : "CUSTOMS_CLEARED",
        title: `${shp.airwaybillOrBlNumber}: ${milestoneTitle}`,
        body: `Batch ${manifest.manifestNumber} updated to ${input.nextStatus.replaceAll("_", " ")}.`,
        href: "/dashboard/shipments",
      });
      const email = buildMilestoneEmail(
        {
          customerName: owner.fullName,
          awb: shp.airwaybillOrBlNumber,
          milestone: milestoneTitle,
          location: shp.milestoneEvents[milestoneIdx]?.location ?? "Manila Hub",
          note: input.note ?? `Updated via manifest ${manifest.manifestNumber}.`,
        },
        store.brandSettings,
      );
      logEmailOutbox({
        toEmail: owner.email,
        subject: email.subject,
        templateName: email.templateName,
        html: email.html,
        relatedEntityId: shp.id,
      });
    }
  }

  return manifest;
}

// ============================================================================
// EXECUTIVE KPI ANALYTICS & BOC CUSTOMS MANIFEST CSV
// ============================================================================

export function getAdminAnalyticsKpis() {
  const store = getDemoStore();
  const totalRevenueUsdCents = store.payments
    .filter((p) => p.status === "SUCCEEDED")
    .reduce((sum, p) => sum + p.amountCents, 0);

  const airRevenueUsdCents = store.payments
    .filter((p) => p.status === "SUCCEEDED" && p.description.includes("Air Express"))
    .reduce((sum, p) => sum + p.amountCents, 0);

  const seaRevenueUsdCents = store.payments
    .filter((p) => p.status === "SUCCEEDED" && p.description.includes("Sea Cargo"))
    .reduce((sum, p) => sum + p.amountCents, 0);

  const storedParcels = store.parcels.filter((p) => p.status === "STORED" || p.status === "HOLD");
  const capacityBins = 240;
  const storageUtilizationPct = Math.min(
    100,
    Math.round((storedParcels.length / capacityBins) * 1000) / 10,
  );

  const packedCons = store.consolidations.filter((c) => c.savedWeightLbs > 0);
  const avgWeightSavedLbs =
    packedCons.length > 0
      ? Math.round(
          (packedCons.reduce((s, c) => s + c.savedWeightLbs, 0) / packedCons.length) *
            100,
        ) / 100
      : 0;

  const unpaidConsolidations = store.consolidations.filter(
    (c) => c.status === "REQUESTED" || c.status === "READY_FOR_DISPATCH",
  );
  const unpaidInvoicesUsdCents = unpaidConsolidations.reduce(
    (sum, c) => sum + c.totalCents,
    0,
  );

  return {
    totalRevenueUsdCents,
    airRevenueUsdCents,
    seaRevenueUsdCents,
    totalParcelsLogged: store.parcels.length,
    activeStoredCount: storedParcels.length,
    capacityBins,
    storageUtilizationPct,
    avgWeightSavedLbs,
    unpaidInvoicesCount: unpaidConsolidations.length,
    unpaidInvoicesUsdCents,
    openClaimsCount: store.insuranceClaims.filter(
      (c) => c.status === "SUBMITTED" || c.status === "UNDER_REVIEW",
    ).length,
    pendingRequestsCount: store.parcelRequests.filter(
      (r) => r.status === "PENDING" || r.status === "IN_PROGRESS",
    ).length,
    deMinimisFlaggedCount: store.consolidations.filter((c) => c.exceedsDeMinimis)
      .length,
  };
}

export function buildManifestCsv(): string {
  const store = getDemoStore();
  const header = [
    "AWB/BL Number",
    "Manifest ID",
    "Suite ID",
    "Recipient",
    "Delivery Summary",
    "Freight Method",
    "Region",
    "Chargeable Weight (lbs)",
    "Declared Value (USD)",
    "HS Codes",
    "BOC Duty Flag",
    "Last-Mile Courier",
    "Last-Mile Tracking",
    "Milestone",
    "ETA",
  ];
  const rows = store.shipments.map((s) => {
    const con = store.consolidations.find((c) => c.id === s.consolidationId);
    const hsCodes = s.customsDeclarationItems
      .map((i) => i.hsCodeHint ?? "N/A")
      .join(" | ");
    return [
      s.airwaybillOrBlNumber,
      s.manifestId ?? "",
      s.suiteId,
      s.recipientName,
      s.deliverySummary,
      s.freightMethod,
      s.destinationRegion,
      s.chargeableWeightLbs.toFixed(2),
      (s.declaredTotalCents / 100).toFixed(2),
      hsCodes,
      con?.exceedsDeMinimis ? "FORMAL_ENTRY (>PHP 10k)" : "DE_MINIMIS_EXEMPT",
      s.lastMileCourier ?? "",
      s.lastMileTrackingCode ?? "",
      s.currentMilestone,
      s.etaDate,
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(",");
  });
  return [header.join(","), ...rows].join("\n");
}
