import { expect, it } from "vitest";
import { isCustomisable, isRing, lineKey } from "./options";
it("offers sizes only for jewelry rings", () => {
  expect(isRing({ name: "Gold Ring", category: "jewelry" })).toBe(true);
  expect(isRing({ name: "Earring Set", category: "jewelry" })).toBe(false);
  expect(isRing({ name: "Gold Necklace", category: "jewelry" })).toBe(false);
});
it("offers photo uploads for personalized gifts", () => {
  expect(isCustomisable({ name: "Mug", category: "personalized" })).toBe(true);
  expect(isCustomisable({ name: "Roses", category: "flowers" })).toBe(false);
});
it("keeps different ring sizes as separate cart lines", () => {
  expect(lineKey("r", "7")).not.toBe(lineKey("r", "8"));
});
