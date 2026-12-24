import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getVisitorCountry } from "@/lib/visitor-market.functions";

const countryCurrency: Record<string, string> = {};
const currencyCountries: Record<string, string> = {
  USD: "US AS BQ EC FM GU MH MP PA PR PW SV TC TL UM VG VI",
  EUR: "AD AT AX BE BL CY DE EE ES FI FR GF GP GR IE IT LT LU LV MC ME MF MT NL PM PT RE SI SK SM TF VA XK YT",
  GBP: "GB",
  GGP: "GG",
  GIP: "GI",
  IMP: "IM",
  JEP: "JE",
  SHP: "SH",
  NGN: "NG",
  CAD: "CA",
  AUD: "AU CC CX HM KI NR TV",
  NZD: "CK NU NZ PN TK",
  AFN: "AF",
  ALL: "AL",
  AMD: "AM",
  AWG: "AW",
  AZN: "AZ",
  BAM: "BA",
  BMD: "BM",
  BND: "BN",
  BTN: "BT",
  BYN: "BY",
  GEL: "GE",
  IQD: "IQ",
  IRR: "IR",
  KGS: "KG",
  KHR: "KH",
  KMF: "KM",
  KPW: "KP",
  KYD: "KY",
  KZT: "KZ",
  LAK: "LA",
  LBP: "LB",
  MDL: "MD",
  MKD: "MK",
  MMK: "MM",
  MNT: "MN",
  MOP: "MO",
  MVR: "MV",
  SSP: "SS",
  SYP: "SY",
  TJS: "TJ",
  TMT: "TM",
  UZS: "UZ",
  VES: "VE",
  YER: "YE",
  DJF: "DJ",
  FKP: "FK",
  INR: "IN",
  JPY: "JP",
  CNY: "CN",
  HKD: "HK",
  TWD: "TW",
  KRW: "KR",
  SGD: "SG",
  MYR: "MY",
  THB: "TH",
  IDR: "ID",
  PHP: "PH",
  VND: "VN",
  PKR: "PK",
  BDT: "BD",
  LKR: "LK",
  NPR: "NP",
  AED: "AE",
  SAR: "SA",
  QAR: "QA",
  KWD: "KW",
  BHD: "BH",
  OMR: "OM",
  JOD: "JO",
  ILS: "IL PS",
  TRY: "TR",
  RUB: "RU",
  UAH: "UA",
  CHF: "CH LI",
  SEK: "SE",
  NOK: "NO BV SJ",
  DKK: "DK FO GL",
  PLN: "PL",
  CZK: "CZ",
  HUF: "HU",
  RON: "RO",
  BGN: "BG",
  ISK: "IS",
  RSD: "RS",
  XOF: "BJ BF CI GW ML NE SN TG",
  XAF: "CM CF TD CG GQ GA",
  GHS: "GH",
  KES: "KE",
  TZS: "TZ",
  UGX: "UG",
  ZAR: "ZA",
  NAD: "NA",
  SZL: "SZ",
  LSL: "LS",
  BWP: "BW",
  ZMW: "ZM",
  ZWG: "ZW",
  MRU: "MR",
  EGP: "EG",
  DZD: "DZ",
  TND: "TN",
  LYD: "LY",
  ETB: "ET",
  RWF: "RW",
  BIF: "BI",
  GMD: "GM",
  SLE: "SL",
  GNF: "GN",
  CDF: "CD",
  MZN: "MZ",
  AOA: "AO",
  MGA: "MG",
  MUR: "MU",
  SCR: "SC",
  CVE: "CV",
  STN: "ST",
  SOS: "SO",
  SDG: "SD",
  ERN: "ER",
  LRD: "LR",
  MWK: "MW",
  BRL: "BR",
  ARS: "AR",
  CLP: "CL",
  COP: "CO",
  PEN: "PE",
  MXN: "MX",
  CRC: "CR",
  GTQ: "GT",
  DOP: "DO",
  JMD: "JM",
  TTD: "TT",
  BBD: "BB",
  BSD: "BS",
  BZD: "BZ",
  XCD: "AG AI DM GD KN LC MS VC",
  PYG: "PY",
  UYU: "UY",
  BOB: "BO",
  HNL: "HN",
  NIO: "NI",
  PAB: "PA",
  HTG: "HT",
  CUP: "CU",
  SRD: "SR",
  GYD: "GY",
  FJD: "FJ",
  PGK: "PG",
  SBD: "SB",
  VUV: "VU",
  WST: "WS",
  TOP: "TO",
  XPF: "NC PF WF",
  XCG: "CW SX",
  MAD: "MA EH",
};
for (const [currency, countries] of Object.entries(currencyCountries)) {
  for (const country of countries.split(" ")) countryCurrency[country] = currency;
}

