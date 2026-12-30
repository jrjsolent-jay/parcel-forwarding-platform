import type {
  BuyForMeStatus,
  ClaimStatus,
  ConsolidationStatus,
  ManifestStatus,
  ParcelRequestStatus,
  ParcelStatus,
  ShipmentMilestoneTitle,
} from "./types";

export const PARCEL_TRANSITIONS: Record<ParcelStatus, readonly ParcelStatus[]> = {
  STORED: ["IN_CONSOLIDATION", "HOLD", "RETURNED", "DISPOSED"],
  HOLD: ["STORED", "IN_CONSOLIDATION", "RETURNED", "DISPOSED"],
  IN_CONSOLIDATION: ["SHIPPED", "STORED"],
  SHIPPED: [],
  RETURNED: [],
  DISPOSED: [],
};

export const CONSOLIDATION_TRANSITIONS: Record<
  ConsolidationStatus,
  readonly ConsolidationStatus[]
> = {
  REQUESTED: ["PACKING", "READY_FOR_DISPATCH", "CANCELLED"],
  PACKING: ["READY_FOR_DISPATCH", "CANCELLED"],
  READY_FOR_DISPATCH: ["PAID", "CANCELLED"],
  PAID: ["SHIPPED"],
  SHIPPED: [],
  CANCELLED: [],
};

export const BUY_FOR_ME_TRANSITIONS: Record<
  BuyForMeStatus,
  readonly BuyForMeStatus[]
> = {
  SUBMITTED: ["QUOTED", "CANCELLED"],
  QUOTED: ["APPROVED", "QUOTED", "CANCELLED"],
  APPROVED: ["PURCHASED", "CANCELLED"],
  PURCHASED: ["ARRIVED_AT_WAREHOUSE"],
  ARRIVED_AT_WAREHOUSE: [],
  CANCELLED: [],
};

export const PARCEL_REQUEST_TRANSITIONS: Record<
  ParcelRequestStatus,
  readonly ParcelRequestStatus[]
> = {
  PENDING: ["IN_PROGRESS", "COMPLETED", "REJECTED"],
  IN_PROGRESS: ["COMPLETED", "REJECTED"],
  COMPLETED: [],
  REJECTED: [],
};

export const CLAIM_TRANSITIONS: Record<ClaimStatus, readonly ClaimStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "APPROVED_REFUND", "DENIED"],
  UNDER_REVIEW: ["APPROVED_REFUND", "DENIED"],
  APPROVED_REFUND: ["PAID"],
  DENIED: [],
  PAID: [],
};

export const MANIFEST_TRANSITIONS: Record<
  ManifestStatus,
  readonly ManifestStatus[]
> = {
  DRAFT: ["DEPARTED_US_HUB"],
  DEPARTED_US_HUB: ["ARRIVED_MNL_PORT"],
  ARRIVED_MNL_PORT: ["BOC_CLEARED"],
  BOC_CLEARED: ["HANDED_TO_COURIER"],
  HANDED_TO_COURIER: ["CLOSED"],
  CLOSED: [],
};

export const SHIPMENT_MILESTONE_ORDER: readonly ShipmentMilestoneTitle[] = [
  "US Warehouse Received",
  "Consolidated & Repacked",
  "Departed US Hub",
  "PH Customs Clearance",
  "Out for Delivery",
  "Delivered",
];

export function canTransitionParcel(from: ParcelStatus, to: ParcelStatus): boolean {
  return PARCEL_TRANSITIONS[from].includes(to);
}

export function canTransitionConsolidation(
  from: ConsolidationStatus,
  to: ConsolidationStatus,
): boolean {
  return CONSOLIDATION_TRANSITIONS[from].includes(to);
}

export function canTransitionBuyForMe(
  from: BuyForMeStatus,
  to: BuyForMeStatus,
): boolean {
  return BUY_FOR_ME_TRANSITIONS[from].includes(to);
}

export function canTransitionParcelRequest(
  from: ParcelRequestStatus,
  to: ParcelRequestStatus,
): boolean {
  return PARCEL_REQUEST_TRANSITIONS[from].includes(to);
}

export function canTransitionClaim(from: ClaimStatus, to: ClaimStatus): boolean {
  return CLAIM_TRANSITIONS[from].includes(to);
}

export function canTransitionManifest(
  from: ManifestStatus,
  to: ManifestStatus,
): boolean {
  return MANIFEST_TRANSITIONS[from].includes(to);
}

export function assertParcelTransition(from: ParcelStatus, to: ParcelStatus): void {
  if (!canTransitionParcel(from, to)) {
    throw new Error(`Invalid parcel transition from ${from} to ${to}`);
  }
}

export function assertConsolidationTransition(
  from: ConsolidationStatus,
  to: ConsolidationStatus,
): void {
  if (!canTransitionConsolidation(from, to)) {
    throw new Error(`Invalid consolidation transition from ${from} to ${to}`);
  }
}

export function assertBuyForMeTransition(
  from: BuyForMeStatus,
  to: BuyForMeStatus,
): void {
  if (!canTransitionBuyForMe(from, to)) {
    throw new Error(`Invalid Buy-For-Me transition from ${from} to ${to}`);
  }
}

export function assertParcelRequestTransition(
  from: ParcelRequestStatus,
  to: ParcelRequestStatus,
): void {
  if (!canTransitionParcelRequest(from, to)) {
    throw new Error(`Invalid parcel request transition from ${from} to ${to}`);
  }
}

export function assertClaimTransition(from: ClaimStatus, to: ClaimStatus): void {
  if (!canTransitionClaim(from, to)) {
    throw new Error(`Invalid claim transition from ${from} to ${to}`);
  }
}

export function assertManifestTransition(
  from: ManifestStatus,
  to: ManifestStatus,
): void {
  if (!canTransitionManifest(from, to)) {
    throw new Error(`Invalid manifest transition from ${from} to ${to}`);
  }
}
