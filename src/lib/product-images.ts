import { z } from "zod";

export const MAX_PRODUCT_IMAGES = 12;
export const PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
export const PRODUCT_IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export function productImages(product: { image: string; images?: string[] }) {
  return [...new Set([product.image, ...(product.images ?? [])].filter(Boolean))];
}
export function validateProductPhoto(file: File) {
  if (!PRODUCT_IMAGE_TYPES[file.type]) throw new Error("Choose JPG, PNG or WEBP photos.");
  if (!file.size || file.size > PRODUCT_IMAGE_BYTES) throw new Error("Each photo must be 5MB or smaller.");
}
export const trackingSchema = z.object({
  phone: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, "Enter the customer’s WhatsApp number with + and country code."),
  reference: z.string().trim().min(1, "Enter a customer or package reference.").max(100),
  url: z.string().trim().url("Enter a complete tracking link.").max(2000).refine((value) => {
    try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; } catch { return false; }
  }, "Use a secure https:// tracking link without passwords."),
});
export function trackingWhatsapp(input: z.infer<typeof trackingSchema>) {
  const data = trackingSchema.parse(input);
  return `https://wa.me/${data.phone.slice(1)}?text=${encodeURIComponent(`Catalyst Gift Shop — package tracking\nReference: ${data.reference}\nTrack your package: ${data.url}`)}`;
}