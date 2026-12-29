import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Line = {
  key: string; productId: number; name: string; sizeId: number | null; addOnIds: number[];
  detail: string; price: number; qty: number;
};
// crypto.randomUUID is missing on plain http (testing from a phone), so build a v4 id by hand.
const uuid = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
  (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));

type Cart = { checkoutKey: string | null; startCheckout: () => string; clear: () => void; lines: Line[]; add: (line: Omit<Line, "key">) => void; setQty: (key: string, qty: number) => void };

// Prices here are for display only. The server recalculates them at checkout.
export const useCart = create<Cart>()(
  persist(
    (set, get) => ({
      lines: [],
      // Same key on every retry of one cart, so the server creates only one order.
      checkoutKey: null,
      startCheckout: () => {
        const key = get().checkoutKey ?? uuid();
        set({ checkoutKey: key });
        return key;
      },
      clear: () => set({ lines: [], checkoutKey: null }),
      add: (line) => set(({ lines }) => {
        const key = `${line.productId}:${line.sizeId}:${[...line.addOnIds].sort().join(",")}`;
        const old = lines.find((l) => l.key === key);
        const next = { ...line, key, qty: Math.min(50, line.qty + (old?.qty ?? 0)) };
        return { checkoutKey: null, lines: old ? lines.map((l) => (l.key === key ? next : l)) : [...lines, next] };
      }),
      setQty: (key, qty) => set(({ lines }) => ({
        checkoutKey: null,
        lines: qty < 1 ? lines.filter((l) => l.key !== key)
          : lines.map((l) => (l.key === key ? { ...l, qty: Math.min(50, qty) } : l)),
      })),
    }),
    { name: "cart-v1" },
  ),
);
