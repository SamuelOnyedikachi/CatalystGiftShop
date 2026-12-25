import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

Deno.serve(async (request) => {
  // RFC 8058 one-click unsubscribe is a POST from the recipient's mail provider.
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const token = new URL(request.url).searchParams.get("token");
  if (!token || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) {
    return json({ error: "Invalid unsubscribe token." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Unsubscribe service unavailable." }, 503);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.rpc("unsubscribe_from_marketing", { _token: token });
  if (error) {
    console.error("One-click unsubscribe failed:", error.message);
    return json({ error: "Could not update email preferences." }, 500);
  }

  return json({ message: "You have been unsubscribed from Catalyst Gift Shop marketing emails." });
});