const currencyForCountry = (country: string) => countryCurrency[country] ?? "USD";
export const countryCurrencyLabel = currencyForCountry;
const countryName = new Intl.DisplayNames(["en"], { type: "region" });
const countryCodes =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(
    " ",
  );
const countries = countryCodes
  .map((code) => ({ code, name: countryName.of(code) ?? code }))
  .sort((a, b) => a.name.localeCompare(b.name));

type RateResponse = {
  result?: string;
  base_code?: string;
  rates?: Record<string, number>;
  time_last_update_utc?: string;
};
type MarketContextValue = {
  country: string;
  currency: string;
  countries: typeof countries;
  rateDate: string | undefined;
  setCountry: (country: string) => void;
  formatPrice: (amountNgn: number) => string;
};
const MarketContext = createContext<MarketContextValue | null>(null);
const MARKET_KEY = "catalyst-market";
const RATE_KEY = "catalyst-ngn-rates";
const RATE_URL = "https://open.er-api.com/v6/latest/NGN";

export function MarketProvider({ children }: { children: ReactNode }) {
  const [country, setCountryState] = useState("NG");
  const manualSelection = useRef(false);
  const [rates, setRates] = useState<Record<string, number>>({ NGN: 1 });
  const [rateDate, setRateDate] = useState<string>();

  useEffect(() => {
    let active = true;
    let hasSavedMarket = false;
    try {
      const saved = localStorage.getItem(MARKET_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { country?: string };
        if (parsed.country && countries.some((item) => item.code === parsed.country)) {
          setCountryState(parsed.country);
          hasSavedMarket = true;
        }
      }
      const cached = localStorage.getItem(RATE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as {
          savedAt?: number;
          rates?: Record<string, number>;
          date?: string;
        };
        if (parsed.savedAt && Date.now() - parsed.savedAt < 24 * 60 * 60 * 1000 && parsed.rates) {
          setRates(parsed.rates);
          setRateDate(parsed.date);
        }
      }
    } catch {
      /* Ignore invalid local preferences and refresh them below. */
    }

    if (!hasSavedMarket) {
      // Vercel derives this country from the request IP and supplies the country only.
      // The browser never sends the visitor's IP to a separate geolocation provider.
      void getVisitorCountry()
        .then((detectedCountry) => {
          if (
            active &&
            !manualSelection.current &&
            detectedCountry &&
            countries.some((item) => item.code === detectedCountry)
          ) {
            setCountryState(detectedCountry);
          }
        })
        .catch(() => {
          /* Keep the Nigeria default if request geolocation is unavailable. */
        });
    }

    fetch(RATE_URL)
      .then((response) => (response.ok ? (response.json() as Promise<RateResponse>) : null))
      .then((result) => {
        if (!active || result?.result !== "success" || result.base_code !== "NGN" || !result.rates)
          return;
        setRates(result.rates);
        setRateDate(result.time_last_update_utc);
        try {
          localStorage.setItem(
            RATE_KEY,
            JSON.stringify({
              savedAt: Date.now(),
              rates: result.rates,
              date: result.time_last_update_utc,
            }),
          );
        } catch {
          /* Storage is optional. */
        }
      })
      .catch(() => {
        /* Keep cached rates or show the catalog in NGN. */
      });

    return () => {
      active = false;
    };
  }, []);

  const setCountry = useCallback((next: string) => {
    if (!countries.some((item) => item.code === next)) return;
    manualSelection.current = true;
    setCountryState(next);
    try {
      localStorage.setItem(MARKET_KEY, JSON.stringify({ country: next }));
    } catch {
      /* Preference is still active for this visit. */
    }
  }, []);
  const currency = rates[currencyForCountry(country)] ? currencyForCountry(country) : "NGN";
  const value = useMemo<MarketContextValue>(
    () => ({
      country,
      currency,
      countries,
      rateDate,
      setCountry,
      formatPrice: (amountNgn) => {
        const amount = amountNgn * (rates[currency] ?? 1);
        try {
          return new Intl.NumberFormat(`en-${country}`, { style: "currency", currency }).format(
            amount,
          );
        } catch {
          return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
        }
      },
    }),
    [country, currency, rateDate, rates, setCountry],
  );

  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket() {
  const value = useContext(MarketContext);
  if (!value) throw new Error("useMarket must be used within MarketProvider");
  return value;
}
