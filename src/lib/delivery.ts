import { z } from "zod";
import { getCountryCallingCode, isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";
import addressData from "./address-data.json";
import { latinAddressFormats, normalisePostal } from "./address-formats";
import { getCustomsIdRule } from "./customs-ids";

// Country-level postal rules from Google's libaddressinput dataset:
// https://chromium-i18n.appspot.com/ssl-address/data
// This is an address directory, NOT a guarantee of AliExpress shipping coverage.
type AddressRule = { fmt?: string; require?: string; zip?: string; zipex?: string; state_name_type?: string; locality_name_type?: string; sublocality_name_type?: string; sub_keys?: string; sub_names?: string; sub_lnames?: string };
// African destinations are not offered for delivery.
export const AFRICA = new Set("DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU YT MA MZ NA NE NG RE RW SH ST SN SC SL SO ZA SS SD TZ TG TN UG EH ZM ZW IO TF".split(" "));
const rules: Record<string, AddressRule> = Object.fromEntries(Object.entries(addressData as Record<string, AddressRule>).filter(([code]) => !AFRICA.has(code)));
const names = new Intl.DisplayNames(["en"], { type: "region" });
export const deliveryCountries = Object.keys(rules).map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));
const northAmerica = new Set("AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI".split(" "));
const europe = new Set("AD AL AM AT AX AZ BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GE GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM TR UA VA XK".split(" "));
// Group the full address directory without restricting destination availability.
export const deliveryCountryGroups = [
  { name: "North America · Central America & Caribbean", countries: deliveryCountries.filter((c) => northAmerica.has(c.code)) },
  { name: "Europe", countries: deliveryCountries.filter((c) => europe.has(c.code)) },
  { name: "Other destinations", countries: deliveryCountries.filter((c) => !northAmerica.has(c.code) && !europe.has(c.code)) },
];
export function getAddressRule(code: string) {
  const rule = rules[code];
  if (!rule) return undefined;
  const keys = rule.sub_keys?.split("~") ?? [];
  const labels = (rule.sub_lnames ?? rule.sub_names ?? rule.sub_keys)?.split("~") ?? [];
  const label = (value: string | undefined, fallback: string) => value ? value.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase()) : fallback;
  return {
    format: latinAddressFormats[code] ?? rule.fmt ?? "%N%n%A%n%C%n%S%n%Z",
    // AliExpress requires the neighbourhood (bairro) for Brazilian deliveries.
    required: (rule.require ?? "AC") + (code === "BR" ? "D" : ""),
    hasRegion: (rule.fmt ?? "").includes("%S"),
    hasPostal: Boolean(rule.zip || (rule.fmt ?? "").includes("%Z")),
    hasDistrict: (rule.fmt ?? "").includes("%D"),
    regionLabel: label(rule.state_name_type, "State / Province / Region"),
    cityLabel: label(rule.locality_name_type, "City / Town"),
    districtLabel: label(rule.sublocality_name_type, "District / Area"),
    postalLabel: code === "US" ? "ZIP code" : code === "BR" ? "Postal code (CEP)" : code === "IE" ? "Eircode" : code === "GB" ? "Postcode" : "Postal code",
    addressLabel: code === "JP" ? "City, ward, block & building number" : "Street address & building number",
    postalPattern: rule.zip,
    postalExample: rule.zipex?.split(",")[0],
    regions: keys.map((key, i) => ({ key, name: labels[i] || key })),
  };
}

// International calling code for the selected destination, e.g. "+55" for Brazil.
export function callingCode(country: string) {
  return isSupportedCountry(country) ? `+${getCountryCallingCode(country)}` : "";
}
// Swap the calling code in an entered number when the destination changes, keeping the local digits.
export function switchPhoneCountry(phone: string, from: string, to: string) {
  const oldCode = callingCode(from), newCode = callingCode(to);
  const local = (oldCode && phone.startsWith(oldCode) ? phone.slice(oldCode.length) : phone.startsWith("+") ? "" : phone).trim();
  return newCode ? `${newCode} ${local}`.trimEnd() + (local ? "" : " ") : local;
}

