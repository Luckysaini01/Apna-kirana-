create table if not exists public.customer_suggestions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_name text,
  customer_phone text,
  type text not null check (type in ('product', 'service', 'website', 'other')),
  message text not null,
  status text not null default 'new' check (status in ('new', 'reviewed', 'done')),
  created_at timestamptz not null default now()
);

alter table public.customer_suggestions enable row level security;

create policy "Customers can submit suggestions"
  on public.customer_suggestions for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.shops
      where shops.id = customer_suggestions.shop_id
    )
  );

create policy "Owners can read suggestions"
  on public.customer_suggestions for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "Owners can manage suggestions"
  on public.customer_suggestions for update
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

revoke all on table public.customer_suggestions from anon, authenticated;
grant insert on table public.customer_suggestions to anon, authenticated;
grant select, update on table public.customer_suggestions to authenticated;
