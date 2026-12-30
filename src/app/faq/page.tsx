import Link from "next/link";
import { getBrandSettings } from "@/lib/data/store";
import { PublicHeader } from "@/components/public-header";

export default function FaqPage() {
  const brand = getBrandSettings();
  const faqs = [
    {
      q: "How does my personal US warehouse suite work?",
      a: `When you register, you receive a unique SUITE-XXXXX code paired with our ${brand.warehouse.city}, ${brand.warehouse.state} consolidation hub address. Include your Suite ID on Address Line 2 at checkout on any US store (Amazon, Nike, Apple, Sephora, Costco, Target).`,
    },
    {
      q: "How long is free warehouse storage?",
      a: `Every received parcel enjoys ${brand.freeStorageDays} days of free storage with overhead inspection photos. After ${brand.freeStorageDays} days, overdue storage accrues at $${(brand.overdueStorageFeePerDayCents / 100).toFixed(2)}/day per parcel until consolidated or disposed.`,
    },
    {
      q: "What is the Philippine BOC PHP 10,000 De Minimis rule?",
      a: `Under Philippine Bureau of Customs CAO 02-2016, shipments whose total declared FOB value is PHP ${brand.bocDeMinimisPhp.toLocaleString("en-PH")} or below are exempt from customs duties and 12% VAT. Our Consolidation Builder automatically warns you if a batch exceeds PHP ${brand.bocDeMinimisPhp.toLocaleString("en-PH")} so you can split boxes and stay tax-exempt.`,
    },
    {
      q: "Can I pay in Philippine Pesos via GCash, Maya, or QRPh?",
      a: "Yes! Every consolidation supports dual checkout: pay in USD via Stripe (international cards) OR pay in PHP via PayMongo supporting QRPh, GCash, Maya, and local Philippine cards.",
    },
    {
      q: "What if a US merchant declines my Philippine credit card?",
      a: "Use our Buy-For-Me Concierge! Submit the product URL and our US purchasing desk sends a binding quote including NC sales tax and an 8% concierge fee. Once paid, we order the item and automatically link the tracking number to your suite.",
    },
    {
      q: "How are damaged or lost shipments handled?",
      a: "Optional Cargo Protection Insurance covers declared value at a small percentage fee. File a claim with photos under Dashboard → Claims and our admin team reviews intake baselines and last-mile courier POD.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f6f2]">
      <PublicHeader brand={brand} />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0f223d]">
          Frequently Asked Questions
        </h1>
        <div className="space-y-4">
          {faqs.map((faq) => (
            <div key={faq.q} className="card-surface p-6">
              <h2 className="text-base font-bold text-[#0f223d]">{faq.q}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5b6472]">{faq.a}</p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl bg-[#0f223d] p-6 text-white">
          <div className="text-base font-bold">Ready to ship from the US?</div>
          <p className="mt-1 text-xs text-slate-300">
            Questions? Contact {brand.supportEmail} or {brand.supportPhonePh}.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/register"
              className="rounded-lg bg-[#d95d24] px-4 py-2 text-xs font-bold text-white"
            >
              Get Free US Suite
            </Link>
            <Link
              href="/rates"
              className="rounded-lg border border-white/25 px-4 py-2 text-xs font-bold text-white"
            >
              Compare Rates
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
