"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Maximize2,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { daysUntilExpiration, formatMoney } from "@/lib/domain/pricing";
import type { WarehouseParcel } from "@/lib/domain/types";
import { StatusBadge } from "./status-badge";

interface StorageGalleryProps {
  parcels: WarehouseParcel[];
}

export function StorageGallery({ parcels }: StorageGalleryProps) {
  const [filter, setFilter] = useState<string>("ALL");
  const [lightboxParcel, setLightboxParcel] = useState<WarehouseParcel | null>(
    null,
  );

  const filtered =
    filter === "ALL" ? parcels : parcels.filter((p) => p.status === filter);

  const tabs = [
    { key: "ALL", label: `All (${parcels.length})` },
    {
      key: "STORED",
      label: `Stored (${parcels.filter((p) => p.status === "STORED").length})`,
    },
    {
      key: "IN_CONSOLIDATION",
      label: `Consolidating (${parcels.filter((p) => p.status === "IN_CONSOLIDATION").length})`,
    },
    {
      key: "HOLD",
      label: `On Hold (${parcels.filter((p) => p.status === "HOLD").length})`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === tab.key
                  ? "bg-[#0f223d] text-white"
                  : "border border-[#e4e1d9] bg-white text-[#3d4654] hover:bg-[#f0eee8]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Link
          href="/dashboard/consolidate"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#d95d24] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#be4d1a]"
        >
          Build Consolidation
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((parcel) => {
          const daysLeft = daysUntilExpiration(parcel.freeStorageExpiresAt);
          const photo = parcel.intakePhotoUrls[0] ?? "/images/intake-apparel.jpg";
          const isVolumetric =
            parcel.volumetricWeightLbs > parcel.actualWeightLbs;

          return (
            <article
              key={parcel.id}
              className="card-surface flex flex-col overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setLightboxParcel(parcel)}
                className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-[#eeece6] text-left"
              >
                <Image
                  src={photo}
                  alt={`Intake photo for ${parcel.merchantName} parcel ${parcel.trackingNumber}`}
                  fill
                  className="object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#0f223d]/80 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur">
                  <Maximize2 className="h-3 w-3" />
                  Inspect
                </span>
                <span className="font-mono absolute bottom-3 left-3 rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-bold text-[#0f223d] shadow-xs">
                  {parcel.rackBinCode}
                </span>
              </button>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold tracking-wider text-[#d95d24] uppercase">
                      {parcel.merchantName}
                    </span>
                    <StatusBadge status={parcel.status} />
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold leading-snug text-[#0f223d]">
                    {parcel.description}
                  </h3>
                  <div className="mt-1 font-mono text-[11px] text-[#5b6472]">
                    {parcel.carrier} · {parcel.trackingNumber}
                  </div>

                  {/* Flags */}
                  {(parcel.isProhibited || parcel.isFragile) && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {parcel.isProhibited && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                          <ShieldAlert className="h-3 w-3" />
                          Air Restricted / Sea Only
                        </span>
                      )}
                      {parcel.isFragile && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Sparkles className="h-3 w-3" />
                          Fragile
                        </span>
                      )}
                    </div>
                  )}

                  {/* Weight & Dimensions */}
                  <div className="mt-3 rounded-xl border border-[#eeece6] bg-[#faf9f6] p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#5b6472]">Dimensions (in)</span>
                      <span className="font-numeric font-semibold text-[#0f223d]">
                        {parcel.lengthIn} × {parcel.widthIn} × {parcel.heightIn}
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <span className="text-[#5b6472]">Actual vs. Vol.</span>
                      <span className="font-numeric text-[#3d4654]">
                        {parcel.actualWeightLbs.toFixed(2)} vs{" "}
                        {parcel.volumetricWeightLbs.toFixed(2)} lbs
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between border-t border-[#e4e1d9] pt-1.5">
                      <span className="font-semibold text-[#0f223d]">
                        Chargeable Weight
                      </span>
                      <span
                        className={`font-numeric rounded px-1.5 py-0.5 text-[11px] font-bold ${
                          isVolumetric
                            ? "bg-amber-100 text-amber-900"
                            : "bg-emerald-100 text-emerald-900"
                        }`}
                      >
                        {parcel.chargeableWeightLbs.toFixed(2)} lbs (
                        {isVolumetric ? "VOL" : "ACT"})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#eeece6] pt-3 text-xs">
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      daysLeft <= 7 ? "text-amber-700" : "text-[#5b6472]"
                    }`}
                  >
                    {daysLeft <= 7 ? (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    {Math.max(0, daysLeft)}d free left
                  </span>
                  <span className="font-numeric font-semibold text-[#0f223d]">
                    {formatMoney(parcel.declaredValueCents)}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Intake Photo Lightbox Modal */}
      {lightboxParcel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Intake photo inspection"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f223d]/80 p-4 backdrop-blur-xs"
          onClick={() => setLightboxParcel(null)}
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e4e1d9] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-[#0f223d]">
                  {lightboxParcel.merchantName} · {lightboxParcel.rackBinCode}
                </h3>
                <p className="font-mono text-xs text-[#5b6472]">
                  {lightboxParcel.trackingNumber}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setLightboxParcel(null)}
                className="cursor-pointer rounded-lg p-1.5 text-[#5b6472] hover:bg-[#f2f0ea] hover:text-[#0f223d]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative aspect-[4/3] w-full bg-[#111]">
              <Image
                src={
                  lightboxParcel.intakePhotoUrls[0] ??
                  "/images/intake-apparel.jpg"
                }
                alt={lightboxParcel.description}
                fill
                className="object-contain"
              />
            </div>
            <div className="space-y-1 p-5 text-sm">
              <div className="font-semibold text-[#0f223d]">
                {lightboxParcel.description}
              </div>
              {lightboxParcel.intakeNotes && (
                <p className="text-xs text-[#5b6472]">
                  Warehouse note: {lightboxParcel.intakeNotes}
                </p>
              )}
              <div className="font-numeric pt-2 text-xs font-medium text-[#3d4654]">
                Dimensions: {lightboxParcel.lengthIn}&quot; ×{" "}
                {lightboxParcel.widthIn}&quot; × {lightboxParcel.heightIn}&quot; ·
                Actual: {lightboxParcel.actualWeightLbs.toFixed(2)} lbs ·
                Chargeable: {lightboxParcel.chargeableWeightLbs.toFixed(2)} lbs
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
