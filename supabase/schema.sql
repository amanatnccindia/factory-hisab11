-- VastraLedger PostgreSQL Schema for Supabase
-- Includes RLS policies with Admin Approval Gate (approval_status = 'approved')

create extension if not exists "pgcrypto";

-- Helper: returns true only when signed-in user is approved by an Owner/Admin
create or replace function public.is_approved_member()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and approval_status = 'approved'
  );
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'Tailor (Stitching)',
  approval_status text not null default 'pending' check (approval_status in ('pending','approved','rejected')),
  permissions jsonb not null default '["tasks","products","store"]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists permissions jsonb not null default '["tasks","products","store"]'::jsonb;
alter table public.profiles enable row level security;

-- Helper: checks whether signed-in user is Owner / Admin
create or replace function public.is_owner_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and approval_status = 'approved'
      and role in ('owner','admin','Owner / Admin')
  );
$$;

drop policy if exists "profiles_select_self_or_owner" on public.profiles;
create policy "profiles_select_self_or_owner" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or public.is_owner_admin());

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_owner" on public.profiles;
create policy "profiles_update_owner" on public.profiles
  for update to authenticated
  using (public.is_owner_admin())
  with check (public.is_owner_admin());

create table if not exists public.org_settings (
  id uuid primary key default gen_random_uuid(),
  brand_name text not null default 'VastraLedger',
  company_legal_name text not null default '',
  gstin text not null default '',
  address text not null default '',
  phone text not null default '',
  project_prefix text not null default 'PRJ-2026',
  wastage_alert_threshold_pct numeric(5,2) not null default 3.00,
  default_overhead_rule text not null default 'Revenue Share',
  default_gst_rate numeric(5,2) not null default 5.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.salespersons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  region text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_person text,
  phone text,
  state text not null,
  gstin text,
  address text,
  default_salesperson_id uuid references public.salespersons(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  phone text,
  gstin text,
  upi_or_bank text,
  state text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  name text not null,
  item_group text not null check (item_group in ('fabric','trim','packing')),
  unit text not null,
  spec_or_size text,
  opening_qty numeric(12,3) not null default 0,
  in_qty numeric(12,3) not null default 0,
  issued_qty numeric(12,3) not null default 0,
  returned_usable_qty numeric(12,3) not null default 0,
  scrap_qty numeric(12,3) not null default 0,
  reorder_level numeric(12,3) not null default 0,
  weighted_avg_rate numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.fabric_rolls (
  id uuid primary key default gen_random_uuid(),
  inventory_item_id uuid not null references public.inventory_items(id) on delete cascade,
  lot_no text not null,
  roll_no text not null,
  gsm integer,
  shade text,
  qty numeric(12,3) not null,
  unit text not null,
  status text not null default 'Available',
  received_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  line text not null,
  unit_label text not null default 'set',
  description text,
  default_sale_rate numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.bom_items (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  inventory_item_id uuid not null references public.inventory_items(id),
  item_group text not null check (item_group in ('fabric','trim','packing')),
  qty_per_piece numeric(12,4) not null,
  unit text not null,
  wastage_allowance_pct numeric(5,2) not null default 2.0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.product_default_fees (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  operation text not null,
  rate_per_piece numeric(12,2) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  order_date date not null,
  order_time text not null default '09:00',
  delivery_date date,
  client_id uuid not null references public.clients(id),
  salesperson_id uuid references public.salespersons(id),
  status text not null default 'Confirmed',
  gst_mode text not null default 'CGST+SGST',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.project_products (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  product_id uuid not null references public.products(id),
  color_variant text,
  sizes_json jsonb not null default '{}'::jsonb,
  total_units integer not null default 0,
  sale_rate numeric(12,2) not null default 0,
  rate_includes_gst boolean not null default false,
  gst_rate_pct numeric(5,2) not null default 5.0,
  cut_qty integer not null default 0,
  stitched_qty integer not null default 0,
  qc_passed_qty integer not null default 0,
  rejected_qty integer not null default 0,
  salvage_value_per_rejected numeric(12,2) not null default 0,
  packed_qty integer not null default 0,
  dispatched_qty integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  movement_date date not null,
  movement_time text not null default '10:00',
  inventory_item_id uuid not null references public.inventory_items(id),
  project_id uuid references public.projects(id),
  movement_type text not null,
  qty numeric(12,3) not null,
  unit_rate numeric(12,2) not null default 0,
  ref_note text,
  logged_by text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  bill_no text,
  bill_date date not null,
  bill_time text not null default '11:00',
  due_date date,
  vendor_id uuid not null references public.vendors(id),
  project_id uuid references public.projects(id),
  category text not null,
  gst_amount numeric(12,2) not null default 0,
  receipt_url text,
  notes text,
  logged_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  inventory_item_id uuid references public.inventory_items(id),
  description text not null,
  qty numeric(12,3) not null,
  unit text not null,
  rate numeric(12,2) not null,
  gst_pct numeric(5,2) not null default 0
);

create table if not exists public.bill_deductions (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  deduction_type text not null,
  description text,
  qty numeric(12,3),
  rate numeric(12,2),
  amount numeric(12,2) not null
);

create table if not exists public.project_fees (
  id uuid primary key default gen_random_uuid(),
  fee_date date not null,
  fee_time text not null default '15:00',
  project_id uuid not null references public.projects(id) on delete cascade,
  project_product_id uuid references public.project_products(id),
  vendor_id uuid not null references public.vendors(id),
  operation text not null,
  qty numeric(12,3) not null,
  rate numeric(12,2) not null,
  flat_override numeric(12,2),
  bill_no text,
  receipt_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  payment_date date not null,
  payment_time text not null default '14:00',
  target_type text not null check (target_type in ('bill','project_fee','salary')),
  target_id uuid not null,
  project_id uuid references public.projects(id),
  vendor_or_staff_name text not null,
  amount numeric(12,2) not null,
  mode text not null,
  ref_utr text,
  notes text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null,
  expense_time text not null default '16:00',
  category text not null,
  description text not null,
  project_id uuid references public.projects(id),
  amount numeric(12,2) not null,
  mode text not null,
  bill_available boolean not null default false,
  bill_no text,
  receipt_url text,
  logged_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  pay_type text not null,
  monthly_salary numeric(12,2) not null default 0,
  default_piece_rate numeric(12,2) not null default 0,
  phone text,
  bank_or_upi text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.salary_runs (
  id uuid primary key default gen_random_uuid(),
  month text not null,
  run_date date not null,
  employee_id uuid not null references public.employees(id),
  days_present numeric(5,2) not null,
  working_days numeric(5,2) not null default 26,
  leaves numeric(5,2) not null default 0,
  overtime_amount numeric(12,2) not null default 0,
  bonus_amount numeric(12,2) not null default 0,
  advance_deduction numeric(12,2) not null default 0,
  other_deduction numeric(12,2) not null default 0,
  paid_amount numeric(12,2) not null default 0,
  mode text,
  ref_utr text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.piece_rate_logs (
  id uuid primary key default gen_random_uuid(),
  log_date date not null,
  employee_id uuid not null references public.employees(id),
  project_id uuid not null references public.projects(id),
  project_product_id uuid references public.project_products(id),
  operation text not null,
  qty numeric(12,2) not null,
  rate numeric(12,2) not null,
  paid_amount numeric(12,2) not null default 0,
  mode text,
  ref_utr text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sheet_sync_config (
  id uuid primary key default gen_random_uuid(),
  sheet_id text not null default '',
  driver_mode text not null default 'supabase_edge',
  sort_direction text not null default 'asc' check (sort_direction in ('asc','desc')),
  auto_sync boolean not null default true,
  last_synced_at timestamptz,
  status text not null default 'idle',
  updated_at timestamptz not null default now()
);

create table if not exists public.sheet_sync_queue (
  id uuid primary key default gen_random_uuid(),
  record_id text not null,
  target_tab text not null,
  action text not null check (action in ('upsert','delete','full_resync')),
  payload_json jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','synced','failed')),
  retry_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  synced_at timestamptz
);

-- Enable Row Level Security across all operational tables
alter table public.profiles enable row level security;
alter table public.org_settings enable row level security;
alter table public.clients enable row level security;
alter table public.salespersons enable row level security;
alter table public.vendors enable row level security;
alter table public.inventory_items enable row level security;
alter table public.fabric_rolls enable row level security;
alter table public.products enable row level security;
alter table public.bom_items enable row level security;
alter table public.projects enable row level security;
alter table public.project_products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;
alter table public.bill_deductions enable row level security;
alter table public.project_fees enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.employees enable row level security;
alter table public.salary_runs enable row level security;
alter table public.piece_rate_logs enable row level security;
alter table public.sheet_sync_config enable row level security;
alter table public.sheet_sync_queue enable row level security;

-- Profiles: users can view own row; Owners/Admins manage approval gate
create policy "profiles_read_own_or_approved" on public.profiles
  for select using (id = auth.uid() or public.is_approved_member());

-- Approved-member RLS policies for all business tables
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'org_settings','clients','salespersons','vendors','inventory_items',
    'fabric_rolls','products','bom_items','projects','project_products',
    'stock_movements','bills','bill_items','bill_deductions','project_fees',
    'payments','expenses','employees','salary_runs','piece_rate_logs',
    'sheet_sync_config','sheet_sync_queue'
  ]
  loop
    execute format(
      'create policy "%s_approved_all" on public.%I for all using (public.is_approved_member()) with check (public.is_approved_member());',
      tbl, tbl
    );
  end loop;
end $$;
