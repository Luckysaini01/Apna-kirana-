create or replace function public.create_manual_bill(
  p_shop_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_discount numeric,
  p_items jsonb
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  shop_record public.shops;
  customer_record public.customers;
  new_order public.orders;
  new_bill public.bills;
  item_value jsonb;
  product_record public.products;
  item_qty numeric;
  item_rate numeric;
  item_amount numeric;
  subtotal_value numeric := 0;
  safe_phone text;
begin
  select * into shop_record
  from public.shops
  where id = p_shop_id;

  if not found or not public.is_shop_owner(p_shop_id) then
    raise exception 'Not authorized.';
  end if;

  safe_phone := regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g');
  if length(safe_phone) <> 10 then
    safe_phone := '0000000000';
  end if;

  select * into customer_record
  from public.customers
  where shop_id = p_shop_id and phone = safe_phone
  limit 1;

  if not found then
    insert into public.customers (
      shop_id, customer_code, name, phone, pin_hash
    ) values (
      p_shop_id,
      public.gen_customer_code(p_shop_id),
      btrim(p_customer_name),
      safe_phone,
      'walk-in-no-login'
    )
    returning * into customer_record;
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one bill item.';
  end if;

  insert into public.orders (
    shop_id, order_no, customer_id, customer_name, customer_phone,
    pickup_time, subtotal, total, status
  ) values (
    p_shop_id,
    public.gen_order_no(p_shop_id),
    customer_record.id,
    btrim(p_customer_name),
    safe_phone,
    'Counter / Walk-in',
    0,
    0,
    'billed'
  )
  returning * into new_order;

  for item_value in select value from jsonb_array_elements(p_items)
  loop
    select * into product_record
    from public.products
    where id = (item_value->>'product_id')::uuid
      and shop_id = p_shop_id
      and is_active;

    if not found then
      raise exception 'Invalid product.';
    end if;

    item_qty := greatest((item_value->>'qty')::numeric, 0);
    item_rate := greatest((item_value->>'rate')::numeric, 0);
    if item_qty <= 0 then
      raise exception 'Quantity must be greater than zero.';
    end if;

    item_amount := round(item_qty * item_rate, 2);
    subtotal_value := subtotal_value + item_amount;

    insert into public.order_items (
      order_id, product_id, product_name, qty, unit, rate, amount
    ) values (
      new_order.id,
      product_record.id,
      product_record.name,
      item_qty,
      product_record.unit,
      item_rate,
      item_amount
    );
  end loop;

  update public.orders
  set subtotal = round(subtotal_value, 2),
      total = round(greatest(subtotal_value - greatest(coalesce(p_discount, 0), 0), 0), 2)
  where id = new_order.id
  returning * into new_order;

  insert into public.bills (
    shop_id, order_id, bill_no, customer_name, customer_phone,
    subtotal, discount, total, upi_id, pickup_address, pickup_time
  ) values (
    p_shop_id,
    new_order.id,
    public.gen_bill_no(p_shop_id),
    new_order.customer_name,
    new_order.customer_phone,
    new_order.subtotal,
    greatest(coalesce(p_discount, 0), 0),
    new_order.total,
    shop_record.upi_id,
    shop_record.address,
    new_order.pickup_time
  )
  returning * into new_bill;

  insert into public.bill_items (
    bill_id, product_id, product_name, qty, unit, rate, amount
  )
  select
    new_bill.id,
    oi.product_id,
    oi.product_name,
    oi.qty,
    oi.unit,
    oi.rate,
    oi.amount
  from public.order_items oi
  where oi.order_id = new_order.id;

  return to_jsonb(new_bill);
end;
$$;

revoke all on function public.create_manual_bill(uuid, text, text, numeric, jsonb)
  from public;
grant execute on function public.create_manual_bill(uuid, text, text, numeric, jsonb)
  to authenticated;
