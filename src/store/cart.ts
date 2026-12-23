import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface CartItem {
  product_id: string;
  product_name: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
}

interface CartStore {
  items: CartItem[];
  add: (item: Omit<CartItem, 'amount'>) => void;
  remove: (product_id: string) => void;
  updateQty: (product_id: string, qty: number) => void;
  clear: () => void;
  total: () => number;
  count: () => number;
}

function validQuantity(qty: number): number {
  return Number.isFinite(qty) ? Math.max(1, Math.round(qty * 1000) / 1000) : 1;
}

function validRate(rate: number): number {
  return Number.isFinite(rate) ? Math.max(0, rate) : 0;
}

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      add: (item) => {
        const qty = validQuantity(item.qty);
        const rate = validRate(item.rate);
        const safeItem = { ...item, qty, rate };
        const existing = get().items.find((i) => i.product_id === item.product_id);
        if (existing) {
          set({
            items: get().items.map((i) =>
              i.product_id === item.product_id
                ? { ...i, qty: validQuantity(i.qty + qty), amount: validQuantity(i.qty + qty) * i.rate }
                : i
            ),
          });
        } else {
          set({ items: [...get().items, { ...safeItem, amount: qty * rate }] });
        }
      },
      remove: (product_id) =>
        set({ items: get().items.filter((i) => i.product_id !== product_id) }),
      updateQty: (product_id, qty) =>
        set({
          items: get().items.map((i) =>
            i.product_id === product_id
              ? { ...i, qty: validQuantity(qty), amount: validQuantity(qty) * i.rate }
              : i
          ),
        }),
      clear: () => set({ items: [] }),
      total: () => get().items.reduce((s, i) => s + i.amount, 0),
      count: () => get().items.length,
    }),
    { name: 'kirana_cart' }
  )
);