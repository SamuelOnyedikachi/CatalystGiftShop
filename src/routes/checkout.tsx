import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import { catalogQuery } from "@/lib/catalog.functions";
import { useCart } from "@/lib/cart";
import { DeliveryCheckout } from "@/components/delivery-checkout";
import { PageHeader } from "@/components/shop";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/checkout")({
  head: () => ({ meta: [
    { title: "Delivery & payment — Catalyst Gift Shop" },
    { name: "description", content: "Enter your recipient’s international delivery address and review your gifts before payment." },
    { name: "robots", content: "noindex,follow" },
    { property: "og:title", content: "Delivery & payment — Catalyst Gift Shop" },
    { property: "og:description", content: "Review recipient details and country-specific delivery requirements before paying for your gifts." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { lines } = useCart();
  const { data } = useSuspenseQuery(catalogQuery);
  const items = lines.flatMap((line) => {
    const product = data.products.find((p) => p.id === line.id);
    return product ? [{ id: line.key, name: product.name, qty: line.qty, price: product.price, size: line.size, photos: line.photos }] : [];
  });
  if (items.length === 0)
    return (
      <div className="px-4 sm:px-6 py-2 md:py-6 max-w-2xl mx-auto">
        <PageHeader title="Delivery & payment" />
        <div className="mt-4 flex flex-col items-center gap-4 rounded-3xl border bg-card p-4 text-center shadow-soft sm:p-8">
          <ShoppingBag className="h-12 w-12 text-gold" />
          <h2 className="font-display text-2xl font-semibold">Your cart is empty</h2>
          <p className="text-sm text-muted-foreground">Add items to your cart to proceed with delivery and checkout.</p>
          <Button asChild className="rounded-full px-6">
            <Link to="/">Browse gifts</Link>
          </Button>
        </div>
      </div>
    );

  if (items.length !== lines.length || lines.some((line) => !data.products.find((p) => p.id === line.id)?.inStock))
    return (
      <div className="px-4 sm:px-6 py-2 md:py-6 max-w-2xl mx-auto">
        <PageHeader title="Delivery & payment" />
        <div className="mt-4 space-y-4 rounded-3xl border bg-card p-4 shadow-soft sm:p-8">
          <p className="text-destructive font-medium">Some gifts are no longer available. Please update your cart before continuing.</p>
          <Button asChild className="rounded-full">
            <Link to="/cart">Return to cart</Link>
          </Button>
        </div>
      </div>
    );

  return (
    <div className="px-4 sm:px-6 py-2 md:py-6 max-w-3xl mx-auto">
      <PageHeader title="Delivery & payment" />
      <div className="mt-4 rounded-3xl border bg-card p-4 shadow-soft sm:p-6 lg:p-8">
        <DeliveryCheckout items={items} />
      </div>
    </div>
  );
}
