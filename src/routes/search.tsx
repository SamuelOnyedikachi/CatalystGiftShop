import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search } from "lucide-react";
import { catalogQuery } from "@/lib/catalog.functions";
import { PageHeader, ProductCard } from "@/components/shop";

export const Route = createFileRoute("/search")({
  head: () => ({
    meta: [
      { title: "Search gifts — Catalyst Gift Shop" },
      { name: "description", content: "Find the perfect gift for delivery worldwide." },
      { name: "robots", content: "noindex,follow" },
      { property: "og:title", content: "Search gifts — Catalyst Gift Shop" },
      { property: "og:description", content: "Find the perfect gift for delivery worldwide." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  component: SearchPage,
});

function SearchPage() {
  const { data } = useSuspenseQuery(catalogQuery);
  const [q, setQ] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const term = q.trim().toLowerCase();
  const catName = (s: string) => data.categories.find((c) => c.slug === s)?.name ?? "";

  const results = data.products.filter((p) => {
    const matchesCategory = activeCategory === "all" || p.category === activeCategory;
    const matchesQuery = !term || `${p.name} ${p.description} ${catName(p.category)}`.toLowerCase().includes(term);
    return matchesCategory && matchesQuery;
  });

  return (
    <div className="px-4 sm:px-6 py-2 md:py-4 space-y-4">
      <PageHeader title="Search Gifts" back={false} />

      {/* Responsive Search Input */}
      <div className="max-w-2xl mx-auto">
        <label className="flex items-center gap-3 rounded-full bg-secondary/80 focus-within:bg-secondary px-5 py-3.5 shadow-sm transition-all border focus-within:border-ring">
          <Search className="h-5 w-5 text-muted-foreground shrink-0" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search flowers, cakes, jewelry, teddy bears…"
            className="w-full bg-transparent text-sm sm:text-base outline-none placeholder:text-muted-foreground"
          />
          {q && (
            <button
              onClick={() => setQ("")}
              className="text-xs text-muted-foreground hover:text-foreground font-medium px-2 py-1 rounded-md"
            >
              Clear
            </button>
          )}
        </label>
      </div>

      {/* Category Filter Badges */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 max-w-4xl mx-auto justify-start md:justify-center">
        <button
          onClick={() => setActiveCategory("all")}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-all ${
            activeCategory === "all"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80"
          }`}
        >
          All
        </button>
        {data.categories.map((c) => (
          <button
            key={c.slug}
            onClick={() => setActiveCategory(c.slug)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-all ${
              activeCategory === c.slug
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2">
        <p className="text-sm text-muted-foreground">
          Showing <span className="font-semibold text-foreground">{results.length}</span> {results.length === 1 ? "gift" : "gifts"}
        </p>
      </div>

      {/* Responsive Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4 sm:gap-6 pt-2">
        {results.map((p) => <ProductCard key={p.id} p={p} />)}
      </div>

      {results.length === 0 && (
        <div className="py-16 text-center text-muted-foreground">
          <p className="font-display text-2xl">No gifts match your search</p>
          <p className="mt-1 text-sm">Try searching for different keywords or select another category.</p>
        </div>
      )}
    </div>
  );
}
