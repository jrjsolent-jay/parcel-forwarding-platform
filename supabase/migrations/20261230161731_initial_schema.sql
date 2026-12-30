-- ManilaPort Phase 1 MVP Schema & Row Level Security
-- Conforms to AGENTS.md & Supabase Postgres Best Practices:
--   - RLS enabled on every table in public
--   - Explicit TO authenticated / TO anon policies (no auth.role())
--   - No user_metadata in authorization predicates (app_metadata only)
--   - UPDATE policies include both USING and WITH CHECK + matching SELECT
--   - Integer cents for money paired with ISO 4217 currency code
--   - Explicit units (lbs, inches) with generated volumetric/chargeable weights
--   - Foreign key & RLS predicate indexes included

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text,
  suite_id text not null unique check (suite_id ~ '^SUITE-[0-9]{5,}$'),
  role text not null default 'customer' check (role in ('customer', 'warehouse_staff', 'admin')),
  saved_ph_addresses jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_suite_id_idx on public.profiles (suite_id);
create index profiles_role_idx on public.profiles (role);

alter table public.profiles enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and role = 'customer'
  );

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and role = (select p.role from public.profiles p where p.user_id = (select auth.uid()))
    and suite_id = (select p.suite_id from public.profiles p where p.user_id = (select auth.uid()))
  );

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 2. FREIGHT RATE CONFIGS (Admin-managed integer-cent rate cards)
-- ============================================================================
create table public.freight_rate_configs (
  id text primary key default 'default',
  php_per_usd numeric(10,4) not null default 58.2500 check (php_per_usd > 0),
  air_metro_manila_per_lb_cents integer not null check (air_metro_manila_per_lb_cents > 0),
  air_provincial_per_lb_cents integer not null check (air_provincial_per_lb_cents > 0),
  air_min_charge_lbs numeric(8,2) not null default 1.00 check (air_min_charge_lbs > 0),
  air_base_handling_cents integer not null default 850 check (air_base_handling_cents >= 0),
  air_transit_days_mm text not null default '7–10 business days',
  air_transit_days_prov text not null default '10–14 business days',
  sea_metro_manila_per_lb_cents integer not null check (sea_metro_manila_per_lb_cents > 0),
  sea_provincial_per_lb_cents integer not null check (sea_provincial_per_lb_cents > 0),
  sea_min_charge_lbs numeric(8,2) not null default 10.00 check (sea_min_charge_lbs > 0),
  sea_base_handling_cents integer not null default 1450 check (sea_base_handling_cents >= 0),
  sea_transit_days_mm text not null default '45–55 calendar days',
  sea_transit_days_prov text not null default '50–65 calendar days',
  repack_fee_cents integer not null default 350 check (repack_fee_cents >= 0),
  shoebox_removal_fee_cents integer not null default 150 check (shoebox_removal_fee_cents >= 0),
  insurance_rate_bps integer not null default 200 check (insurance_rate_bps >= 0 and insurance_rate_bps <= 2000),
  currency text not null default 'USD' check (currency = 'USD'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index freight_rate_configs_updated_by_idx on public.freight_rate_configs (updated_by);

alter table public.freight_rate_configs enable row level security;

create policy freight_rate_configs_select_public on public.freight_rate_configs
  for select to anon, authenticated
  using (true);

create policy freight_rate_configs_admin_write on public.freight_rate_configs
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

insert into public.freight_rate_configs (
  id,
  php_per_usd,
  air_metro_manila_per_lb_cents,
  air_provincial_per_lb_cents,
  sea_metro_manila_per_lb_cents,
  sea_provincial_per_lb_cents
) values (
  'default',
  58.2500,
  799,
  949,
  249,
  329
) on conflict (id) do nothing;

-- ============================================================================
-- 3. EXPECTED PACKAGES (Customer Pre-Alerts)
-- ============================================================================
create table public.expected_packages (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  suite_id text not null references public.profiles(suite_id) on delete restrict,
  tracking_number text not null,
  carrier text not null,
  merchant_name text not null,
  declared_items text not null,
  declared_value_cents integer not null check (declared_value_cents >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  notes text,
  status text not null default 'AWAITING_ARRIVAL' check (status in ('AWAITING_ARRIVAL', 'RECEIVED', 'CANCELLED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index expected_packages_customer_id_idx on public.expected_packages (customer_id);
create index expected_packages_suite_id_idx on public.expected_packages (suite_id);
create index expected_packages_tracking_idx on public.expected_packages (tracking_number);

alter table public.expected_packages enable row level security;

create policy expected_packages_select on public.expected_packages
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy expected_packages_insert_own on public.expected_packages
  for insert to authenticated
  with check ((select auth.uid()) = customer_id);

create policy expected_packages_update on public.expected_packages
  for update to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  )
  with check (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

-- ============================================================================
-- 4. WAREHOUSE PARCELS (Physical Inventory)
-- ============================================================================
create table public.warehouse_parcels (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete restrict,
  suite_id text not null references public.profiles(suite_id) on delete restrict,
  tracking_number text not null unique,
  carrier text not null,
  merchant_name text not null,
  description text not null,
  declared_value_cents integer not null default 0 check (declared_value_cents >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  actual_weight_lbs numeric(8,2) not null check (actual_weight_lbs > 0),
  length_in numeric(8,2) not null check (length_in > 0),
  width_in numeric(8,2) not null check (width_in > 0),
  height_in numeric(8,2) not null check (height_in > 0),
  volumetric_weight_lbs numeric(8,2) generated always as (round((length_in * width_in * height_in) / 166.0, 2)) stored,
  chargeable_weight_lbs numeric(8,2) generated always as (greatest(actual_weight_lbs, round((length_in * width_in * height_in) / 166.0, 2))) stored,
  intake_photo_urls text[] not null default '{}'::text[],
  arrived_at timestamptz not null default now(),
  free_storage_expires_at timestamptz not null default (now() + interval '30 days'),
  rack_bin_code text not null,
  is_prohibited boolean not null default false,
  is_fragile boolean not null default false,
  status text not null default 'STORED' check (status in ('STORED', 'IN_CONSOLIDATION', 'SHIPPED', 'HOLD')),
  intake_notes text,
  received_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index warehouse_parcels_customer_id_idx on public.warehouse_parcels (customer_id);
create index warehouse_parcels_suite_id_idx on public.warehouse_parcels (suite_id);
create index warehouse_parcels_status_idx on public.warehouse_parcels (status);
create index warehouse_parcels_received_by_idx on public.warehouse_parcels (received_by);

alter table public.warehouse_parcels enable row level security;

create policy warehouse_parcels_select on public.warehouse_parcels
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy warehouse_parcels_staff_insert on public.warehouse_parcels
  for insert to authenticated
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'));

create policy warehouse_parcels_staff_update on public.warehouse_parcels
  for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'))
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'));

-- ============================================================================
-- 5. CONSOLIDATIONS (Repack & Freight Booking)
-- ============================================================================
create table public.consolidations (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  customer_id uuid not null references auth.users(id) on delete restrict,
  suite_id text not null references public.profiles(suite_id) on delete restrict,
  parcel_ids uuid[] not null check (array_length(parcel_ids, 1) >= 1),
  remove_shoeboxes_option boolean not null default false,
  repack_option boolean not null default true,
  insurance_option boolean not null default true,
  customs_items jsonb not null default '[]'::jsonb,
  delivery_address jsonb not null default '{}'::jsonb,
  original_chargeable_weight_lbs numeric(8,2) not null check (original_chargeable_weight_lbs >= 0),
  master_length_in numeric(8,2) check (master_length_in is null or master_length_in > 0),
  master_width_in numeric(8,2) check (master_width_in is null or master_width_in > 0),
  master_height_in numeric(8,2) check (master_height_in is null or master_height_in > 0),
  master_actual_weight_lbs numeric(8,2) check (master_actual_weight_lbs is null or master_actual_weight_lbs > 0),
  master_chargeable_weight_lbs numeric(8,2) not null check (master_chargeable_weight_lbs >= 0),
  saved_weight_lbs numeric(8,2) not null default 0 check (saved_weight_lbs >= 0),
  freight_method text not null check (freight_method in ('AIR_EXPRESS', 'SEA_CARGO')),
  destination_region text not null check (destination_region in ('METRO_MANILA', 'PROVINCIAL')),
  base_freight_cents integer not null check (base_freight_cents >= 0),
  handling_cents integer not null check (handling_cents >= 0),
  insurance_cents integer not null default 0 check (insurance_cents >= 0),
  total_cents integer not null check (total_cents >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  status text not null default 'REQUESTED' check (status in ('REQUESTED', 'PACKING', 'READY_FOR_DISPATCH', 'PAID', 'SHIPPED', 'CANCELLED')),
  packed_by uuid references auth.users(id) on delete set null,
  packed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index consolidations_customer_id_idx on public.consolidations (customer_id);
create index consolidations_suite_id_idx on public.consolidations (suite_id);
create index consolidations_status_idx on public.consolidations (status);
create index consolidations_packed_by_idx on public.consolidations (packed_by);

alter table public.consolidations enable row level security;

create policy consolidations_select on public.consolidations
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy consolidations_insert_own on public.consolidations
  for insert to authenticated
  with check (
    (select auth.uid()) = customer_id
    and status = 'REQUESTED'
  );

create policy consolidations_update_staff on public.consolidations
  for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'))
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'));

-- ============================================================================
-- 6. SHIPMENTS (Airwaybill / Bill of Lading & Milestones)
-- ============================================================================
create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  consolidation_id uuid not null unique references public.consolidations(id) on delete restrict,
  customer_id uuid not null references auth.users(id) on delete restrict,
  suite_id text not null references public.profiles(suite_id) on delete restrict,
  airwaybill_or_bl_number text not null unique,
  freight_method text not null check (freight_method in ('AIR_EXPRESS', 'SEA_CARGO')),
  destination_region text not null check (destination_region in ('METRO_MANILA', 'PROVINCIAL')),
  recipient_name text not null,
  delivery_summary text not null,
  chargeable_weight_lbs numeric(8,2) not null check (chargeable_weight_lbs > 0),
  customs_declaration_items jsonb not null default '[]'::jsonb,
  declared_total_cents integer not null default 0 check (declared_total_cents >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  current_milestone text not null default 'US Warehouse Received',
  milestone_events jsonb not null default '[]'::jsonb,
  eta_date date,
  dispatched_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index shipments_customer_id_idx on public.shipments (customer_id);
create index shipments_consolidation_id_idx on public.shipments (consolidation_id);
create index shipments_suite_id_idx on public.shipments (suite_id);

alter table public.shipments enable row level security;

create policy shipments_select on public.shipments
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy shipments_staff_write on public.shipments
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'))
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin'));

-- ============================================================================
-- 7. PAYMENTS & STRIPE WEBHOOK IDEMPOTENCY
-- ============================================================================
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  consolidation_id uuid not null references public.consolidations(id) on delete restrict,
  customer_id uuid not null references auth.users(id) on delete restrict,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text unique,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  status text not null default 'PENDING' check (status in ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED')),
  mode text not null default 'LIVE' check (mode in ('LIVE', 'TEST', 'DEMO')),
  description text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index payments_consolidation_id_idx on public.payments (consolidation_id);
create index payments_customer_id_idx on public.payments (customer_id);
create index payments_status_idx on public.payments (status);

alter table public.payments enable row level security;

create policy payments_select on public.payments
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );

create policy payments_admin_write on public.payments
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- Server-only Stripe webhook event log for strict idempotency
create table public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  status text not null check (status in ('PROCESSED', 'DUPLICATE_IGNORED', 'FAILED')),
  payment_intent_id text,
  checkout_session_id text,
  summary text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table public.stripe_webhook_events enable row level security;

create policy stripe_webhook_events_admin_select on public.stripe_webhook_events
  for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 8. BUY-FOR-ME CONCIERGE REQUESTS
-- ============================================================================
create table public.buy_for_me_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  suite_id text not null references public.profiles(suite_id) on delete restrict,
  product_url text not null,
  item_title text not null,
  options_notes text,
  quantity integer not null default 1 check (quantity >= 1 and quantity <= 50),
  unit_price_cents integer not null default 0 check (unit_price_cents >= 0),
  service_fee_cents integer not null default 0 check (service_fee_cents >= 0),
  currency text not null default 'USD' check (char_length(currency) = 3),
  status text not null default 'QUOTED' check (status in ('QUOTED', 'APPROVED', 'PURCHASED', 'ARRIVED_AT_WAREHOUSE', 'CANCELLED')),
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index buy_for_me_requests_customer_id_idx on public.buy_for_me_requests (customer_id);
create index buy_for_me_requests_suite_id_idx on public.buy_for_me_requests (suite_id);
create index buy_for_me_requests_reviewed_by_idx on public.buy_for_me_requests (reviewed_by);

alter table public.buy_for_me_requests enable row level security;

create policy buy_for_me_select on public.buy_for_me_requests
  for select to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy buy_for_me_insert_own on public.buy_for_me_requests
  for insert to authenticated
  with check (
    (select auth.uid()) = customer_id
    and status = 'QUOTED'
  );

create policy buy_for_me_update on public.buy_for_me_requests
  for update to authenticated
  using (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  )
  with check (
    (select auth.uid()) = customer_id
    or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

-- ============================================================================
-- 9. AUDIT LOG & UPDATED_AT TRIGGER
-- ============================================================================
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_role text not null default 'system',
  entity_type text not null,
  entity_id text not null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

alter table public.audit_logs enable row level security;

create policy audit_logs_admin_select on public.audit_logs
  for select to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- ============================================================================
-- 10. EXPLICIT API GRANTS (Least privilege alongside RLS)
-- ============================================================================
grant usage on schema public to anon, authenticated;
grant select on public.freight_rate_configs to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.expected_packages to authenticated;
grant select, insert, update on public.warehouse_parcels to authenticated;
grant select, insert, update on public.consolidations to authenticated;
grant select, insert, update on public.shipments to authenticated;
grant select on public.payments to authenticated;
grant select on public.stripe_webhook_events to authenticated;
grant select, insert, update on public.buy_for_me_requests to authenticated;
grant select on public.audit_logs to authenticated;

-- ============================================================================
-- 11. STORAGE BUCKET & TENANT-ISOLATED POLICIES (parcel-photos)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('parcel-photos', 'parcel-photos', false)
on conflict (id) do nothing;

create policy parcel_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'parcel-photos'
    and (
      (storage.foldername(name))[1] = (select p.suite_id from public.profiles p where p.user_id = (select auth.uid()))
      or (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
    )
  );

create policy parcel_photos_insert_staff on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'parcel-photos'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );

create policy parcel_photos_update_staff on storage.objects
  for update to authenticated
  using (
    bucket_id = 'parcel-photos'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  )
  with check (
    bucket_id = 'parcel-photos'
    and (select auth.jwt() -> 'app_metadata' ->> 'role') in ('warehouse_staff', 'admin')
  );
