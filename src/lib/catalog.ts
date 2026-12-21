// Shared catalog types and helpers. Data comes from the database via catalog.functions.ts.
export type Category = { slug: string; name: string; image: string };
export type Product = {
  id: string; // product slug
  name: string;
  category: string;
  price: number; // display only, NGN
  image: string;
  images?: string[];
  description: string;
  inStock: boolean;
  featured?: boolean;
};

export const formatPrice = (n: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(n);

export const SUPPORT = {
  telegram: "@CatalystGiftSupport",
  whatsapp: "+2349029098798",
  email: "amanzeuche11@gmail.com",
  hours: "Every day, 9:00–21:00 (WAT)",
};
