import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { lineKey } from "@/lib/options";
import { useAuth } from "@/lib/use-auth";
import { supabase } from "@/integrations/supabase/client";

export type Line = { key: string; id: string; qty: number; size?: string | undefined; photos?: string[] | undefined };
type Opts = { size?: string | undefined; photos?: string[] | undefined };
type Ctx = {
  lines: Line[];
  add: (id: string, qty?: number, opts?: Opts) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  count: number;
};

const CartCtx = createContext<Ctx | null>(null);
const KEY = "catalyst-cart";

// Cart stores only product ids, chosen options and quantities; prices always come from the server.
export function CartProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [lines, setLines] = useState<Line[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLines((JSON.parse(raw) as Line[]).map((l) => ({ ...l, key: l.key ?? lineKey(l.id, l.size, l.photos) })));
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines, loaded]);

  const setQty = (key: string, qty: number) =>
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.key !== key) : ls.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, 20) } : l))));
  const add = (id: string, qty = 1, opts: Opts = {}) => {
    setLines((ls) => {
      const key = lineKey(id, opts.size, opts.photos);
      const ex = ls.find((l) => l.key === key);
      return ex ? ls.map((l) => (l.key === key ? { ...l, qty: Math.min(l.qty + qty, 20) } : l)) : [...ls, { key, id, qty, ...opts }];
    });
    if (session) {
      void supabase.functions
        .invoke("account-notifications", { body: { event: "cart_added" } })
        .then(({ error }) => {
          if (error) console.warn("Could not send cart notification.", error);
        });
    }
  };
  const remove = (key: string) => setLines((ls) => ls.filter((l) => l.key !== key));
  const clear = () => setLines([]);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  return <CartCtx.Provider value={{ lines, add, setQty, remove, clear, count }}>{children}</CartCtx.Provider>;
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
