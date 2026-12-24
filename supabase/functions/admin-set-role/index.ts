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

  const accessToken = /^Bearer ([^ ]+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!accessToken) return json({ error: "Sign in as an admin to manage roles." }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) return json({ error: "Role management is not configured." }, 503);

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authResult, error: authError } = await supabase.auth.getUser(accessToken);
  const actorId = authResult.user?.id;
  if (authError || !actorId)
    return json({ error: "Your admin session is invalid. Sign in again." }, 401);

  const [actorRole, actorMembership] = await Promise.all([
    supabase
      .from("user_roles")
      .select("user_id")
      .eq("user_id", actorId)
      .eq("role", "admin")
      .maybeSingle(),
    supabase.from("admin_users").select("user_id").eq("user_id", actorId).maybeSingle(),
  ]);
  if (actorRole.error || actorMembership.error)
    return json({ error: "Could not verify admin access." }, 500);
  if (!actorRole.data && !actorMembership.data)
    return json({ error: "Only an existing admin can manage roles." }, 403);

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  if (
    typeof input !== "object" ||
    input === null ||
    !("userId" in input) ||
    typeof input.userId !== "string" ||
    !("role" in input) ||
    (input.role !== "admin" && input.role !== "user")
  )
    return json({ error: "Choose a valid user and role." }, 400);

  const userId = input.userId;
  const role = input.role;
  if (userId === actorId && role !== "admin") {
    return json({ error: "You cannot remove your own admin access." }, 400);
  }

  const { data: target, error: targetError } = await supabase
    .from("users")
    .select("id,role")
    .eq("id", userId)
    .maybeSingle();
  if (targetError) return json({ error: "Could not load that user." }, 500);
  if (!target) return json({ error: "User not found." }, 404);
  if (target.role === role) return json({ role }, 200);

  const [roleRows, legacyRows] = await Promise.all([
    supabase.from("user_roles").select("user_id").eq("role", "admin"),
    supabase.from("admin_users").select("user_id"),
  ]);
  if (roleRows.error || legacyRows.error)
    return json({ error: "Could not verify current admin assignments." }, 500);
  const activeAdmins = new Set([
    ...(roleRows.data ?? []).map((row) => row.user_id),
    ...(legacyRows.data ?? []).map((row) => row.user_id),
  ]);
  if (role === "user" && activeAdmins.has(userId) && activeAdmins.size <= 1) {
    return json({ error: "The last admin cannot be removed." }, 400);
  }

  const { error: profileError } = await supabase
    .from("users")
    .update({ role, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (profileError) return json({ error: "Could not update the user role." }, 500);

  const membershipResult =
    role === "admin"
      ? await supabase.from("admin_users").upsert({ user_id: userId }, { onConflict: "user_id" })
      : await supabase.from("admin_users").delete().eq("user_id", userId);
  if (membershipResult.error) {
    await supabase
      .from("users")
      .update({ role: target.role, updated_at: new Date().toISOString() })
      .eq("id", userId);
    console.error("Could not synchronize admin membership:", membershipResult.error.message);
    return json(
      { error: "The role change could not be synchronized. The previous role was restored." },
      500,
    );
  }

  return json({ role }, 200);
});
