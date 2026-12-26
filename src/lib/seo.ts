export const SITE_URL = "https://catalystgiftshop.online";

export const STORE_DESCRIPTION = "Catalyst Gift Shop is an international gift delivery store based in Nigeria, making it easy to send thoughtful gifts to loved ones around the world. We offer flowers, teddy bears, cakes, chocolates, jewellery, wristwatches, handbags, customized gift boxes, personalized frames, toys, and more.\n\nWhether you’re celebrating a birthday, anniversary, Valentine’s Day, Christmas, or any special occasion, we make gifting stress-free with convenient gift ordering and delivery across Nigeria and multiple countries in Africa, Europe, Asia, and the Americas.\n\nCatalyst Gift Shop: Making International Gifting Stress Free.";

export function canonicalUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return new URL(path).toString();
  return new URL(path.startsWith("/") ? path : `/${path}`, SITE_URL).toString();
}

export function authRedirectUrl(path: string) {
  if (typeof window === "undefined") return canonicalUrl(path);

  const host = window.location.hostname.toLowerCase();
  const productionHost = new URL(SITE_URL).hostname;
  if (host === productionHost || host === `www.${productionHost}`) {
    return canonicalUrl(path);
  }

  return new URL(path.startsWith("/") ? path : `/${path}`, window.location.origin).toString();
}

export function cleanMetaText(value: string, maxLength = 155) {
  const clean = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) return clean;
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}
