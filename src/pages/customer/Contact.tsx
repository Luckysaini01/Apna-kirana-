import { Link } from 'react-router-dom';
import { OWNER_PHONE } from '../../lib/supabase';

export default function Contact() {
  const phoneDisplay = OWNER_PHONE.replace(/^91/, '+91 ');

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-5 text-2xl font-bold text-gray-900">Contact apna Kirana</h1>
      <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <a
          href={`tel:${OWNER_PHONE}`}
          className="flex items-center justify-between rounded-xl bg-blue-50 p-4 font-bold text-blue-700"
        >
          <span>Call shop</span>
          <span>{phoneDisplay}</span>
        </a>
        <a
          href={`https://wa.me/${OWNER_PHONE}?text=${encodeURIComponent('Hello apna Kirana, mujhe help chahiye.')}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-xl bg-green-50 p-4 font-bold text-green-700"
        >
          <span>WhatsApp</span>
          <span>Chat now</span>
        </a>
        <Link
          to="/suggestion"
          className="flex items-center justify-between rounded-xl bg-orange-50 p-4 font-bold text-orange-700"
        >
          <span>Product / website suggestion</span>
          <span>Share</span>
        </Link>
      </div>
    </div>
  );
}
