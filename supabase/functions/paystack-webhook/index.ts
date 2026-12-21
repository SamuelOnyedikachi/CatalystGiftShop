import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyPaystackSignature } from "../_shared/paystack-signature.ts";

const json = (body: Record<string, unknown>, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!secret || !supabaseUrl || !serviceRoleKey) {
    console.error("Paystack webhook is missing required server secrets.");
    return json({ error: "Webhook is not configured" }, 503);
  }

  const signature = request.headers.get("x-paystack-signature") ?? "";
  const reader = request.body?.getReader();
  if (!reader) return json({ error: "Request body required" }, 400);
  const chunks: Uint8Array[] = [];
  let bodyLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bodyLength += value.byteLength;
    if (bodyLength > 1_000_000) {
      await reader.cancel();
      return json({ error: "Request too large" }, 413);
    }
    chunks.push(value);
  }
  const body = new Uint8Array(bodyLength);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (!(await verifyPaystackSignature(body, signature, secret)))
    return json({ error: "Invalid signature" }, 401);

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!isRecord(payload) || payload.event !== "charge.success")
    return json({ received: true }, 200);
  const data = payload.data;
  if (!isRecord(data) || data.status !== "success") return json({ received: true }, 200);

  const reference = data.reference;
  const amount = data.amount;
  const currency = data.currency;
  const paidAt = data.paid_at;
  const customer = data.customer;
  const email = isRecord(customer) && typeof customer.email === "string" ? customer.email : null;
  if (
    typeof reference !== "string" ||
    reference.length < 1 ||
    reference.length > 160 ||
    typeof amount !== "number" ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    currency !== "NGN" ||
    typeof paidAt !== "string" ||
    !Number.isFinite(Date.parse(paidAt)) ||
    (email !== null && email.length > 254)
  ) {
    return json({ error: "Invalid successful charge payload" }, 400);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.from("sales_payments").upsert(
    {
      reference,
      amount_cents: amount,
      currency: "NGN",
      source: "paystack",
      customer_email: email,
      paid_at: new Date(paidAt).toISOString(),
      reconciled_by: null,
    },
    { onConflict: "reference", ignoreDuplicates: true },
  );
  if (error) {
    console.error("Could not record a verified Paystack transaction:", error.message);
    return json({ error: "Could not record transaction" }, 500);
  }
  return json({ received: true }, 200);
});
