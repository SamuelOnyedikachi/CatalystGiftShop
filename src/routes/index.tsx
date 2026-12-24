import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Search, ArrowRight, Star, Grid2X2 } from "lucide-react";
import { catalogQuery } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/shop";
import { canonicalUrl } from "@/lib/seo";
import flowers from "@/assets/flowers.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Catalyst Gift Shop | Flowers, Gift Boxes & Worldwide Delivery" },
      { name: "description", content: "Send flowers, cakes, gift boxes and thoughtful presents with Catalyst Gift Shop. Beautifully wrapped and delivered across Nigeria and worldwide." },
      { property: "og:title", content: "Catalyst Gift Shop | Thoughtful Gifts Delivered Worldwide" },
      { property: "og:description", content: "Shop beautiful flowers, curated gift boxes, cakes and thoughtful presents, carefully wrapped for delivery across Nigeria and worldwide." },
      { property: "og:url", content: canonicalUrl("/") },
      { property: "og:type", content: "website" },
      { property: "og:image", content: canonicalUrl(flowers) },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Catalyst Gift Shop | Thoughtful Gifts Delivered Worldwide" },
      { name: "twitter:description", content: "Shop beautiful flowers, curated gift boxes, cakes and thoughtful presents, carefully wrapped for delivery worldwide." },
      { name: "twitter:image", content: canonicalUrl(flowers) },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/") }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: Index,
});

