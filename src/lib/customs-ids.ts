// Recipient customs IDs that AliExpress suppliers and couriers ask for before shipping.
// Sources: DSers "Meet special customs clearance requirements" (AliExpress order rules),
// ShipStation/Passport/forward2me customs ID guides. See delivery-research.md.
export type CustomsIdRule = { label: string; placeholder: string; help: string; required: boolean; nameMustMatch?: boolean; valid: (value: string) => boolean };

const digits = (v: string) => v.replace(/\D/g, "");
const allSame = (d: string) => /^(\d)\1+$/.test(d);

export function isValidCpf(value: string) {
  const d = digits(value);
  if (d.length !== 11 || allSame(d)) return false;
  const check = (len: number) => { let sum = 0; for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i); const r = (sum * 10) % 11; return r === 10 ? 0 : r; };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}
export function isValidCnpj(value: string) {
  const d = digits(value);
  if (d.length !== 14 || allSame(d)) return false;
  const check = (len: number) => { const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = w.reduce((a, x, i) => a + x * Number(d[i]), 0) % 11; return s < 2 ? 0 : 11 - s; };
  return check(12) === Number(d[12]) && check(13) === Number(d[13]);
}
export function isValidRut(value: string) {
  const v = value.replace(/[.\s-]/g, "").toUpperCase();
  if (!/^\d{7,8}[\dK]$/.test(v)) return false;
  let sum = 0, mul = 2;
  for (let i = v.length - 2; i >= 0; i--) { sum += Number(v[i]) * mul; mul = mul === 7 ? 2 : mul + 1; }
  const r = 11 - (sum % 11);
  return (r === 11 ? "0" : r === 10 ? "K" : String(r)) === v.at(-1);
}
export function isValidTurkishId(value: string) {
  const d = digits(value);
  if (!/^[1-9]\d{10}$/.test(d)) return false;
  const n = d.split("").map(Number);
  const odd = n[0]! + n[2]! + n[4]! + n[6]! + n[8]!, even = n[1]! + n[3]! + n[5]! + n[7]!;
  return ((odd * 7 - even) % 10 + 10) % 10 === n[9] && n.slice(0, 10).reduce((a, x) => a + x, 0) % 10 === n[10];
}
export function isValidIsraeliId(value: string) {
  if (!/^\d{5,9}$/.test(value.trim())) return false;
  const d = value.trim().padStart(9, "0");
  const sum = d.split("").reduce((a, c, i) => { const x = Number(c) * (i % 2 + 1); return a + (x > 9 ? x - 9 : x); }, 0);
  return sum % 10 === 0 && !allSame(d);
}
export function isValidCuit(value: string) {
  const d = digits(value);
  if (d.length !== 11) return false;
  const s = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((a, w, i) => a + w * Number(d[i]), 0);
  const r = 11 - (s % 11);
  return (r === 11 ? 0 : r) === Number(d[10]) && r !== 10;
}

export const customsIdRules: Record<string, CustomsIdRule> = {
  BR: { label: "Tax ID number (CPF or CNPJ)", placeholder: "E.g. 012.345.678-90", help: "Brazilian customs require the recipient’s CPF (or CNPJ for companies). The recipient’s name must match the name on this tax ID.", required: true, nameMustMatch: true, valid: (v) => isValidCpf(v) || isValidCnpj(v) },
  CL: { label: "RUT / RUN", placeholder: "E.g. 12.345.678-5", help: "Chilean customs require the recipient’s RUT or RUN.", required: true, valid: isValidRut },
  KR: { label: "Personal Customs Clearance Code (PCCC)", placeholder: "E.g. P123456789012", help: "Korean customs require the recipient’s PCCC (starts with P). The recipient’s name must match the PCCC registration.", required: true, nameMustMatch: true, valid: (v) => /^P\d{12}$/i.test(v.replace(/\s/g, "")) },
  TR: { label: "Turkish ID number (T.C. Kimlik No)", placeholder: "11 digits", help: "Turkish customs require the recipient’s 11-digit identity number.", required: true, valid: isValidTurkishId },
  IL: { label: "Israeli ID number (Teudat Zehut)", placeholder: "9 digits", help: "Israeli customs ask for the recipient’s identity number.", required: true, valid: isValidIsraeliId },
  MX: { label: "RFC or CURP", placeholder: "E.g. GODE561231GR8", help: "Mexican customs ask for the recipient’s RFC or CURP.", required: true, valid: (v) => { const x = v.replace(/\s/g, "").toUpperCase(); return /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(x) || /^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$/.test(x); } },
  PE: { label: "DNI or RUC", placeholder: "DNI 8 digits or RUC 11 digits", help: "Peruvian customs ask for the recipient’s DNI or RUC.", required: true, valid: (v) => /^\d{8}$/.test(digits(v)) || /^(10|15|17|20)\d{9}$/.test(digits(v)) },
  AR: { label: "CUIL / CUIT or DNI", placeholder: "E.g. 20-12345678-6", help: "Argentine customs require the recipient’s CUIL/CUIT (or DNI).", required: true, valid: (v) => isValidCuit(v) || /^\d{7,8}$/.test(digits(v)) },
  OM: { label: "Omani civil ID or tax ID", placeholder: "Civil ID number", help: "Omani customs ask for the recipient’s civil ID or tax number.", required: true, valid: (v) => /^\d{6,15}$/.test(digits(v)) },
  RU: { label: "Tax number (INN)", placeholder: "12 digits", help: "Some couriers to Russia ask for the recipient’s INN. Passport details are never collected here; the shop will contact you if a courier needs them.", required: false, valid: (v) => /^(\d{10}|\d{12})$/.test(digits(v)) },
};

export function getCustomsIdRule(country: string) { return customsIdRules[country]; }
