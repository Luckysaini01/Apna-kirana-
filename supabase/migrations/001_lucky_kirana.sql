create extension if not exists pgcrypto;

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_name text,
  owner_phone text not null,
  whatsapp_number text,
  upi_id text,
  address text,
  pickup_hours text,
  created_at timestamptz not null default now()
);

create table public.shop_owners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_code text not null,
  name text not null,
  phone text not null check (phone ~ '^[0-9]{10}$'),
  pin_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (shop_id, phone),
  unique (shop_id, customer_code)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  category text not null,
  unit text not null check (unit in ('pcs', 'kg', 'ltr', 'pack')),
  is_loose boolean not null default false,
  price_per_unit numeric(10,2) not null check (price_per_unit >= 0),
  cost_price numeric(10,2) not null default 0 check (cost_price >= 0),
  stock_qty numeric(10,3) not null default 0 check (stock_qty >= 0),
  low_stock_threshold numeric(10,3) not null default 5 check (low_stock_threshold >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  order_no text not null,
  customer_id uuid not null references public.customers(id),
  customer_name text not null,
  customer_phone text not null,
  pickup_time text not null,
  notes text,
  subtotal numeric(10,2) not null check (subtotal >= 0),
  total numeric(10,2) not null check (total >= 0),
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'billed', 'paid', 'cancelled')),
  wa_to_owner_sent boolean not null default false,
  created_at timestamptz not null default now(),
  unique (shop_id, order_no)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  qty numeric(10,3) not null check (qty > 0),
  unit text not null,
  rate numeric(10,2) not null check (rate >= 0),
  amount numeric(10,2) not null check (amount >= 0)
);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  order_id uuid not null unique references public.orders(id),
  bill_no text not null,
  customer_name text not null,
  customer_phone text not null,
  subtotal numeric(10,2) not null check (subtotal >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) not null check (total >= 0),
  upi_id text,
  pickup_address text,
  pickup_time text,
  status text not null default 'unpaid' check (status in ('unpaid', 'paid')),
  wa_to_customer_sent boolean not null default false,
  wa_sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, bill_no)
);

create table public.bill_items (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  qty numeric(10,3) not null check (qty > 0),
  unit text not null,
  rate numeric(10,2) not null check (rate >= 0),
  amount numeric(10,2) not null check (amount >= 0)
);

create index orders_shop_created_idx on public.orders (shop_id, created_at desc);
create index orders_customer_created_idx on public.orders (customer_id, created_at desc);
create index order_items_order_idx on public.order_items (order_id);
create index bill_items_bill_idx on public.bill_items (bill_id);
create index products_shop_active_idx on public.products (shop_id, is_active);

create or replace function public.is_shop_owner(p_shop_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.shop_owners
    where user_id = auth.uid()
      and shop_id = p_shop_id
  );
$$;

create or replace function public.gen_customer_code(p_shop_id uuid)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  next_number integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_shop_id::text, 0));
  select coalesce(max((regexp_match(customer_code, '[0-9]+$'))[1]::integer), 0) + 1
    into next_number
    from public.customers
    where shop_id = p_shop_id;
  return 'CUST-' || lpad(next_number::text, 3, '0');
end;
$$;

create or replace function public.gen_order_no(p_shop_id uuid)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  next_number integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_shop_id::text, 1));
  select coalesce(max((regexp_match(order_no, '[0-9]+$'))[1]::integer), 0) + 1
    into next_number
    from public.orders
    where shop_id = p_shop_id;
  return 'ORD-' || lpad(next_number::text, 3, '0');
end;
$$;

create or replace function public.gen_bill_no(p_shop_id uuid)
returns text
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  next_number integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_shop_id::text, 2));
  select coalesce(max((regexp_match(bill_no, '[0-9]+$'))[1]::integer), 0) + 1
    into next_number
    from public.bills
    where shop_id = p_shop_id;
  return 'BILL-' || lpad(next_number::text, 3, '0');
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

  return to_jsonb(new_customer) - 'pin_hash';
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

  return to_jsonb(customer_record) - 'pin_hash';
end;
$$;

