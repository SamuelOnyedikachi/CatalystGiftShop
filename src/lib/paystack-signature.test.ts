import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyPaystackSignature } from "../../supabase/functions/_shared/paystack-signature";

const secret = "test-only-secret";
const body = new TextEncoder().encode('{"event":"charge.success"}');
const signature = createHmac("sha512", secret).update(body).digest("hex");

describe("Paystack webhook signature verification", () => {
  it("accepts a valid HMAC SHA-512 signature", async () => {
    await expect(verifyPaystackSignature(body, signature, secret)).resolves.toBe(true);
  });

  it("rejects a modified payload", async () => {
    const modifiedBody = new TextEncoder().encode('{"event":"charge.failed"}');
    await expect(verifyPaystackSignature(modifiedBody, signature, secret)).resolves.toBe(false);
  });

  it("rejects malformed signatures", async () => {
    await expect(verifyPaystackSignature(body, "invalid", secret)).resolves.toBe(false);
  });
});
