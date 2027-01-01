import { supabase } from "@/integrations/supabase/client";
import { getOptionalAccessToken } from "@/lib/authSession";

export async function logAnalyticsEvent(eventType: string, payload: Record<string, unknown>) {
  try {
    const token = await getOptionalAccessToken();
    if (!token) return;
    await supabase.functions.invoke("log-analytics", {
      headers: { Authorization: `Bearer ${token}` },
      body: { event_type: eventType, payload },
    });
  } catch (err) {
    console.warn("[analytics] failed to send event", eventType, err);
  }
}