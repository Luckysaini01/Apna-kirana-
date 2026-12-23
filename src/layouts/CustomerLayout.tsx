import { Link, NavLink, Outlet } from 'react-router-dom';
import { useCart } from '../store/cart';
import { useCustomerAuth } from '../hooks/useCustomerAuth';
import { logoutCustomer } from '../lib/customerAuth';

export default function CustomerLayout() {
  const count = useCart((s) => s.count());
  const { customer } = useCustomerAuth();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-10 border-b border-gray-100 bg-white shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-xl font-black text-green-700">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-green-600 text-lg text-white">A</span>
            <span className="hidden sm:block">apna Kirana</span>
          </Link>
          <nav className="hidden items-center gap-5 md:flex" aria-label="Customer navigation">
            <Link to="/" className="text-sm font-semibold text-gray-700 hover:text-green-700">Home</Link>
            <a href="/#categories" className="text-sm font-semibold text-gray-700 hover:text-green-700">Categories</a>
            <a href="/#product-search" className="text-sm font-semibold text-gray-700 hover:text-green-700">Search</a>
            <Link to="/suggestion" className="text-sm font-semibold text-gray-700 hover:text-green-700">Suggestion</Link>
            <Link to="/contact" className="text-sm font-semibold text-gray-700 hover:text-green-700">Contact</Link>
            {customer && (
              <Link to="/my-orders" className="text-sm font-semibold text-gray-700 hover:text-green-700">My Orders</Link>
            )}
          </nav>
          <div className="flex items-center gap-3">
            {customer ? (
              <div className="hidden items-center gap-2 md:flex">
                <Link
                  to="/profile"
                  className="max-w-32 truncate rounded-full bg-green-50 px-3 py-2 text-sm font-bold text-green-700"
                >
                  Hi, {customer.name}
                </Link>
                <button
                  type="button"
                  onClick={logoutCustomer}
                  className="text-xs font-semibold text-gray-500 hover:text-red-600"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="hidden rounded-full border border-green-200 px-3 py-2 text-sm font-bold text-green-700 md:block"
              >
                Login
              </Link>
            )}
            <Link to="/cart" className="relative text-xl" aria-label="Cart">
              <span aria-hidden="true">🛒</span>
              {count > 0 && (
                <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-6 pb-24 md:pb-6">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Mobile navigation">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          <NavLink to="/" end className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center py-2 text-xs font-semibold ${isActive ? 'text-green-700' : 'text-gray-500'}`}>
            <span className="text-lg">🏠</span>
            Home
          </NavLink>
          <a href="/#categories" className="flex min-h-14 flex-col items-center justify-center py-2 text-xs font-semibold text-gray-500">
            <span className="text-lg">▦</span>
            Categories
          </a>
          <NavLink to="/cart" className={({ isActive }) => `relative flex min-h-14 flex-col items-center justify-center py-2 text-xs font-semibold ${isActive ? 'text-green-700' : 'text-gray-500'}`}>
            <span className="text-lg">🛒</span>
            Cart
            {count > 0 && <span className="absolute right-[22%] top-1 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">{count}</span>}
          </NavLink>
          <NavLink to="/my-orders" className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center py-2 text-xs font-semibold ${isActive ? 'text-green-700' : 'text-gray-500'}`}>
            <span className="text-lg">📋</span>
            Orders
          </NavLink>
          <NavLink
            to={customer ? '/profile' : '/auth'}
            className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center py-2 text-xs font-semibold ${isActive ? 'text-green-700' : 'text-gray-500'}`}
          >
            <span className="text-lg">👤</span>
            {customer ? 'Profile' : 'Login'}
          </NavLink>
        </div>
      </nav>
    </div>
  );
}