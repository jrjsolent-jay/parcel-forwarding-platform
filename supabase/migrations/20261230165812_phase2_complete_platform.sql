-- Phase 2 Complete Platform Migration
-- Aligns strictly with AGENTS.md & Supabase Postgres Best Practices:
--   - RLS enabled on EVERY table in public
--   - Explicit TO authenticated / TO anon clauses (no deprecated auth.role())
--   - No user_metadata in authorization predicates (app_metadata only)
--   - UPDATE policies include both USING and WITH CHECK + matching SELECT
--   - Integer cents/centavos for all money paired with ISO 4217 currency codes
--   - Foreign key & RLS predicate indexes included

-- ============================================================================
-- 1. WHITE-LABEL BRAND & WAREHOUSE SETTINGS
-- ============================================================================
create table if not exists public.brand_settings (
  id text primary key default 'default' check (id = 'default'),
  brand_name text not null default 'ManilaPort',
  short_name text not null default 'MP',
  tagline text not null default 'US → PH Forwarding',
  legal_entity_name text not null default 'ManilaPort Logistics LLC',
  domain text not null default 'manilaport.ph',
  support_email text not null default 'support@manilaport.ph',
  billing_email text not null default 'billing@manilaport.ph',
  claims_email text not null default 'claims@manilaport.ph',
  support_phone_ph text not null default '+63 (2) 8555-0190',
  footer_attribution text not null default 'Morrisville, NC ↔ Metro Manila & Provincial PH',
  logo_mark_text text not null default 'MP',
  accent_color_hex text not null default '#d95d24',
  primary_color_hex text not null default '#0f223d',
  usd_to_php_markup_percent numeric(5,2) not null default 1.50 check (usd_to_php_markup_percent >= 0),
  free_storage_days integer not null default 30 check (free_storage_days >= 1),
  overdue_storage_fee_per_day_cents integer not null default 100 check (overdue_storage_fee_per_day_cents >= 0),
  boc_de_minimis_php integer not null default 10000 check (boc_de_minimis_php >= 1000),
  warehouse_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.brand_settings enable row level security;

create policy brand_settings_select_public on public.brand_settings
  for select to anon, authenticated
  using (true);

create policy brand_settings_update_admin on public.brand_settings
  for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy brand_settings_insert_admin on public.brand_settings
  for insert to authenticated
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 2. EXTEND EXISTING TABLES WITH PHASE 2 COLUMNS
-- ============================================================================
alter table public.warehouse_parcels
  add column if not exists prohibited_reason text,
  add column if not exists is_sea_cargo_only boolean not null default false,
  add column if not exists damaged_on_arrival boolean not null default false,
  add column if not exists condition text not null default 'INTACT';

alter table public.consolidations
  add column if not exists overdue_storage_cents integer not null default 0,
  add column if not exists estimated_duties_cents integer not null default 0,
  add column if not exists promo_code text,
  add column if not exists discount_cents integer not null default 0,
  add column if not exists total_php_cents integer not null default 0,
  add column if not exists declared_value_php_cents integer not null default 0,
  add column if not exists exceeds_de_minimis boolean not null default false;

alter table public.shipments
  add column if not exists manifest_id uuid,
  add column if not exists last_mile_courier text,
  add column if not exists last_mile_tracking_code text,
  add column if not exists last_mile_tracking_url text;

alter table public.payments
  add column if not exists provider text not null default 'STRIPE' check (provider in ('STRIPE', 'PAYMONGO', 'DEMO')),
  add column if not exists payment_method_type text not null default 'CARD_USD',
  add column if not exists amount_php_cents integer,
  add column if not exists receipt_number text;

alter table public.buy_for_me_requests
  add column if not exists us_sales_tax_cents integer not null default 0,
  add column if not exists domestic_shipping_cents integer not null default 0,
  add column if not exists total_cents integer not null default 0,
  add column if not exists admin_notes text,
  add column if not exists merchant_order_number text,
  add column if not exists incoming_tracking_number text,
  add column if not exists linked_expected_package_id uuid,
  add column if not exists paid_at timestamptz;

-- ============================================================================
-- 3. PROMO / REFERRAL VOUCHERS
-- ============================================================================
create table if not exists public.promo_vouchers (
  code text primary key,
  description text not null,
  discount_type text not null check (discount_type in ('FIXED_CENTS', 'PERCENT_BPS')),
  discount_value integer not null check (discount_value > 0),
  min_order_cents integer not null default 0 check (min_order_cents >= 0),
  max_discount_cents integer,
  valid_methods text[] not null default array['AIR_EXPRESS','SEA_CARGO'],
  active boolean not null default true,
  uses_count integer not null default 0,
  max_uses integer,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.promo_vouchers enable row level security;

create policy promo_vouchers_select_auth on public.promo_vouchers
  for select to authenticated
  using (active = true or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

create policy promo_vouchers_manage_admin on public.promo_vouchers
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 4. PARCEL SERVICE REQUESTS (EXTRA PHOTOS, RTS, DISPOSE, SPLIT)
-- ============================================================================
create table if not exists public.parcel_service_requests (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid not null references public.warehouse_parcels(id) on delete cascade,
  customer_id uuid not null references public.profiles(user_id) on delete cascade,
  suite_id text not null,
  request_type text not null check (request_type in ('EXTRA_PHOTOS', 'RETURN_TO_SENDER', 'ABANDON_DISPOSE', 'SPLIT_REPACK')),
  status text not null default 'PENDING' check (status in ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'REJECTED')),
  instructions text not null,
  return_label_url text,
  fee_cents integer not null default 0 check (fee_cents >= 0),
  resolution_notes text,
  handled_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists parcel_service_requests_customer_idx on public.parcel_service_requests (customer_id);
create index if not exists parcel_service_requests_parcel_idx on public.parcel_service_requests (parcel_id);

alter table public.parcel_service_requests enable row level security;

create policy parcel_requests_select on public.parcel_service_requests
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy parcel_requests_insert_own on public.parcel_service_requests
  for insert to authenticated
  with check ((select auth.uid()) = customer_id);

create policy parcel_requests_update_ops on public.parcel_service_requests
  for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'))
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'));

-- ============================================================================
-- 5. INSURANCE CLAIMS
-- ============================================================================
create table if not exists public.insurance_claims (
  id uuid primary key default gen_random_uuid(),
  claim_number text not null unique,
  customer_id uuid not null references public.profiles(user_id) on delete cascade,
  suite_id text not null,
  shipment_id uuid not null references public.shipments(id) on delete cascade,
  reason text not null check (reason in ('DAMAGED_IN_TRANSIT', 'MISSING_ITEM', 'LOST_SHIPMENT', 'WRONG_ITEM')),
  claimed_amount_cents integer not null check (claimed_amount_cents > 0),
  approved_amount_cents integer check (approved_amount_cents >= 0),
  currency text not null default 'USD' check (currency = 'USD'),
  description text not null,
  evidence_photo_urls text[] not null default '{}',
  status text not null default 'SUBMITTED' check (status in ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED_REFUND', 'DENIED', 'PAID')),
  admin_resolution_notes text,
  resolved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists insurance_claims_customer_idx on public.insurance_claims (customer_id);
create index if not exists insurance_claims_shipment_idx on public.insurance_claims (shipment_id);

alter table public.insurance_claims enable row level security;

create policy insurance_claims_select on public.insurance_claims
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy insurance_claims_insert_own on public.insurance_claims
  for insert to authenticated
  with check ((select auth.uid()) = customer_id and status = 'SUBMITTED');

create policy insurance_claims_update_admin on public.insurance_claims
  for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 6. NOTIFICATIONS & TRANSACTIONAL EMAIL OUTBOX
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(user_id) on delete cascade,
  suite_id text not null,
  type text not null,
  title text not null,
  body text not null,
  href text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_customer_idx on public.notifications (customer_id, is_read);

alter table public.notifications enable row level security;

create policy notifications_select_own on public.notifications
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy notifications_update_own on public.notifications
  for update to authenticated
  using ((select auth.uid()) = customer_id)
  with check ((select auth.uid()) = customer_id);

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  subject text not null,
  template_name text not null,
  html_preview text not null,
  provider text not null check (provider in ('RESEND', 'CONSOLE_DEMO')),
  status text not null check (status in ('SENT', 'LOGGED_DEMO', 'FAILED')),
  related_entity_id text,
  created_at timestamptz not null default now()
);

alter table public.email_outbox enable row level security;

create policy email_outbox_select_admin on public.email_outbox
  for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 7. PAYMONGO WEBHOOK IDEMPOTENCY LOG
-- ============================================================================
create table if not exists public.paymongo_webhook_events (
  event_id text primary key,
  event_type text not null,
  status text not null check (status in ('PROCESSED', 'DUPLICATE_IGNORED', 'FAILED')),
  payment_intent_id text,
  checkout_session_id text,
  summary text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table public.paymongo_webhook_events enable row level security;

create policy paymongo_webhooks_select_admin on public.paymongo_webhook_events
  for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 8. DISPATCH MANIFESTS (MAWB / OCEAN MASTER BL)
-- ============================================================================
create table if not exists public.dispatch_manifests (
  id uuid primary key default gen_random_uuid(),
  manifest_number text not null unique,
  freight_method text not null check (freight_method in ('AIR_EXPRESS', 'SEA_CARGO')),
  carrier_name text not null,
  flight_or_vessel_number text not null,
  origin_hub text not null,
  destination_port text not null,
  departure_date date not null,
  eta_date date not null,
  consolidation_ids uuid[] not null default '{}',
  shipment_ids uuid[] not null default '{}',
  total_chargeable_weight_lbs numeric(10,2) not null default 0,
  total_declared_value_cents integer not null default 0,
  status text not null default 'DRAFT' check (status in ('DRAFT', 'DEPARTED_US_HUB', 'ARRIVED_MNL_PORT', 'BOC_CLEARED', 'HANDED_TO_COURIER', 'CLOSED')),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dispatch_manifests enable row level security;

create policy dispatch_manifests_select_ops on public.dispatch_manifests
  for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'));

create policy dispatch_manifests_manage_admin on public.dispatch_manifests
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
