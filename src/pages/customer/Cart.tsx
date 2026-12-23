import { useNavigate } from 'react-router-dom';
import { useCart } from '../../store/cart';

export default function Cart() {
  const { items, remove, updateQty, total } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-50 text-4xl">🛒</div>
        <h1 className="mt-4 text-xl font-bold text-gray-900">Your cart is empty</h1>
        <p className="mt-2 mb-5 text-sm text-gray-500">Add daily essentials and they will appear here.</p>
        <button
          onClick={() => navigate('/')}
          className="rounded-xl bg-green-600 px-6 py-3 font-bold text-white"
        >
          Browse Groceries
        </button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">Your Cart</h1>
      <div className="bg-white rounded-lg divide-y">
        {items.map((i) => (
          <div key={i.product_id} className="p-4 flex items-center gap-3">
            <div className="flex-1">
              <p className="font-medium">{i.product_name}</p>
              <p className="text-sm text-gray-500">₹{i.rate} / {i.unit}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => updateQty(i.product_id, Math.max(1, i.qty - 1))}
                className="h-11 w-11 border rounded-lg text-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
                aria-label={`Decrease quantity of ${i.product_name}`}
              >
                −
              </button>
              <span className="w-10 text-center" aria-live="polite">{i.qty}</span>
              <button
                onClick={() => updateQty(i.product_id, i.qty + 1)}
                className="h-11 w-11 border rounded-lg text-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
                aria-label={`Increase quantity of ${i.product_name}`}
              >
                +
              </button>
            </div>
            <span className="font-semibold w-16 text-right">₹{i.amount}</span>
            <button
              onClick={() => {
                if (window.confirm(`Remove ${i.product_name} from your cart?`)) remove(i.product_id);
              }}
              className="h-11 w-11 text-red-500 text-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              aria-label={`Remove ${i.product_name}`}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <div className="mt-4 bg-white rounded-lg p-4 flex justify-between items-center">
        <span className="font-semibold">Total</span>
        <span className="text-xl font-bold text-green-700">₹{total()}</span>
      </div>
      <button
        onClick={() => navigate('/checkout')}
        className="w-full mt-4 bg-green-600 text-white py-3 rounded-lg font-semibold"
      >
        Proceed to Checkout →
      </button>
    </div>
  );
}