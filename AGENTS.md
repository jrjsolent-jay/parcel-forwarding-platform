# AGENTS.md

Guidelines and conventions for agents and contributors working in `parcel-forwarding-platform`.

## Project Overview & Current State

- **Stack**: Next.js (TypeScript, App Router) + `pnpm` + Supabase (Database, Auth, Storage, RLS, CLI) + Stripe.
- **Current state**: Pre-scaffold repository (only `README.md`, `AGENTS.md`, and `.agents/environment.json` exist on `main`). Do not assume `src/`, `package.json`, `supabase/`, or test configs already exist until created.
- **Package manager**: Use `pnpm` exclusively for JavaScript/TypeScript dependencies and scripts. Always commit `pnpm-lock.yaml`; do not introduce `package-lock.json` or `yarn.lock`.

## Standard Commands

Once the Next.js app is scaffolded, maintain and use these `package.json` scripts:

```bash
pnpm install --frozen-lockfile   # Install dependencies in CI / fresh VMs
pnpm dev                         # Start Next.js dev server (auto-started by .agents/environment.json)
pnpm build                       # Production build
pnpm typecheck                   # TypeScript check (e.g., tsc --noEmit)
pnpm lint                        # ESLint check
pnpm test                        # Unit / integration tests (Vitest preferred; Jest acceptable)
pnpm test:e2e                    # Playwright end-to-end tests
```

Supabase CLI commands (discover flags with `supabase <cmd> --help` rather than guessing):

```bash
supabase --help
supabase migration new <name>               # Create a new imperative migration file
supabase db push                            # Apply migrations to target database
supabase db advisors                        # Run security & performance advisors
supabase gen types typescript --local       # Regenerate DB types (or --project-id <ref>)
```

## Architecture & Directory Conventions

Target layout when scaffolding:

- `src/app/`: Next.js App Router routes, layouts, Route Handlers (`route.ts`), and Server Actions. Default to **Server Components**; add `'use client'` only on leaf interactive components.
- `src/lib/supabase/`: Browser, server, and middleware/proxy clients using `@supabase/ssr` and generated TypeScript database types.
- `src/lib/stripe/`: Server-only Stripe SDK client, pricing/fee helpers, and webhook event handlers.
- `src/lib/validation/`: Zod schemas for API inputs, forms, weights/dimensions, addresses, and state transitions.
- `supabase/migrations/`: SQL migrations managed via the Supabase CLI (or `supabase/schemas/` if the project adopts declarative schemas).
- `tests/` (or co-located `*.test.ts(x)`): Unit/integration tests and Playwright E2E specs under `e2e/` or `tests/e2e/`.

## Supabase Conventions & Security

- **SSR & Auth**:
  - Use `@supabase/ssr` and `@supabase/supabase-js` with pinned versions (never deprecated `@supabase/auth-helpers-*`).
  - Always verify authentication on the server using `getClaims()` or `getUser()`. Never trust client-supplied user IDs, cookies, or `user_metadata` for authorization decisions (`raw_user_meta_data` is user-editable). Store authorization roles/claims in `app_metadata` or server-managed database tables.
  - Never expose `SUPABASE_SERVICE_ROLE_KEY` or secret keys in client components, shared browser modules, or `NEXT_PUBLIC_*` environment variables.
- **Database & RLS**:
  - Enable Row Level Security (RLS) on **every** table in any exposed schema (including `public`). If a table is not auto-exposed to the Data API, explicitly `GRANT` access only to intended roles and keep RLS enabled.
  - Use explicit `TO authenticated` / `TO anon` clauses on policies; never use deprecated `auth.role()`.
  - Never rely on `TO authenticated` alone (BOLA/IDOR). Always combine it with an ownership or membership predicate in `USING` (for example, `(select auth.uid()) = user_id`).
  - Give `UPDATE` policies both a `USING` and a `WITH CHECK` clause (and ensure a matching `SELECT` policy exists, or updates silently match 0 rows).
  - Create views with `WITH (security_invoker = true)` on Postgres 15+ so they respect RLS.
  - Prefer `SECURITY INVOKER` functions. Avoid `SECURITY DEFINER` in `public` (Postgres grants `EXECUTE` to `PUBLIC` by default); if truly required, place it in a non-exposed schema with explicit `auth.uid()` checks and run advisors afterward.
- **Storage**:
  - Storage upsert requires `INSERT`, `SELECT`, and `UPDATE` policies; isolate customer uploads (e.g., customs invoices, parcel photos, receipts) by user/tenant path prefix.