export function Index() {
  const { data } = useSuspenseQuery(catalogQuery);
  const [categoryPage, setCategoryPage] = useState(0);
  const categoryRailRef = useRef<HTMLDivElement>(null);

  return (
    <div className="space-y-12 sm:space-y-16 md:space-y-20 pt-2 sm:pt-4">
      {/* 1. Grand Editorial Hero Section */}
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="relative mx-auto aspect-[1.71] w-full max-w-[980px] min-h-[220px] overflow-hidden rounded-[1.35rem] border border-white/80 bg-[#e9e0d1] text-[#211b17] shadow-[0_16px_42px_rgba(56,43,29,0.14)] sm:rounded-[1.75rem]">
          <img
            src={flowers}
            alt="Pink roses and cream peonies wrapped as a gift bouquet"
            className="absolute inset-0 h-full w-full object-cover object-[center_45%]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#f7f0e5]/45 via-[#f7f0e5]/12 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#f7f0e5]/80 via-[#f7f0e5]/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-[6%] pb-[6.5%] pt-12">
            <p className="mb-1.5 text-[9px] font-medium uppercase tracking-[0.24em] text-[#554d42] sm:text-[11px]">
              DELIVERED WORLDWIDE
            </p>
            <h1 className="catalyst-hero-title text-[clamp(1.7rem,7.4vw,4.75rem)] font-normal leading-[1.02] tracking-[-0.04em] text-[#211b17] [text-shadow:0_1px_1px_rgba(255,255,255,0.28)]">
              Gifts that arrive<br />beautifully.
            </h1>
          </div>
        </div>
      </section>

      {/* 2. Swipeable category carousel */}
      <section className="space-y-3 px-4 sm:px-6 lg:px-8 sm:space-y-4">
        <div className="flex items-end justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="font-display text-xl font-semibold text-foreground sm:text-2xl">Shop by category</h2>
          <span className="pb-1 text-xs text-muted-foreground">Swipe to explore</span>
        </div>

        <div className="flex min-h-3 items-center justify-center gap-2" aria-label="Category carousel pages">
          {Array.from({ length: 5 }, (_, page) => (
            <button
              key={page}
              type="button"
              aria-label={`Show category page ${page + 1}`}
              aria-current={categoryPage === page ? "page" : undefined}
              onClick={() => {
                const rail = categoryRailRef.current;
                if (!rail) return;
                const maxScroll = rail.scrollWidth - rail.clientWidth;
                rail.scrollTo({ left: (maxScroll * page) / 4, behavior: "smooth" });
                setCategoryPage(page);
              }}
              className={`h-2 rounded-full transition-all ${categoryPage === page ? "w-7 bg-slate-950" : "w-2 bg-slate-300 hover:bg-slate-400"}`}
            />
          ))}
        </div>

        <div
          ref={categoryRailRef}
          onScroll={(event) => {
            const rail = event.currentTarget;
            const maxScroll = rail.scrollWidth - rail.clientWidth;
            if (maxScroll > 0) setCategoryPage(Math.round((rail.scrollLeft / maxScroll) * 4));
          }}
          className="flex snap-x snap-mandatory items-start gap-2.5 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-3"
        >
          {data.categories.map((c) => (
            <Link
              key={c.slug}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="group flex w-20 shrink-0 snap-start flex-col items-center gap-1.5 text-center"
            >
              <div className="relative grid aspect-square w-16 place-items-center overflow-hidden rounded-full bg-amber-100 ring-1 ring-amber-200 transition-all group-hover:scale-[1.04] group-hover:ring-gold sm:w-20">
                <img
                  src={c.image}
                  alt={c.name}
                  loading="lazy"
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <span className="text-xs font-medium leading-tight text-foreground transition-colors group-hover:text-gold sm:text-sm">
                {c.name}
              </span>
            </Link>
          ))}
          <Link
            to="/search"
              className="group flex w-20 shrink-0 snap-start flex-col items-center gap-1.5 text-center"
          >
            <span className="grid aspect-square w-16 place-items-center rounded-full bg-[#fff7e9] text-slate-950 transition-colors group-hover:bg-amber-100 sm:w-20">
              <Grid2X2 className="h-6 w-6 stroke-[2.5]" />
            </span>
            <span className="text-xs font-medium leading-tight text-foreground sm:text-sm">See all</span>
          </Link>
        </div>
      </section>

      {/* 3. Complete Catalog */}
      <section className="px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <span aria-hidden="true" className="h-6 w-1 shrink-0 rounded-full bg-gold" />
          <h2 className="inline-flex shrink-0 items-baseline gap-2 font-serif text-2xl font-normal text-foreground sm:text-3xl">
            <span className="whitespace-nowrap">All gifts</span>
            <span className="font-sans text-sm font-medium tabular-nums text-muted-foreground">
              ({data.products.length})
            </span>
          </h2>

        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4 sm:gap-6">
          {data.products.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      </section>

      {/* 6. Recipient Trust & Testimonials Banner */}
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-slate-50 border border-slate-200/80 p-8 sm:p-12 text-center space-y-8">
          <div className="max-w-2xl mx-auto space-y-2">
            <div className="flex justify-center gap-1 text-gold">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-current" />
              ))}
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
              “The most memorable gifts arrive beautifully.”
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Every package is prepared by hand with premium materials, handwritten personalized dedication cards, and direct recipient communication to guarantee perfect arrival.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto text-left">
            <div className="p-5 rounded-2xl bg-white border border-slate-150 shadow-soft space-y-2">
              <p className="text-xs italic text-slate-600">
                “Sent flowers and a luxury watch set to my wife in London for our anniversary. The presentation was breathtaking and arrived exactly on time.”
              </p>
              <p className="text-[11px] font-semibold text-slate-900">— Michael O., Verified Buyer</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-150 shadow-soft space-y-2">
              <p className="text-xs italic text-slate-600">
                “The custom photo frame was engraved with such care. My partner was moved to tears. Customer service on WhatsApp was attentive and reassuring.”
              </p>
              <p className="text-[11px] font-semibold text-slate-900">— Sarah K., Toronto</p>
            </div>
            <div className="p-5 rounded-2xl bg-white border border-slate-150 shadow-soft space-y-2">
              <p className="text-xs italic text-slate-600">
                “Catalyst handled my corporate gifting package flawlessly. Premium packaging, fast dispatch, and live tracking every step of the way.”
              </p>
              <p className="text-[11px] font-semibold text-slate-900">— David E., Lagos</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
