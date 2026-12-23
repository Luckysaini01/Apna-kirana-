import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { registerCustomer, loginCustomer } from '../../lib/customerAuth';
import { isValidIndianPhone, isValidPin } from '../../lib/validation';

export default function Auth() {
  const [tab, setTab] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tab === 'register' && name.trim().length < 2) {
      toast.error('Please enter your name');
      return;
    }
    if (!isValidIndianPhone(phone)) {
      toast.error('Enter a valid 10-digit Indian phone number');
      return;
    }
    if (!isValidPin(pin)) {
      toast.error('PIN must be exactly 4 digits');
      return;
    }
    setLoading(true);
    try {
      if (tab === 'register') await registerCustomer(name, phone, pin);
      else await loginCustomer(phone, pin);
      toast.success('Welcome!');
      navigate(-1);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-10 p-6 bg-white rounded-xl shadow">
      <h1 className="text-xl font-bold text-center mb-6">🏪 Lucky Kirana</h1>

      <div className="flex mb-6 bg-gray-100 rounded-lg p-1">
        <button
          onClick={() => setTab('register')}
          className={`flex-1 py-2 rounded text-sm font-medium ${tab === 'register' ? 'bg-white shadow' : ''}`}
        >
          Register
        </button>
        <button
          onClick={() => setTab('login')}
          className={`flex-1 py-2 rounded text-sm font-medium ${tab === 'login' ? 'bg-white shadow' : ''}`}
        >
          Login
        </button>
      </div>

      <form onSubmit={submit} className="space-y-3">
        {tab === 'register' && (
          <input
            aria-label="Your name"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border p-3 rounded-lg"
            required
          />
        )}
        <input
          type="tel"
          inputMode="numeric"
          aria-label="Phone number"
          placeholder="10-digit phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
          className="w-full border p-3 rounded-lg"
          required
        />
        <input
          type="password"
          inputMode="numeric"
          aria-label="Four digit PIN"
          placeholder="4-digit PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          className="w-full border p-3 rounded-lg"
          required
        />
        <button
          disabled={loading}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
        >
          {loading ? 'Please wait...' : tab === 'register' ? 'Register' : 'Login'}
        </button>
      </form>
    </div>
  );
}
