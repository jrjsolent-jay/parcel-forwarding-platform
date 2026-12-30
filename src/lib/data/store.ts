import "server-only";
import { cookies } from "next/headers";
import {
  calculateChargeableWeightLbs,
  calculateConsolidationSavings,
  calculateFreightQuote,
  calculateVolumetricWeightLbs,
  estimateRepackedMasterBox,
} from "@/lib/domain/pricing";
import {
  assertBuyForMeTransition,
  assertConsolidationTransition,
  assertParcelTransition,
  SHIPMENT_MILESTONE_ORDER,
} from "@/lib/domain/state-machines";
import type {
  BuyForMeRequest,
  Consolidation,
  CustomsLineItem,
  DestinationRegion,
  ExpectedPackage,
  FreightMethod,
  FreightRateConfig,
  Payment,
  Profile,
  Shipment,
  UserRole,
  WarehouseParcel,
} from "@/lib/domain/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createInitialDemoState, DEMO_CUSTOMER_ID, type DemoStoreState } from "./mock-seed";

export const DEMO_ROLE_COOKIE = "manilaport_demo_role";

declare global {
  var __manilaportDemoStore: DemoStoreState | undefined;
}

export function getDemoStore(): DemoStoreState {
  if (!globalThis.__manilaportDemoStore) {
    globalThis.__manilaportDemoStore = createInitialDemoState();
  }
  return globalThis.__manilaportDemoStore;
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

  // Fallback Demo Mode when Supabase env vars are missing (or no live session exists)
  const store = getDemoStore();
  let role: UserRole = "customer";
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
  } catch {
    // Non-request context fallback
  }

  const customerProfile = store.profiles[0]!;
  return {
    userId: DEMO_CUSTOMER_ID,
    role,
    suiteId: customerProfile.suiteId,
    profile: { ...customerProfile, role },
    isDemo: true,
  };
}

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
    summary: `Updated rates — Air MM $${(store.rateConfig.airMetroManilaPerLbCents / 100).toFixed(2)}/lb, Sea MM $${(store.rateConfig.seaMetroManilaPerLbCents / 100).toFixed(2)}/lb`,
    createdAt: new Date().toISOString(),
  });
  return store.rateConfig;
}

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
  isFragile: boolean;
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
  const freeStorageExpiresAt = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000,
  ).toISOString();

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
    ),
    chargeableWeightLbs: calculateChargeableWeightLbs(
      input.actualWeightLbs,
      input.lengthIn,
      input.widthIn,
      input.heightIn,
    ),
    intakePhotoUrls:
      input.intakePhotoUrls.length > 0
        ? input.intakePhotoUrls
        : ["/images/intake-apparel.jpg"],
    arrivedAt,
    freeStorageExpiresAt,
    rackBinCode: input.rackBinCode.toUpperCase(),
    isProhibited: input.isProhibited,
    isFragile: input.isFragile,
    status: input.isProhibited ? "HOLD" : "STORED",
    intakeNotes: input.intakeNotes ?? null,
    receivedBy: input.actorId,
  };

  store.parcels.unshift(parcel);

  // Auto-match any pre-alert with the same tracking number
  const preAlert = store.expectedPackages.find(
    (e) =>
      e.trackingNumber.toLowerCase() === input.trackingNumber.toLowerCase() &&
      e.status === "AWAITING_ARRIVAL",
  );
  if (preAlert) {
    preAlert.status = "RECEIVED";
  }

  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId: input.actorId,
    actorRole: input.actorRole,
    entityType: "warehouse_parcel",
    entityId: parcel.id,
    action: parcel.isProhibited ? "INTAKE_HOLD" : "INTAKE_STORED",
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
  customsItems: CustomsLineItem[];
}): Consolidation {
  const store = getDemoStore();
  const profile = store.profiles.find((p) => p.userId === input.customerId);
  if (!profile) {
    throw new Error("Customer profile not found");
  }

  const address = profile.savedPhAddresses.find(
    (a) => a.id === input.deliveryAddressId,
  );
  if (!address) {
    throw new Error("Selected Philippine delivery address not found");
  }

  const uniqueParcelIds = Array.from(new Set(input.parcelIds));
  const selectedParcels = uniqueParcelIds.map((pid) => {
    const found = store.parcels.find((p) => p.id === pid);
    if (!found) {
      throw new Error(`Parcel ${pid} not found`);
    }
    if (found.customerId !== input.customerId) {
      throw new Error(`Unauthorized access to parcel ${pid}`);
    }
    if (found.isProhibited && input.freightMethod === "AIR_EXPRESS") {
      throw new Error(
        `Parcel ${found.trackingNumber} is flagged restricted for Air Express — choose Sea Cargo`,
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

  const declaredValueCents = input.customsItems.reduce(
    (sum, item) => sum + item.declaredValueCents * item.quantity,
    0,
  );

  const quote = calculateFreightQuote({
    actualWeightLbs: estimate.estimatedActualWeightLbs,
    overrideChargeableWeightLbs: estimate.estimatedChargeableWeightLbs,
    freightMethod: input.freightMethod,
    destinationRegion: address.region,
    rateConfig: store.rateConfig,
    declaredValueCents,
    includeInsurance: input.insuranceOption,
    includeRepack: input.repackOption,
    includeShoeboxRemoval: input.removeShoeboxesOption,
  });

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
    totalCents: quote.totalCents,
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
    summary: `Created ${consolidation.referenceCode} (${selectedParcels.length} parcels, ${consolidation.freightMethod}, $${(consolidation.totalCents / 100).toFixed(2)})`,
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
  if (!con) {
    throw new Error("Consolidation not found");
  }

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
  con.totalCents = quote.totalCents;
  con.status = "READY_FOR_DISPATCH";
  con.packedBy = input.actorId;
  con.packedAt = now;
  con.updatedAt = now;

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

export function settleConsolidationPayment(params: {
  consolidationId: string;
  checkoutSessionId: string;
  paymentIntentId: string;
  mode: "LIVE" | "TEST" | "DEMO";
  amountCents?: number;
}): { consolidation: Consolidation; payment: Payment; shipment: Shipment } {
  const store = getDemoStore();
  const con = store.consolidations.find((c) => c.id === params.consolidationId);
  if (!con) {
    throw new Error("Consolidation not found");
  }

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

  // Allow direct demo checkout from REQUESTED or READY_FOR_DISPATCH
  const now = new Date().toISOString();
  con.status = "SHIPPED";
  con.updatedAt = now;

  for (const pid of con.parcelIds) {
    const parcel = store.parcels.find((p) => p.id === pid);
    if (parcel && parcel.status !== "SHIPPED") {
      parcel.status = "SHIPPED";
    }
  }

  const authoritativeAmountCents = params.amountCents ?? con.totalCents;
  const payment: Payment = {
    id: `pay-${Date.now().toString().slice(-6)}`,
    consolidationId: con.id,
    consolidationRef: con.referenceCode,
    customerId: con.customerId,
    suiteId: con.suiteId,
    stripeCheckoutSessionId: params.checkoutSessionId,
    stripePaymentIntentId: params.paymentIntentId,
    amountCents: authoritativeAmountCents,
    currency: "USD",
    status: "SUCCEEDED",
    mode: params.mode,
    description: `${con.freightMethod === "AIR_EXPRESS" ? "Air Express" : "Sea Cargo"} (${con.destinationRegion === "METRO_MANILA" ? "Metro Manila" : "Provincial"}) — ${con.masterChargeableWeightLbs} lbs`,
    paidAt: now,
    createdAt: now,
  };
  store.payments.unshift(payment);

  const prefix = con.freightMethod === "AIR_EXPRESS" ? "MP-AIR" : "MP-SEA";
  const awb = `${prefix}-${Math.floor(1000000 + Math.random() * 8999999)}`;
  const transitOffsetDays =
    con.freightMethod === "AIR_EXPRESS"
      ? con.destinationRegion === "METRO_MANILA"
        ? 9
        : 13
      : con.destinationRegion === "METRO_MANILA"
        ? 50
        : 60;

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
    milestoneEvents: SHIPMENT_MILESTONE_ORDER.map((title, idx) => ({
      title,
      location:
        idx <= 1
          ? "Morrisville, NC Hub"
          : idx === 2
            ? "RDU / Port of Norfolk"
            : idx === 3
              ? "NAIA / MICP Manila"
              : `${con.deliveryAddress.city}`,
      timestamp: idx <= 1 ? now : null,
      completed: idx <= 1,
      note:
        idx === 0
          ? "All parcels verified and photographed."
          : idx === 1
            ? `Payment settled (${params.mode}); queued for outbound dispatch.`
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

  store.auditLogs.unshift({
    id: `aud-${Date.now()}`,
    actorId: con.customerId,
    actorRole: "customer",
    entityType: "payment",
    entityId: payment.id,
    action: "PAYMENT_SETTLED",
    summary: `Settled $${(payment.amountCents / 100).toFixed(2)} for ${con.referenceCode}; issued ${awb}`,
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

export function listPayments(customerId?: string): Payment[] {
  const all = getDemoStore().payments;
  const filtered = customerId
    ? all.filter((p) => p.customerId === customerId)
    : all;
  return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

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
  const serviceFeeCents = Math.max(500, Math.round(subtotalCents * 0.08));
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
    serviceFeeCents,
    currency: "USD",
    status: "QUOTED",
    createdAt: now,
    updatedAt: now,
  };
  store.buyForMeRequests.unshift(request);
  return request;
}

export function transitionBuyForMeRequest(input: {
  id: string;
  action: "APPROVE" | "MARK_PURCHASED" | "MARK_ARRIVED" | "CANCEL";
  unitPriceCents?: number;
  actorId: string;
  actorRole: UserRole;
}): BuyForMeRequest {
  const store = getDemoStore();
  const req = store.buyForMeRequests.find((r) => r.id === input.id);
  if (!req) {
    throw new Error("Buy-For-Me request not found");
  }

  const targetStatusMap = {
    APPROVE: "APPROVED",
    MARK_PURCHASED: "PURCHASED",
    MARK_ARRIVED: "ARRIVED_AT_WAREHOUSE",
    CANCEL: "CANCELLED",
  } as const;
  const nextStatus = targetStatusMap[input.action];

  assertBuyForMeTransition(req.status, nextStatus);

  if (input.unitPriceCents !== undefined) {
    req.unitPriceCents = input.unitPriceCents;
    req.serviceFeeCents = Math.max(
      500,
      Math.round(input.unitPriceCents * req.quantity * 0.08),
    );
  }
  req.status = nextStatus;
  req.updatedAt = new Date().toISOString();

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

export function buildManifestCsv(): string {
  const store = getDemoStore();
  const header = [
    "AWB/BL Number",
    "Suite ID",
    "Recipient",
    "Freight Method",
    "Region",
    "Chargeable Weight (lbs)",
    "Declared Value (USD)",
    "Milestone",
    "ETA",
  ];
  const rows = store.shipments.map((s) =>
    [
      s.airwaybillOrBlNumber,
      s.suiteId,
      s.recipientName,
      s.freightMethod,
      s.destinationRegion,
      s.chargeableWeightLbs.toFixed(2),
      (s.declaredTotalCents / 100).toFixed(2),
      s.currentMilestone,
      s.etaDate,
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}
