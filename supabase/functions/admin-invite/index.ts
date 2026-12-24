import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = request.headers.get("authorization") ?? "";
  const accessToken = /^Bearer ([^ ]+)$/.exec(authorization)?.[1];
  if (!accessToken) return json({ error: "Sign in as an admin to invite another admin." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_URL");
  if (!supabaseUrl || !serviceRoleKey || !appUrl) {
    console.error("Admin invitations are missing server configuration.");
    return json({ error: "Admin invitations are not configured yet." }, 503);
  }

  let redirectTo: string;
  try {
    const base = new URL(appUrl);
    if (base.protocol !== "https:" && base.hostname !== "localhost") {
      return json({ error: "Admin invitation URL must use HTTPS." }, 503);
    }
    redirectTo = new URL("/sign-up?admin-invite=true", base).toString();
  } catch {
    return json({ error: "Admin invitation URL is invalid." }, 503);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData.user)
    return json({ error: "Your admin session is invalid. Sign in again." }, 401);

  const { data: admin, error: membershipError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (membershipError) {
    console.error("Could not verify admin membership:", membershipError.message);
    return json({ error: "Could not verify admin access." }, 500);
  }
  if (!admin) return json({ error: "Only an existing admin can invite another admin." }, 403);

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  if (
    typeof input !== "object" ||
    input === null ||
    !("email" in input) ||
    typeof input.email !== "string"
  ) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  const email = input.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return json({ error: "Enter a valid email address." }, 400);
  }

  const { data: invitation, error: invitationError } = await supabase.auth.admin.inviteUserByEmail(
    email,
    { redirectTo },
  );
  if (invitationError || !invitation.user) {
    return json(
      { error: invitationError?.message ?? "Could not create an invitation." },
      invitationError?.message.toLowerCase().includes("already") ? 409 : 400,
    );
  }

  const { error: grantError } = await supabase
    .from("admin_users")
    .insert({ user_id: invitation.user.id });
  if (grantError) {
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(invitation.user.id);
    if (cleanupError)
      console.error(
        "Could not remove an incompletely provisioned admin invite:",
        cleanupError.message,
      );
    console.error("Could not grant admin membership to the invite:", grantError.message);
    return json(
      {
        error:
          "The invite could not be fully provisioned. Please try again or contact the project owner.",
      },
      500,
    );
  }

  const { error: profileRoleError } = await supabase
    .from("users")
    .update({ role: "admin", updated_at: new Date().toISOString() })
    .eq("id", invitation.user.id);
  if (profileRoleError) {
    await supabase.from("admin_users").delete().eq("user_id", invitation.user.id);
    const { error: cleanupError } = await supabase.auth.admin.deleteUser(invitation.user.id);
    if (cleanupError)
      console.error(
        "Could not remove an incompletely provisioned admin invite:",
        cleanupError.message,
      );
    console.error("Could not synchronize the invited admin profile:", profileRoleError.message);
    return json(
      {
        error:
          "The invite could not be fully provisioned. Please try again or contact the project owner.",
      },
      500,
    );
  }

  return json({ invited: true }, 200);
});
