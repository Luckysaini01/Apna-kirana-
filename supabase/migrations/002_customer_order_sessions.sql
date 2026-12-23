create table public.customer_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  customer_id uuid not null references public.customers(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index customer_sessions_customer_expires_idx
  on public.customer_sessions (customer_id, expires_at);

alter table public.customer_sessions enable row level security;
revoke all on public.customer_sessions from public, anon, authenticated;

create or replace function public.issue_customer_session(p_customer_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  session_token text;
begin
  delete from public.customer_sessions
    where expires_at <= now();

  session_token := encode(extensions.gen_random_bytes(32), 'hex');

  insert into public.customer_sessions (token_hash, customer_id, expires_at)
  values (
    encode(
      extensions.digest(convert_to(session_token, 'UTF8'), 'sha256'),
      'hex'
    ),
    p_customer_id,
    now() + interval '7 days'
  );

  return session_token;
end;
$$;

revoke all on function public.issue_customer_session(uuid)
  from public, anon, authenticated;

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
    shop_id, customer_code, name, phone, pin_hash
  ) values (
    p_shop_id,
    public.gen_customer_code(p_shop_id),
    btrim(p_name),
    p_phone,
    extensions.crypt(p_pin, extensions.gen_salt('bf'))
  )
  returning * into new_customer;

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

drop function if exists public.get_customer_orders(uuid);
drop function if exists public.place_order(uuid, uuid, text, text, text, text, jsonb);

create function public.get_customer_orders(p_session_token text)
returns setof public.orders
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid;
begin
  if p_session_token is null or p_session_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Please login to view your orders.';
  end if;

  select sessions.customer_id
    into v_customer_id
    from public.customer_sessions sessions
    join public.customers customers
      on customers.id = sessions.customer_id
    where sessions.token_hash = encode(
        extensions.digest(convert_to(p_session_token, 'UTF8'), 'sha256'),
        'hex'
      )
      and sessions.expires_at > now()
      and customers.is_active;

  if not found then
    raise exception 'Your session expired. Please login again.';
  end if;

  return query
    select orders.*
    from public.orders
    where orders.customer_id = v_customer_id
    order by orders.created_at desc;
end;
$$;

create function public.place_order(
  p_session_token text,
  p_pickup_time text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  customer_record public.customers;
  new_order public.orders;
  item jsonb;
  item_total numeric(10,2);
  order_total numeric(10,2) := 0;
begin
  if p_session_token is null or p_session_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Please login before placing an order.';
  end if;

  select customers.*
    into customer_record
    from public.customer_sessions sessions
    join public.customers customers
      on customers.id = sessions.customer_id
    where sessions.token_hash = encode(
        extensions.digest(convert_to(p_session_token, 'UTF8'), 'sha256'),
        'hex'
      )
      and sessions.expires_at > now()
      and customers.is_active;

  if not found then
    raise exception 'Your session expired. Please login again.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Order items must be a list.';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Cannot place an empty order.';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    if item->>'qty' is null or (item->>'qty')::numeric <= 0 then
      raise exception 'Item quantity must be greater than zero.';
    end if;

    select (item->>'qty')::numeric * products.price_per_unit
      into item_total
      from public.products
      where products.id = (item->>'product_id')::uuid
        and products.shop_id = customer_record.shop_id
        and products.is_active;

    if item_total is null then
      raise exception 'A product is unavailable.';
    end if;
    order_total := order_total + item_total;
  end loop;

  insert into public.orders (
    shop_id, order_no, customer_id, customer_name, customer_phone,
    pickup_time, notes, subtotal, total
  ) values (
    customer_record.shop_id,
    public.gen_order_no(customer_record.shop_id),
    customer_record.id,
    customer_record.name,
    customer_record.phone,
    p_pickup_time,
    nullif(btrim(p_notes), ''),
    order_total,
    order_total
  )
  returning * into new_order;

  for item in select value from jsonb_array_elements(p_items)
  loop
    insert into public.order_items (
      order_id, product_id, product_name, qty, unit, rate, amount
    )
    select
      new_order.id,
      products.id,
      products.name,
      (item->>'qty')::numeric,
      products.unit,
      products.price_per_unit,
      (item->>'qty')::numeric * products.price_per_unit
    from public.products
    where products.id = (item->>'product_id')::uuid
      and products.shop_id = customer_record.shop_id
      and products.is_active;
  end loop;

  return to_jsonb(new_order);
end;
$$;

revoke all on function public.register_customer(uuid, text, text, text)
  from public, anon, authenticated;
revoke all on function public.login_customer(uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.get_customer_orders(text)
  from public, anon, authenticated;
revoke all on function public.place_order(text, text, text, jsonb)
  from public, anon, authenticated;

grant execute on function public.register_customer(uuid, text, text, text)
  to anon, authenticated;
grant execute on function public.login_customer(uuid, text, text)
  to anon, authenticated;
grant execute on function public.get_customer_orders(text)
  to anon, authenticated;
grant execute on function public.place_order(text, text, text, jsonb)
  to anon, authenticated;
