import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ImagePlus, LoaderCircle, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/use-auth";
import { formatPrice } from "@/lib/catalog";

type ProductRow = Tables<"products">;
type CategoryRow = Tables<"categories">;
type ImageFile = { file: File; preview: string };

export const Route = createFileRoute("/admin_/product/$slug")({
  head: () => ({
    meta: [
      { title: "Edit product — Catalyst Gift Shop" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: EditProductPage,
});

function EditProductPage() {
  const { slug } = Route.useParams();
  const queryClient = useQueryClient();
  const { session, isAdmin, loading: authLoading } = useAuth();
  const [product, setProduct] = useState<ProductRow | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<ImageFile[]>([]);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [description, setDescription] = useState("");
  const [featured, setFeatured] = useState(false);
  const [promotionEnabled, setPromotionEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const previewsToRevoke = useRef(new Set<string>());

  useEffect(() => () => {
    for (const preview of previewsToRevoke.current) URL.revokeObjectURL(preview);
  }, []);

  useEffect(() => {
    if (authLoading || !isAdmin) return;
    let active = true;
    setLoading(true);
    void Promise.all([
      supabase.from("products").select("*").eq("slug", slug).maybeSingle(),
      supabase.from("categories").select("*").order("sort_order"),
    ]).then(async ([productResult, categoryResult]) => {
      if (!active) return;
      if (productResult.error || categoryResult.error) {
        setError(`Could not load product: ${(productResult.error ?? categoryResult.error)?.message}`);
        setLoading(false);
        return;
      }
      const row = productResult.data;
      if (!row) {
        setError("This product could not be found.");
        setLoading(false);
        return;
      }
      const paths = row.image_urls.length ? row.image_urls : row.image_url ? [row.image_url] : [];
      const storedPaths = paths.filter((path) => !/^https?:\/\//.test(path));
      let signedByPath = new Map<string, string>();
      if (storedPaths.length) {
        const { data, error: signError } = await supabase.storage
          .from("product-images")
          .createSignedUrls(storedPaths, 60 * 60);
        if (signError) {
          setError(`Product loaded, but image previews could not be opened: ${signError.message}`);
        } else {
          signedByPath = new Map(
            data?.flatMap((item) =>
              item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [],
            ) ?? [],
          );
        }
      }
      if (!active) return;
      setProduct(row);
      setCategories(categoryResult.data ?? []);
      setImages(paths);
      setImagePreviews(
        Object.fromEntries(paths.map((path) => [path, /^https?:\/\//.test(path) ? path : signedByPath.get(path) ?? ""])),
      );
      setName(row.name);
      setCategory(row.category_slug);
      setPrice(String(row.price_cents / 100));
      setQuantity(String(row.quantity));
      setDescription(row.description);
      setFeatured(row.featured);
      setPromotionEnabled(row.promotion_enabled);
      setLoading(false);
    }).catch((loadError: unknown) => {
      if (!active) return;
      setError(loadError instanceof Error ? loadError.message : "Could not load product.");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin, slug]);

  const removeImage = (path: string) => {
    setImages((current) => current.filter((image) => image !== path));
    setImagePreviews((current) => {
      const next = { ...current };
      delete next[path];
      return next;
    });
  };

  const chooseFiles = (picked: FileList | null) => {
    if (!picked?.length) return;
    const nextFiles = Array.from(picked).map((file) => {
      const preview = URL.createObjectURL(file);
      previewsToRevoke.current.add(preview);
      return { file, preview };
    });
    setFiles((current) => [...current, ...nextFiles]);
  };

  const removeFile = (preview: string) => {
    URL.revokeObjectURL(preview);
    previewsToRevoke.current.delete(preview);
    setFiles((current) => current.filter((entry) => entry.preview !== preview));
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!product) return;
    setError("");
    setNotice("");
    const numericPrice = Number(price);
    const numericQuantity = Number(quantity);
    if (!name.trim() || !category || !Number.isFinite(numericPrice) || numericPrice <= 0 || !Number.isInteger(numericQuantity) || numericQuantity < 0) {
      setError("Enter a product name, category, valid price and whole-number quantity.");
      return;
    }
    if (images.length + files.length < 1 || images.length + files.length > 10) {
      setError("Keep at least one product photo and use no more than 10.");
      return;
    }
    const extensionByType: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };
    if (files.some(({ file }) => !extensionByType[file.type] || file.size > 5 * 1024 * 1024)) {
      setError("Photos must be JPG, PNG or WEBP and no larger than 5MB each.");
      return;
    }

    setSaving(true);
    const uploaded: string[] = [];
    const nextImages = [...images];
    for (const { file } of files) {
      const path = `products/${product.slug}/${crypto.randomUUID()}.${extensionByType[file.type]}`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) {
        if (uploaded.length) await supabase.storage.from("product-images").remove(uploaded);
        setError(`Could not upload ${file.name}: ${uploadError.message}`);
        setSaving(false);
        return;
      }
      uploaded.push(path);
      nextImages.push(path);
    }

    const result = await supabase
      .from("products")
      .update({
        name: name.trim(),
        category_slug: category,
        price_cents: Math.round(numericPrice * 100),
        quantity: numericQuantity,
        in_stock: numericQuantity > 0,
        description: description.trim(),
        image_url: nextImages[0] ?? null,
        image_urls: nextImages,
        featured,
        promotion_enabled: promotionEnabled,
        promotion_published_at: promotionEnabled
          ? product.promotion_published_at ?? new Date().toISOString()
          : null,
        updated_at: new Date().toISOString(),
      })
      .eq("slug", product.slug)
      .select("id")
      .maybeSingle();
    if (result.error || !result.data) {
      if (uploaded.length) await supabase.storage.from("product-images").remove(uploaded);
      setError(result.error?.message ?? "No changes were saved. Confirm admin access and database permissions.");
      setSaving(false);
      return;
    }

    const removedStorageImages = (product.image_urls.length ? product.image_urls : product.image_url ? [product.image_url] : [])
      .filter((path) => !nextImages.includes(path) && !/^https?:\/\//.test(path));
    const { error: cleanupError } = removedStorageImages.length
      ? await supabase.storage.from("product-images").remove(removedStorageImages)
      : { error: null };
    setProduct({
      ...product,
      name: name.trim(),
      category_slug: category,
      price_cents: Math.round(numericPrice * 100),
      quantity: numericQuantity,
      in_stock: numericQuantity > 0,
      description: description.trim(),
      image_url: nextImages[0] ?? null,
      image_urls: nextImages,
      featured,
      promotion_enabled: promotionEnabled,
      promotion_published_at: promotionEnabled ? product.promotion_published_at ?? new Date().toISOString() : null,
    });
    setImages(nextImages);
    if (uploaded.length) {
      const { data } = await supabase.storage.from("product-images").createSignedUrls(uploaded, 60 * 60);
      setImagePreviews((current) => ({
        ...current,
        ...Object.fromEntries(data?.flatMap((item) => item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : []) ?? []),
      }));
    }
    setFiles([]);
    setNotice(cleanupError ? "Product updated. Some removed image files could not be deleted." : "Product updated successfully.");
    await queryClient.invalidateQueries({ queryKey: ["catalog"] });
    setSaving(false);
  };

  if (authLoading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-muted-foreground">Loading product…</div>;
  }
  if (!session || !isAdmin) {
    return (
      <section className="mx-auto max-w-lg px-5 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Admin access required</h1>
        <p className="mt-2 text-muted-foreground">Sign in with an admin account to edit products.</p>
        <Button asChild className="mt-5 rounded-full"><Link to="/sign-in">Sign in</Link></Button>
      </section>
    );
  }
  if (loading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-muted-foreground">Loading product…</div>;
  }

  return (
    <main className="min-h-[calc(100vh-5rem)] bg-muted/20 px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <Button asChild variant="ghost" className="mb-4 -ml-3 gap-2">
          <Link to="/admin"><ArrowLeft className="h-4 w-4" /> Back to admin</Link>
        </Button>
        <header className="mb-6 rounded-2xl border bg-card p-5 shadow-soft sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">Product catalogue</p>
          <h1 className="mt-2 break-words font-display text-2xl font-semibold sm:text-3xl">Edit product</h1>
          <p className="mt-1 break-all text-sm text-muted-foreground">/product/{product?.slug}</p>
          {product && <p className="mt-3 text-sm text-muted-foreground">Current price: {formatPrice(product.price_cents / 100)}</p>}
        </header>

        {(error || notice) && <p role={error ? "alert" : "status"} className={`mb-5 rounded-xl px-4 py-3 text-sm ${error ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>{error || notice}</p>}
        {!product ? (
          <section className="rounded-2xl border bg-card p-6 text-center">
            <p className="text-muted-foreground">{error || "This product is not available."}</p>
            <Button asChild variant="outline" className="mt-4"><Link to="/admin">Return to admin</Link></Button>
          </section>
        ) : (
          <form onSubmit={save} className="space-y-6">
            <section className="rounded-2xl border bg-card p-4 shadow-soft sm:p-6">
              <h2 className="font-display text-xl font-semibold">Product details</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-sm font-medium">Product name
                  <Input required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <label className="space-y-1.5 text-sm font-medium">Category
                  <select required value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Choose category</option>
                    {categories.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
                  </select>
                </label>
                <label className="space-y-1.5 text-sm font-medium">Price (NGN)
                  <Input type="number" min="0.01" step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} />
                </label>
                <label className="space-y-1.5 text-sm font-medium">Available quantity
                  <Input type="number" min="0" step="1" required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
                </label>
                <label className="space-y-1.5 text-sm font-medium sm:col-span-2">Product description
                  <Textarea rows={6} maxLength={5000} value={description} onChange={(event) => setDescription(event.target.value)} />
                </label>
                <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm sm:col-span-2">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={featured} onChange={(event) => setFeatured(event.target.checked)} /> Feature on home page</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={promotionEnabled} onChange={(event) => setPromotionEnabled(event.target.checked)} /> Publish promotion popup</label>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border bg-card p-4 shadow-soft sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-semibold">Product images</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Remove photos, add new ones, or set the first photo as the cover. Up to 10 images, 5MB each.</p>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium">{images.length + files.length} / 10</span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 min-[520px]:grid-cols-3 md:grid-cols-4">
                {images.map((path, index) => (
                  <figure key={path} className="group relative overflow-hidden rounded-xl border bg-muted">
                    {imagePreviews[path] ? <img src={imagePreviews[path]} alt={`${name} photo ${index + 1}`} className="aspect-square w-full object-cover" /> : <div className="grid aspect-square place-items-center text-xs text-muted-foreground">Preview unavailable</div>}
                    {index === 0 && <figcaption className="absolute bottom-2 left-2 rounded-full bg-background/90 px-2 py-1 text-[11px] font-medium">Cover photo</figcaption>}
                    <button type="button" onClick={() => removeImage(path)} aria-label={`Remove photo ${index + 1}`} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-background/95 text-destructive shadow"><X className="h-4 w-4" /></button>
                  </figure>
                ))}
                {files.map(({ file, preview }, index) => (
                  <figure key={preview} className="relative overflow-hidden rounded-xl border bg-muted">
                    <img src={preview} alt={`New photo ${index + 1}: ${file.name}`} className="aspect-square w-full object-cover" />
                    <figcaption className="absolute bottom-2 left-2 right-2 truncate rounded-full bg-background/90 px-2 py-1 text-[11px] font-medium">New photo</figcaption>
                    <button type="button" onClick={() => removeFile(preview)} aria-label={`Remove new photo ${index + 1}`} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-background/95 text-destructive shadow"><X className="h-4 w-4" /></button>
                  </figure>
                ))}
                <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-background text-center text-sm font-medium text-muted-foreground hover:bg-muted/50">
                  <ImagePlus className="h-6 w-6 text-gold" /> Add photos
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={images.length + files.length >= 10} onChange={(event) => { chooseFiles(event.target.files); event.currentTarget.value = ""; }} />
                </label>
              </div>
            </section>

            <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-background/95 p-3 shadow-soft backdrop-blur">
              <Button type="button" variant="outline" asChild><Link to="/admin">Cancel</Link></Button>
              <Button type="submit" disabled={saving} className="gap-2 rounded-full">
                {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? "Saving changes…" : "Save changes"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
