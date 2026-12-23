create or replace function public.update_generated_bill(
  p_bill_id uuid,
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
  bill_record public.bills;
  item_value jsonb;
  product_record public.products;
  item_qty numeric;
  item_rate numeric;
  item_amount numeric;
  subtotal_value numeric := 0;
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
  if bill_record.status = 'paid' then
    raise exception 'Paid bills cannot be edited.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Bill must contain at least one item.';
  end if;

  delete from public.bill_items where bill_id = bill_record.id;
  delete from public.order_items where order_id = bill_record.order_id;

  for item_value in select value from jsonb_array_elements(p_items)
  loop
    select * into product_record
    from public.products
    where id = (item_value->>'product_id')::uuid
      and shop_id = bill_record.shop_id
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

    insert into public.bill_items (
      bill_id, product_id, product_name, qty, unit, rate, amount
    ) values (
      bill_record.id,
      product_record.id,
      product_record.name,
      item_qty,
      product_record.unit,
      item_rate,
      item_amount
    );

    insert into public.order_items (
      order_id, product_id, product_name, qty, unit, rate, amount
    ) values (
      bill_record.order_id,
      product_record.id,
      product_record.name,
      item_qty,
      product_record.unit,
      item_rate,
      item_amount
    );
  end loop;

  update public.bills
  set subtotal = round(subtotal_value, 2),
      discount = greatest(coalesce(p_discount, 0), 0),
      total = round(greatest(subtotal_value - greatest(coalesce(p_discount, 0), 0), 0), 2)
  where id = bill_record.id
  returning * into bill_record;

  update public.orders
  set subtotal = bill_record.subtotal,
      total = bill_record.total
  where id = bill_record.order_id;

  return to_jsonb(bill_record);
end;
$$;

revoke all on function public.update_generated_bill(uuid, numeric, jsonb) from public;
grant execute on function public.update_generated_bill(uuid, numeric, jsonb) to authenticated;
