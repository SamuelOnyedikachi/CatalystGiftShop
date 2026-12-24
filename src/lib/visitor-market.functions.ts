import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/** Read Vercel's request country metadata without forwarding the visitor's IP to another service. */
export const getVisitorCountry = createServerFn({ method: "GET" }).handler(() => {
  const country = getRequest()?.headers.get("x-vercel-ip-country")?.trim().toUpperCase();
  return country && /^[A-Z]{2}$/.test(country) ? country : null;
});
