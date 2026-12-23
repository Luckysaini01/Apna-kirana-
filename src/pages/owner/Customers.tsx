import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';

type Customer = {
  id: string;
  customer_code: string;
  name: string;
  phone: string;
  address: string | null;
  is_active: boolean;
  failed_attempts: number;
  last_login_at: string | null;
  created_at: string;
};

type LoginHistory = {
  customer_id: string;
  login_at: string;
};

type CustomerOrder = {
  customer_id: string;
  total: number;
  status: string;
};

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [history, setHistory] = useState<LoginHistory[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCustomers() {
      const [{ data, error }, { data: loginData, error: loginError }, { data: orderData, error: orderError }] = await Promise.all([
        supabase
          .from('customers')
          .select('id, customer_code, name, phone, address, is_active, failed_attempts, last_login_at, created_at')
          .eq('shop_id', SHOP_ID)
          .order('created_at', { ascending: false }),
        supabase
          .from('customer_login_history')
          .select('customer_id, login_at')
          .eq('shop_id', SHOP_ID)
          .order('login_at', { ascending: false })
          .limit(500),
        supabase
          .from('orders')
          .select('customer_id, total, status')
          .eq('shop_id', SHOP_ID),
      ]);

      if (error) toast.error(error.message);
      if (loginError) toast.error(loginError.message);
      if (orderError) toast.error(orderError.message);
      setCustomers((data ?? []) as Customer[]);
      setHistory((loginData ?? []) as LoginHistory[]);
      setOrders((orderData ?? []) as CustomerOrder[]);
      setLoading(false);
    }

    void loadCustomers();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return customers;
    return customers.filter((customer) =>
      `${customer.name} ${customer.phone} ${customer.customer_code}`
        .toLowerCase()
        .includes(query),
    );
  }, [customers, search]);

  const activeCount = customers.filter((customer) => customer.is_active).length;
  const loggedInCount = customers.filter((customer) => customer.last_login_at).length;

  async function toggleActive(customer: Customer) {
    const { error } = await supabase
      .from('customers')
      .update({ is_active: !customer.is_active })
      .eq('id', customer.id)
      .eq('shop_id', SHOP_ID);
    if (error) {
      toast.error(error.message);
      return;
    }
    setCustomers((current) =>
      current.map((item) =>
        item.id === customer.id ? { ...item, is_active: !item.is_active } : item,
      ),
    );
    toast.success(`${customer.name} ${customer.is_active ? 'disabled' : 'enabled'}`);
  }

  function loginCount(customerId: string) {
    return history.filter((item) => item.customer_id === customerId).length;
  }

  function lastLogin(customer: Customer) {
    if (customer.last_login_at) {
      return new Date(customer.last_login_at).toLocaleString('en-IN');
    }
    return 'Never';
  }

  function customerOrders(customerId: string) {
    return orders.filter((order) => order.customer_id === customerId);
  }

  return (
    <div>
      <h1 className="mb-5 text-2xl font-bold">Customers</h1>

      <div className="mb-5 grid grid-cols-3 gap-3">
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-500">Total users</p>
          <p className="text-2xl font-bold">{customers.length}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-500">Active users</p>
          <p className="text-2xl font-bold text-green-700">{activeCount}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-500">Ever logged in</p>
          <p className="text-2xl font-bold text-blue-700">{loggedInCount}</p>
        </div>
      </div>

      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search name, phone or customer code..."
        className="mb-4 w-full rounded-lg border bg-white p-3"
      />

      {loading ? (
        <p className="py-10 text-center text-gray-500">Loading customers...</p>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-gray-500">No customers found</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((customer) => (
            <div key={customer.id} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{customer.name}</p>
                  <p className="text-sm text-gray-500">
                    {customer.customer_code} · 📱 {customer.phone}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Registered: {new Date(customer.created_at).toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleActive(customer)}
                  className={`rounded-lg px-3 py-2 text-xs font-bold ${
                    customer.is_active
                      ? 'bg-red-100 text-red-700'
                      : 'bg-green-100 text-green-700'
                  }`}
                >
                  {customer.is_active ? 'Disable' : 'Enable'}
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-xs text-gray-600 md:grid-cols-4">
                <span>Last login: <strong>{lastLogin(customer)}</strong></span>
                <span>Login count: <strong>{loginCount(customer.id)}</strong></span>
                <span>Failed PINs: <strong>{customer.failed_attempts}</strong></span>
                <span>Address: <strong>{customer.address || 'Not added'}</strong></span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-gray-50 p-3 text-xs">
                <span>
                  Total orders:
                  <strong className="ml-1">{customerOrders(customer.id).length}</strong>
                </span>
                <span>
                  Order value:
                  <strong className="ml-1 text-green-700">
                    ₹{customerOrders(customer.id).reduce((sum, order) => sum + Number(order.total), 0).toFixed(2)}
                  </strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
