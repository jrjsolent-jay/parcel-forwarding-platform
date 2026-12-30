# parcel-forwarding-platform (ManilaPort)

Cross-border US-to-Philippines parcel forwarding and package consolidation platform built with **Next.js (App Router, TypeScript, Tailwind CSS)**, **pnpm**, **Supabase (Postgres, Auth, Storage, RLS)**, and **Stripe**.

## Features (Phase 1 MVP)

- **Public Site & Rate Calculator (`/`)**: US-to-PH 4-step workflow overview plus an interactive **Air Express vs. Sea Cargo** calculator (`(L × W × H) / 166` volumetric divisor, Metro Manila vs. Provincial pricing, real-time USD/PHP estimate, transit days).
- **Customer Virtual Mailbox Portal (`/dashboard`)**:
  - Assigned Morrisville, NC warehouse address with unique `SUITE-XXXXX` and one-click copy buttons.
  - KPI overview + Demo Role Switcher banner (`Customer` / `Warehouse Staff` / `Admin`) when running in fallback Demo Mode.
  - **My Storage (`/dashboard/storage`)**: Intake photo inspection lightbox modal, actual vs. volumetric chargeable weight badges, rack bin locations, prohibited/fragile flags, and 30-day free storage countdown.
  - **Consolidation & Checkout Builder (`/dashboard/consolidate`)**: Multi-parcel selection, repack & shoebox removal options, live side-by-side Air vs. Sea pricing, customs declaration editor, and Stripe Checkout route (with instant simulated demo checkout fallback).
  - **Pre-Alert (`/dashboard/pre-alert`)**, **Buy-For-Me Concierge (`/dashboard/buy-for-me`)**, and **Shipment Tracking Timeline (`/dashboard/shipments`)**.
- **Warehouse Operations Portal**:
  - **Intake Workbench (`/warehouse/intake`)**: Suite lookup, tracking scan, live volumetric/chargeable weight readout, photo URL presets, rack bin assignment, and fragile/prohibited flagging.
  - **Consolidation Packing Queue (`/warehouse/consolidations`)**: Exact rack pick-lists, master carton dimension entry, automatic weight-savings calculation, and *Mark Ready for Dispatch* workflow.
- **Admin Console (`/admin`)**:
  - Integer-cent Air Express & Sea Cargo rate table editor.
  - Batch shipment manifest CSV export (`/api/admin/manifest`).
  - Buy-For-Me concierge quote review queue.
  - Stripe payment ledger and webhook idempotency log.
- **Supabase Database Schema (`supabase/migrations/`)**:
  - Imperative migration with RLS enabled on every table (`profiles`, `freight_rate_configs`, `expected_packages`, `warehouse_parcels`, `consolidations`, `shipments`, `payments`, `stripe_webhook_events`, `buy_for_me_requests`, `audit_logs`) plus tenant-isolated `parcel-photos` Storage policies.

## Local Setup

Works out of the box in **Demo Mode** without any external keys:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

To connect real Supabase & Stripe, copy `.env.example` to `.env.local` and supply your project credentials (never commit `.env.local`).

## Quality Gates

```bash
pnpm typecheck   # tsc --noEmit
pnpm lint        # ESLint
pnpm test        # Vitest unit tests (pricing, savings, Stripe webhook signatures/idempotency, state machines)
pnpm build       # Production Next.js build
pnpm test:e2e    # Playwright E2E smoke suite
```