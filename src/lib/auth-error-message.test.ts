import { describe, expect, it } from "vitest";
import { getAuthErrorMessage } from "./auth-error-message";

describe("auth error guidance", () => {
  it("explains how to enable disabled email login", () => {
    expect(getAuthErrorMessage("Email logins are disabled", "sign-in")).toContain(
      "Enable the Email provider",
    );
  });

  it("explains how to enable disabled customer sign-up", () => {
    expect(getAuthErrorMessage("Sign-ups are disabled", "sign-up")).toContain(
      "Enable new user sign-ups",
    );
  });

  it("preserves unrelated authentication errors", () => {
    expect(getAuthErrorMessage("Invalid login credentials", "sign-in")).toBe(
      "Invalid login credentials",
    );
  });
});
