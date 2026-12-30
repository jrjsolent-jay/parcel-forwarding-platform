import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Box,
  Layers,
  PackagePlus,
  Truck,
} from "lucide-react";
import {
  getActiveSessionContext,
  listConsolidations,
  listParcelsForCustomer,
  listShipments,
} from "@/lib/data/store";
import { daysUntilExpiration, formatMoney } from "@/lib/domain/pricing";
import { UsAddressCard } from "@/components/us-address-card";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const session = await getActiveSessionContext();
  const parcels = listParcelsForCustomer(session.userId);
  const consolidations = listConsolidations(session.userId);
  const shipments = listShipments(session.userId);

  const storedParcels = parcels.filter((p) => p.status === "STORED");
  const expiringAlerts = storedParcels.filter(
    (p) => daysUntilExpiration(p.freeStorageExpiresAt) <= 7,
  );
  const activeConsolidations = consolidations.filter(
    (c) =>
      c.status === "REQUESTED" ||
      c.status === "PACKING" ||
      c.status === "READY_FOR_DISPATCH",
  );
  const inTransitShipments = shipments.filter(
    (s) => s.currentMilestone !== "Delivered",
  );

  const kpis = [
    {
      label: "Stored Parcels",
      value: String(storedParcels.length),
      hint: `${parcels.filter((p) => p.status === "HOLD").length} on compliance hold`,
      icon: Box,
      href: "/dashboard/storage",
      tone: "text-[#0f223d]",
    },
    {
      label: "Expiring Storage Alerts",
      value: String(expiringAlerts.length),
      hint: "7 days or less remaining",
      icon: AlertTriangle,
      href: "/dashboard/storage",
      tone: expiringAlerts.length > 0 ? "text-amber-700" : "text-emerald-700",
    },
    {
      label: "Active Consolidations",
      value: String(activeConsolidations.length),
      hint: "Queued or ready to pay",
      icon: Layers,
      href: "/dashboard/consolidate",
      tone: "text-[#0e7490]",
    },
    {
      label: "In-Transit Shipments",
      value: String(inTransitShipments.length),
      hint: `${shipments.length} total shipments`,
      icon: Truck,
      href: "/dashboard/shipments",
      tone: "text-[#d95d24]",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
            Welcome back, {session.profile.fullName.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            Manage parcels stored in Morrisville, NC, request repacking, and
            track doorstep shipments across the Philippines.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/pre-alert"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#d6d2c8] bg-white px-4 py-2 text-xs font-semibold text-[#0f223d] transition hover:bg-[#f0eee8]"
          >
            <PackagePlus className="h-3.5 w-3.5 text-[#d95d24]" />
            Pre-Alert Package
          </Link>
          <Link
            href="/dashboard/consolidate"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#d95d24] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#be4d1a]"
          >
            Consolidate &amp; Ship
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* US Warehouse Address */}
      <UsAddressCard
        customerName={session.profile.fullName}
        suiteId={session.suiteId}
      />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="card-surface group p-5 transition hover:border-[#0f223d]/30"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#5b6472]">
                  {kpi.label}
                </span>
                <Icon className="h-4 w-4 text-[#7c8594] transition group-hover:text-[#d95d24]" />
              </div>
              <div className={`font-numeric mt-3 text-3xl font-bold ${kpi.tone}`}>
                {kpi.value}
              </div>
              <div className="mt-1 text-xs text-[#7c8594]">{kpi.hint}</div>
            </Link>
          );
        })}
      </div>

      {/* Recent Parcels & Active Shipments */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card-surface p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0f223d]">
              Stored in Your Suite
            </h2>
            <Link
              href="/dashboard/storage"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#d95d24] hover:underline"
            >
              View all ({parcels.length})
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-4 divide-y divide-[#eeece6]">
            {parcels.slice(0, 4).map((parcel) => {
              const daysLeft = daysUntilExpiration(parcel.freeStorageExpiresAt);
              return (
                <div
                  key={parcel.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-[#0f223d]">
                      {parcel.merchantName} — {parcel.description}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#5b6472]">
                      <span className="font-mono">{parcel.trackingNumber}</span>
                      <span>·</span>
                      <span className="font-mono">{parcel.rackBinCode}</span>
                      <span>·</span>
                      <span className="font-numeric font-semibold text-[#0f223d]">
                        {parcel.chargeableWeightLbs.toFixed(2)} lbs chargeable
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {parcel.status === "STORED" && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          daysLeft <= 7
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {daysLeft}d free
                      </span>
                    )}
                    <StatusBadge status={parcel.status} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0f223d]">
              Latest Shipments
            </h2>
            <Link
              href="/dashboard/shipments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#d95d24] hover:underline"
            >
              Track all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {shipments.slice(0, 3).map((shp) => (
              <Link
                key={shp.id}
                href="/dashboard/shipments"
                className="block rounded-xl border border-[#e4e1d9] bg-[#faf9f6] p-3.5 transition hover:border-[#0f223d]/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0f223d]">
                    {shp.airwaybillOrBlNumber}
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5b6472] border border-[#e4e1d9]">
                    {shp.freightMethod === "AIR_EXPRESS" ? "AIR" : "SEA"}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-[#3d4654]">
                  {shp.currentMilestone}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-[#7c8594]">
                  <span>{shp.deliverySummary}</span>
                  <span className="font-numeric">
                    {formatMoney(shp.declaredTotalCents)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
