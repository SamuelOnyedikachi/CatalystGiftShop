import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catalogQuery } from "@/lib/catalog.functions";
import { PageHeader, ProductCard } from "@/components/shop";
import { canonicalUrl, cleanMetaText } from "@/lib/seo";

const categoryDescriptions: Record<string, string> = {
  flowers: "Shop beautiful flowers and hand-tied bouquets for birthdays, anniversaries and thoughtful moments. Available for delivery across Nigeria and worldwide.",
  "teddy-bears": "Find soft teddy bears and keepsake gifts for birthdays, celebrations and special surprises, with delivery across Nigeria and worldwide.",
  cakes: "Explore celebration cakes for birthdays, anniversaries and special occasions, prepared with care and available for delivery across Nigeria.",
  "gift-boxes": "Shop curated gift boxes and luxury hampers, thoughtfully presented for celebrations and delivered across Nigeria and worldwide.",
  jewelry: "Discover thoughtful jewelry gifts for birthdays, anniversaries and memorable occasions, beautifully presented by Catalyst Gift Shop.",
  accessories: "Browse useful and stylish accessories selected for thoughtful gifting, with delivery available across Nigeria and worldwide.",
  toys: "Shop toys and playful gifts for children and celebrations, with delivery available across Nigeria and worldwide.",
  personalized: "Create a more personal gift with keepsakes and custom touches, carefully prepared by Catalyst Gift Shop.",
};

export const Route = createFileRoute("/category/$slug")({
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(catalogQuery);
    const category = data.categories.find((c) => c.slug === params.slug);
    if (!category) throw notFound();
    return { name: category.name, slug: category.slug, image: category.image };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: cleanMetaText(`Shop ${loaderData?.name ?? "Gifts"} | Catalyst Gift Shop`, 62) },
      { name: "description", content: cleanMetaText(categoryDescriptions[loaderData?.slug ?? ""] ?? `Shop ${loaderData?.name ?? "thoughtful gifts"} from Catalyst Gift Shop, beautifully presented and available for delivery across Nigeria and worldwide.`) },
      { property: "og:title", content: cleanMetaText(`Shop ${loaderData?.name ?? "Gifts"} | Catalyst Gift Shop`, 62) },
      { property: "og:description", content: categoryDescriptions[loaderData?.slug ?? ""] ?? "Thoughtful gifts, beautifully presented and delivered across Nigeria and worldwide." },
      { property: "og:url", content: canonicalUrl(`/category/${loaderData?.slug ?? ""}`) },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(loaderData?.image
        ? [
            { property: "og:image", content: canonicalUrl(loaderData.image) },
            { name: "twitter:image", content: canonicalUrl(loaderData.image) },
          ]
        : []),
    ],
    links: [{ rel: "canonical", href: canonicalUrl(`/category/${loaderData?.slug ?? ""}`) }],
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

      <div className="space-y-2 border-b border-slate-100 px-4 pb-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Link to="/" className="transition-colors hover:text-foreground">All gifts</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="font-medium text-foreground">{name}</span>
        </nav>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {categoryDescriptions[slug] ?? `Shop ${name.toLowerCase()} from Catalyst Gift Shop, beautifully presented and available for delivery across Nigeria and worldwide.`}
        </p>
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
