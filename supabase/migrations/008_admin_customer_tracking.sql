create table if not exists public.customer_login_history (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  login_at timestamptz not null default now()
);

create index if not exists customer_login_history_customer_idx
  on public.customer_login_history(customer_id, login_at desc);

alter table public.customer_login_history enable row level security;

create policy "Owners can read customer login history"
  on public.customer_login_history for select
  to authenticated
  using (public.is_shop_owner(shop_id));

revoke all on table public.customer_login_history from anon, authenticated;
grant select on table public.customer_login_history to authenticated;

create policy "Owners can read customers"
  on public.customers for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "Owners can manage customers"
  on public.customers for update
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

grant select, update on table public.customers to authenticated;

create or replace function public.login_customer(
  p_shop_id uuid,
  p_phone text,
  p_pin text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  customer_record public.customers;
  attempts integer;
  session_token text;
begin
  select *
    into customer_record
    from public.customers
    where shop_id = p_shop_id
      and phone = p_phone
      and is_active
    for update;

  if not found then
    raise exception 'Phone not registered';
  end if;

  if customer_record.locked_until is not null
     and customer_record.locked_until > now() then
    raise exception 'Account locked. Try in 15 min.';
  end if;

  if customer_record.pin_hash <> extensions.crypt(p_pin, customer_record.pin_hash) then
    attempts := coalesce(customer_record.failed_attempts, 0) + 1;
    update public.customers
      set failed_attempts = attempts,
          locked_until = case
            when attempts >= 3 then now() + interval '15 minutes'
            else null
          end
      where id = customer_record.id;
    raise exception 'Wrong PIN. % attempts left.', greatest(3 - attempts, 0);
  end if;

  update public.customers
    set failed_attempts = 0,
        locked_until = null,
        last_login_at = now()
    where id = customer_record.id;

  insert into public.customer_login_history (
    customer_id, shop_id, login_at
  ) values (
    customer_record.id, p_shop_id, now()
  );

  select * into customer_record
    from public.customers
    where id = customer_record.id;

  session_token := public.issue_customer_session(customer_record.id);
  return jsonb_build_object(
    'id', customer_record.id,
    'customer_code', customer_record.customer_code,
    'name', customer_record.name,
    'phone', customer_record.phone,
    'shop_id', customer_record.shop_id,
    'session_token', session_token
  );
end;
$$;

create or replace function public.register_customer(
  p_shop_id uuid,
  p_name text,
  p_phone text,
  p_pin text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  new_customer public.customers;
  session_token text;
begin
  if p_phone !~ '^[0-9]{10}$' then
    raise exception 'Phone must be 10 digits';
  end if;
  if p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be 4 digits';
  end if;
  if exists (
    select 1 from public.customers
    where shop_id = p_shop_id and phone = p_phone
  ) then
    raise exception 'Phone already registered. Please login.';
  end if;

  insert into public.customers (
    shop_id, customer_code, name, phone, pin_hash,
    last_login_at
  ) values (
    p_shop_id,
    public.gen_customer_code(p_shop_id),
    btrim(p_name),
    p_phone,
    extensions.crypt(p_pin, extensions.gen_salt('bf')),
    now()
  )
  returning * into new_customer;

  insert into public.customer_login_history (
    customer_id, shop_id, login_at
  ) values (
    new_customer.id, p_shop_id, now()
  );

  session_token := public.issue_customer_session(new_customer.id);
  return jsonb_build_object(
    'id', new_customer.id,
    'customer_code', new_customer.customer_code,
    'name', new_customer.name,
    'phone', new_customer.phone,
    'shop_id', new_customer.shop_id,
    'session_token', session_token
  );
end;
$$;
