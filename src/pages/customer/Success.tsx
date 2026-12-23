import { useParams, useNavigate } from 'react-router-dom';

export default function Success() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div className="max-w-md mx-auto text-center py-16">
      <div className="text-6xl mb-4">✅</div>
      <h1 className="text-2xl font-bold mb-2">Order Placed!</h1>
      <p className="text-gray-600 mb-1">Order ID: #{id?.slice(0, 8)}</p>
      <p className="text-sm text-gray-500 mb-8">
        Owner ko WhatsApp pe order bhej diya gaya hai. Bill aapko WhatsApp pe aayega.
      </p>
      <button
        onClick={() => navigate('/')}
        className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold"
      >
        Order More
      </button>
    </div>
  );
}