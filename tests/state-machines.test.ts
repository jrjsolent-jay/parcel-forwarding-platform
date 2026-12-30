import { describe, expect, it } from "vitest";
import {
  assertBuyForMeTransition,
  assertClaimTransition,
  assertConsolidationTransition,
  assertManifestTransition,
  assertParcelRequestTransition,
  assertParcelTransition,
} from "@/lib/domain/state-machines";

describe("domain state machines", () => {
  it("allows valid parcel transitions including returns/disposal and blocks invalid jumps", () => {
    expect(() => assertParcelTransition("STORED", "IN_CONSOLIDATION")).not.toThrow();
    expect(() => assertParcelTransition("STORED", "HOLD")).not.toThrow();
    expect(() => assertParcelTransition("HOLD", "STORED")).not.toThrow();
    expect(() => assertParcelTransition("HOLD", "IN_CONSOLIDATION")).not.toThrow();
    expect(() => assertParcelTransition("STORED", "RETURNED")).not.toThrow();
    expect(() => assertParcelTransition("HOLD", "DISPOSED")).not.toThrow();
    expect(() => assertParcelTransition("STORED", "SHIPPED")).toThrow(
      /Invalid parcel transition/,
    );
    expect(() => assertParcelTransition("SHIPPED", "STORED")).toThrow(
      /Invalid parcel transition/,
    );
    expect(() => assertParcelTransition("DISPOSED", "STORED")).toThrow(
      /Invalid parcel transition/,
    );
  });

  it("enforces consolidation lifecycle transitions", () => {
    expect(() =>
      assertConsolidationTransition("REQUESTED", "READY_FOR_DISPATCH"),
    ).not.toThrow();
    expect(() =>
      assertConsolidationTransition("READY_FOR_DISPATCH", "PAID"),
    ).not.toThrow();
    expect(() =>
      assertConsolidationTransition("REQUESTED", "SHIPPED"),
    ).toThrow(/Invalid consolidation transition/);
  });

  it("enforces full Buy-For-Me concierge state machine", () => {
    expect(() => assertBuyForMeTransition("SUBMITTED", "QUOTED")).not.toThrow();
    expect(() => assertBuyForMeTransition("QUOTED", "APPROVED")).not.toThrow();
    expect(() => assertBuyForMeTransition("APPROVED", "PURCHASED")).not.toThrow();
    expect(() =>
      assertBuyForMeTransition("PURCHASED", "ARRIVED_AT_WAREHOUSE"),
    ).not.toThrow();
    expect(() =>
      assertBuyForMeTransition("SUBMITTED", "PURCHASED"),
    ).toThrow(/Invalid Buy-For-Me transition/);
  });

  it("enforces insurance claim and special parcel request transitions", () => {
    expect(() => assertClaimTransition("SUBMITTED", "UNDER_REVIEW")).not.toThrow();
    expect(() =>
      assertClaimTransition("UNDER_REVIEW", "APPROVED_REFUND"),
    ).not.toThrow();
    expect(() => assertClaimTransition("APPROVED_REFUND", "PAID")).not.toThrow();
    expect(() => assertClaimTransition("DENIED", "PAID")).toThrow();

    expect(() =>
      assertParcelRequestTransition("PENDING", "COMPLETED"),
    ).not.toThrow();
    expect(() =>
      assertParcelRequestTransition("COMPLETED", "IN_PROGRESS"),
    ).toThrow();
  });

  it("enforces batch manifest -> last-mile delivery milestone ordering", () => {
    expect(() =>
      assertManifestTransition("DRAFT", "DEPARTED_US_HUB"),
    ).not.toThrow();
    expect(() =>
      assertManifestTransition("DEPARTED_US_HUB", "ARRIVED_MNL_PORT"),
    ).not.toThrow();
    expect(() =>
      assertManifestTransition("ARRIVED_MNL_PORT", "BOC_CLEARED"),
    ).not.toThrow();
    expect(() =>
      assertManifestTransition("BOC_CLEARED", "HANDED_TO_COURIER"),
    ).not.toThrow();
    expect(() =>
      assertManifestTransition("HANDED_TO_COURIER", "CLOSED"),
    ).not.toThrow();
    expect(() =>
      assertManifestTransition("DRAFT", "CLOSED"),
    ).toThrow(/Invalid manifest transition/);
  });
});
