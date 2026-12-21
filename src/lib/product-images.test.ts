import { describe, expect, it } from "vitest";
import { productImages, validateProductPhoto, trackingSchema, trackingWhatsapp } from "./product-images";

describe("Product photos and tracking", () => {
  it("preserves every unique photo in cover-first order", () => {
    expect(productImages({ image: "cover", images: ["second", "cover", "third"] })).toEqual(["cover", "second", "third"]);
  });
  it("accepts multiple product photo formats and rejects non-images", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(() => validateProductPhoto(new File(["photo"], "photo", { type }))).not.toThrow();
    expect(() => validateProductPhoto(new File(["script"], "script.svg", { type: "image/svg+xml" }))).toThrow();
  });
  it("rejects oversized images", () => {
    expect(() => validateProductPhoto(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.jpg", { type: "image/jpeg" }))).toThrow();
  });
  it("shares the owner-entered tracking link and reference to the chosen customer", () => {
    const url = new URL(trackingWhatsapp({ phone: "+12025550123", reference: "Gift 42", url: "https://example.com/track/42" }));
    expect(url.pathname).toBe("/12025550123");
    expect(url.searchParams.get("text")).toContain("https://example.com/track/42");
    expect(url.searchParams.get("text")).toContain("Gift 42");
  });
  it("rejects unsafe tracking links", () => {
    for (const url of ["javascript:alert(1)", "http://example.com", "https://user:pass@example.com"]) expect(trackingSchema.safeParse({ phone: "+12025550123", reference: "42", url }).success).toBe(false);
  });
});