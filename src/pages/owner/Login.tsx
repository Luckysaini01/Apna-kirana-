import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';

export default function OwnerLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const { data: owner, error: ownerError } = await supabase
        .from('shop_owners')
        .select('shop_id')
        .eq('user_id', data.user.id)
        .eq('shop_id', SHOP_ID)
        .maybeSingle();

      if (ownerError) throw ownerError;
      if (!owner) {
        await supabase.auth.signOut();
        throw new Error('This account is not assigned to this shop.');
      }

      toast.success('Welcome Owner!');
      navigate('/admin/dashboard');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form
        onSubmit={handleLogin}
        className="bg-white p-8 rounded-xl shadow w-80 space-y-3"
      >
        <h1 className="text-xl font-bold text-center mb-3">Owner Login</h1>
        <input
          type="email"
          placeholder="Owner email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="w-full border p-3 rounded-lg"
          required
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full border p-3 rounded-lg"
          required
        />
        <button
          disabled={loading}
          className="w-full bg-green-600 text-white py-3 rounded-lg font-semibold disabled:opacity-50"
        >
          {loading ? 'Signing in...' : 'Login'}
        </button>
      </form>
    </div>
  );
}
