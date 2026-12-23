import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase, SHOP_ID, SUPABASE_CONFIG_ERROR } from '../../lib/supabase';
import { useCart } from '../../store/cart';
import { Link } from 'react-router-dom';

type Product = {
  id: string;
  name: string;
  category: string;
  unit: string;
  price_per_unit: number;
  image_url: string | null;
  stock_qty: number;
};

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(!SUPABASE_CONFIG_ERROR)
  const [error, setError] = useState(SUPABASE_CONFIG_ERROR ?? '')
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const add = useCart((s) => s.add);

  useEffect(() => {
    let active = true;

    if (SUPABASE_CONFIG_ERROR) {
      return;
    }

    supabase
      .from('products')
      .select('id, name, category, unit, price_per_unit, image_url, stock_qty')
      .eq('shop_id', SHOP_ID)
      .eq('is_active', true)
      .order('category')
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError(error.message);
        setProducts((data ?? []) as Product[]);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleAdd(p: Product) {
    add({
      product_id: p.id,
      product_name: p.name,
      qty: 1,
      unit: p.unit,
      rate: p.price_per_unit,
    });
    toast.success(`${p.name} added`);
  }

  const categories = ['All', ...Array.from(new Set(products.map((product) => product.category))).sort()];
  const visibleProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      product.category.toLowerCase().includes(search.trim().toLowerCase());
    const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const categoryIcons: Record<string, string> = {
    'Dairy': '🥛',
    'Milk': '🥛',
    'Bakery': '🍞',
    'Beverages': '🧃',
    'Snacks': '🍪',
    'Fruits': '🍎',
    'Vegetables': '🥕',
    'Grains': '🌾',
    'Flour': '🌾',
    'Atta': '🌾',
    'Oil': '🛢️',
    'Household': '🧹',
  };

  return (
    <div className="pb-8">
      <section className="mb-5 overflow-hidden rounded-2xl bg-gradient-to-r from-green-700 to-emerald-500 p-5 text-white shadow-sm">
        <p className="text-xs font-bold uppercase tracking-widest text-green-100">Lucky Kirana</p>
        <h1 className="mt-1 text-2xl font-black text-white">Groceries, delivered with care</h1>
        <p className="mt-1 max-w-md text-sm text-green-50">Fresh essentials and daily needs, ready for pickup.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Link to="/cart" className="rounded-xl bg-white px-3 py-3 text-center text-sm font-bold text-green-700">
            View cart
          </Link>
          <Link to="/suggestion" className="rounded-xl border border-white/40 bg-white/10 px-3 py-3 text-center text-sm font-bold text-white">
            Ask for an item
          </Link>
        </div>
      </section>

      <section className="mb-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-orange-100 bg-orange-50 p-4">
          <p className="text-lg" aria-hidden="true">⚡</p>
          <p className="mt-1 text-sm font-bold text-orange-900">Quick pickup</p>
          <p className="mt-1 text-xs text-orange-700">Ready at your selected time</p>
        </div>
        <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4">
          <p className="text-lg" aria-hidden="true">🛍️</p>
          <p className="mt-1 text-sm font-bold text-blue-900">Daily essentials</p>
          <p className="mt-1 text-xs text-blue-700">Popular grocery items</p>
        </div>
      </section>

      <div id="product-search" className="sticky top-[65px] z-[5] mb-4 bg-gray-50 pb-2 scroll-mt-28">
        <label className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
          <span aria-hidden="true" className="text-gray-400">⌕</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search for atta, milk, fruits..."
            className="w-full outline-none text-sm text-gray-800"
          />
        </label>
      </div>

      {categories.length > 1 && (
        <div id="categories" className="mb-5 scroll-mt-28">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">Shop by category</h2>
            {selectedCategory !== 'All' && (
              <button type="button" onClick={() => setSelectedCategory('All')} className="text-sm font-bold text-green-700">
                View all
              </button>
            )}
          </div>
          <div className="flex gap-3 overflow-x-auto pb-2">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`min-w-[82px] rounded-xl border px-2 py-3 text-center text-xs font-bold ${
                selectedCategory === category
                  ? 'border-green-600 bg-green-50 text-green-700'
                  : 'border-gray-100 bg-white text-gray-700 shadow-sm'
              }`}
            >
              <span className="mb-1 block text-2xl" aria-hidden="true">
                {category === 'All' ? '🛍️' : (categoryIcons[category] ?? '🧺')}
              </span>
              <span className="block truncate">{category}</span>
            </button>
          ))}
          </div>
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4" aria-label="Loading products">
          {Array.from({ length: 8 }).map((_, index) => (
            <div key={index} className="animate-pulse rounded-2xl border border-gray-100 bg-white p-3">
              <div className="h-36 rounded-xl bg-gray-100" />
              <div className="mt-3 h-3 w-1/3 rounded bg-gray-100" />
              <div className="mt-2 h-4 w-4/5 rounded bg-gray-100" />
              <div className="mt-4 h-8 w-full rounded bg-gray-100" />
            </div>
          ))}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}
      {!loading && !error && visibleProducts.length === 0 && (
        <p className="text-gray-500">No products available.</p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {visibleProducts.map((p) => (
          <article key={p.id} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            {p.image_url && (
              <img
                src={p.image_url}
                alt={p.name}
                loading="lazy"
                className="h-36 w-full object-cover bg-gray-100"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                  event.currentTarget.nextElementSibling?.classList.remove('hidden');
                }}
              />
            )}
            <div className={`${p.image_url ? 'hidden ' : ''}h-36 bg-gray-50 flex items-center justify-center text-4xl`}>
              🛒
            </div>
            <div className="p-3">
              <p className="text-xs font-semibold text-gray-400">{p.category}</p>
              <h3 className="mt-1 min-h-[40px] text-sm font-bold leading-5 text-gray-900 line-clamp-2">{p.name}</h3>
              <p className="mt-1 text-xs text-gray-500">{p.unit === 'pcs' ? '1 piece' : `1 ${p.unit}`}</p>
              <div className="mt-3 flex items-end justify-between gap-2">
                <div>
                  <span className="font-bold text-gray-900">₹{p.price_per_unit}</span>
                  {p.stock_qty <= 0 && <p className="text-[10px] font-semibold text-red-500">Out of stock</p>}
                </div>
                <button
                  onClick={() => handleAdd(p)}
                  disabled={p.stock_qty <= 0}
                  className="rounded-lg border border-green-600 bg-green-50 px-4 py-1.5 text-sm font-bold text-green-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ADD
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}