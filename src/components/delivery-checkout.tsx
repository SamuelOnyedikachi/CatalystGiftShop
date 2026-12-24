import { useState } from "react";
import { ArrowLeft, ExternalLink, MessageCircle, Pencil, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeliveryForm } from "@/components/delivery-form";
import { deliverySchema, deliverySummary, deliveryMessage, emptyDelivery, type DeliveryDetails } from "@/lib/delivery";
import { formatPrice, SUPPORT } from "@/lib/catalog";
import { PAYSTACK_PAYMENT_URL } from "@/lib/payment";
import { useMarket } from "@/lib/market";

export type CheckoutItem = { id: string; name: string; qty: number; price: number; size?: string | undefined; photos?: string[] | undefined };
const itemName = (item: CheckoutItem) => item.size ? `${item.name} (ring size ${item.size} US)` : item.name;

export function DeliveryCheckout({ items }: { items: CheckoutItem[] }) {
  const { formatPrice: formatMarketPrice, currency } = useMarket();
  const [draft, setDraft] = useState<DeliveryDetails>();
  const [reviewedCart, setReviewedCart] = useState<string>();
  const cartKey = JSON.stringify(items);
  const ready = draft && reviewedCart === cartKey && deliverySchema.safeParse(draft).success;
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const review = (details: DeliveryDetails) => {
    const result = deliverySchema.safeParse(details);
    if (!result.success) return;
    setDraft(result.data);
    setReviewedCart(cartKey);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const edit = () => {
    setReviewedCart(undefined);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  if (!ready || !draft) return <DeliveryForm initial={draft ?? emptyDelivery} onReview={review} />;

  const request = deliveryMessage(draft, items.flatMap((item) => [`${item.qty} × ${itemName(item)} — ${formatPrice(item.price * item.qty)}`, ...(item.photos ?? []).map((url, i) => `   Customisation photo ${i + 1}: ${url}`)]));
  const whatsappUrl = `https://wa.me/${SUPPORT.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(request)}`;

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold">Delivery details</h2>
          <Button variant="ghost" onClick={edit}><Pencil /> Edit</Button>
        </div>
        <p className="text-sm">{draft.customerName}<br />{draft.email}</p>
        <div className="flex gap-3 border-t pt-3">
          <MapPin className="mt-1 h-5 w-5 shrink-0 text-gold" />
          <p className="whitespace-pre-line break-words text-sm leading-relaxed">{deliverySummary(draft)}</p>
        </div>
        {draft.preferences && <p className="break-words text-sm"><span className="font-medium">Delivery preferences: </span>{draft.preferences}</p>}
        {draft.giftMessage && <p className="break-words text-sm"><span className="font-medium">Gift message: </span>{draft.giftMessage}</p>}
      </section>
      <section className="space-y-3 border-t pt-5">
        <h2 className="font-display text-2xl font-semibold">Your gifts</h2>
        <ul className="space-y-3 text-sm">{items.map((item) => <li key={item.id} className="flex justify-between gap-4"><span className="min-w-0 break-words">{item.qty} × {itemName(item)}{item.photos?.length ? ` · ${item.photos.length} photo(s)` : ""}</span><span className="shrink-0">{formatMarketPrice(item.price * item.qty)}</span></li>)}</ul>
        <div className="flex flex-wrap justify-between gap-2 border-t pt-3 font-semibold"><span>Estimated gift subtotal</span><span className="shrink-0">{formatMarketPrice(subtotal)}</span></div>
        <p className="text-sm text-muted-foreground">Approximate display conversion from NGN to {currency}. The shop will confirm the final NGN amount, delivery cost and payment total.</p>
      </section>
      <section className="space-y-3 border-t pt-5">
        <h2 className="font-display text-2xl font-semibold">Payment options</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">Send your delivery request to the shop on WhatsApp. Please wait for confirmation of availability, delivery cost and the final total before paying.</p>
        <Button asChild variant="outline" className="h-12 w-full"><a href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle /> Send delivery request</a></Button>
        <Button asChild className="h-12 w-full"><a href={PAYSTACK_PAYMENT_URL} target="_blank" rel="noopener noreferrer">Pay with Paystack <ExternalLink /></a></Button>
        <p className="text-sm leading-relaxed text-muted-foreground">The Paystack payment page charges in NGN. Payment is confirmed after verification. Your cart stays saved until your order is arranged.</p>
        <p className="text-sm leading-relaxed text-muted-foreground">We’ll send you a package tracking link once your gift is dispatched.</p>
      </section>
      <Button variant="ghost" onClick={edit}><ArrowLeft /> Back to delivery details</Button>
    </div>
  );
}
