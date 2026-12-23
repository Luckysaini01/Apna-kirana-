import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { generateBillFromOrder } from '../../lib/bills';

type OrderItem = {
  id: string;
  product_name: string;
  qty: number;
  unit: string;
  amount: number;
};

type OwnerOrder = {
  id: string;
  order_no: string;
  customer_name: string;
  customer_phone: string;
  pickup_time: string;
  notes: string | null;
  total: number;
  status: string;
  order_items: OrderItem[];
};

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<OwnerOrder | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) return;

    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) {
          toast.error(error.message);
          return;
        }
        setOrder(data as OwnerOrder);
      });
  }, [id]);

  async function handleGenerateBill() {
    if (!id) return;
    setLoading(true);

    try {
      const bill = await generateBillFromOrder(id);
      toast.success(`Bill ${bill.bill_no} created!`);
      navigate(`/admin/bills/${bill.id}`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not generate bill');
    } finally {
      setLoading(false);
    }
  }

  if (!order) return <div className="p-10 text-center">Loading...</div>;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-4">Order {order.order_no}</h1>

      <div className="bg-white rounded-xl p-4 mb-4">
        <p className="font-semibold">{order.customer_name}</p>
        <p className="text-sm text-gray-600">📱 {order.customer_phone}</p>
        <p className="text-sm text-gray-600">🕐 Pickup: {order.pickup_time}</p>
        {order.notes && <p className="text-sm text-gray-600">📝 {order.notes}</p>}
      </div>

      <div className="bg-white rounded-xl p-4 mb-4">
        <h3 className="font-semibold mb-2">Items</h3>
        {order.order_items.map((item) => (
          <div
            key={item.id}
            className="flex justify-between py-1 text-sm border-b last:border-0"
          >
            <span>
              {item.product_name} × {item.qty} {item.unit}
            </span>
            <span>₹{item.amount}</span>
          </div>
        ))}
        <div className="flex justify-between font-bold pt-3 mt-2 border-t">
          <span>Total</span>
          <span className="text-green-700">₹{order.total}</span>
        </div>
      </div>

      {order.status === 'new' && (
        <button
          onClick={handleGenerateBill}
          disabled={loading}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
        >
          {loading ? 'Generating...' : '⚡ Generate Bill'}
        </button>
      )}

      {order.status === 'billed' && (
        <p className="text-center text-blue-600 font-medium">
          Bill generated — open the bill preview from the order.
        </p>
      )}
    </div>
  );
}
