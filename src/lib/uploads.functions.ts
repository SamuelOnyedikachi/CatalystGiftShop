import { createServerFn } from "@tanstack/react-start";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };

// Stores a customer's customisation photo in the private bucket and returns a long-lived signed link for the shop.
export const uploadCustomPhoto = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Invalid upload");
    const file = data.get("file");
    if (!(file instanceof File)) throw new Error("No photo selected");
    if (!TYPES[file.type]) throw new Error("Please choose a JPG, PNG, WEBP or HEIC photo");
    if (file.size > 5 * 1024 * 1024) throw new Error("Photo must be 5MB or smaller");
    return file;
  })
  .handler(async ({ data: file }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `orders/${crypto.randomUUID()}.${TYPES[file.type]}`;
    const { error } = await supabaseAdmin.storage.from("customer-uploads").upload(path, await file.arrayBuffer(), { contentType: file.type });
    if (error) throw new Error("Upload failed, please try again");
    const { data, error: signError } = await supabaseAdmin.storage.from("customer-uploads").createSignedUrl(path, 60 * 60 * 24 * 90);
    if (signError || !data) throw new Error("Upload failed, please try again");
    return { url: data.signedUrl };
  });
