"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Box,
  Calculator,
  ClipboardList,
  LayoutDashboard,
  Layers,
  MapPin,
  PackagePlus,
  Plane,
  ScanBarcode,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCircle,
  BookOpen,
} from "lucide-react";
import { DEFAULT_BRAND_CONFIG, type BrandConfig } from "@/config/brand";
import type { UserRole } from "@/lib/domain/types";
import { DemoRoleBanner } from "./demo-role-banner";
import { NotificationBellLink } from "./notification-bell";

interface PortalShellProps {
  children: React.ReactNode;
  currentRole: UserRole;
  suiteId: string;
  userName: string;
  isDemo: boolean;
  brand?: BrandConfig;
}

const CUSTOMER_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/storage", label: "My Storage", icon: Box },
  { href: "/dashboard/consolidate", label: "Consolidate", icon: Layers },
  { href: "/dashboard/pre-alert", label: "Pre-Alert", icon: PackagePlus },
  { href: "/dashboard/buy-for-me", label: "Buy For Me", icon: ShoppingBag },
  { href: "/dashboard/shipments", label: "Shipments", icon: Truck },
  { href: "/dashboard/addresses", label: "PH Addresses", icon: BookOpen },
  { href: "/dashboard/claims", label: "Claims", icon: AlertTriangle },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
];

const OPS_NAV = [
  { href: "/warehouse/intake", label: "Intake Scanner", icon: ScanBarcode },
  {
    href: "/warehouse/consolidations",
    label: "Packing Queue",
    icon: ClipboardList,
  },
  { href: "/admin", label: "Admin Console", icon: ShieldCheck },
  { href: "/admin/manifests", label: "Manifests", icon: Plane },
  { href: "/admin/buy-for-me", label: "BFM Queue", icon: ShoppingBag },
  { href: "/admin/settings", label: "Brand Settings", icon: Settings },
];

export function PortalShell({
  children,
  currentRole,
  suiteId,
  userName,
  isDemo,
  brand = DEFAULT_BRAND_CONFIG,
}: PortalShellProps) {
  const pathname = usePathname();

  const bottomNav =
    currentRole === "warehouse_staff"
      ? [
          { href: "/warehouse/intake", label: "Scan", icon: ScanBarcode },
          { href: "/warehouse/consolidations", label: "Pack", icon: ClipboardList },
          { href: "/admin/manifests", label: "Manifests", icon: Plane },
          { href: "/account", label: "Account", icon: UserCircle },
        ]
      : [
          { href: "/dashboard", label: "Home", icon: LayoutDashboard },
          { href: "/dashboard/storage", label: "Storage", icon: Box },
          { href: "/dashboard/consolidate", label: "Ship", icon: Layers },
          { href: "/dashboard/shipments", label: "Track", icon: Truck },
          { href: "/account", label: "Account", icon: UserCircle },
        ];

  return (
    <div className="min-h-screen bg-[#f7f6f2] pb-20 lg:pb-0">
      <div className="print:hidden">
        <DemoRoleBanner
          currentRole={currentRole}
          suiteId={suiteId}
          isDemo={isDemo}
        />
      </div>

      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-[#e4e1d9] bg-white print:hidden lg:flex lg:min-h-[calc(100vh-37px)] lg:flex-col lg:justify-between">
          <div className="p-5">
            <Link href="/" className="mb-6 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f223d] text-white">
                <MapPin className="h-5 w-5 text-[#d95d24]" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight text-[#0f223d]">
                  {brand.brandName}
                </div>
                <div className="text-[11px] font-medium text-[#5b6472]">
                  {brand.tagline}
                </div>
              </div>
            </Link>

            <div className="mb-2 px-2.5 text-[10px] font-bold tracking-widest text-[#7c8594] uppercase">
              Customer Portal
            </div>
            <nav className="space-y-0.5">
              {CUSTOMER_NAV.filter((i) => i.href !== "/dashboard/notifications").map(
                (item) => {
                  const active =
                    item.href === "/dashboard"
                      ? pathname === "/dashboard"
                      : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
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
                },
              )}
              <NotificationBellLink />
            </nav>

            <div className="mt-5 mb-2 px-2.5 text-[10px] font-bold tracking-widest text-[#7c8594] uppercase">
              Operations &amp; Admin
            </div>
            <nav className="space-y-0.5">
              {OPS_NAV.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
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
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Link
                href="/rates"
                className="flex items-center justify-center gap-1 rounded-lg border border-[#e4e1d9] bg-[#f7f6f2] px-2 py-1.5 text-[11px] font-semibold text-[#0f223d] transition hover:bg-[#eceae3]"
              >
                <Calculator className="h-3 w-3 text-[#d95d24]" />
                Rates
              </Link>
              <Link
                href="/track"
                className="flex items-center justify-center gap-1 rounded-lg border border-[#e4e1d9] bg-[#f7f6f2] px-2 py-1.5 text-[11px] font-semibold text-[#0f223d] transition hover:bg-[#eceae3]"
              >
                <Truck className="h-3 w-3 text-[#0e7490]" />
                Track
              </Link>
            </div>
            <Link
              href="/account"
              className="block rounded-lg bg-[#f7f6f2] p-3 transition hover:bg-[#eceae3]"
            >
              <div className="text-xs font-semibold text-[#0f223d]">
                {userName}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px] text-[#5b6472]">
                <span className="font-mono">{suiteId}</span>
                <span className="rounded bg-[#e4e1d9] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#0f223d] uppercase">
                  {currentRole.replace("_", " ")}
                </span>
              </div>
            </Link>
          </div>
        </aside>

        {/* Mobile Top Navigation */}
        <header className="border-b border-[#e4e1d9] bg-white px-4 py-3 print:hidden lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f223d] text-white">
                <MapPin className="h-4 w-4 text-[#d95d24]" />
              </div>
              <span className="text-sm font-bold text-[#0f223d]">
                {brand.brandName}
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#5b6472]">
                {suiteId}
              </span>
              <NotificationBellLink compact />
            </div>
          </div>
          <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {[...CUSTOMER_NAV, ...OPS_NAV].map((item) => {
              const active =
                item.href === "/dashboard" || item.href === "/admin"
                  ? pathname === item.href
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

      {/* Mobile Bottom Navigation Bar (PWA / Handheld Scanner Friendly) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 flex items-center justify-around border-t border-[#e4e1d9] bg-white/95 px-2 py-2 backdrop-blur print:hidden lg:hidden"
      >
        {bottomNav.map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[10px] font-semibold transition ${
                active ? "text-[#d95d24]" : "text-[#5b6472]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
