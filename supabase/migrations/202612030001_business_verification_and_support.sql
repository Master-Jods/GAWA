-- Business Verification extended fields & Support Tickets system

alter table public.business_verifications
  add column if not exists business_type text,
  add column if not exists registration_number text,
  add column if not exists tin_number text,
  add column if not exists official_email text,
  add column if not exists website_url text,
  add column if not exists documents jsonb not null default '[]'::jsonb;

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.account_profiles(id) on delete cascade,
  user_role text not null default 'business' check (user_role in ('talent', 'business', 'admin')),
  category text not null,
  subject text not null,
  description text not null,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  admin_reply text,
  resolved_by uuid references public.account_profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_user_created
  on public.support_tickets (user_id, created_at desc);

create index if not exists idx_support_tickets_status_created
  on public.support_tickets (status, created_at desc);

alter table public.support_tickets enable row level security;

drop policy if exists support_tickets_owner_select on public.support_tickets;
create policy support_tickets_owner_select on public.support_tickets
  for select to authenticated
  using (
    ((select auth.uid()) = user_id or private.is_admin())
    and (select (auth.jwt() ->> 'aal')) = 'aal2'
  );

drop policy if exists support_tickets_owner_insert on public.support_tickets;
create policy support_tickets_owner_insert on public.support_tickets
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and private.is_active()
    and (select (auth.jwt() ->> 'aal')) = 'aal2'
  );

drop policy if exists support_tickets_admin_update on public.support_tickets;
create policy support_tickets_admin_update on public.support_tickets
  for update to authenticated
  using (private.is_admin() and (select (auth.jwt() ->> 'aal')) = 'aal2')
  with check (private.is_admin() and (select (auth.jwt() ->> 'aal')) = 'aal2');
