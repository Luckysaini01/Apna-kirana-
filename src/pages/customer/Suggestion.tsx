import { useState } from 'react';
import { toast } from 'sonner';
import { supabase, SHOP_ID } from '../../lib/supabase';
import { useCustomerAuth } from '../../hooks/useCustomerAuth';

export default function Suggestion() {
  const { customer } = useCustomerAuth();
  const [type, setType] = useState<'product' | 'service' | 'website' | 'other'>('product');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (message.trim().length < 5) {
      toast.error('Please write at least 5 characters');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('customer_suggestions').insert({
        shop_id: SHOP_ID,
        customer_name: customer?.name ?? null,
        customer_phone: customer?.phone ?? null,
        type,
        message: message.trim(),
      });
      if (error) throw error;
      toast.success('Suggestion submitted. Thank you!');
      setMessage('');
      setType('product');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Could not submit suggestion');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-2 text-2xl font-bold text-gray-900">Suggestion / Feedback</h1>
      <p className="mb-5 text-sm text-gray-500">
        Jo product ya service add karni hai, yahan batao.
      </p>
      <form onSubmit={submit} className="rounded-2xl bg-white p-5 shadow-sm">
        <label className="block text-sm font-semibold text-gray-700">
          Suggestion type
          <select
            value={type}
            onChange={(event) => setType(event.target.value as typeof type)}
            className="mt-2 w-full rounded-lg border p-3"
          >
            <option value="product">Add product / item</option>
            <option value="service">Add service</option>
            <option value="website">Website improvement</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="mt-4 block text-sm font-semibold text-gray-700">
          Details
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Example: Tata chocolate, 1 litre milk, delivery timing..."
            rows={5}
            className="mt-2 w-full resize-none rounded-lg border p-3"
            required
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="mt-4 w-full rounded-lg bg-green-600 py-3 font-bold text-white disabled:opacity-50"
        >
          {submitting ? 'Submitting...' : 'Submit Suggestion'}
        </button>
      </form>
    </div>
  );
}
