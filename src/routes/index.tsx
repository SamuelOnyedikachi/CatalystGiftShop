import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, ArrowRight, Truck, Gift, Sparkles, MessageCircle, Star, Heart, CheckCircle2 } from "lucide-react";
import { catalogQuery } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/shop";
import { SUPPORT } from "@/lib/catalog";
import flowers from "@/assets/flowers.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Catalyst Gift Shop — Luxury International Gift Delivery" },
      { name: "description", content: "Curated flowers, celebration cakes, fine jewelry, teddy bears, and luxury gift boxes delivered worldwide with bespoke packaging." },
      { property: "og:title", content: "Catalyst Gift Shop — Luxury International Gifting" },
      { property: "og:description", content: "Exceptional gifts delivered worldwide with hand-tied packaging and concierge care." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: Index,
});

export function Index() {
  const { data } = useSuspenseQuery(catalogQuery);
  const [activeFilter, setActiveFilter] = useState<string>("all");

  const filteredProducts = activeFilter === "all"
    ? data.products
    : data.products.filter((p) => p.category === activeFilter);

  const featuredProducts = data.products.filter((p) => p.featured).slice(0, 4);

  const whatsappConcierge = `https://wa.me/${SUPPORT.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Hello Catalyst Gift Shop, I would like to inquire about a bespoke gift delivery.")}`;

  return (
    <div className="space-y-12 sm:space-y-16 md:space-y-20 pt-2 sm:pt-4">
      {/* 1. Grand Editorial Hero Section */}
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl">
          {/* Background image with luxury lighting gradient */}
          <div className="absolute inset-0 z-0">
            <img
              src={flowers}
              alt="Luxury pink and cream blooms"
              className="h-full w-full object-cover object-center opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/50 to-slate-950/10" />
          </div>

          <div className="relative z-10 max-w-3xl px-6 py-16 sm:px-12 sm:py-24 lg:py-28 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-gold backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Haute Cadeaux · Bespoke Delivery</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold leading-[1.1] tracking-tight text-white">
              Gifts that create <br />
              <span className="italic font-normal text-amber-200">lasting impressions.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-xl font-normal leading-relaxed">
              Curated fresh florals, artisan patisserie cakes, handcrafted jewelry, and signature gift boxes. Impeccably packaged and hand-delivered worldwide.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/search"
                className="inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-slate-950 shadow-lg hover:bg-slate-100 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <span>Browse All Gifts</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={whatsappConcierge}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20 transition-all"
              >
                <MessageCircle className="h-4 w-4 text-emerald-400" />
                <span>WhatsApp Concierge</span>
              </a>
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-gold" />
                <span>100+ International Destinations</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-gold" />
                <span>Complimentary Luxury Ribbon & Card</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-gold" />
                <span>Live Delivery Tracking</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Luxury Value Proposition Strip */}
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="flex flex-col items-start p-5 sm:p-6 rounded-2xl bg-white border border-slate-150 shadow-soft">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-gold mb-3">
              <Truck className="h-5 w-5" />
            </span>
            <h3 className="font-display text-lg font-semibold text-foreground">Worldwide Courier</h3>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Safe, expedited door-to-door transit to North America, Europe, Africa & beyond.
            </p>
          </div>

          <div className="flex flex-col items-start p-5 sm:p-6 rounded-2xl bg-white border border-slate-150 shadow-soft">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-gold mb-3">
              <Gift className="h-5 w-5" />
            </span>
            <h3 className="font-display text-lg font-semibold text-foreground">Signature Presentation</h3>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Every parcel is dressed in luxury keepsake boxes with hand-tied satin ribbons.
            </p>
          </div>

          <div className="flex flex-col items-start p-5 sm:p-6 rounded-2xl bg-white border border-slate-150 shadow-soft">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-gold mb-3">
              <Heart className="h-5 w-5" />
            </span>
            <h3 className="font-display text-lg font-semibold text-foreground">Bespoke Dedication</h3>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Add custom engravings, handwritten notes, and photo memories to your gifts.
            </p>
          </div>

          <div className="flex flex-col items-start p-5 sm:p-6 rounded-2xl bg-white border border-slate-150 shadow-soft">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-gold mb-3">
              <MessageCircle className="h-5 w-5" />
            </span>
            <h3 className="font-display text-lg font-semibold text-foreground">Personal Concierge</h3>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Direct chat assistance on WhatsApp for seamless order coordination and timing.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Curated Collections Directory */}
      <section className="px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-gold">Department Directory</span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-foreground mt-1">Curated Collections</h2>
          </div>
          <Link to="/search" className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-gold transition-colors inline-flex items-center gap-1">
            <span>Explore all departments</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
          {data.categories.map((c) => (
            <Link
              key={c.slug}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="group flex flex-col items-center p-3 rounded-2xl bg-white border border-slate-150 shadow-soft hover:shadow-lg hover:border-gold/40 transition-all text-center"
            >
              <div className="relative aspect-square w-16 sm:w-20 rounded-full overflow-hidden bg-slate-50 ring-2 ring-slate-100 group-hover:ring-gold/60 transition-all mb-2.5">
                <img
                  src={c.image}
                  alt={c.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
              </div>
              <span className="text-xs font-semibold text-foreground group-hover:text-gold transition-colors leading-tight">
                {c.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Handpicked Editor's Choice */}
      {featuredProducts.length > 0 && (
        <section className="px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-end justify-between border-b border-slate-100 pb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-gold">Most Cherished</span>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-foreground mt-1">Featured Selections</h2>
            </div>
            <Link to="/search" className="text-xs sm:text-sm font-semibold text-slate-700 hover:text-gold transition-colors">
              View all ({data.products.length}) →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {featuredProducts.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}

      {/* 5. Complete Catalog with Category Filter Tabs */}
      <section className="px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-gold">Online Boutique</span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-foreground mt-1">
              Explore Our Gifts <span className="text-base font-sans font-normal text-muted-foreground">({filteredProducts.length})</span>
            </h2>
          </div>

          {/* Category Filter Pills */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 max-w-full">
            <button
              onClick={() => setActiveFilter("all")}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                activeFilter === "all"
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              All Items ({data.products.length})
            </button>
            {data.categories.map((c) => (
              <button
                key={c.slug}
                onClick={() => setActiveFilter(c.slug)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                  activeFilter === c.slug
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4 sm:gap-6">
          {filteredProducts.map((p) => (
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
