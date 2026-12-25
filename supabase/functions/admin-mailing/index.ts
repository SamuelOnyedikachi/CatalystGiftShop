import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

type Recipient = {
  id: string;
  email: string;
  full_name: string | null;
  email_unsubscribe_token: string;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const accessToken = /^Bearer ([^ ]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!accessToken) return json({ error: "Sign in as an admin to manage campaigns." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ error: "Campaign service is missing Supabase configuration." }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !authData.user) return json({ error: "Your admin session is invalid. Sign in again." }, 401);

  const userId = authData.user.id;
  const [adminUser, adminRole, profile] = await Promise.all([
    supabase.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("user_roles").select("user_id").eq("user_id", userId).eq("role", "admin").maybeSingle(),
    supabase.from("users").select("role").eq("id", userId).maybeSingle(),
  ]);
  if (adminUser.error || adminRole.error || profile.error) {
    return json({ error: "Could not verify admin access." }, 500);
  }
  if (!adminUser.data && !adminRole.data && profile.data?.role !== "admin") {
    return json({ error: "Only an admin can manage mailing campaigns." }, 403);
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  if (typeof input !== "object" || input === null || !("action" in input) || typeof input.action !== "string") {
    return json({ error: "Choose a campaign action." }, 400);
  }
  if (input.action !== "preview" && input.action !== "send") {
    return json({ error: "Unknown campaign action." }, 400);
  }

  const { data: rows, error: recipientsError } = await supabase
    .from("users")
    .select("id,email,full_name,email_unsubscribe_token")
    .eq("marketing_email_opt_in", true)
    .is("email_unsubscribed_at", null)
    .not("email", "is", null)
    .order("created_at", { ascending: true });
  if (recipientsError) {
    console.error("Could not load opted-in mailing recipients:", recipientsError.message);
    return json({ error: "Could not load the opted-in audience. Apply the email-marketing database migration first." }, 500);
  }

  const seen = new Set<string>();
  const recipients = ((rows ?? []) as Recipient[]).filter((recipient) => {
    const email = recipient.email?.trim().toLowerCase();
    if (!email || email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || seen.has(email)) return false;
    seen.add(email);
    recipient.email = email;
    return true;
  });
  if (input.action === "preview") return json({ recipientCount: recipients.length });
  if (recipients.length === 0) return json({ error: "There are no subscribed customers to email yet. Customers must opt in first." }, 409);

  if (!("subject" in input) || typeof input.subject !== "string" || !("body" in input) || typeof input.body !== "string") {
    return json({ error: "Enter a subject and message." }, 400);
  }
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (subject.length < 3 || subject.length > 160 || body.length < 10 || body.length > 8000) {
    return json({ error: "Use a subject of 3–160 characters and a message of 10–8,000 characters." }, 400);
  }

  const resendKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("RESEND_FROM_EMAIL");
  const appUrl = Deno.env.get("APP_URL");
  if (!resendKey || !from || !appUrl) {
    return json({ error: "Email sending is not configured. Set RESEND_API_KEY, RESEND_FROM_EMAIL and APP_URL in Supabase Edge Function secrets." }, 503);
  }
  let origin: URL;
  try {
    origin = new URL(appUrl);
    if (origin.protocol !== "https:" && origin.hostname !== "localhost") throw new Error("HTTPS required");
  } catch {
    return json({ error: "APP_URL must be the HTTPS storefront address." }, 503);
  }

  const { data: campaign, error: campaignError } = await supabase
    .from("email_campaigns")
    .insert({ subject, body, recipient_count: recipients.length, created_by: userId, status: "sending" })
    .select("id")
    .single();
  if (campaignError || !campaign) {
    console.error("Could not create campaign record:", campaignError?.message);
    return json({ error: "Could not record this campaign." }, 500);
  }

  let sentCount = 0;
  let providerError: string | undefined;
  for (let offset = 0; offset < recipients.length; offset += 100) {
    const batch = recipients.slice(offset, offset + 100).map((recipient) => {
      const unsubscribeUrl = new URL("/unsubscribe", origin);
      unsubscribeUrl.searchParams.set("token", recipient.email_unsubscribe_token);
      const oneClickUrl = new URL("/functions/v1/marketing-unsubscribe", supabaseUrl);
      oneClickUrl.searchParams.set("token", recipient.email_unsubscribe_token);
      const safeName = escapeHtml(recipient.full_name?.trim() || "there");
      const safeBody = escapeHtml(body).replace(/\r?\n/g, "<br>");
      return {
        from,
        to: [recipient.email],
        subject,
        html: `<div style="margin:0 auto;max-width:600px;font-family:Arial,sans-serif;color:#171923;line-height:1.65"><p>Hello ${safeName},</p><div>${safeBody}</div><p style="margin-top:32px;color:#667085;font-size:12px">You received this because you opted in to Catalyst Gift Shop emails. <a href="${escapeHtml(unsubscribeUrl.toString())}">Unsubscribe</a></p></div>`,
        headers: {
          "List-Unsubscribe": `<${oneClickUrl.toString()}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      };
    });

    try {
      const response = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { authorization: `Bearer ${resendKey}`, "content-type": "application/json" },
        body: JSON.stringify(batch),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        providerError = typeof result.message === "string" ? result.message : `Email provider returned ${response.status}.`;
        break;
      }
      sentCount += batch.length;
    } catch (error) {
      providerError = error instanceof Error ? error.message : "Could not contact the email provider.";
      break;
    }
  }

  const status = providerError ? sentCount > 0 ? "partial" : "failed" : "sent";
  await supabase
    .from("email_campaigns")
    .update({ status, sent_count: sentCount, completed_at: new Date().toISOString(), error_message: providerError ?? null })
    .eq("id", campaign.id);

  if (providerError) {
    console.error("Campaign send was incomplete:", providerError);
    return json({ campaignId: campaign.id, recipientCount: recipients.length, sentCount, error: "The campaign only partially sent. Check campaign history before retrying to avoid duplicate emails." }, 502);
  }
  return json({ campaignId: campaign.id, recipientCount: recipients.length, sentCount });
});
