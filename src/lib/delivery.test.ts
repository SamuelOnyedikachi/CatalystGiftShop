import { describe, expect, it } from "vitest";
import { callingCode, deliveryCountries, deliveryCountryGroups, deliverySchema, emptyDelivery, getAddressRule, deliveryMessage, switchPhoneCountry } from "./delivery";
import { getCustomsIdRule } from "./customs-ids";

const details = { ...emptyDelivery, customerName: "Test Buyer", email: "buyer@example.com", recipientName: "Test Recipient", country: "US", phone: "+12025550123", address: "123 Main Street", city: "Washington", region: "DC", postal: "20001" };
describe("Delivery requirements", () => {
  it("includes all 23 North American sovereign countries in the North America group", () => {
    const codes = deliveryCountryGroups[0]?.countries.map((c) => c.code) ?? [];
    for (const code of "AG BS BB BZ CA CR CU DM DO SV GD GT HT HN JM MX NI PA KN LC VC TT US".split(" ")) {
      expect(codes).toContain(code);
      expect(getAddressRule(code)).toBeDefined();
    }
  });
  it("includes European countries with address requirements in the Europe group", () => {
    const codes = deliveryCountryGroups[1]?.countries.map((c) => c.code) ?? [];
    for (const code of "AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM TR UA VA".split(" ")) {
      expect(codes).toContain(code);
      expect(getAddressRule(code)).toBeDefined();
    }
  });
  it("keeps every destination exactly once when grouped", () => {
    const codes = deliveryCountryGroups.flatMap((g) => g.countries.map((c) => c.code));
    expect(codes.length).toBe(deliveryCountries.length);
    expect(new Set(codes).size).toBe(deliveryCountries.length);
  });
  it("includes US, UK, Brazil, UAE and Hong Kong destinations", () => {
    for (const code of ["US", "GB", "BR", "AE", "HK"]) expect(deliveryCountries.some((c) => c.code === code)).toBe(true);
  });
  it("offers no African destinations", () => {
    for (const code of ["NG", "GH", "KE", "ZA", "EG", "MA"]) {
      expect(deliveryCountries.some((c) => c.code === code)).toBe(false);
      expect(deliverySchema.safeParse({ ...details, country: code }).success).toBe(false);
    }
  });
  it("requires US state and ZIP code", () => {
    const result = deliverySchema.safeParse({ ...details, region: "", postal: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["region", "postal"]));
  });
  it("requires a valid UK postcode", () => {
    expect(deliverySchema.safeParse({ ...details, country: "GB", region: "", postal: "12345" }).success).toBe(false);
    expect(deliverySchema.safeParse({ ...details, country: "GB", region: "", postal: "SW1A 1AA" }).success).toBe(true);
  });
  it("accepts US ZIP+4 and rejects an incomplete ZIP+4", () => {
    expect(deliverySchema.safeParse({ ...details, postal: "20001-1234" }).success).toBe(true);
    expect(deliverySchema.safeParse({ ...details, postal: "20001-123" }).success).toBe(false);
  });
  it("normalises Canadian postcodes and requires a province", () => {
    const canada = { ...details, country: "CA", city: "Toronto", region: "ON", postal: "m5v3l9", phone: "+14165550123" };
    const result = deliverySchema.safeParse(canada);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.postal).toBe("M5V 3L9");
    expect(deliverySchema.safeParse({ ...canada, region: "" }).success).toBe(false);
  });
  it("accepts the UK GIR postcode exception", () => {
    expect(deliverySchema.safeParse({ ...details, country: "GB", region: "", postal: "gir0aa" }).success).toBe(true);
  });
  it("keeps Ireland Eircode optional but validates it when supplied", () => {
    const ireland = { ...details, country: "IE", region: "", postal: "", phone: "+353861234567" };
    expect(deliverySchema.safeParse(ireland).success).toBe(true);
    expect(deliverySchema.safeParse({ ...ireland, postal: "123" }).success).toBe(false);
    expect(getAddressRule("IE")?.postalLabel).toBe("Eircode");
  });
  it("validates Japanese prefecture and seven-digit postal code and retains locality", () => {
    const japan = { ...details, country: "JP", region: "東京都", city: "Shibuya", address: "1-2-3 Jingumae", postal: "1500001", phone: "+819012345678" };
    const result = deliverySchema.safeParse(japan);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.postal).toBe("150-0001");
    const message = deliveryMessage(japan, []);
    for (const value of ["Tokyo", "Shibuya", "150-0001", "1-2-3 Jingumae"]) expect(message).toContain(value);
    expect(deliverySchema.safeParse({ ...japan, region: "" }).success).toBe(false);
  });
  it("requires six postal digits for China and five for South Korea", () => {
    const china = { ...details, country: "CN", region: "北京市", city: "Beijing", postal: "100096", phone: "+8613812345678" };
    const korea = { ...details, country: "KR", region: "서울특별시", city: "Seoul", postal: "03051", phone: "+821012345678", taxId: "P123456789012" };
    expect(deliverySchema.safeParse(china).success).toBe(true);
    expect(deliverySchema.safeParse({ ...china, postal: "10009" }).success).toBe(false);
    expect(deliverySchema.safeParse(korea).success).toBe(true);
    expect(deliverySchema.safeParse({ ...korea, postal: "030510" }).success).toBe(false);
  });
  it("requires New Zealand suburb information", () => {
    const nz = { ...details, country: "NZ", region: "", postal: "6011", city: "Wellington", phone: "+64211234567", district: "" };
    const result = deliverySchema.safeParse(nz);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.some((i) => i.path[0] === "district")).toBe(true);
    expect(deliverySchema.safeParse({ ...nz, district: "Te Aro" }).success).toBe(true);
  });
  it("does not require a fictitious UAE postal code", () => {
    expect(getAddressRule("AE")?.hasPostal).toBe(false);
    expect(deliverySchema.safeParse({ ...details, country: "AE", region: getAddressRule("AE")?.regions[0]?.key, postal: "" }).success).toBe(true);
  });
  it("rejects unknown destinations and incomplete recipient details", () => {
    expect(deliverySchema.safeParse({ ...details, country: "XX" }).success).toBe(false);
    expect(deliverySchema.safeParse({ ...details, recipientName: "", address: "", phone: "abc" }).success).toBe(false);
  });
  it("sends the entered address and preferences with the gifts", () => {
    const message = deliveryMessage({ ...details, preferences: "Call before delivery", giftMessage: "Happy birthday" }, ["1 × Roses"]);
    for (const text of ["Test Recipient", "123 Main Street", "20001", "United States", "Call before delivery", "Happy birthday", "1 × Roses"]) expect(message).toContain(text);
  });
});

