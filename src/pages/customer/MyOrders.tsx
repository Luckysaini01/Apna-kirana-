import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useCustomerAuth } from '../../hooks/useCustomerAuth';

type CustomerOrder = {
  id: string;
  order_no: string;
  total: number;
  status: string;
  created_at: string;
  pickup_time: string;
};

export default function MyOrders() {
  const { customer } = useCustomerAuth();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!customer) return () => {
      active = false;
    };

    async function loadOrders() {
      try {
        const { data, error: requestError } = await supabase.rpc(
          'get_customer_orders',
          { p_session_token: customer.session_token },
        );

        if (requestError) throw requestError;
        if (active) setOrders((data ?? []) as CustomerOrder[]);
      } catch (requestError: unknown) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Could not load your order history.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadOrders();
    return () => {
      active = false;
    };
  }, [customer]);

  if (!customer)
    return (
      <div className="text-center py-10 text-gray-500">
        <p>Login to view your orders</p>
        <Link to="/auth" className="inline-block mt-3 text-green-700 underline">
          Login
        </Link>
      </div>
    );

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">My Orders</h1>
      {loading && (
        <div className="space-y-3" aria-label="Loading orders">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="animate-pulse rounded-2xl border border-gray-100 bg-white p-4">
              <div className="h-4 w-1/3 rounded bg-gray-100" />
              <div className="mt-3 h-3 w-1/2 rounded bg-gray-100" />
              <div className="mt-2 h-6 w-20 rounded bg-gray-100" />
            </div>
          ))}
        </div>
      )}
      {!loading && error && (
        <p role="alert" className="text-center py-8 text-red-600">{error}</p>
      )}
      {!loading && !error && orders.length === 0 && (
        <p className="text-gray-500 text-center py-10">
          Koi order nahi hai abhi
        </p>
      )}
      {!loading && !error && <div className="space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="bg-white rounded-lg p-4">
            <div className="flex justify-between">
              <span className="font-semibold">{o.order_no}</span>
              <span className="text-sm text-gray-500">
                {new Date(o.created_at).toLocaleDateString('en-IN')}
              </span>
            </div>
            <p className="text-sm mt-1">Total: ₹{o.total}</p>
            <p className="text-sm text-gray-600 mt-1">Pickup: {o.pickup_time}</p>
            <span
              className={`inline-block text-xs mt-2 px-2 py-1 rounded ${
                o.status === 'paid'
                  ? 'bg-green-100 text-green-700'
                  : o.status === 'cancelled'
                  ? 'bg-red-100 text-red-700'
                  : 'bg-yellow-100 text-yellow-700'
              }`}
            >
              {o.status}
            </span>
          </div>
        ))}
      </div>}
    </div>
  );
}