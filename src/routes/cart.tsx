import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { optionLabel } from "@/lib/options";
import { catalogQuery } from "@/lib/catalog.functions";
import { useCart } from "@/lib/cart";
import { PageHeader } from "@/components/shop";
import { Button } from "@/components/ui/button";
import { useMarket } from "@/lib/market";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your cart — Catalyst Gift Shop" },
      { name: "description", content: "Review your gifts before checkout." },
      { name: "robots", content: "noindex,follow" },
      { property: "og:title", content: "Your cart — Catalyst Gift Shop" },
      { property: "og:description", content: "Review your gifts before checkout." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: CartPage,
});

function CartPage() {
  const { formatPrice } = useMarket();
  const { lines, setQty, remove } = useCart();
  const { data } = useSuspenseQuery(catalogQuery);
  const getProduct = (id: string) => data.products.find((p) => p.id === id);
  const subtotal = lines.reduce((s, l) => s + (getProduct(l.id)?.price ?? 0) * l.qty, 0);

  if (lines.length === 0)
    return (
      <div>
        <PageHeader title="Cart" back={false} />
        <div className="flex flex-col items-center px-5 pt-16 text-center">
          <ShoppingBag className="h-12 w-12 text-gold" strokeWidth={1.2} />
          <p className="mt-4 font-display text-2xl">Your cart is empty</p>
          <Link to="/" className="mt-6 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground">Browse gifts</Link>
        </div>
      </div>
    );

  return (
    <div className="px-4 sm:px-6 py-2 md:py-6">
      <PageHeader title="Your Cart" back={false} />

      <div className="mt-4 lg:grid lg:grid-cols-12 lg:gap-8 items-start">
        {/* Left Column: Cart Items */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3 sm:space-y-4">
          <ul className="space-y-3 sm:space-y-4">
            {lines.map((l) => {
              const p = getProduct(l.id);
              if (!p) return null;
              return (
                <li
                  key={l.key}
                  className="flex min-w-0 gap-3 rounded-2xl border bg-card p-3 shadow-soft transition-shadow hover:shadow-md sm:gap-4 sm:p-4"
                >
                  <img
                    src={p.image}
                    alt={p.name}
                    width={816}
                    height={816}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-border sm:h-20 sm:w-20 lg:h-24 lg:w-24"
                  />
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to="/product/$id"
                          params={{ id: p.id }}
                          className="text-sm sm:text-base font-semibold hover:text-gold transition-colors line-clamp-2"
                        >
                          {p.name}
                        </Link>
                        {optionLabel(l.size, l.photos) && (
                          <p className="mt-1 text-xs text-muted-foreground">{optionLabel(l.size, l.photos)}</p>
                        )}
                      </div>
                      <button
                        aria-label="Remove item"
                        onClick={() => remove(l.key)}
                        className="grid h-8 w-8 place-items-center rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-words font-semibold text-base text-gold sm:text-lg">{formatPrice(p.price * l.qty)}</span>
                      <div className="flex items-center rounded-full bg-secondary">
                        <button
                          aria-label="Decrease quantity"
                          className="p-2 sm:p-2.5 hover:text-foreground transition-colors"
                          onClick={() => setQty(l.key, l.qty - 1)}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">{l.qty}</span>
                        <button
                          aria-label="Increase quantity"
                          className="p-2 sm:p-2.5 hover:text-foreground transition-colors"
                          onClick={() => setQty(l.key, l.qty + 1)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right Column: Order Summary */}
        <div className="mt-6 lg:mt-0 lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
          <div className="space-y-4 rounded-3xl bg-card p-6 shadow-soft border">
            <h2 className="font-display text-2xl font-semibold">Order Summary</h2>

            <div className="space-y-2.5 text-sm pt-2 border-t">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Delivery</span>
                <span className="text-muted-foreground text-xs italic">Confirmed by shop</span>
              </div>
              <div className="flex justify-between border-t pt-3 text-base font-semibold">
                <span>Estimated total</span>
                <span className="text-gold text-lg">{formatPrice(subtotal)}</span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-muted-foreground pt-1">
              Add your recipient’s delivery details before reviewing final payment options.
            </p>

            <div className="space-y-3 pt-2">
              <Button asChild className="h-12 w-full rounded-full font-semibold shadow-sm text-sm sm:text-base">
                <Link to="/checkout">
                  Add delivery information <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-11 w-full rounded-full text-sm">
                <Link to="/support">Contact us about your order</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
