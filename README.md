# ManilaPort — US-to-Philippines Parcel Forwarding & Consolidation Platform

A full-stack, white-label US-to-Philippines parcel forwarding and consolidation platform built with **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, **Supabase (Postgres, Auth, Storage, RLS)**, **Stripe (USD)**, **PayMongo (PHP QRPh / GCash / Maya)**, and **Resend (transactional email)**.

Works out of the box with a **zero-config Demo/Mock Fallback Adapter** whenever external API keys are absent — switch seamlessly between **Customer**, **Warehouse Staff**, and **Admin** roles from the top banner or `/login`.

## Key Features (Phase 2 — Complete ShippingCart Parity)

### Stage 1 — White-Label Config, Auth & PH Address Book
- **Centralized White-Label Brand Config** (`src/config/brand.ts` + `/admin/settings` + `brand_settings` DB table): edit brand name, support emails, footer attribution, USD→PHP FX markup, free storage window, BOC De Minimis threshold, and North Carolina warehouse hub fields from one place.
- **Auth & Role-Based Access** (`/login`, `/register`, `/forgot-password`, `/account`): Supabase Auth ready with email/password + magic link/OAuth hooks, automatic unique `SUITE-XXXXX` generation on signup, and Instant Demo Login switcher.
- **Philippine Multi-Address Book** (`/dashboard/addresses`): structured NCR/provincial regions, provinces, cities/municipalities, barangays, 4-digit postal codes, `+63` mobile normalization, and automatic **Metro Manila vs. Provincial** rate classification.

### Stage 2 — Warehouse Barcode Scanner, Photo Upload & Printable 4×6" Thermal Labels
- **Live Camera & USB Wedge Barcode Scanner** (`/warehouse/intake`): detects **UPS (`1Z...`), USPS (`9400...`/S10), FedEx, DHL, and Amazon (`TBA...`)** automatically.
- **Multi-Photo Inspection & Compliance**: upload/capture inspection photos (or use demo presets), box condition status, damaged-on-arrival auto-HOLD, prohibited/hazmat hold workflow routed to **Sea Cargo Only**.
- **Printable 4×6" Thermal Labels & Documents** (`@media print` stylesheets + Code-39 linear barcodes + real scannable QR codes):
  - `/warehouse/labels/parcel/[id]` — 4×6" Internal Warehouse Rack Bin Sticker
  - `/warehouse/labels/consolidation/[id]` — 4×6" Master Consolidation Carton Waybill Label (`AIR EXPRESS` vs `SEA CARGO`)
  - `/documents/invoice/[id]` — Philippine BOC Customs Commercial Invoice & Packing List (HS codes, USD & PHP values, De Minimis flag)
  - `/documents/receipt/[id]` — Official Billing Receipt for every paid shipment

### Stage 3 — PH BOC De Minimis Engine, Promos, Insurance & Dual Payments
- **Philippine BOC PHP 10,000 De Minimis Assessment** (`src/lib/domain/pricing.ts`): flags consolidations exceeding PHP 10,000 FOB value, estimates duty + 12% VAT + brokerage fee, and advises customers during consolidation building.
- **Pricing Engine**: integer-cent math, volumetric vs. actual weight toggles + Sea Cargo CBM pricing, Cargo Protection insurance, overdue storage fee accrual beyond 30 free days, and promo/referral vouchers (`WELCOME5`, `AIR10`, `SEASAVE10`).
- **Dual Payment Checkout** (`/api/checkout`, `/api/webhooks/stripe`, `/api/webhooks/paymongo`):
  - **Stripe USD Checkout** with raw-body webhook signature verification & idempotency.
  - **PayMongo PHP Adapter** (QRPh, GCash, Maya, local PH cards in centavos) with HMAC-SHA256 `Paymongo-Signature` verification, idempotency logging, and an interactive **Simulated QRPh Payment Modal** fallback with real QR rendering when keys are absent.

### Stage 4 — Concierge Workflows, Returns, Claims & Notifications
- **Buy-For-Me Concierge** (`/dashboard/buy-for-me` & `/admin/buy-for-me`): full state machine (`SUBMITTED → QUOTED → APPROVED → PURCHASED → ARRIVED_AT_WAREHOUSE`), NC sales tax/domestic shipping quote adjustment, merchant order recording, and automatic tracking link into `expected_packages`.
- **Special Parcel Requests** (inside `/dashboard/storage`): Extra Inspection Photos, Split/Repack, Return-to-Sender (with return label URL), and Abandon/Dispose.
- **Insurance Claims** (`/dashboard/claims`): customer damage/loss claim filing + Admin refund/deny resolution queue.
- **Notifications & Email Outbox** (`/dashboard/notifications`): live unread Notification Bell, mark-read controls, and Resend-compatible HTML transactional email templates with demo outbox log.

### Stage 5 — Last-Mile Dispatch, Analytics, PWA & Public Tracking
- **Public Pages**: `/track` (privacy-masked 6-stage AWB/BL lookup), `/rates` (Air vs. Sea matrix & calculator), `/prohibited-items` (air-prohibited vs. sea-allowed compliance guide), and `/faq`.
- **Batch Manifest Builder** (`/admin/manifests`): group consolidations into a single MAWB or Ocean Container Master BL, bulk-advance milestones (`Departed US Hub → Arrived Manila Port → BOC Cleared → Handed to PH Last-Mile Courier`: LBC / J&T / NinjaVan / 2GO / In-House Fleet), and export BOC Customs Manifest CSV (`/api/admin/manifest`).
- **Executive Analytics KPIs** (`/admin`): total settled revenue, Air vs. Sea revenue mix bar, rack bin storage utilization, average consolidation weight saved, unpaid invoices, open claims, and BOC De Minimis flag counts.
- **PWA & Mobile-First**: `src/app/manifest.ts`, responsive mobile bottom navigation tailored for customers & handheld warehouse scanners, and SEO metadata.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## Database Migrations

```bash
supabase migration list --local
supabase db push
supabase db advisors
```

Migrations live in `supabase/migrations/`:
- `20261230161731_initial_schema.sql` (Phase 1 core tables & RLS)
- `20261230165812_phase2_complete_platform.sql` (Phase 2 brand settings, promos, requests, claims, notifications, email outbox, PayMongo idempotency log, dispatch manifests — strict RLS on every table)

## Optional Environment Variables

Copy `.env.example` to `.env.local` to enable live integrations. All features fall back gracefully to in-memory demo mode when keys are blank:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- `NEXT_PUBLIC_PAYMONGO_PUBLIC_KEY`, `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`