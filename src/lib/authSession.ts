import { supabase } from "@/integrations/supabase/client";

export class AuthRequiredError extends Error {
  constructor(message = "Please sign in to continue") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export async function getOptionalAccessToken(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

export async function getRequiredAccessToken(
  message = "Please sign in to use AI features",
): Promise<string> {
  const token = await getOptionalAccessToken();
  if (!token) {
    throw new AuthRequiredError(message);
  }
  return token;
}

export function edgeFunctionHeaders(accessToken: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${accessToken}`,
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  };
}
