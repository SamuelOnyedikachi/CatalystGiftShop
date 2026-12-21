// Latin-script formats checked against Google's live libaddressinput directory.
// Native-script address formats remain in address-data.json. Neither verifies carrier coverage.
export const latinAddressFormats: Record<string, string> = {
  AE: "%N%n%O%n%A%n%S", AM: "%N%n%O%n%A%n%Z%n%C%n%S",
  CN: "%N%n%O%n%A%n%D%n%C%n%S, %Z", HK: "%N%n%O%n%A%n%C%n%S",
  JP: "%N%n%O%n%A, %S%n%Z", KP: "%N%n%O%n%A%n%C%n%S, %Z",
  KR: "%N%n%O%n%A%n%D%n%C%n%S%n%Z", MO: "%N%n%O%n%A",
  RU: "%N%n%O%n%A%n%C%n%S%n%Z", TH: "%N%n%O%n%A%n%D, %C%n%S %Z",
  TW: "%N%n%O%n%A%n%C, %S %Z", UA: "%N%n%O%n%A%n%C%n%S%n%Z",
  VN: "%N%n%O%n%A%n%C%n%S %Z",
};
export function normalisePostal(country: string, postal: string) {
  const value = postal.trim().toUpperCase().replace(/\s+/g, " ");
  if (country === "CA") return value.replace(/^([A-Z]\d[A-Z]) ?(\d[A-Z]\d)$/, "$1 $2");
  if (country === "GB") return value.replace(/^(.+?) ?(\d[A-Z]{2})$/, "$1 $2");
  if (country === "JP") return value.replace(/^(\d{3})-?(\d{4})$/, "$1-$2");
  if (country === "BR") return value.replace(/^(\d{5})-?(\d{3})$/, "$1-$2");
  return value;
}