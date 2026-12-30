import Link from "next/link";
import {
  AlertTriangle,
  Box,
  DollarSign,
  Plane,
  Scale,
  Settings,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import {
  getActiveSessionContext,
  getAdminAnalyticsKpis,
  getDemoStore,
  getRateConfig,
  listBuyForMeRequests,
  listPayments,
} from "@/lib/data/store";
import { formatMoney } from "@/lib/domain/pricing";
import { AdminConsole } from "@/components/admin-console";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getActiveSessionContext();
  const rateConfig = getRateConfig();
  const payments = listPayments();
  const buyForMeRequests = listBuyForMeRequests();
  const webhookEvents = getDemoStore().webhookEvents;
  const kpis = getAdminAnalyticsKpis();

  const totalRev = Math.max(1, kpis.totalRevenueUsdCents);
  const airPct = Math.round((kpis.airRevenueUsdCents / totalRev) * 100);
  const seaPct = Math.max(0, 100 - airPct);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0f223d]">
            Executive Analytics &amp; Admin Console
          </h1>
          <p className="mt-1 text-sm text-[#5b6472]">
            Live revenue breakdown, storage utilization, weight savings, rate configuration, and Stripe/PayMongo webhook idempotency audits.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/manifests"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
          >
            <Plane className="h-3.5 w-3.5 text-[#d95d24]" />
            Manifests
          </Link>
          <Link
            href="/admin/buy-for-me"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-white px-3 py-1.5 text-xs font-semibold text-[#0f223d] hover:bg-[#f7f6f2]"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#0e7490]" />
            BFM Queue
          </Link>
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f223d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1d3659]"
          >
            <Settings className="h-3.5 w-3.5" />
            Brand Settings
          </Link>
        </div>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-bold text-[#7c8594] uppercase">
            <span>Total Settled Revenue</span>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#0f223d]">
            {formatMoney(kpis.totalRevenueUsdCents, "USD")}
          </div>
          <div className="mt-1 text-[11px] text-[#5b6472]">
            Air {airPct}% ({formatMoney(kpis.airRevenueUsdCents)}) · Sea {seaPct}% (
            {formatMoney(kpis.seaRevenueUsdCents)})
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-bold text-[#7c8594] uppercase">
            <span>Storage Utilization</span>
            <Box className="h-4 w-4 text-[#0e7490]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#0f223d]">
            {kpis.activeStoredCount} / {kpis.capacityBins}
          </div>
          <div className="mt-1 text-[11px] text-[#5b6472]">
            {kpis.storageUtilizationPct}% rack bins occupied ·{" "}
            {kpis.totalParcelsLogged} total intake
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-bold text-[#7c8594] uppercase">
            <span>Avg Weight Saved</span>
            <Scale className="h-4 w-4 text-[#d95d24]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#0f223d]">
            {kpis.avgWeightSavedLbs.toFixed(2)} lb
          </div>
          <div className="mt-1 text-[11px] text-[#5b6472]">
            Per consolidated &amp; repacked master carton
          </div>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-xs font-bold text-[#7c8594] uppercase">
            <span>Unpaid Invoices &amp; Alerts</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold text-[#0f223d]">
            {formatMoney(kpis.unpaidInvoicesUsdCents, "USD")}
          </div>
          <div className="mt-1 text-[11px] text-[#5b6472]">
            {kpis.unpaidInvoicesCount} unpaid · {kpis.openClaimsCount} open claims ·{" "}
            {kpis.deMinimisFlaggedCount} BOC &gt;₱10k
          </div>
        </div>
      </div>

      {/* Air vs Sea Revenue Share Bar */}
      <div className="card-surface p-5">
        <div className="flex items-center justify-between text-xs font-bold text-[#0f223d]">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-[#d95d24]" />
            Air Express vs. Sea Cargo Revenue Mix
          </span>
          <span className="font-mono text-[#5b6472]">
            Pending Special Requests: {kpis.pendingRequestsCount}
          </span>
        </div>
        <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-[#e4e1d9]">
          <div
            style={{ width: `${airPct}%` }}
            className="bg-[#d95d24] transition-all"
            title={`Air Express ${airPct}%`}
          />
          <div
            style={{ width: `${seaPct}%` }}
            className="bg-[#0e7490] transition-all"
            title={`Sea Cargo ${seaPct}%`}
          />
        </div>
        <div className="mt-2 flex gap-6 text-[11px] font-semibold">
          <span className="flex items-center gap-1.5 text-[#0f223d]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d95d24]" />
            Air Express ({airPct}%)
          </span>
          <span className="flex items-center gap-1.5 text-[#0f223d]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0e7490]" />
            Sea Cargo ({seaPct}%)
          </span>
        </div>
      </div>

      <AdminConsole
        initialRates={rateConfig}
        payments={payments}
        webhookEvents={webhookEvents}
        buyForMeRequests={buyForMeRequests}
        currentRole={session.role}
        isDemo={session.isDemo}
      />
    </div>
  );
}
