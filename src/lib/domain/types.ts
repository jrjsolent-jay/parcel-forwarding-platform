import type { BrandConfig } from "@/config/brand";

export type UserRole = "customer" | "warehouse_staff" | "admin";

export type FreightMethod = "AIR_EXPRESS" | "SEA_CARGO";

export type DestinationRegion = "METRO_MANILA" | "PROVINCIAL";

export type ParcelStatus =
  | "STORED"
  | "IN_CONSOLIDATION"
  | "SHIPPED"
  | "HOLD"
  | "RETURNED"
  | "DISPOSED";

export type ParcelCondition =
  | "INTACT"
  | "DAMAGED_ON_ARRIVAL"
  | "WET_OR_CRUSHED"
  | "OPENED_BY_CARRIER"
  | "REPACK_RECOMMENDED";

export type ExpectedPackageStatus = "AWAITING_ARRIVAL" | "RECEIVED" | "CANCELLED";

export type ConsolidationStatus =
  | "REQUESTED"
  | "PACKING"
  | "READY_FOR_DISPATCH"
  | "PAID"
  | "SHIPPED"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";

export type PaymentProvider = "STRIPE" | "PAYMONGO" | "DEMO";

export type PaymentMethodType =
  | "CARD_USD"
  | "QRPH"
  | "GCASH"
  | "MAYA"
  | "CARD_PHP";

export type BuyForMeStatus =
  | "SUBMITTED"
  | "QUOTED"
  | "APPROVED"
  | "PURCHASED"
  | "ARRIVED_AT_WAREHOUSE"
  | "CANCELLED";

export type ParcelRequestType =
  | "EXTRA_PHOTOS"
  | "RETURN_TO_SENDER"
  | "ABANDON_DISPOSE"
  | "SPLIT_REPACK";

export type ParcelRequestStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "REJECTED";

export type ClaimStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED_REFUND"
  | "DENIED"
  | "PAID";

export type ClaimReason =
  | "DAMAGED_IN_TRANSIT"
  | "MISSING_ITEM"
  | "LOST_SHIPMENT"
  | "WRONG_ITEM";

export type LastMileCourier =
  | "LBC"
  | "J&T Express"
  | "NinjaVan"
  | "In-House Fleet"
  | "2GO Express";

export type ManifestStatus =
  | "DRAFT"
  | "DEPARTED_US_HUB"
  | "ARRIVED_MNL_PORT"
  | "BOC_CLEARED"
  | "HANDED_TO_COURIER"
  | "CLOSED";

export interface PhAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  barangay: string;
  city: string;
  province: string;
  regionGroup?: string;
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
  prohibitedReason?: string | null;
  isSeaCargoOnly?: boolean;
  isFragile: boolean;
  damagedOnArrival?: boolean;
  condition?: ParcelCondition;
  status: ParcelStatus;
  intakeNotes: string | null;
  receivedBy: string | null;
}

export interface CustomsLineItem {
  description: string;
  quantity: number;
  declaredValueCents: number;
  hsCodeHint?: string;
  category?: string;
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
  overdueStorageCents: number;
  estimatedDutiesCents: number;
  promoCode: string | null;
  discountCents: number;
  totalCents: number;
  totalPhpCents: number;
  declaredValuePhpCents: number;
  exceedsDeMinimis: boolean;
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
  manifestId?: string | null;
  lastMileCourier?: LastMileCourier | null;
  lastMileTrackingCode?: string | null;
  lastMileTrackingUrl?: string | null;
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
  provider: PaymentProvider;
  paymentMethodType: PaymentMethodType;
  stripeCheckoutSessionId: string;
  stripePaymentIntentId: string;
  amountCents: number;
  amountPhpCents?: number;
  currency: "USD" | "PHP";
  status: PaymentStatus;
  mode: "LIVE" | "TEST" | "DEMO";
  receiptNumber: string;
  description: string;
  paidAt: string | null;
  createdAt: string;
}

