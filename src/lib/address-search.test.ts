import { describe, expect, it, vi, afterEach } from "vitest";
import { matchRegion, searchAddresses, toSuggestion } from "./address-search";

afterEach(() => vi.restoreAllMocks());

describe("address search autofill", () => {
  it("fills US fields from structured components, number first, state as its code", () => {
    const s = toSuggestion({ type: "house", housenumber: "1600", street: "Pennsylvania Avenue Northwest", city: "Washington", state: "District of Columbia", postcode: "20500", countrycode: "US", name: "White House" }, "US");
    expect(s?.fields).toMatchObject({ address: "1600 Pennsylvania Avenue Northwest", address2: "White House", city: "Washington", region: "DC", postal: "20500" });
  });
  it("writes Brazilian street before number and keeps the neighbourhood", () => {
    const s = toSuggestion({ type: "house", housenumber: "500", street: "Rua Augusta", locality: "Consolação", city: "São Paulo", state: "São Paulo", postcode: "01305-000", countrycode: "BR" }, "BR");
    expect(s?.fields).toMatchObject({ address: "Rua Augusta, 500", district: "Consolação", city: "São Paulo", region: "SP", postal: "01305-000" });
  });
  it("rejects results from a different country than the one selected", () => {
    expect(toSuggestion({ street: "Main St", countrycode: "CA" }, "US")).toBeNull();
  });
  it("leaves the region blank when the state can't be matched", () => {
    expect(matchRegion("US", "Atlantis")).toBe("");
  });
  it("does not search until 3 characters and restricts to the selected country", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ features: [] })));
    expect(await searchAddresses("ab", "US")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    await searchAddresses("10 Downing Street", "GB");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("countrycode=GB");
  });
});
