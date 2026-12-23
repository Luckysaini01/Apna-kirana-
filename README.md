# Lucky Kirana

Single-shop grocery ordering and billing MVP built with React, Vite,
TypeScript, Tailwind CSS, and Supabase.

## Setup

1. Copy `.env.example` to `.env` and add the Supabase project URL, anon key,
   shop UUID, and owner WhatsApp number.
2. Apply the SQL files in `supabase/migrations` in order in the Supabase SQL
   editor. Existing projects should run each new migration once.
3. Create the owner account in Supabase Authentication.
4. Insert the owner account UUID and shop UUID into `shop_owners`.
5. Install dependencies and start the app:

```bash
npm install
npm run dev
```

## Routes

- Customer: `/`, `/auth`, `/cart`, `/checkout`, `/success/:id`, `/my-orders`
- Owner: `/admin/login`, `/admin/dashboard`, `/admin/orders`,
  `/admin/orders/:id`, `/admin/bills/:id`, `/admin/products`

## Supabase setup

The migration creates tables, indexes, transactional RPC functions, and RLS
policies. Customer registration/login/order creation are performed through
security-definer RPC functions. Bill creation and payment are restricted to
authenticated users mapped in `shop_owners`.

Example owner mapping:

```sql
insert into public.shop_owners (user_id, shop_id)
values ('AUTH_USER_UUID', 'SHOP_UUID');
```