export interface StripeWebhookEventLog {
  eventId: string;
  provider?: "STRIPE" | "PAYMONGO";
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
  usSalesTaxCents: number;
  domesticShippingCents: number;
  serviceFeeCents: number;
  totalCents: number;
  currency: "USD";
  status: BuyForMeStatus;
  adminNotes: string | null;
  merchantOrderNumber: string | null;
  incomingTrackingNumber: string | null;
  linkedExpectedPackageId: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ParcelServiceRequest {
  id: string;
  parcelId: string;
  trackingNumber: string;
  customerId: string;
  suiteId: string;
  type: ParcelRequestType;
  status: ParcelRequestStatus;
  instructions: string;
  returnLabelUrl: string | null;
  feeCents: number;
  resolutionNotes: string | null;
  handledBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InsuranceClaim {
  id: string;
  claimNumber: string;
  customerId: string;
  suiteId: string;
  shipmentId: string;
  airwaybillOrBlNumber: string;
  reason: ClaimReason;
  claimedAmountCents: number;
  approvedAmountCents: number | null;
  currency: "USD";
  description: string;
  evidencePhotoUrls: string[];
  status: ClaimStatus;
  adminResolutionNotes: string | null;
  resolvedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  customerId: string;
  suiteId: string;
  type:
    | "PARCEL_ARRIVED"
    | "STORAGE_EXPIRY"
    | "CONSOLIDATION_READY"
    | "PAYMENT_CONFIRMED"
    | "DEPARTED_US"
    | "CUSTOMS_CLEARED"
    | "OUT_FOR_DELIVERY"
    | "DELIVERED"
    | "BUY_FOR_ME"
    | "CLAIM_UPDATE";
  title: string;
  body: string;
  href: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface EmailOutboxEntry {
  id: string;
  toEmail: string;
  subject: string;
  templateName: string;
  htmlPreview: string;
  provider: "RESEND" | "CONSOLE_DEMO";
  status: "SENT" | "LOGGED_DEMO" | "FAILED";
  relatedEntityId: string | null;
  createdAt: string;
}

export interface PromoVoucher {
  code: string;
  description: string;
  discountType: "FIXED_CENTS" | "PERCENT_BPS";
  discountValue: number; // cents if FIXED_CENTS, basis points (e.g. 1000 = 10%) if PERCENT_BPS
  minOrderCents: number;
  maxDiscountCents: number | null;
  validMethods: FreightMethod[] | "ALL";
  active: boolean;
  usesCount: number;
  maxUses: number | null;
  expiresAt: string | null;
}

export interface DispatchManifest {
  id: string;
  manifestNumber: string; // MAWB or Ocean Master BL
  freightMethod: FreightMethod;
  carrierName: string;
  flightOrVesselNumber: string;
  originHub: string;
  destinationPort: string;
  departureDate: string;
  etaDate: string;
  consolidationIds: string[];
  shipmentIds: string[];
  totalChargeableWeightLbs: number;
  totalDeclaredValueCents: number;
  status: ManifestStatus;
  notes: string | null;
  createdBy: string;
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
  airUseVolumetric: boolean;
  airVolumetricDivisor: number;
  seaMetroManilaPerLbCents: number;
  seaProvincialPerLbCents: number;
  seaMinChargeLbs: number;
  seaBaseHandlingCents: number;
  seaTransitDaysMm: string;
  seaTransitDaysProv: string;
  seaUseVolumetric: boolean;
  seaVolumetricDivisor: number;
  seaRatePerCbmCents: number;
  repackFeeCents: number;
  shoeboxRemovalFeeCents: number;
  insuranceRateBps: number;
  overdueStoragePerDayCents: number;
  bocDeMinimisPhp: number;
  bocDutyRateBps: number;
  bocVatRateBps: number;
  bocBrokerageFeeCents: number;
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

export interface PhCustomsAssessment {
  declaredValueUsdCents: number;
  declaredValuePhpCents: number;
  deMinimisThresholdPhpCents: number;
  exceedsDeMinimis: boolean;
  estimatedDutyCents: number;
  estimatedVatCents: number;
  brokerageFeeCents: number;
  totalEstimatedDutiesAndFeesCents: number;
  totalEstimatedDutiesAndFeesPhpCents: number;
  explanation: string;
}

export interface OverdueStorageResult {
  overdueDays: number;
  overdueFeeCents: number;
  parcelsOverdueCount: number;
}

export interface FreightQuoteBreakdown {
  freightMethod: FreightMethod;
  destinationRegion: DestinationRegion;
  actualWeightLbs: number;
  volumetricWeightLbs: number;
  volumeCbm: number;
  rawChargeableWeightLbs: number;
  billedWeightLbs: number;
  ratePerLbCents: number;
  baseFreightCents: number;
  handlingCents: number;
  repackFeeCents: number;
  shoeboxRemovalFeeCents: number;
  insuranceCents: number;
  overdueStorageCents: number;
  promoCode: string | null;
  discountCents: number;
  subtotalBeforeDiscountCents: number;
  totalCents: number;
  totalPhpCents: number;
  effectivePhpPerUsd: number;
  customsAssessment: PhCustomsAssessment;
  currency: "USD";
  transitDays: string;
}

export type BrandSettings = BrandConfig;
