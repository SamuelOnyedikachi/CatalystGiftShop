import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { managerProducts, uploadProductPhotos, editProductPhotos } from "./manage.functions";

describe("Owner management permissions", () => {
  it.each([
    ["list product photos", managerProducts],
    ["upload product photos", uploadProductPhotos],
    ["edit product photos", editProductPhotos],
  ])("denies a signed-in non-owner attempting to %s", async (_, fn) => {
    const from = vi.fn();
    const rpc = vi.fn().mockResolvedValue({ data: false, error: null });
    const handler = fn as unknown as (args: unknown) => Promise<unknown>;
    await expect(handler({ context: { userId: "non-owner", supabase: { rpc, from } }, data: {} })).rejects.toThrow("Owner access required");
    expect(rpc).toHaveBeenCalledWith("has_role", { _user_id: "non-owner", _role: "admin" });
    expect(from).not.toHaveBeenCalled();
  });
});