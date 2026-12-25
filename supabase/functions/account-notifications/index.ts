import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { escapeHtml, sendResendMessage } from "../_shared/resend.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json", "cache-control": "no-store" },
  });

type EventType = "welcome" | "sign_in_notice" | "cart_added";

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const accessToken = /^Bearer ([^ ]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!accessToken) return json({ error: "Sign in to receive account notifications." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  const appUrl = Deno.env.get("APP_URL");
  if (!supabaseUrl || !serviceRoleKey || !resendKey || !from || !appUrl) {
    return json({ error: "Account email is not configured." }, 503);
  }

  let origin: URL;
  try {
    origin = new URL(appUrl);
    if (origin.protocol !== "https:" && origin.hostname !== "localhost") throw new Error();
  } catch {
    return json({ error: "The storefront URL is not configured securely." }, 503);
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (typeof input !== "object" || input === null || !("event" in input)) {
    return json({ error: "Choose a notification event." }, 400);
  }
  const event = input.event;
  if (event !== "welcome" && event !== "sign_in_notice" && event !== "cart_added") {
    return json({ error: "Unsupported notification event." }, 400);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(accessToken);
  const user = authData.user;
  const recipient = user?.email?.trim().toLowerCase();
  if (authError || !user || !recipient || user.email_confirmed_at == null) {
    return json({ error: "A confirmed account email is required." }, 401);
  }

  // Login and cart activity are intentionally capped at one notification per UTC day.
  const day = new Date().toISOString().slice(0, 10);
  const eventKey = event === "welcome" ? `welcome:${user.id}` : `${event}:${user.id}:${day}`;
  const { data: claimed, error: claimError } = await supabase.rpc("claim_transactional_email", {
    _event_key: eventKey,
    _event_type: event,
    _recipient_email: recipient,
    _payload: {},
  });
  if (claimError) {
    console.error("Could not claim account email event:", claimError.message);
    return json({ error: "Could not queue this notification." }, 500);
  }
  if (!claimed?.length) return json({ sent: false, reason: "already_sent_or_in_progress" });

  const content = event === "welcome"
    ? {
        subject: "Welcome to Catalyst Gift Shop",
        text: `Welcome to Catalyst Gift Shop. Your account is ready. Browse thoughtful gifts at ${origin.toString()}`,
        html: `<p>Welcome to Catalyst Gift Shop.</p><p>Your account is ready. Browse thoughtful gifts at <a href="${escapeHtml(origin.toString())}">catalystgiftshop.online</a>.</p>`,
      }
    : event === "sign_in_notice"
      ? {
          subject: "A sign-in to your Catalyst Gift Shop account",
          text: `Your Catalyst Gift Shop account was signed in. If this was not you, reset your password from ${new URL("/sign-in", origin).toString()}.`,
          html: `<p>Your Catalyst Gift Shop account was signed in.</p><p>If this was not you, <a href="${escapeHtml(new URL("/sign-in", origin).toString())}">sign in and reset your password</a>.</p>`,
        }
      : {
          subject: "Your gift is waiting in your Catalyst cart",
          text: `You added an item to your Catalyst Gift Shop cart. Review your gifts at ${new URL("/cart", origin).toString()}.`,
          html: `<p>You added an item to your Catalyst Gift Shop cart.</p><p><a href="${escapeHtml(new URL("/cart", origin).toString())}">Review your gifts</a> whenever you are ready.</p>`,
        };

  try {
    await sendResendMessage(resendKey, from, {
      to: recipient,
      ...content,
      idempotencyKey: `catalyst-${eventKey}`,
    });
    await supabase.rpc("finish_transactional_email", { _event_key: eventKey, _success: true, _error: null });
    return json({ sent: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resend could not send the email.";
    await supabase.rpc("finish_transactional_email", { _event_key: eventKey, _success: false, _error: message });
    console.error("Account email delivery failed:", message);
    return json({ error: "The notification could not be sent. It can retry on the next account action." }, 502);
  }
});
