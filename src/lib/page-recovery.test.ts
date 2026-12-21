import { describe, expect, it, vi } from "vitest";
import { recoverPage } from "./page-recovery";

describe("Page loading recovery", () => {
  it.each([
    "Importing a module script failed.",
    "Failed to fetch dynamically imported module: /support.js",
    "error loading dynamically imported module: /support.js",
  ])("reloads the document for %s rather than reusing a failed import", (message) => {
    const reload = vi.fn();
    const retry = vi.fn();
    recoverPage(new TypeError(message), reload, retry);
    expect(reload).toHaveBeenCalledOnce();
    expect(retry).not.toHaveBeenCalled();
  });

  it("retries ordinary errors without reloading the document", () => {
    const reload = vi.fn();
    const retry = vi.fn();
    recoverPage(new Error("Catalog unavailable"), reload, retry);
    expect(retry).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  });
});