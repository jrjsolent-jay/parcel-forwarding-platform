"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Box,
  Calculator,
  ClipboardList,
  LayoutDashboard,
  Layers,
  MapPin,
  PackagePlus,
  ScanBarcode,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import type { UserRole } from "@/lib/domain/types";
import { DemoRoleBanner } from "./demo-role-banner";

interface PortalShellProps {
  children: React.ReactNode;
  currentRole: UserRole;
  suiteId: string;
  userName: string;
  isDemo: boolean;
}

const CUSTOMER_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/storage", label: "My Storage", icon: Box },
  { href: "/dashboard/consolidate", label: "Consolidate", icon: Layers },
  { href: "/dashboard/pre-alert", label: "Pre-Alert", icon: PackagePlus },
  { href: "/dashboard/buy-for-me", label: "Buy For Me", icon: ShoppingBag },
  { href: "/dashboard/shipments", label: "Shipments", icon: Truck },
];

const OPS_NAV = [
  { href: "/warehouse/intake", label: "Intake Scanner", icon: ScanBarcode },
  {
    href: "/warehouse/consolidations",
    label: "Packing Queue",
    icon: ClipboardList,
  },
  { href: "/admin", label: "Admin Console", icon: ShieldCheck },
];

export function PortalShell({
  children,
  currentRole,
  suiteId,
  userName,
  isDemo,
}: PortalShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <DemoRoleBanner
        currentRole={currentRole}
        suiteId={suiteId}
        isDemo={isDemo}
      />

      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-[#e4e1d9] bg-white lg:flex lg:min-h-[calc(100vh-37px)] lg:flex-col lg:justify-between">
          <div className="p-5">
            <Link href="/" className="mb-7 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f223d] text-white">
                <MapPin className="h-5 w-5 text-[#d95d24]" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight text-[#0f223d]">
                  ManilaPort
                </div>
                <div className="text-[11px] font-medium text-[#5b6472]">
                  US → PH Forwarding
                </div>
              </div>
            </Link>

            <div className="mb-2 px-2.5 text-[10px] font-bold tracking-widest text-[#7c8594] uppercase">
              Customer Portal
            </div>
            <nav className="space-y-1">
              {CUSTOMER_NAV.map((item) => {
                const active =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[#0f223d] text-white"
                        : "text-[#3d4654] hover:bg-[#f2f0ea] hover:text-[#0f223d]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? "text-[#f29164]" : "text-[#7c8594]"}`}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 mb-2 px-2.5 text-[10px] font-bold tracking-widest text-[#7c8594] uppercase">
              Operations &amp; Admin
            </div>
            <nav className="space-y-1">
              {OPS_NAV.map((item) => {
                const active = pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[#d95d24] text-white"
                        : "text-[#3d4654] hover:bg-[#f2f0ea] hover:text-[#0f223d]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? "text-white" : "text-[#7c8594]"}`}
                    />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-[#e4e1d9] p-4">
            <Link
              href="/#calculator"
              className="mb-3 flex items-center justify-center gap-1.5 rounded-lg border border-[#e4e1d9] bg-[#f7f6f2] px-3 py-2 text-xs font-semibold text-[#0f223d] transition hover:bg-[#eceae3]"
            >
              <Calculator className="h-3.5 w-3.5 text-[#d95d24]" />
              Rate Calculator
            </Link>
            <div className="rounded-lg bg-[#f7f6f2] p-3">
              <div className="text-xs font-semibold text-[#0f223d]">
                {userName}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#5b6472]">
                <span className="font-mono">{suiteId}</span>
                <span className="rounded bg-[#e4e1d9] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0f223d] uppercase">
                  {currentRole.replace("_", " ")}
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile Top Navigation */}
        <header className="border-b border-[#e4e1d9] bg-white px-4 py-3 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f223d] text-white">
                <MapPin className="h-4 w-4 text-[#d95d24]" />
              </div>
              <span className="text-sm font-bold text-[#0f223d]">
                ManilaPort
              </span>
            </Link>
            <span className="font-mono text-xs font-semibold text-[#5b6472]">
              {suiteId}
            </span>
          </div>
          <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {[...CUSTOMER_NAV, ...OPS_NAV].map((item) => {
              const active =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? "bg-[#0f223d] text-white"
                      : "bg-[#f2f0ea] text-[#3d4654]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </header>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
