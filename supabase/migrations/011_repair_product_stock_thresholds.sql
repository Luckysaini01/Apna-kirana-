update public.products
set low_stock_threshold = 5
where low_stock_threshold is null;

alter table public.products
  alter column low_stock_threshold set default 5,
  alter column low_stock_threshold set not null;
