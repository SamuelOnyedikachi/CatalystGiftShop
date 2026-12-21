import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { MAX_PRODUCT_IMAGES, PRODUCT_IMAGE_TYPES, validateProductPhoto } from "./product-images";

export const managerAccess = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error) throw new Error("Could not check owner access.");
  return Boolean(data);
});

export const managerProducts = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: allowed, error: accessError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (accessError || !allowed) throw new Error("Owner access required.");
  const { data, error } = await context.supabase.from("products").select("slug,name,image_url,image_urls,hidden").order("name");
  if (error) throw new Error("Could not load products.");
  const paths = [...new Set(data.flatMap((p) => [p.image_url, ...p.image_urls]).filter((p): p is string => Boolean(p) && !p?.startsWith("https://") && !p?.startsWith("http://")))];
  const urls: Record<string, string> = {};
  if (paths.length) {
    const { data: signed, error: signError } = await context.supabase.storage.from("product-images").createSignedUrls(paths, 3600);
    if (signError) throw new Error("Could not load product photos.");
    for (const image of signed ?? []) if (image.path && image.signedUrl) urls[image.path] = image.signedUrl;
  }
  return data.map((p) => ({ ...p, photos: [...new Set([p.image_url, ...p.image_urls].filter((path): path is string => Boolean(path)))].map((path) => ({ path, url: urls[path] ?? path })) }));
});

export const uploadProductPhotos = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Choose product photos.");
    const slug = z.string().min(1).max(200).parse(input.get("slug"));
    const files = input.getAll("files");
    if (!files.length || files.length > MAX_PRODUCT_IMAGES) throw new Error(`Choose up to ${MAX_PRODUCT_IMAGES} photos.`);
    const photos = files.map((file) => { if (!(file instanceof File)) throw new Error("Invalid photo."); validateProductPhoto(file); return file; });
    return { slug, photos };
  }).handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (accessError || !allowed) throw new Error("Owner access required.");
    const { data: product, error } = await context.supabase.from("products").select("image_url,image_urls").eq("slug", data.slug).single();
    if (error || !product) throw new Error("Product not found.");
    const original = [...new Set([product.image_url, ...product.image_urls].filter((p): p is string => Boolean(p)))];
    if (original.length + data.photos.length > MAX_PRODUCT_IMAGES) throw new Error(`A product can have up to ${MAX_PRODUCT_IMAGES} photos.`);
    const uploaded: string[] = [];
    try {
      for (const file of data.photos) {
        const path = `gallery/${crypto.randomUUID()}.${PRODUCT_IMAGE_TYPES[file.type]}`;
        const { error: uploadError } = await context.supabase.storage.from("product-images").upload(path, await file.arrayBuffer(), { contentType: file.type });
        if (uploadError) throw new Error("Photo upload failed. Please try again.");
        uploaded.push(path);
      }
      const images = [...original, ...uploaded];
      // Optimistic comparison prevents overlapping uploads overwriting another owner's change.
      let update = context.supabase.from("products").update({ image_url: images[0] ?? null, image_urls: images, updated_at: new Date().toISOString() }).eq("slug", data.slug).eq("image_urls", product.image_urls);
      update = product.image_url === null ? update.is("image_url", null) : update.eq("image_url", product.image_url);
      const { data: changed, error: saveError } = await update.select("slug");
      if (saveError || !changed?.length) throw new Error("Product changed while uploading. Refresh and try again.");
      return { count: uploaded.length };
    } catch (error) {
      if (uploaded.length) await context.supabase.storage.from("product-images").remove(uploaded);
      throw error;
    }
  });

export const editProductPhotos = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ slug: z.string().min(1).max(200), path: z.string().min(1).max(3000), action: z.enum(["cover", "remove"]) }))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: accessError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (accessError || !allowed) throw new Error("Owner access required.");
    const { data: product, error } = await context.supabase.from("products").select("image_url,image_urls").eq("slug", data.slug).single();
    if (error || !product) throw new Error("Product not found.");
    const current = [...new Set([product.image_url, ...product.image_urls].filter((p): p is string => Boolean(p)))];
    if (!current.includes(data.path)) throw new Error("Photo not found.");
    if (data.action === "remove" && current.length <= 1) throw new Error("Keep at least one product photo.");
    const images = data.action === "cover" ? [data.path, ...current.filter((p) => p !== data.path)] : current.filter((p) => p !== data.path);
    let update = context.supabase.from("products").update({ image_url: images[0] ?? null, image_urls: images, updated_at: new Date().toISOString() }).eq("slug", data.slug).eq("image_urls", product.image_urls);
    update = product.image_url === null ? update.is("image_url", null) : update.eq("image_url", product.image_url);
    const { data: changed, error: saveError } = await update.select("slug");
    if (saveError || !changed?.length) throw new Error("Product changed. Refresh and try again.");
    return { ok: true };
  });