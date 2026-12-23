import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useCustomerAuth } from '../../hooks/useCustomerAuth';
import { useCart } from '../../store/cart';
import { placeOrder } from '../../lib/orders';
import { isValidPositiveQuantity } from '../../lib/validation';

export default function Checkout() {
  const { customer, loading } = useCustomerAuth();
  const { items, total, clear } = useCart();
  const navigate = useNavigate();
  const [pickupTime, setPickupTime] = useState('6:00 PM');
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!loading && !customer) navigate('/auth');
  }, [customer, loading, navigate]);

  async function handlePlace() {
    if (!customer) return;
    if (items.length === 0) return toast.error('Cart khaali hai');
    if (!pickupTime.trim()) return toast.error('Please enter a pickup time');
    if (items.some((item) => !isValidPositiveQuantity(item.qty))) {
      return toast.error('Cart contains an invalid quantity');
    }
    setPlacing(true);
    try {
      const order = await placeOrder({
        sessionToken: customer.session_token,
        customerName: customer.name,
        customerPhone: customer.phone,
        pickupTime,
        notes,
        items,
      });
      clear();
      toast.success('Order placed! WhatsApp khul raha hai...');
      navigate(`/success/${order.id}`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Could not place order');
    } finally {
      setPlacing(false);
    }
  }

  if (loading || !customer) return <div className="text-center py-10">Loading...</div>;

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-4 text-2xl font-black text-gray-900">Checkout</h1>

      <section className="mb-4 rounded-2xl border border-green-100 bg-green-50 p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-green-600 text-lg font-bold text-white">
            {customer.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-green-700">Ordering as</p>
            <p className="font-bold text-gray-900">{customer.name}</p>
            <p className="text-sm text-gray-600">{customer.phone}</p>
          </div>
        </div>
      </section>

      <div className="bg-white rounded-lg p-4 space-y-3">
        <label className="block text-sm font-medium text-gray-700">
          Pickup time
          <input
            aria-label="Pickup time"
            value={pickupTime}
            onChange={(e) => setPickupTime(e.target.value)}
            className="mt-1 w-full border p-3 rounded-lg"
            required
          />
        </label>
        <label className="block text-sm font-medium text-gray-700">
          Notes <span className="font-normal text-gray-500">(optional)</span>
          <textarea
            aria-label="Order notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full border p-3 rounded-lg"
            rows={2}
          />
        </label>
      </div>

      <div className="bg-white rounded-lg p-4 mt-4">
        <p className="text-sm font-medium mb-2">Order Summary</p>
        {items.map((i) => (
          <div key={i.product_id} className="flex justify-between text-sm py-1">
            <span>{i.product_name} × {i.qty}</span>
            <span>₹{i.amount}</span>
          </div>
        ))}
        <div className="flex justify-between font-bold border-t pt-2 mt-2">
          <span>Total</span>
          <span>₹{total()}</span>
        </div>
      </div>

      <button
        onClick={handlePlace}
        disabled={placing}
        className="w-full mt-4 bg-green-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
      >
        {placing ? 'Placing...' : '📱 Place Order & Send WhatsApp'}
      </button>
    </div>
  );
}