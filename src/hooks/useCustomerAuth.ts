import { useEffect, useState } from 'react';
import { getSession } from '../lib/customerAuth';

type CustomerSession = ReturnType<typeof getSession>;

export function useCustomerAuth() {
  const [customer, setCustomer] = useState<CustomerSession>(() => getSession());

  useEffect(() => {
    const refreshSession = () => setCustomer(getSession());
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'customer_session') refreshSession();
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('customer-auth-changed', refreshSession);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('customer-auth-changed', refreshSession);
    };
  }, []);

  return { customer, loading: false };
}
