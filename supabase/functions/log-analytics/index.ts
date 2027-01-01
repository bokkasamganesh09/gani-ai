/// <reference lib="dom" />
// @ts-expect-error - JSR modules in Supabase edge runtime
import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders, jsonError, requireAuthenticatedUser } from "../_shared/auth.ts";

// @ts-expect-error - Deno global is provided by the edge runtime
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonError(405, "Method not allowed");
  }

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const eventType = typeof body?.event_type === "string" ? body.event_type.slice(0, 64) : null;
    const payload = body?.payload && typeof body.payload === "object" ? body.payload : {};
    if (!eventType) {
      return jsonError(400, "event_type required");
    }

    const admin = createClient(
      // @ts-expect-error - Deno global is provided by the edge runtime
      Deno.env.get("SUPABASE_URL")!,
      // @ts-expect-error - Deno global is provided by the edge runtime
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { error } = await admin
      .from("analytics_events")
      .insert({ event_type: eventType, payload, user_id: auth.user.id });
    if (error) throw error;

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("log-analytics error", err);
    return jsonError(500, String(err));
  }
});