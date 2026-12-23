alter table public.customers
  add column if not exists address text;

create or replace function public.get_customer_profile(p_session_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  customer_record public.customers;
begin
  if p_session_token is null or p_session_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Please login first.';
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

  return jsonb_build_object(
    'id', customer_record.id,
    'customer_code', customer_record.customer_code,
    'name', customer_record.name,
    'phone', customer_record.phone,
    'address', coalesce(customer_record.address, ''),
    'shop_id', customer_record.shop_id
  );
end;
$$;

create or replace function public.update_customer_profile(
  p_session_token text,
  p_name text,
  p_address text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  customer_record public.customers;
begin
  if p_session_token is null or p_session_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Please login first.';
  end if;
  if length(btrim(p_name)) < 2 then
    raise exception 'Name must have at least 2 characters.';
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

  update public.customers
  set name = btrim(p_name),
      address = nullif(btrim(p_address), '')
  where id = customer_record.id
  returning * into customer_record;

  return jsonb_build_object(
    'id', customer_record.id,
    'customer_code', customer_record.customer_code,
    'name', customer_record.name,
    'phone', customer_record.phone,
    'address', coalesce(customer_record.address, ''),
    'shop_id', customer_record.shop_id
  );
end;
$$;

revoke all on function public.get_customer_profile(text) from public;
revoke all on function public.update_customer_profile(text, text, text) from public;
grant execute on function public.get_customer_profile(text) to anon, authenticated;
grant execute on function public.update_customer_profile(text, text, text) to anon, authenticated;
