// Browser-safe product option rules (customisation photos, ring sizes).
export const RING_SIZES = ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "12", "13"];
export const MAX_PHOTOS = 3;
type P = { name: string; category: string };
export const isRing = (p: P) => p.category === "jewelry" && /\brings?\b/i.test(p.name);
export const isCustomisable = (p: P) => p.category === "personalized" || /personali[sz]ed|custom|engrav|photo|name/i.test(p.name);
export const lineKey = (id: string, size?: string, photos?: string[]) => [id, size ?? "", ...(photos ?? [])].join("|");
export function optionLabel(size?: string, photos?: string[]) {
  return [size && `Ring size ${size} (US)`, photos?.length && `${photos.length} photo${photos.length > 1 ? "s" : ""} for customisation`].filter(Boolean).join(" · ");
}
