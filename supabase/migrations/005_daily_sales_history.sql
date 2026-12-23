create table if not exists public.daily_sales (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  sale_date date not null,
  bill_count integer not null default 0,
  total_sales numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, sale_date)
);

create or replace function public.refresh_daily_sales(p_shop_id uuid, p_sale_date date)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  bill_count_value integer;
  total_sales_value numeric(12,2);
begin
  select count(*), coalesce(sum(b.total), 0)
    into bill_count_value, total_sales_value
  from public.bills b
  where b.shop_id = p_shop_id
    and timezone('Asia/Kolkata', b.created_at)::date = p_sale_date;

  if bill_count_value = 0 then
    delete from public.daily_sales
    where shop_id = p_shop_id and sale_date = p_sale_date;
  else
    insert into public.daily_sales (
      shop_id, sale_date, bill_count, total_sales, updated_at
    ) values (
      p_shop_id, p_sale_date, bill_count_value, total_sales_value, now()
    )
    on conflict (shop_id, sale_date)
    do update set
      bill_count = excluded.bill_count,
      total_sales = excluded.total_sales,
      updated_at = now();
  end if;
end;
$$;

create or replace function public.sync_bill_daily_sales()
returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform public.refresh_daily_sales(
      old.shop_id,
      timezone('Asia/Kolkata', old.created_at)::date
    );
    return old;
  end if;

  perform public.refresh_daily_sales(
    new.shop_id,
    timezone('Asia/Kolkata', new.created_at)::date
  );

  if tg_op = 'UPDATE'
     and (old.shop_id is distinct from new.shop_id
       or timezone('Asia/Kolkata', old.created_at)::date
          is distinct from timezone('Asia/Kolkata', new.created_at)::date) then
    perform public.refresh_daily_sales(
      old.shop_id,
      timezone('Asia/Kolkata', old.created_at)::date
    );
  end if;

  return new;
end;
$$;

drop trigger if exists bills_daily_sales_sync on public.bills;
create trigger bills_daily_sales_sync
after insert or update or delete on public.bills
for each row execute function public.sync_bill_daily_sales();

do $$
declare
  bill_row record;
begin
  for bill_row in
    select distinct
      b.shop_id,
      timezone('Asia/Kolkata', b.created_at)::date as sale_date
    from public.bills b
  loop
    perform public.refresh_daily_sales(bill_row.shop_id, bill_row.sale_date);
  end loop;
end;
$$;

alter table public.daily_sales enable row level security;

create policy "Owners can read daily sales"
  on public.daily_sales for select
  to authenticated
  using (public.is_shop_owner(shop_id));

revoke all on table public.daily_sales from anon, authenticated;
grant select on table public.daily_sales to authenticated;
revoke all on function public.refresh_daily_sales(uuid, date) from public;
revoke all on function public.sync_bill_daily_sales() from public;
