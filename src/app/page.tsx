import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Box,
  CheckCircle2,
  MapPin,
  PackageCheck,
  Plane,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from "lucide-react";
import { getBrandSettings, getRateConfig, isDemoMode } from "@/lib/data/store";
import { formatMoney } from "@/lib/domain/pricing";
import { ShippingCalculator } from "@/components/shipping-calculator";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    number: "01",
    title: "Shop US Stores",
    description:
      "Order from Amazon, Nike, Sephora, Target, or Apple using your personal North Carolina tax-friendly hub address.",
    icon: ShoppingCart,
  },
  {
    number: "02",
    title: "Ship to Your US Suite",
    description:
      "Every parcel arrives at your dedicated SUITE-ID with overhead inspection photos, exact weights, and 30 days free storage.",
    icon: Box,
  },
  {
    number: "03",
    title: "Consolidate & Save",
    description:
      "Combine multiple boxes into one master carton, strip bulky shoeboxes, and slash volumetric weight charges before paying.",
    icon: PackageCheck,
  },
  {
    number: "04",
    title: "Doorstep PH Delivery",
    description:
      "Choose Air Express or Sea Cargo with customs declaration handling and milestone tracking straight to Metro Manila or provincial homes.",
    icon: Truck,
  },
];

export default function LandingPage() {
  const rateConfig = getRateConfig();
  const brand = getBrandSettings();
  const demo = isDemoMode();

  return (
    <div className="min-h-screen bg-[#f7f6f2] text-[#0f223d]">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#e4e1d9] bg-[#f7f6f2]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f223d] text-white">
              <MapPin className="h-5 w-5 text-[#d95d24]" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-[#0f223d]">
                {brand.brandName}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#3d4654] md:flex">
            <Link href="/track" className="transition hover:text-[#0f223d]">
              Track
            </Link>
            <Link href="/rates" className="transition hover:text-[#0f223d]">
              Rates
            </Link>
            <Link
              href="/prohibited-items"
              className="transition hover:text-[#0f223d]"
            >
              Prohibited Items
            </Link>
            <Link href="/faq" className="transition hover:text-[#0f223d]">
              FAQ
            </Link>
            <Link
              href="/warehouse/intake"
              className="transition hover:text-[#0f223d]"
            >
              Warehouse Ops
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden rounded-xl border border-[#e4e1d9] bg-white px-3.5 py-2 text-sm font-semibold text-[#0f223d] transition hover:bg-[#eceae3] sm:inline-flex"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f223d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1d3659]"
            >
              Open Virtual Mailbox
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h1 className="text-4xl font-extrabold tracking-tight text-[#0f223d] sm:text-5xl lg:leading-[1.08]">
              Shop the US freely. Consolidate once. Ship straight to the
              Philippines.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5b6472] sm:text-lg">
              Get a dedicated North Carolina warehouse suite with free 30-day
              storage, real intake photos of every box, smart shoebox removal,
              and transparent Air Express or Sea Cargo pricing in USD and PHP.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#d95d24] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#be4d1a]"
              >
                Access Your US Suite
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#calculator"
                className="inline-flex items-center gap-2 rounded-xl border border-[#d6d2c8] bg-white px-6 py-3 text-sm font-semibold text-[#0f223d] transition hover:bg-[#f0eee8]"
              >
                Estimate Freight Cost
              </a>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#e4e1d9] pt-6">
              <div>
                <div className="font-numeric text-xl font-bold text-[#0f223d]">
                  {formatMoney(rateConfig.airMetroManilaPerLbCents)}
                </div>
                <div className="mt-0.5 text-xs text-[#5b6472]">
                  Air Express / lb (MM)
                </div>
              </div>
              <div>
                <div className="font-numeric text-xl font-bold text-[#0e7490]">
                  {formatMoney(rateConfig.seaMetroManilaPerLbCents)}
                </div>
                <div className="mt-0.5 text-xs text-[#5b6472]">
                  Sea Cargo / lb (MM)
                </div>
              </div>
              <div>
                <div className="font-numeric text-xl font-bold text-[#047857]">
                  30 Days
                </div>
                <div className="mt-0.5 text-xs text-[#5b6472]">
                  Free Hub Storage
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-[#e4e1d9] bg-white shadow-sm">
              <div className="relative aspect-[16/10] w-full">
                <Image
                  src="/images/hero-logistics.jpg"
                  alt="ManilaPort North Carolina consolidation warehouse hub with neatly organized parcels"
                  fill
                  priority
                  className="object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e4e1d9] bg-white px-5 py-3.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-[#0f223d]">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Morrisville, NC Hub · Daily Intake Scans
                </div>
                <div className="flex items-center gap-4 text-[#5b6472]">
                  <span className="inline-flex items-center gap-1">
                    <Plane className="h-3.5 w-3.5 text-[#d95d24]" />
                    7–10d Air
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#0e7490]" />
                    Insured Dispatch
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-[#e4e1d9] bg-white py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0f223d] sm:text-3xl">
              From US checkout to Philippine doorstep in four clear steps
            </h2>
            <p className="mt-2 text-sm text-[#5b6472] sm:text-base">
              Built for transparent weights, real box photos, and predictable
              customs declarations — zero hidden courier surcharges.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="flex flex-col justify-between rounded-2xl border border-[#e4e1d9] bg-[#faf9f6] p-6 transition hover:border-[#0f223d]/30"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-numeric text-xs font-bold text-[#d95d24]">
                        STEP {step.number}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#0f223d] shadow-xs border border-[#e4e1d9]">
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>
                    <h3 className="mt-5 text-base font-bold text-[#0f223d]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5b6472]">
                      {step.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Calculator Section */}
      <section id="calculator" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <ShippingCalculator rateConfig={rateConfig} />
      </section>

      {/* Footer */}
      <footer className="border-t border-[#e4e1d9] bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-[#5b6472] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-[#0f223d]">
            <MapPin className="h-4 w-4 text-[#d95d24]" />
            {brand.brandName} · {brand.footerAttribution}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/dashboard" className="hover:text-[#0f223d]">
              Customer Dashboard
            </Link>
            <Link href="/warehouse/intake" className="hover:text-[#0f223d]">
              Warehouse Intake
            </Link>
            <Link href="/admin" className="hover:text-[#0f223d]">
              Admin Console
            </Link>
            {demo && (
              <span className="rounded bg-[#f2f0ea] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0f223d]">
                DEMO FALLBACK READY
              </span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
