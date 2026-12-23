# Apna Kirana

Apna Kirana ek single-shop grocery ordering aur billing web app hai. Customers products dekh kar order place kar sakte hain. Shop owner orders, products, stock aur bills manage kar sakta hai.

## Tech stack

- **React + TypeScript** — user interface aur app logic
- **Vite** — local development server aur production build
- **Tailwind CSS** — page styling
- **Supabase** — database, authentication, product photos aur access policies

## Local setup

### 1. Requirements

Computer par Node.js aur npm installed hone chahiye.

### 2. Dependencies install karein

Project folder mein terminal khol kar run karein:

```bash
npm install
```

### 3. Environment file banayein

`.env.example` ki copy bana kar uska naam `.env` rakhein. Apne Supabase project ki values set karein:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_SHOP_ID=your-shop-uuid
VITE_OWNER_PHONE=91XXXXXXXXXX
```

Supabase URL aur anon key project ke API settings mein milte hain. `VITE_SHOP_ID` database ke shop record ka UUID hai. `VITE_OWNER_PHONE` country code ke saath owner ka phone number hai, jaise `919876543210`.

`.env` ko GitHub par push na karein. Is repository ka `.gitignore` ise exclude karta hai. Browser app mein anon key use hoti hai; database security Supabase RLS policies se enforce hoti hai. Service role key ko kabhi frontend mein na daalein.

### 4. Supabase database configure karein

Supabase SQL Editor mein `supabase/migrations` folder ki SQL files ko number ke order mein run karein—`001` se `011` tak. Har migration ek baar apply karein. Ye tables, policies, functions, sales history, suggestions aur product photo storage configure karti hain.

Supabase Authentication mein owner account banayein. Us account ka auth UUID aur shop UUID `shop_owners` table mein map karein:

```sql
insert into public.shop_owners (user_id, shop_id)
values ('AUTH_USER_UUID', 'SHOP_UUID');
```

`AUTH_USER_UUID` aur `SHOP_UUID` ko apne actual UUIDs se replace karein.

### 5. App local mein start karein

```bash
npm run dev
```

Vite terminal mein local URL dikhayega, aam taur par `http://localhost:5173/`.

## Main pages

### Customer

- `/` — products browse aur search
- `/auth` — customer sign up ya login
- `/cart` — cart items aur quantities
- `/checkout` — order details submit karna
- `/success/:id` — order confirmation
- `/my-orders` — customer ke orders dekhna

### Shop owner

- `/admin/login` — owner login
- `/admin/dashboard` — orders, bills, daily sales aur low-stock items
- `/admin/orders` — naye aur purane orders
- `/admin/orders/:id` — order details aur status
- `/admin/bills/:id` — bill dekhna
- `/admin/products` — products, prices, quantities aur photos manage karna

## Products aur packaging photos

Products page par owner product add/edit kar sakta hai aur product ki apni JPG, PNG ya WebP photo upload kar sakta hai. `Find Photo Updates` Open Food Facts par product name search karke photo suggestions dhoondhta hai. Suggestions ko review karke `Apply Reviewed Photos` dabane par sirf `image_url` update hota hai; price aur stock nahi badalte. Match na mile to category/product fallback photo suggest hota hai.

Photo upload ke liye `010_product_packaging_photos.sql` migration se `product-images` Supabase Storage bucket aur policies configure hoti hain.

## Vercel par deploy

Vercel mein GitHub repository `Luckysaini01/Apna-kirana-` import karein. Framework preset **Vite** select karein; build command `npm run build` aur output directory `dist` use karein. Vercel project ke **Settings → Environment Variables** mein upar diye gaye chaar `VITE_...` variables add karein, phir production deployment run karein.

Client-side routes jaise `/admin/products` ko refresh karne par Vite SPA fallback chahiye. Agar Vercel par route 404 aaye, project root mein `vercel.json` add karke SPA rewrite configure karein.

## Build aur preview

Production build banane ke liye:

```bash
npm run build
```

Build ko local mein dekhne ke liye:

```bash
npm run preview
```

Static checks ke liye:

```bash
npm run lint
```
