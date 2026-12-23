import { Link, Outlet, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function OwnerLayout() {
  const navigate = useNavigate();

  async function logout() {
    await supabase.auth.signOut();
    navigate('/admin/login');
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col md:flex-row">
      <aside className="sticky top-0 z-20 w-full bg-green-800 text-white p-3 md:sticky md:h-screen md:w-56 md:p-4 md:space-y-2">
        <h1 className="mb-3 hidden text-lg font-bold md:block md:mb-6">🏪 Owner Panel</h1>
        <nav className="flex gap-1 overflow-x-auto md:block md:space-y-2" aria-label="Owner navigation">
        <Link to="/admin/dashboard" className="whitespace-nowrap block py-2 px-3 rounded hover:bg-green-700">
          📊 Dashboard
        </Link>
        <Link to="/admin/orders" className="whitespace-nowrap block py-2 px-3 rounded hover:bg-green-700">
          📋 Orders
        </Link>
        <Link to="/admin/customers" className="whitespace-nowrap block py-2 px-3 rounded hover:bg-green-700">
          👥 Customers
        </Link>
        <Link to="/admin/bills/new" className="whitespace-nowrap block py-2 px-3 rounded bg-yellow-500 text-green-950 font-bold">
          🧾 New Bill
        </Link>
        <Link to="/admin/products" className="whitespace-nowrap block py-2 px-3 rounded hover:bg-green-700">
          🛒 Products
        </Link>
        <button
          onClick={logout}
          className="whitespace-nowrap block w-full text-left py-2 px-3 rounded hover:bg-green-700 text-red-200 md:mt-8"
        >
          🚪 Logout
        </button>
        </nav>
      </aside>
      <main className="flex-1 p-6 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