describe("Customs IDs and phone codes", () => {
  const brazil = { ...details, country: "BR", region: "SP", city: "São Paulo", district: "Sé", postal: "01001-000", phone: "+55 11987654321", taxId: "529.982.247-25" };
  it("requires a valid Brazilian CPF and neighbourhood", () => {
    expect(deliverySchema.safeParse(brazil).success).toBe(true);
    expect(deliveryMessage(brazil, [])).toContain("529.982.247-25");
    expect(deliverySchema.safeParse({ ...brazil, taxId: "" }).success).toBe(false);
    expect(deliverySchema.safeParse({ ...brazil, taxId: "529.982.247-24" }).success).toBe(false);
    expect(deliverySchema.safeParse({ ...brazil, district: "" }).success).toBe(false);
  });
  it("requires a Korean PCCC starting with P", () => {
    const korea = { ...details, country: "KR", region: "서울특별시", city: "Seoul", postal: "03051", phone: "+821012345678" };
    expect(deliverySchema.safeParse({ ...korea, taxId: "P123456789012" }).success).toBe(true);
    expect(deliverySchema.safeParse({ ...korea, taxId: "" }).success).toBe(false);
    expect(deliverySchema.safeParse({ ...korea, taxId: "123456789012" }).success).toBe(false);
  });
  it("requires Chile RUT, Turkish ID and Argentine CUIT check digits", () => {
    expect(getCustomsIdRule("CL")?.valid("12.345.678-5")).toBe(true);
    expect(getCustomsIdRule("CL")?.valid("12.345.678-4")).toBe(false);
    expect(getCustomsIdRule("TR")?.valid("10000000146")).toBe(true);
    expect(getCustomsIdRule("TR")?.valid("10000000147")).toBe(false);
    expect(getCustomsIdRule("AR")?.valid("20-12345678-6")).toBe(true);
    expect(getCustomsIdRule("AR")?.valid("20-12345678-9")).toBe(false);
  });
  it("does not ask for a customs ID in the US or UK", () => {
    expect(getCustomsIdRule("US")).toBeUndefined();
    expect(getCustomsIdRule("GB")).toBeUndefined();
  });
  it("switches the phone calling code when the country changes", () => {
    expect(callingCode("BR")).toBe("+55");
    expect(switchPhoneCountry("", "", "BR")).toBe("+55 ");
    expect(switchPhoneCountry("+55 11987654321", "BR", "GB")).toBe("+44 11987654321");
  });
});