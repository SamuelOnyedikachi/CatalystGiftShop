// Browser-safe address search using Photon (OpenStreetMap data, no API key).
// Suggestions only fill fields when the customer picks one; every field stays editable.
import { getAddressRule, type DeliveryDetails } from "./delivery";

export const PHOTON_URL = "https://photon.komoot.io/api/";
export const MIN_QUERY = 3;

export type PhotonProps = {
  type?: string; name?: string; housenumber?: string; street?: string;
  locality?: string; district?: string; city?: string; county?: string;
  state?: string; postcode?: string; countrycode?: string; country?: string;
};
export type AddressSuggestion = { id: string; label: string; detail: string; fields: Partial<DeliveryDetails> };

// Countries that write the house number before the street name.
const NUMBER_FIRST = new Set("US CA GB IE AU NZ FR LU BE SG MY PH IN PK LK HK IL SA AE QA KW BH OM JO LB TH".split(" "));
const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function matchRegion(country: string, state?: string) {
  const rule = getAddressRule(country);
  if (!rule?.hasRegion || !state) return "";
  if (!rule.regions.length) return state;
  const target = fold(state);
  return rule.regions.find((r) => fold(r.key) === target || fold(r.name) === target)?.key ?? "";
}

export function toSuggestion(p: PhotonProps, country: string, index = 0): AddressSuggestion | null {
  if (!p.countrycode || p.countrycode.toUpperCase() !== country) return null;
  const rule = getAddressRule(country);
  const street = p.street && p.housenumber ? (NUMBER_FIRST.has(country) ? `${p.housenumber} ${p.street}` : `${p.street}, ${p.housenumber}`) : p.street ?? (p.type === "street" ? p.name : undefined);
  const building = p.name && p.name !== street && p.name !== p.street && p.type !== "street" ? p.name : "";
  const city = p.city ?? (p.type === "city" ? p.name : undefined) ?? p.county ?? "";
  const district = p.locality ?? p.district ?? "";
  const fields: Partial<DeliveryDetails> = {
    address: street ?? "",
    address2: building,
    city,
    region: matchRegion(country, p.state),
    postal: rule?.hasPostal ? p.postcode ?? "" : "",
    district: rule?.hasDistrict || country === "BR" ? district : "",
  };
  const label = street || building || p.name || city;
  if (!label) return null;
  const detail = [street && building, district !== city ? district : "", city, p.state, p.postcode].filter(Boolean).join(", ");
  return { id: `${index}-${label}-${p.postcode ?? ""}`, label, detail, fields };
}

export async function searchAddresses(query: string, country: string, signal?: AbortSignal): Promise<AddressSuggestion[]> {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 200);
  if (q.length < MIN_QUERY || !/^[A-Z]{2}$/.test(country)) return [];
  const url = `${PHOTON_URL}?${new URLSearchParams({ q, limit: "8", countrycode: country })}`;
  const res = await fetch(url, { signal: signal ?? null });
  if (!res.ok) throw new Error(`Address search failed (${res.status})`);
  const json = (await res.json()) as { features?: { properties?: PhotonProps }[] };
  const seen = new Set<string>();
  return (json.features ?? []).flatMap((f, i) => {
    const s = f.properties ? toSuggestion(f.properties, country, i) : null;
    const key = s && `${s.label}|${s.detail}`;
    if (!s || !key || seen.has(key)) return [];
    seen.add(key);
    return [s];
  }).slice(0, 6);
}
