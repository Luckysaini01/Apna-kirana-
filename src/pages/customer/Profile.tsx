import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '../../lib/supabase';
import { logoutCustomer } from '../../lib/customerAuth';
import { useCustomerAuth } from '../../hooks/useCustomerAuth';

type ProfileData = {
  id: string;
  customer_code: string;
  name: string;
  phone: string;
  address: string;
};

type OrderSummary = {
  id: string;
  order_no: string;
  total: number;
  status: string;
  created_at: string;
};

export default function Profile() {
  const { customer } = useCustomerAuth();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!customer) return;

    async function loadProfile() {
      const [{ data: profileData, error: profileError }, { data: orderData, error: orderError }] =
        await Promise.all([
          supabase.rpc('get_customer_profile', { p_session_token: customer.session_token }),
          supabase.rpc('get_customer_orders', { p_session_token: customer.session_token }),
        ]);

      if (profileError) {
        toast.error(profileError.message);
        return;
      }
      if (orderError) {
        toast.error(orderError.message);
        return;
      }

      const profileValue = profileData as ProfileData;
      setProfile(profileValue);
      setName(profileValue.name);
      setAddress(profileValue.address);
      setOrders(((orderData ?? []) as OrderSummary[]).slice(0, 5));
    }

    void loadProfile();
  }, [customer]);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!customer) return;
    setSaving(true);
    try {
      const { data, error } = await supabase.rpc('update_customer_profile', {
        p_session_token: customer.session_token,
        p_name: name,
        p_address: address,
      });
      if (error) throw error;

      const profileValue = data as ProfileData;
      setProfile(profileValue);
      setName(profileValue.name);
      setAddress(profileValue.address);
      setEditing(false);

      const session = JSON.parse(localStorage.getItem('customer_session') ?? '{}');
      localStorage.setItem('customer_session', JSON.stringify({
        ...session,
        name: profileValue.name,
      }));
      window.dispatchEvent(new Event('customer-auth-changed'));
      toast.success('Profile updated');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not update profile');
    } finally {
      setSaving(false);
    }
  }

  function handleLogout() {
    logoutCustomer();
  }

  if (!customer) {
    return (
      <div className="py-12 text-center">
        <p className="mb-3 text-gray-500">Profile dekhne ke liye login karein</p>
        <Link to="/auth" className="rounded-lg bg-green-600 px-5 py-3 font-bold text-white">
          Login
        </Link>
      </div>
    );
  }

  const completedOrders = orders.filter((order) => order.status === 'paid').length;
  const totalSpent = orders
    .filter((order) => order.status === 'paid')
    .reduce((sum, order) => sum + Number(order.total), 0);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-5 text-2xl font-bold text-gray-900">My Profile</h1>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-green-600 text-xl font-bold text-white">
              {(profile?.name || customer.name).charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-lg font-bold">{profile?.name || customer.name}</p>
              <p className="text-sm text-gray-500">{profile?.customer_code || customer.customer_code}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEditing((current) => !current)}
            className="rounded-lg border border-green-600 px-3 py-2 text-sm font-bold text-green-700"
          >
            {editing ? 'Cancel' : 'Edit'}
          </button>
        </div>

        {editing ? (
          <form onSubmit={saveProfile} className="mt-5 grid gap-3">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Full name"
              className="rounded-lg border p-3"
              required
            />
            <textarea
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Delivery / pickup address"
              rows={3}
              className="rounded-lg border p-3"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-green-600 py-3 font-bold text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        ) : (
          <div className="mt-5 grid gap-2 text-sm">
            <div className="flex justify-between border-b py-2">
              <span className="text-gray-500">Phone</span>
              <span className="font-semibold">{profile?.phone || customer.phone}</span>
            </div>
            <div className="flex justify-between border-b py-2">
              <span className="text-gray-500">Address</span>
              <span className="ml-4 max-w-[65%] text-right font-semibold">
                {profile?.address || 'Not added'}
              </span>
            </div>
          </div>
        )}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-500">Recent paid orders</p>
          <p className="mt-1 text-2xl font-bold text-green-700">{completedOrders}</p>
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm">
          <p className="text-xs text-gray-500">Recent spent</p>
          <p className="mt-1 text-2xl font-bold text-green-700">₹{totalSpent}</p>
        </div>
      </section>

      <section className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold">Recent Orders</h2>
          <Link to="/my-orders" className="text-sm font-bold text-green-700">View all</Link>
        </div>
        {orders.length === 0 ? (
          <p className="py-5 text-center text-sm text-gray-500">No orders yet</p>
        ) : (
          <div className="space-y-2">
            {orders.map((order) => (
              <div key={order.id} className="flex items-center justify-between rounded-lg border px-3 py-3">
                <div>
                  <p className="font-semibold">{order.order_no}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(order.created_at).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-green-700">₹{order.total}</p>
                  <p className="text-xs capitalize text-gray-500">{order.status}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <button
        type="button"
        onClick={handleLogout}
        className="mt-4 w-full rounded-lg border border-red-200 bg-red-50 py-3 font-bold text-red-700"
      >
        Logout
      </button>
    </div>
  );
}
