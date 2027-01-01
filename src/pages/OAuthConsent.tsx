import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type OAuthClient = {
  name?: string;
  client_name?: string;
};

type OAuthAuthorizationDetails = {
  redirect_url?: string;
  redirect_to?: string;
  client?: OAuthClient;
};

type OAuthRedirect = Pick<OAuthAuthorizationDetails, "redirect_url" | "redirect_to">;

type OAuthResult<T> = {
  data: T | null;
  error: { message: string } | null;
};

type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult<OAuthAuthorizationDetails>>;
  approveAuthorization: (id: string) => Promise<OAuthResult<OAuthRedirect>>;
  denyAuthorization: (id: string) => Promise<OAuthResult<OAuthRedirect>>;
};

const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

function safeExternalRedirect(target: unknown): string | null {
  if (typeof target !== "string" || !target.trim()) return null;
  try {
    const parsed = new URL(target);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export default function OAuthConsent() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) return setError("Missing authorization request.");
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const next = window.location.pathname + window.location.search;
        navigate("/auth?next=" + encodeURIComponent(next), { replace: true });
        return;
      }
      const { data, error } = await oauth().getAuthorizationDetails(authorizationId);
      if (!active) return;
      if (error) return setError(error.message);
      const immediate = safeExternalRedirect(data?.redirect_url ?? data?.redirect_to);
      if (immediate && !data?.client) {
        window.location.href = immediate;
        return;
      }
      setDetails(data);
    })();
    return () => { active = false; };
  }, [authorizationId, navigate]);

  async function decide(approve: boolean) {
    setBusy(true);
    const { data, error } = approve
      ? await oauth().approveAuthorization(authorizationId)
      : await oauth().denyAuthorization(authorizationId);
    if (error) {
      setBusy(false);
      return setError(error.message);
    }
    const target = safeExternalRedirect(data?.redirect_url ?? data?.redirect_to);
    if (!target) {
      setBusy(false);
      return setError("Invalid or missing OAuth redirect URL.");
    }
    window.location.href = target;
  }

  const name = details?.client?.name ?? details?.client?.client_name ?? "An app";
  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-border bg-card p-6 text-card-foreground">
        {error ? (
          <p className="text-sm text-destructive">Could not load this request: {error}</p>
        ) : !details ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <>
            <h1 className="font-serif text-2xl">Connect {name}</h1>
            <p className="text-sm text-muted-foreground">
              {name} wants to access your Gani-AI account — your conversations and daily tasks — acting as you.
            </p>
            <div className="flex gap-2">
              <Button className="flex-1" disabled={busy} onClick={() => decide(true)}>Approve</Button>
              <Button variant="outline" className="flex-1" disabled={busy} onClick={() => decide(false)}>Deny</Button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
