import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';

type OwnerOrder = {
  id: string;
  order_no: string;
  customer_name: string;
  customer_phone: string;
  total: number;
  status: string;
};

export default function Orders() {
  const [orders, setOrders] = useState<OwnerOrder[]>([]);

  useEffect(() => {
    let active = true;

    supabase
      .from('orders')
      .select('id, order_no, customer_name, customer_phone, total, status')
      .eq('shop_id', SHOP_ID)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          toast.error(error.message);
          return;
        }
        setOrders((data ?? []) as OwnerOrder[]);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Orders</h1>
      <div className="space-y-3">
        {orders.length === 0 && (
          <p className="text-center py-10 text-gray-500">No orders yet</p>
        )}
        {orders.map((order) => (
          <Link
            key={order.id}
            to={`/admin/orders/${order.id}`}
            className="block bg-white p-4 rounded-xl shadow hover:shadow-md"
          >
            <div className="flex justify-between">
              <div>
                <p className="font-semibold">
                  {order.order_no} — {order.customer_name}
                </p>
                <p className="text-sm text-gray-500">📱 {order.customer_phone}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-green-700">₹{order.total}</p>
                <span
                  className={`text-xs px-2 py-0.5 rounded ${
                    order.status === 'new'
                      ? 'bg-red-100 text-red-700'
                      : order.status === 'billed'
                        ? 'bg-blue-100 text-blue-700'
                        : order.status === 'paid'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100'
                  }`}
                >
                  {order.status}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
