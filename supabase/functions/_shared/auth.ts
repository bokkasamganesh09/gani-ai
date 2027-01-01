// @ts-expect-error - JSR modules in Supabase edge runtime
import { createClient, type User } from "jsr:@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

export function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

type AuthResult =
  | { user: User; errorResponse?: never }
  | { user?: never; errorResponse: Response };

/**
 * Verify a real authenticated Supabase user JWT from the Authorization header.
 * Rejects missing tokens, expired/invalid tokens, and anon/publishable keys.
 */
export async function requireAuthenticatedUser(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { errorResponse: jsonError(401, "Missing or invalid authorization header") };
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return { errorResponse: jsonError(401, "Missing access token") };
  }

  // @ts-expect-error - Deno global is provided by the edge runtime
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  // @ts-expect-error - Deno global is provided by the edge runtime
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !supabaseKey) {
    console.error("Missing SUPABASE_URL or SUPABASE_ANON_KEY in edge runtime");
    return { errorResponse: jsonError(500, "Server authentication configuration error") };
  }

  const userClient = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await userClient.auth.getUser(token);
  if (error || !data?.user) {
    return { errorResponse: jsonError(401, "Unauthorized: valid user session required") };
  }

  return { user: data.user };
}
