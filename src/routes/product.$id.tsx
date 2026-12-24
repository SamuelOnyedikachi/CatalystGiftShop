import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, Minus, Plus, Check, ImagePlus, Loader2, X } from "lucide-react";
import { isCustomisable, isRing, MAX_PHOTOS, RING_SIZES } from "@/lib/options";
import { uploadCustomPhoto } from "@/lib/uploads.functions";
import { toast } from "sonner";
import { catalogQuery } from "@/lib/catalog.functions";
import { useCart } from "@/lib/cart";
import { haptic } from "@/lib/telegram";
import { ProductGallery } from "@/components/product-gallery";
import { useMarket } from "@/lib/market";
import { canonicalUrl, cleanMetaText } from "@/lib/seo";

export const Route = createFileRoute("/product/$id")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(catalogQuery);
    const p = data.products.find((x) => x.id === params.id);
    if (!p) throw notFound();
    return { id: p.id, name: p.name, image: p.image };
  },
  head: ({ loaderData }) => {
    const name = loaderData?.name ?? "Thoughtful Gift";
    const title = cleanMetaText(`${name} | Catalyst Gift Shop`, 62);
    const description = cleanMetaText(
      `Shop ${name} at Catalyst Gift Shop. Beautifully presented and available for delivery across Nigeria and worldwide.`,
    );
    const url = canonicalUrl(`/product/${loaderData?.id ?? ""}`);
    const image = loaderData?.image ? canonicalUrl(loaderData.image) : undefined;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: ProductPage,
});

function ProductPage() {
  const { formatPrice } = useMarket();
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(catalogQuery);
  const p = data.products.find((x) => x.id === id);
  const cat = data.categories.find((c) => c.slug === p?.category);
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const { add } = useCart();

  if (!p) throw notFound();
  const ring = isRing(p);
  const custom = isCustomisable(p);
  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
        const fd = new FormData();
        fd.append("file", file);
        const { url } = await uploadCustomPhoto({ data: fd });
        setPhotos((ps) => [...ps, url]);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };
  const addToCart = () => {
    if (ring && !size) {
      toast.error("Please choose a ring size");
      document.getElementById("ring-size")?.focus();
      return;
    }
    add(p.id, qty, {
      size: ring ? size : undefined,
      photos: custom && photos.length ? photos : undefined,
    });
    haptic();
    toast.success(`${p.name} added to cart`);
    setPhotos([]);
  };

  return (
    <div className="w-full px-4 pt-2 pb-24 sm:px-6 md:px-6 md:py-6 md:pb-6">
      <div className="md:grid md:grid-cols-12 md:gap-8 lg:gap-12 items-start">
        {/* Left Column: Product Gallery */}
        <div className="min-w-0 md:col-span-6 lg:col-span-7">
          <div className="relative overflow-hidden rounded-3xl shadow-soft">
            <ProductGallery key={p.id} product={p} />
            <button
              onClick={() => history.back()}
              aria-label="Back"
              className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-background/90 shadow-soft hover:bg-background transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Right Column: Product Details & Purchase Actions */}
        <div className="mt-4 min-w-0 space-y-4 md:col-span-6 md:mt-0 lg:col-span-5">
          <div className="rounded-3xl bg-background md:bg-card md:border md:shadow-soft px-5 py-6 md:p-8 space-y-5">
            {cat && (
              <Link
                to="/category/$slug"
                params={{ slug: cat.slug }}
                className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground transition-colors font-medium"
              >
                {cat.name}
              </Link>
            )}
            <h1 className="break-words font-display text-2xl font-semibold leading-tight sm:text-3xl xl:text-4xl">
              {p.name}
            </h1>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-words text-2xl font-semibold text-gold sm:text-3xl">{formatPrice(p.price)}</p>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${p.inStock ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}
              >
                {p.inStock ? "● In stock" : "● Sold out"}
              </span>
            </div>
            <p className="leading-relaxed text-muted-foreground text-sm sm:text-base">
              {p.description}
            </p>

            {ring && (
              <div className="space-y-1.5 pt-2">
                <label htmlFor="ring-size" className="text-sm font-medium">
                  Ring size (US)
                </label>
                <select
                  id="ring-size"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="h-11 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <option value="">Choose a size</option>
                  {RING_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {custom && (
              <div className="space-y-2 pt-2">
                <label htmlFor="custom-photos" className="text-sm font-medium">
                  Photos for customisation{" "}
                  <span className="text-xs text-muted-foreground">
                    (up to {MAX_PHOTOS}, 5MB each)
                  </span>
                </label>
                {photos.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {photos.map((url) => (
                      <div key={url} className="relative">
                        <img
                          src={url}
                          alt="Your uploaded photo"
                          className="h-16 w-16 rounded-lg object-cover ring-1 ring-border"
                        />
                        <button
                          aria-label="Remove photo"
                          onClick={() => setPhotos((ps) => ps.filter((u) => u !== url))}
                          className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-background shadow-soft hover:bg-destructive hover:text-destructive-foreground transition-colors"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {photos.length < MAX_PHOTOS && (
                  <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-input bg-card hover:bg-secondary/50 transition-colors text-sm">
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4 text-gold" />
                    )}
                    {uploading ? "Uploading…" : "Add photos"}
                    <input
                      id="custom-photos"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/heic"
                      multiple
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        onFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            )}

            <ul className="space-y-2.5 text-sm pt-2 border-t">
              {[
                "International delivery",
                "Gift message included",
                "Hand-checked before dispatch",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2.5 text-muted-foreground">
                  <Check className="h-4 w-4 text-gold shrink-0" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          {/* Separate purchase card, placed immediately after the product details card. */}
          <div className="purchase-card w-full rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
            <div className="purchase-controls">
              <div className="flex shrink-0 items-center rounded-full bg-secondary">
                <button
                  aria-label="Decrease"
                  className="p-3 transition-colors hover:text-foreground"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-semibold">{qty}</span>
                <button
                  aria-label="Increase"
                  className="p-3 transition-colors hover:text-foreground"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                disabled={!p.inStock || uploading}
                onClick={addToCart}
                className="min-h-12 min-w-0 whitespace-nowrap rounded-full bg-primary px-3 py-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-95 active:scale-[0.98] disabled:opacity-40"
              >
                {p.inStock ? `Add · ${formatPrice(p.price * qty)}` : "Unavailable"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