create or replace function public.place_order(
  p_shop_id uuid,
  p_customer_id uuid,
  p_customer_name text,
  p_customer_phone text,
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
  new_order public.orders;
  item jsonb;
  item_total numeric(10,2);
  order_total numeric(10,2) := 0;
begin
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Cannot place an empty order.';
  end if;

  if not exists (
    select 1
    from public.customers
    where id = p_customer_id
      and shop_id = p_shop_id
      and is_active
  ) then
    raise exception 'Customer is not active.';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    if (item->>'qty')::numeric <= 0 then
      raise exception 'Item quantity must be greater than zero.';
    end if;

    select (item->>'qty')::numeric * price_per_unit
      into item_total
      from public.products
      where id = (item->>'product_id')::uuid
        and shop_id = p_shop_id
        and is_active;

    if item_total is null then
      raise exception 'A product is unavailable.';
    end if;
    order_total := order_total + item_total;
  end loop;

  insert into public.orders (
    shop_id, order_no, customer_id, customer_name, customer_phone,
    pickup_time, notes, subtotal, total
  ) values (
    p_shop_id,
    public.gen_order_no(p_shop_id),
    p_customer_id,
    p_customer_name,
    p_customer_phone,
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
      and products.shop_id = p_shop_id
      and products.is_active;
  end loop;

  return to_jsonb(new_order);
end;
$$;

create or replace function public.generate_bill(p_order_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  source_order public.orders;
  source_shop public.shops;
  new_bill public.bills;
begin
  select * into source_order
    from public.orders
    where id = p_order_id
    for update;

  if not found then
    raise exception 'Order not found.';
  end if;
  if not public.is_shop_owner(source_order.shop_id) then
    raise exception 'Not authorized.';
  end if;
  if source_order.status = 'billed' or source_order.status = 'paid' then
    select * into new_bill from public.bills where order_id = p_order_id;
    return to_jsonb(new_bill);
  end if;
  if source_order.status = 'cancelled' then
    raise exception 'Cancelled orders cannot be billed.';
  end if;

  select * into source_shop
    from public.shops
    where id = source_order.shop_id;

  insert into public.bills (
    shop_id, order_id, bill_no, customer_name, customer_phone,
    subtotal, total, upi_id, pickup_address, pickup_time
  ) values (
    source_order.shop_id,
    source_order.id,
    public.gen_bill_no(source_order.shop_id),
    source_order.customer_name,
    source_order.customer_phone,
    source_order.subtotal,
    source_order.total,
    source_shop.upi_id,
    source_shop.address,
    source_order.pickup_time
  )
  returning * into new_bill;

  insert into public.bill_items (
    bill_id, product_id, product_name, qty, unit, rate, amount
  )
  select
    new_bill.id,
    product_id,
    product_name,
    qty,
    unit,
    rate,
    amount
  from public.order_items
  where order_id = source_order.id;

  update public.orders
    set status = 'billed'
    where id = source_order.id;

  return to_jsonb(new_bill);
end;
$$;

create or replace function public.mark_bill_paid(p_bill_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  bill_record public.bills;
begin
  select * into bill_record
    from public.bills
    where id = p_bill_id
    for update;

  if not found then
    raise exception 'Bill not found.';
  end if;
  if not public.is_shop_owner(bill_record.shop_id) then
    raise exception 'Not authorized.';
  end if;

  update public.bills set status = 'paid' where id = p_bill_id;
  update public.orders set status = 'paid' where id = bill_record.order_id;
end;
$$;

create or replace function public.mark_bill_sent(p_bill_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  bill_record public.bills;
begin
  select * into bill_record
    from public.bills
    where id = p_bill_id
    for update;

  if not found then
    raise exception 'Bill not found.';
  end if;
  if not public.is_shop_owner(bill_record.shop_id) then
    raise exception 'Not authorized.';
  end if;

  update public.bills
    set wa_to_customer_sent = true,
        wa_sent_at = now()
    where id = p_bill_id;
end;
$$;

create or replace function public.get_customer_orders(p_customer_id uuid)
returns setof public.orders
language sql
stable
security definer
set search_path = ''
as $$
  select *
  from public.orders
  where customer_id = p_customer_id
  order by created_at desc;
$$;

alter table public.shops enable row level security;
alter table public.shop_owners enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.bills enable row level security;
alter table public.bill_items enable row level security;

create policy "Public can read shops"
  on public.shops for select
  to anon, authenticated
  using (true);

create policy "Owners can read their assignments"
  on public.shop_owners for select
  to authenticated
  using (user_id = auth.uid());

create policy "Public can read active products"
  on public.products for select
  to anon, authenticated
  using (is_active);

create policy "Owners can manage products"
  on public.products for all
  to authenticated
  using (public.is_shop_owner(shop_id))
  with check (public.is_shop_owner(shop_id));

create policy "Owners can read orders"
  on public.orders for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "Owners can read order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders
      where orders.id = order_items.order_id
        and public.is_shop_owner(orders.shop_id)
    )
  );

create policy "Owners can read bills"
  on public.bills for select
  to authenticated
  using (public.is_shop_owner(shop_id));

create policy "Owners can read bill items"
  on public.bill_items for select
  to authenticated
  using (
    exists (
      select 1 from public.bills
      where bills.id = bill_items.bill_id
        and public.is_shop_owner(bills.shop_id)
    )
  );

revoke all on all tables in schema public from anon, authenticated;
revoke all on function public.register_customer(uuid, text, text, text) from public;
revoke all on function public.login_customer(uuid, text, text) from public;
revoke all on function public.place_order(uuid, uuid, text, text, text, text, jsonb) from public;
revoke all on function public.get_customer_orders(uuid) from public;
revoke all on function public.generate_bill(uuid) from public;
revoke all on function public.mark_bill_paid(uuid) from public;
revoke all on function public.mark_bill_sent(uuid) from public;
grant select on public.shops, public.products to anon, authenticated;
grant select on public.shop_owners to authenticated;
grant select on public.orders, public.order_items, public.bills, public.bill_items to authenticated;
grant insert, update, delete on public.products to authenticated;
grant execute on function public.register_customer(uuid, text, text, text) to anon, authenticated;
grant execute on function public.login_customer(uuid, text, text) to anon, authenticated;
grant execute on function public.place_order(uuid, uuid, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.get_customer_orders(uuid) to anon, authenticated;
grant execute on function public.generate_bill(uuid) to authenticated;
grant execute on function public.mark_bill_paid(uuid) to authenticated;
grant execute on function public.mark_bill_sent(uuid) to authenticated;