- **Migrations & Debugging**:
  - In imperative migration projects, always create migration files via `supabase migration new <name>` — never invent timestamped filenames manually. In declarative schema projects, edit `supabase/schemas/` and generate migrations from it.
  - Run `supabase db advisors` (or Supabase MCP `get_advisors`) after schema, RLS, view, function, or storage policy changes.

## Stripe & Payment Conventions

- **Server-side only**: Keep all Stripe SDK calls on the server using `STRIPE_SECRET_KEY`. Only `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` may be exposed to the browser.
- **Authoritative pricing**: Always recompute shipping rates, consolidation fees, duties/taxes, wallet debits, and discounts server-side before creating Checkout Sessions or PaymentIntents. Never trust client-submitted prices, totals, or payment statuses.
- **Monetary precision**: Store and compute amounts as integers in the smallest currency unit (e.g., cents) paired with explicit ISO 4217 currency codes. Never use floating-point numbers for money.
- **Webhook integrity & idempotency**:
  - Verify webhook signatures using the **raw request body** (`await req.text()`) and `STRIPE_WEBHOOK_SECRET` via `stripe.webhooks.constructEvent(...)`.
  - Make webhook handling and payment fulfillment idempotent (persist processed Stripe event IDs and enforce unique constraints on invoice/payment references so retries never double-charge or double-credit).
  - Handle payment state transitions inside database transactions or atomic updates, and log all balance/payment mutations for auditability.
- **Environments**: Use Stripe test mode keys (`sk_test_...` / `pk_test_...`) and Stripe CLI forwarding for local development. Never commit real keys or webhook secrets.

## Parcel Forwarding Domain Guardrails

- **Tenant isolation**: Enforce strict customer isolation across suites/addresses, incoming parcels, consolidation requests, customs declarations, invoices, and uploaded documents (both in RLS and server-side checks).
- **Explicit state machines**: Model parcel and shipment statuses with explicit, validated server-side state transitions (reject invalid jumps or client-forced statuses).
- **Units & validation**: Keep weight and dimension units explicit (e.g., `weight_grams`, `length_mm`/`width_mm`/`height_mm`, or paired unit fields) and validate all inputs with Zod at API/Server Action boundaries.
- **Audit trail**: Record timestamps and actor IDs for customs, billing, refund, and shipment status mutations.

## Environment Variables & Secrets

Never commit `.env`, `.env.local`, credentials, tokens, or secrets. Maintain an `.env.example` containing variable names only when scaffolding:

- **Public (browser-safe, `NEXT_PUBLIC_*`)**:
  - `NEXT_PUBLIC_APP_URL`
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` only if required for compatibility)
  - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- **Server-only (never expose to client bundles)**:
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `STRIPE_SECRET_KEY`
  - `STRIPE_WEBHOOK_SECRET`
  - `SUPABASE_ACCESS_TOKEN` (scoped PAT for CLI/CI only, when needed)

## Testing, Linting & Quality Gates

Before finalizing a task (once the corresponding scripts exist in `package.json`):

1. Run `pnpm typecheck`
2. Run `pnpm lint`
3. Run `pnpm test` (Vitest/Jest unit & integration tests)
4. Run `pnpm build` (when changing routes, server/client boundaries, or config)
5. Run targeted `pnpm test:e2e` Playwright specs when modifying key user flows (auth, parcel intake, consolidation, checkout/billing).
6. Run `supabase db advisors` (or MCP `get_advisors`) after any SQL migration or RLS policy change.

Keep unit tests deterministic (mock Stripe network calls rather than hitting live APIs). Write tests covering negative/authorization paths (cross-tenant access, unauthenticated requests, invalid webhook signatures, duplicate webhook delivery).

## Environment Setup & Git Workflow

- `.agents/environment.json` bootstraps `pnpm`, pinned Supabase CLI (`supabase@3.8.0`), `pnpm install --frozen-lockfile` (once `pnpm-lock.yaml` exists), Playwright Chromium (once Playwright config exists), and the background Next.js dev server terminal (once `package.json` defines a `dev` script).
- When modifying dependencies, CLI versions, or dev-server scripts, keep `.agents/environment.json` idempotent and non-interactive, and re-verify the `install` command runs cleanly twice in a row.
- Never hardcode secrets in `AGENTS.md`, `.agents/environment.json`, or setup scripts.
- Keep commits and diffs focused on the requested task; do not modify unrelated files.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
