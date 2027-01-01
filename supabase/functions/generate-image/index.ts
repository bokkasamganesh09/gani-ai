/// <reference lib="dom" />
// @ts-expect-error - Deno module import in Supabase edge runtime
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, requireAuthenticatedUser } from "../_shared/auth.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { prompt, aspectRatio, style, base64Images } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      return new Response(JSON.stringify({ error: "Missing prompt" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // The client already appends style and aspect-ratio hints, so only add
    // them here if the incoming prompt does not already include them.
    const hasStyleHint = /\bStyle:\s*/i.test(prompt);
    const hasAspectHint = /\bAspect ratio:\s*/i.test(prompt);
    const hints: string[] = [];
    if (!hasStyleHint && style && typeof style === "string" && style !== "auto") hints.push(`Style: ${style}.`);
    if (!hasAspectHint && aspectRatio && typeof aspectRatio === "string") hints.push(`Aspect ratio: ${aspectRatio}.`);
    const finalPromptText = hints.length ? `${prompt}\n\n${hints.join(" ")}` : prompt;

    type ImagePart = { type: "image_url"; image_url: { url: string } };
    type TextPart = { type: "text"; text: string };
    const content: Array<ImagePart | TextPart> = [];
    if (Array.isArray(base64Images)) {
      for (const img of base64Images) if (typeof img === "string") content.push({ type: "image_url", image_url: { url: img } });
    }
    content.push({ type: "text", text: finalPromptText });

    // @ts-expect-error - Deno global is provided by the edge runtime
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "google/gemini-3-pro-image",
        messages: [{ role: "user", content }],
        modalities: ["image", "text"],
      }),
    });

    if (!response.ok) {
      const t = await response.text();
      console.error("Image gateway error:", response.status, t);
      let safe = "";
      try { safe = JSON.parse(t)?.message ?? JSON.parse(t)?.error?.message ?? ""; } catch { /* ignore */ }
      const msg =
        response.status === 429 ? "Too many image requests. Please try again in a moment."
        : response.status === 402 ? (safe || "AI credits are used up. Add credits in workspace settings.")
        : response.status === 403 ? (safe || "Image generation is not available right now.")
        : "Image generation failed";
      const status = [400, 402, 403, 429].includes(response.status) ? response.status : 500;
      return new Response(JSON.stringify({ error: msg }), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const message = data?.choices?.[0]?.message;
    let imageUrl: string | undefined = message?.images?.[0]?.image_url?.url;
    let text: string | undefined = typeof message?.content === "string" ? message.content : undefined;
    if (Array.isArray(message?.content)) {
      for (const p of message.content) {
        if (p?.type === "text" && typeof p.text === "string") text = text ? `${text}\n${p.text}` : p.text;
        if (!imageUrl && p?.type === "image_url" && p.image_url?.url) imageUrl = p.image_url.url;
      }
    }

    if (!imageUrl) {
      // Log enough of the response to diagnose text-only replies later.
      console.error(
        "No image in gateway response:",
        JSON.stringify({ finish: data?.choices?.[0]?.finish_reason, usage: data?.usage, message })
          ?.slice(0, 2000)
      );
      const modelText = typeof text === "string" && text.trim() ? text.trim().slice(0, 300) : "";
      const msg = modelText
        ? `The image model replied without an image: ${modelText}`
        : "The image model did not return an image. Please try again with a different prompt.";
      return new Response(JSON.stringify({ error: msg }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ imageUrl, text }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-image error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});