const text = (max: number) => z.string().trim().max(max);
export const deliverySchema = z.object({
  customerName: text(100).min(2, "Enter your full name."),
  email: text(254).email("Enter a valid email address."),
  recipientName: text(100).min(2, "Enter the recipient’s full name."),
  country: z.string().refine((code) => Boolean(rules[code]), "Choose a country / region."),
  phone: text(30).min(5, "Enter the recipient’s phone number."),
  address: text(200).min(5, "Enter a street address and building number."),
  address2: text(200), city: text(100), region: text(100), district: text(100), postal: text(20),
  taxId: text(30).default(""),
  preferences: text(1000), giftMessage: text(500),
}).superRefine((data, ctx) => {
  const rule = getAddressRule(data.country);
  if (!rule) return;
  const missing = (field: "city" | "region" | "postal" | "district", label: string) => ctx.addIssue({ code: "custom", path: [field], message: `Enter ${label.toLowerCase()}.` });
  if (rule.required.includes("C") && !data.city) missing("city", rule.cityLabel);
  if (rule.required.includes("S") && !data.region) missing("region", rule.regionLabel);
  if (rule.required.includes("Z") && !data.postal) missing("postal", rule.postalLabel);
  if (rule.required.includes("D") && !data.district) missing("district", rule.districtLabel);
  if (rule.hasRegion && data.region && rule.regions.length && !rule.regions.some((r) => r.key === data.region)) ctx.addIssue({ code: "custom", path: ["region"], message: "Choose a region in the selected country." });
  if (rule.hasPostal && data.postal && rule.postalPattern && !new RegExp(`^(?:${rule.postalPattern})$`, "i").test(normalisePostal(data.country, data.postal))) ctx.addIssue({ code: "custom", path: ["postal"], message: `Enter a valid ${rule.postalLabel.toLowerCase()}${rule.postalExample ? ` (e.g. ${rule.postalExample})` : ""}.` });
  const customs = getCustomsIdRule(data.country);
  if (customs && customs.required && !data.taxId) ctx.addIssue({ code: "custom", path: ["taxId"], message: `Enter the recipient’s ${customs.label}.` });
  else if (customs && data.taxId && !customs.valid(data.taxId)) ctx.addIssue({ code: "custom", path: ["taxId"], message: `Enter a valid ${customs.label}.` });
  const phone = parsePhoneNumberFromString(data.phone, data.country as CountryCode);
  if (!phone?.isPossible()) ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter a valid phone number, including its country calling code." });
}).transform((data) => ({ ...data, postal: normalisePostal(data.country, data.postal), taxId: getCustomsIdRule(data.country) ? data.taxId.toUpperCase() : "" }));
export type DeliveryDetails = z.infer<typeof deliverySchema>;
export const emptyDelivery: DeliveryDetails = { customerName: "", email: "", recipientName: "", country: "", phone: "", address: "", address2: "", city: "", region: "", district: "", postal: "", taxId: "", preferences: "", giftMessage: "" };
export function deliverySummary(data: DeliveryDetails) {
  const rule = getAddressRule(data.country);
  const region = ["US", "CA", "BR"].includes(data.country) ? data.region : rule?.regions.find((r) => r.key === data.region)?.name ?? data.region;
  const format = rule?.format ?? "%N%n%A%n%C%n%S%n%Z";
  const values: Record<string, string> = { N: data.recipientName, O: "", A: [data.address, data.address2, !format.includes("%D") && data.district, !format.includes("%C") && data.city].filter(Boolean).join("\n"), D: data.district, C: data.city, S: rule?.hasRegion ? region : "", Z: rule?.hasPostal ? normalisePostal(data.country, data.postal) : "" };
  const address = format.replace(/%n/g, "\n").replace(/%([NOADCSZ])/g, (_, key: string) => values[key] ?? "").split("\n").map((line) => line.trim().replace(/^[,\s-]+|[,\s-]+$/g, "").replace(/ {2,}/g, " ")).filter(Boolean).join("\n");
  const customs = getCustomsIdRule(data.country);
  return [address, names.of(data.country), data.phone, customs && data.taxId && `${customs.label}: ${data.taxId}`].filter(Boolean).join("\n");
}
export function deliveryMessage(data: DeliveryDetails, items: string[]) {
  return ["Catalyst Gift Shop — delivery request", `Customer: ${data.customerName}`, `Email: ${data.email}`, "", "Gifts:", ...items, "", "Deliver to:", deliverySummary(data), data.preferences && `Delivery preferences: ${data.preferences}`, data.giftMessage && `Gift message: ${data.giftMessage}`, "", "Please confirm availability, delivery cost and final total before payment."].join("\n");
}