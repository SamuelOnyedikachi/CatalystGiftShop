import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyPaystackSignature } from "../_shared/paystack-signature.ts";
import { escapeHtml, sendResendMessage } from "../_shared/resend.ts";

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

  // A signed Paystack event is the source of truth. The durable outbox and provider
  // idempotency key prevent duplicate receipts when Paystack retries a webhook.
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  if (email && resendKey && from) {
    const eventKey = `payment_receipt:${reference}`;
    const amountLabel = new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
    }).format(amount / 100);
    const paidDate = new Intl.DateTimeFormat("en-NG", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Lagos",
    }).format(new Date(paidAt));
    const text = [
      "We received your payment to Catalyst Gift Shop.",
      `Amount: ${amountLabel}`,
      `Reference: ${reference}`,
      `Date: ${paidDate}`,
      "For help, reply to this email.",
    ].join("\n");
    const html = `<div style="margin:0 auto;max-width:600px;font-family:Arial,sans-serif;color:#171923;line-height:1.65"><p>We received your payment to Catalyst Gift Shop.</p><p><strong>Amount:</strong> ${escapeHtml(amountLabel)}<br><strong>Reference:</strong> ${escapeHtml(reference)}<br><strong>Date:</strong> ${escapeHtml(paidDate)}</p><p>If you have a question, reply to this email.</p></div>`;
    const { data: claimed, error: claimError } = await supabase.rpc("claim_transactional_email", {
      _event_key: eventKey,
      _event_type: "payment_receipt",
      _recipient_email: email,
      _payload: { reference, amount, currency, paidAt },
    });
    if (claimError) {
      console.error("Could not queue payment receipt:", claimError.message);
    } else if (claimed?.length) {
      try {
        await sendResendMessage(resendKey, from, {
          to: email,
          subject: "Payment received — Catalyst Gift Shop",
          text,
          html,
          idempotencyKey: `catalyst-${eventKey}`,
        });
        await supabase.rpc("finish_transactional_email", {
          _event_key: eventKey,
          _success: true,
          _error: null,
        });
      } catch (sendError) {
        const message = sendError instanceof Error ? sendError.message : "Resend could not send the receipt.";
        await supabase.rpc("finish_transactional_email", {
          _event_key: eventKey,
          _success: false,
          _error: message,
        });
        // Returning an error asks Paystack to retry. Resend's stable idempotency key
        // prevents duplicate receipts if the provider accepted a message before timing out.
        console.error("Payment receipt delivery failed and is queued for retry:", message);
        return json({ error: "Payment was recorded; receipt email will retry." }, 503);
      }
    }
  } else if (email) {
    console.error("Payment receipt not sent: Resend secrets are not configured.");
    return json({ error: "Payment was recorded; receipt email is not configured." }, 503);
  }
  return json({ received: true }, 200);
});
