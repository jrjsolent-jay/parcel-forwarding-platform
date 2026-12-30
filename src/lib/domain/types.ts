export type UserRole = "customer" | "warehouse_staff" | "admin";

export type FreightMethod = "AIR_EXPRESS" | "SEA_CARGO";

export type DestinationRegion = "METRO_MANILA" | "PROVINCIAL";

export type ParcelStatus = "STORED" | "IN_CONSOLIDATION" | "SHIPPED" | "HOLD";

export type ExpectedPackageStatus = "AWAITING_ARRIVAL" | "RECEIVED" | "CANCELLED";

export type ConsolidationStatus =
  | "REQUESTED"
  | "PACKING"
  | "READY_FOR_DISPATCH"
  | "PAID"
  | "SHIPPED"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";

export type BuyForMeStatus =
  | "QUOTED"
  | "APPROVED"
  | "PURCHASED"
  | "ARRIVED_AT_WAREHOUSE"
  | "CANCELLED";

export interface PhAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  barangay: string;
  city: string;
  province: string;
  postalCode: string;
  region: DestinationRegion;
  isDefault: boolean;
}

export interface Profile {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  suiteId: string;
  role: UserRole;
  savedPhAddresses: PhAddress[];
  createdAt: string;
}

export interface ExpectedPackage {
  id: string;
  customerId: string;
  suiteId: string;
  trackingNumber: string;
  carrier: string;
  merchantName: string;
  declaredItems: string;
  declaredValueCents: number;
  currency: "USD";
  notes: string | null;
  status: ExpectedPackageStatus;
  createdAt: string;
}

export interface WarehouseParcel {
  id: string;
  customerId: string;
  suiteId: string;
  trackingNumber: string;
  carrier: string;
  merchantName: string;
  description: string;
  declaredValueCents: number;
  currency: "USD";
  actualWeightLbs: number;
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  volumetricWeightLbs: number;
  chargeableWeightLbs: number;
  intakePhotoUrls: string[];
  arrivedAt: string;
  freeStorageExpiresAt: string;
  rackBinCode: string;
  isProhibited: boolean;
  isFragile: boolean;
  status: ParcelStatus;
  intakeNotes: string | null;
  receivedBy: string | null;
}

export interface CustomsLineItem {
  description: string;
  quantity: number;
  declaredValueCents: number;
  hsCodeHint?: string;
}

export interface Consolidation {
  id: string;
  referenceCode: string;
  customerId: string;
  suiteId: string;
  parcelIds: string[];
  removeShoeboxesOption: boolean;
  repackOption: boolean;
  insuranceOption: boolean;
  customsItems: CustomsLineItem[];
  deliveryAddress: PhAddress;
  originalChargeableWeightLbs: number;
  masterLengthIn: number | null;
  masterWidthIn: number | null;
  masterHeightIn: number | null;
  masterActualWeightLbs: number | null;
  masterChargeableWeightLbs: number;
  savedWeightLbs: number;
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  baseFreightCents: number;
  handlingCents: number;
  insuranceCents: number;
  totalCents: number;
  currency: "USD";
  status: ConsolidationStatus;
  packedBy: string | null;
  packedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ShipmentMilestoneTitle =
  | "US Warehouse Received"
  | "Consolidated & Repacked"
  | "Departed US Hub"
  | "PH Customs Clearance"
  | "Out for Delivery"
  | "Delivered";

export interface ShipmentMilestone {
  title: ShipmentMilestoneTitle;
  location: string;
  timestamp: string | null;
  completed: boolean;
  note: string;
}

export interface Shipment {
  id: string;
  consolidationId: string;
  customerId: string;
  suiteId: string;
  airwaybillOrBlNumber: string;
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  recipientName: string;
  deliverySummary: string;
  chargeableWeightLbs: number;
  customsDeclarationItems: CustomsLineItem[];
  declaredTotalCents: number;
  currency: "USD";
  currentMilestone: ShipmentMilestoneTitle;
  milestoneEvents: ShipmentMilestone[];
  etaDate: string;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface Payment {
  id: string;
  consolidationId: string;
  consolidationRef: string;
  customerId: string;
  suiteId: string;
  stripeCheckoutSessionId: string;
  stripePaymentIntentId: string;
  amountCents: number;
  currency: "USD";
  status: PaymentStatus;
  mode: "LIVE" | "TEST" | "DEMO";
  description: string;
  paidAt: string | null;
  createdAt: string;
}

export interface StripeWebhookEventLog {
  eventId: string;
  eventType: string;
  status: "PROCESSED" | "DUPLICATE_IGNORED" | "FAILED";
  paymentIntentId: string | null;
  checkoutSessionId: string | null;
  summary: string;
  receivedAt: string;
  processedAt: string | null;
}

export interface BuyForMeRequest {
  id: string;
  customerId: string;
  suiteId: string;
  productUrl: string;
  itemTitle: string;
  optionsNotes: string;
  quantity: number;
  unitPriceCents: number;
  serviceFeeCents: number;
  currency: "USD";
  status: BuyForMeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FreightRateConfig {
  id: string;
  phpPerUsd: number;
  airMetroManilaPerLbCents: number;
  airProvincialPerLbCents: number;
  airMinChargeLbs: number;
  airBaseHandlingCents: number;
  airTransitDaysMm: string;
  airTransitDaysProv: string;
  seaMetroManilaPerLbCents: number;
  seaProvincialPerLbCents: number;
  seaMinChargeLbs: number;
  seaBaseHandlingCents: number;
  seaTransitDaysMm: string;
  seaTransitDaysProv: string;
  repackFeeCents: number;
  shoeboxRemovalFeeCents: number;
  insuranceRateBps: number;
  currency: "USD";
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorRole: UserRole | "system";
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface FreightQuoteBreakdown {
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  actualWeightLbs: number;
  volumetricWeightLbs: number;
  rawChargeableWeightLbs: number;
  billedWeightLbs: number;
  ratePerLbCents: number;
  baseFreightCents: number;
  handlingCents: number;
  repackFeeCents: number;
  shoeboxRemovalFeeCents: number;
  insuranceCents: number;
  totalCents: number;
  totalPhpCents: number;
  currency: "USD";
  transitDays: string;
}
