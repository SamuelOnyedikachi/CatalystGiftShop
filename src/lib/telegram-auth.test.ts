import { describe, it, expect } from "vitest";
import { signInitData, verifyInitData } from "./telegram-auth";

const TOKEN = "123456:TEST-token";
const now = 1_800_000_000;

async function build(fields: Record<string, string>, token = TOKEN) {
  const hash = await signInitData(fields, token);
  return new URLSearchParams({ ...fields, hash }).toString();
}
const base = { auth_date: String(now - 60), query_id: "q1", user: JSON.stringify({ id: 42, first_name: "Ada" }) };

describe("verifyInitData", () => {
  it("accepts correctly signed data", async () => {
    const r = await verifyInitData(await build(base), TOKEN, 86400, now);
    expect(r).toEqual({ ok: true, user: { id: 42, first_name: "Ada" } });
  });
  it("rejects data signed with another bot token", async () => {
    const r = await verifyInitData(await build(base, "999:other"), TOKEN, 86400, now);
    expect(r).toEqual({ ok: false, reason: "bad_signature" });
  });
  it("rejects tampered user id", async () => {
    const s = (await build(base)).replace("%3A42", "%3A43");
    expect((await verifyInitData(s, TOKEN, 86400, now)).ok).toBe(false);
  });
  it("rejects data older than 24 hours", async () => {
    const old = await build({ ...base, auth_date: String(now - 86401) });
    expect(await verifyInitData(old, TOKEN, 86400, now)).toEqual({ ok: false, reason: "expired" });
  });
});
