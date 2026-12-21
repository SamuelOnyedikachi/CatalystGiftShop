import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catalogQuery } from "@/lib/catalog.functions";
import { PageHeader, ProductCard } from "@/components/shop";

export const Route = createFileRoute("/category/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(catalogQuery);
    const category = data.categories.find((c) => c.slug === params.slug);
    if (!category) throw notFound();
    return { name: category.name };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "Category"} — Catalyst Gift Shop` },
      { name: "description", content: `Shop ${loaderData?.name ?? "gifts"} for international delivery.` },
      { property: "og:title", content: `${loaderData?.name ?? "Category"} — Catalyst Gift Shop` },
      { property: "og:description", content: "Premium gifts delivered worldwide." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CategoryPage,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const { name } = Route.useLoaderData();
  const { data } = useSuspenseQuery(catalogQuery);
  const items = data.products.filter((p) => p.category === slug);
  return (
    <div className="px-4 sm:px-6 py-2 md:py-4 space-y-4">
      <PageHeader title={name} />

      {/* Category Pills Navigation */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
        {data.categories.map((c) => {
          const active = c.slug === slug;
          return (
            <Link
              key={c.slug}
              to="/category/$slug"
              params={{ slug: c.slug }}
              className={`shrink-0 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80"
              }`}
            >
              {c.name}
            </Link>
          );
        })}
      </div>

      {/* Responsive Products Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4 sm:gap-6 pt-2">
        {items.map((p) => <ProductCard key={p.id} p={p} />)}
      </div>

      {items.length === 0 && (
        <div className="py-16 text-center text-muted-foreground">
          <p className="font-display text-2xl">New gifts coming soon</p>
          <p className="mt-1 text-sm">We are adding new products to this category.</p>
        </div>
      )}
    </div>
  );
}
