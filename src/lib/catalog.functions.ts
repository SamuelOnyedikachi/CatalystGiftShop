import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { Category, Product } from "./catalog";
import seedData from "./catalog-seed.json";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export const getCatalog = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sb = publicClient();
    const [cats, prods] = await Promise.all([
      sb.from("categories").select("slug,name,image_url,sort_order").order("sort_order"),
      sb.from("products").select("slug,name,category_slug,price_cents,description,image_url,image_urls,in_stock,featured").order("created_at"),
    ]);
    if (cats.error || prods.error) {
      console.warn("[Catalog] Database query failed, falling back to seed catalog:", cats.error ?? prods.error);
      return seedData as { categories: Category[]; products: Product[] };
    }
    const paths = Array.from(
      new Set([...cats.data.map((r) => r.image_url), ...prods.data.flatMap((r) => [r.image_url, ...r.image_urls])].filter((p): p is string => !!p && !/^https?:\/\//.test(p))),
    );
    const urls = new Map<string, string>();
    if (paths.length) {
      const { data } = await sb.storage.from("product-images").createSignedUrls(paths, 60 * 60 * 24 * 7);
      data?.forEach((d) => d.path && d.signedUrl && urls.set(d.path, d.signedUrl));
    }
    const img = (p: string | null) => (p && (/^https?:\/\//.test(p) ? p : urls.get(p))) || "";
    const categories: Category[] = cats.data.map((c) => ({ slug: c.slug, name: c.name, image: img(c.image_url) }));
    const products: Product[] = prods.data.map((p) => ({
      id: p.slug,
      name: p.name,
      category: p.category_slug,
      price: p.price_cents / 100,
      image: img(p.image_url),
      images: p.image_urls.map(img).filter(Boolean),
      description: p.description,
      inStock: p.in_stock,
      featured: p.featured,
    }));
    return { categories, products };
  } catch (err) {
    console.warn("[Catalog] Database connection failed, using seed catalog fallback:", err);
    return seedData as { categories: Category[]; products: Product[] };
  }
});

export const catalogQuery = queryOptions({
  queryKey: ["catalog"],
  queryFn: () => getCatalog(),
  staleTime: 60_000,
});
