import { describe, expect, it } from "vitest";
import { PAYSTACK_PAYMENT_URL } from "./payment";

describe("Shop payment destination", () => {
  it("uses the owner's exact Paystack payment link", () => {
    expect(PAYSTACK_PAYMENT_URL).toBe("https://paystack.shop/pay/6amcb4woqa");
  });
});