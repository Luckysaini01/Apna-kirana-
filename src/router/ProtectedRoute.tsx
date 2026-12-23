import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase, SHOP_ID } from '../lib/supabase';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const [isOwner, setIsOwner] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;

    async function checkOwner() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        if (active) setIsOwner(false);
        return;
      }

      const { data } = await supabase
        .from('shop_owners')
        .select('shop_id')
        .eq('user_id', session.user.id)
        .eq('shop_id', SHOP_ID)
        .maybeSingle();

      if (active) setIsOwner(Boolean(data));
    }

    checkOwner();
    return () => {
      active = false;
    };
  }, []);

  if (isOwner === null) {
    return <div className="p-8 text-center">Loading...</div>;
  }

  if (!isOwner) {
    return <Navigate to="/admin/login" replace />;
  }

  return children;
}
