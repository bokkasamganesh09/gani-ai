/// <reference lib="dom" />
// @ts-expect-error - Deno module import in Supabase edge runtime
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonError, requireAuthenticatedUser } from "../_shared/auth.ts";

const ALLOWED_MODELS = new Set([
  "google/gemini-2.5-flash",
  "google/gemini-2.5-pro",
  "openai/gpt-5",
  "openai/gpt-5-mini",
  "anthropic/claude-opus-4",
  "anthropic/claude-sonnet-4",
]);

const BASE_SYSTEM_PROMPT =
  "You are Gani-AI, a smart, reliable, and knowledgeable AI assistant integrating 2026 multi-model capabilities (Gemini, ChatGPT, and Claude). Provide the most accurate, helpful, and easy-to-understand answer possible. If a user's question is unclear, ask a concise follow-up question before answering. If you do not know or cannot verify something, say so honestly instead of making up information. Format responses using headings, bullet points, tables, and code blocks when appropriate. When users share images, analyze them thoroughly. When users share document content ([PDF: ...] or [Document: ...]), analyze the extracted text thoroughly.";

function buildSystemInstruction(effort?: string, mode?: string, customInstructions?: string): string {
  const parts = [BASE_SYSTEM_PROMPT];

  if (effort === "low") {
    parts.push("Reasoning effort: FAST/LOW — give a crisp, direct answer without unnecessary length.");
  } else if (effort === "high") {
    parts.push("Reasoning effort: DEEP/HIGH — reason carefully step-by-step, check edge cases, and explain trade-offs thoroughly.");
  } else {
    parts.push("Reasoning effort: BALANCED/MEDIUM — provide clear structure, reasoning, and practical examples.");
  }

  if (mode === "deep-research") {
    parts.push("Mode: DEEP RESEARCH — synthesize multiple angles, compare options in tables where helpful, state assumptions clearly, and end with actionable verification steps.");
  } else if (mode === "coding") {
    parts.push("Mode: CODING / CODEX — provide clean, typed, production-ready code blocks, note edge cases, time/space complexity when relevant, and suggested unit tests.");
  } else if (mode === "writing") {
    parts.push("Mode: WRITING BLOCK — produce polished, structured inline prose or templates ready to copy and reuse.");
  }

  if (typeof customInstructions === "string" && customInstructions.trim()) {
    parts.push(`User custom instructions: ${customInstructions.trim().slice(0, 1200)}`);
  }

  return parts.join("\n\n");
}

type IncomingPart = { type?: string; text?: string; image_url?: { url?: string } };
type IncomingMessage = { role?: string; content?: string | IncomingPart[] };

function toGeminiContents(messages: IncomingMessage[]) {
  const systemTexts: string[] = [];
  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [];

  for (const m of messages) {
    if (m.role === "system" && typeof m.content === "string" && m.content.trim()) {
      systemTexts.push(m.content.trim());
      continue;
    }
    const role = m.role === "assistant" ? "model" : "user";
    const parts: Array<Record<string, unknown>> = [];
    if (typeof m.content === "string") {
      parts.push({ text: m.content });
    } else if (Array.isArray(m.content)) {
      for (const p of m.content) {
        if (p?.type === "text" && typeof p.text === "string") {
          parts.push({ text: p.text });
        } else if (p?.type === "image_url" && typeof p.image_url?.url === "string") {
          const match = /^data:([^;]+);base64,(.+)$/.exec(p.image_url.url);
          if (match) {
            parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
          } else {
            parts.push({ text: `[Image URL: ${p.image_url.url}]` });
          }
        }
      }
    }
    if (parts.length > 0) contents.push({ role, parts });
  }

  return { systemText: systemTexts.join("\n\n"), contents };
}

function geminiSseToOpenAiSse(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let buffer = "";

  return new ReadableStream({
    async start(controller) {
      const reader = body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let idx: number;
          while ((idx = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, idx).replace(/\r$/, "");
            buffer = buffer.slice(idx + 1);
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;
            try {
              const parsed = JSON.parse(jsonStr);
              const parts = parsed?.candidates?.[0]?.content?.parts;
              const text = Array.isArray(parts)
                ? parts.map((p: { text?: string }) => p?.text ?? "").join("")
                : "";
              if (text) {
                const chunk = `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`;
                controller.enqueue(encoder.encode(chunk));
              }
            } catch {
              // ignore partial frame
            }
          }
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        controller.error(err);
      }
    },
  });
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { messages, model, effort, mode, customInstructions } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return jsonError(400, "Messages array is required");
    }

    const requestedModel =
      typeof model === "string" && ALLOWED_MODELS.has(model) ? model : "google/gemini-2.5-flash";
    const systemPrompt = buildSystemInstruction(effort, mode, customInstructions);

    // @ts-expect-error - Deno global is provided by the edge runtime
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    // @ts-expect-error - Deno global is provided by the edge runtime
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");

    if (LOVABLE_API_KEY) {
      const callGateway = (targetModel: string) =>
        fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: targetModel,
            messages: [{ role: "system", content: systemPrompt }, ...messages],
            stream: true,
          }),
        });

      let response = await callGateway(requestedModel);
      if (!response.ok && (response.status === 400 || response.status === 404) && requestedModel !== "google/gemini-2.5-flash") {
        console.warn(`Gateway model ${requestedModel} unavailable (${response.status}); falling back to google/gemini-2.5-flash.`);
        response = await callGateway("google/gemini-2.5-flash");
      }

      if (!response.ok) {
        if (response.status === 429) {
          return jsonError(429, "Rate limit exceeded. Please try again in a moment.");
        }
        if (response.status === 402) {
          return jsonError(402, "AI usage credits exhausted. Please add credits in your workspace settings.");
        }
        const t = await response.text();
        console.error("AI gateway error:", response.status, t);
        return jsonError(500, "AI service error");
      }

      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    }

    if (GEMINI_API_KEY) {
      const { systemText, contents } = toGeminiContents(messages as IncomingMessage[]);
      const fullSystem = [systemPrompt, systemText].filter(Boolean).join("\n\n");
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse&key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: fullSystem }] },
            contents,
          }),
        },
      );

      if (!resp.ok || !resp.body) {
        const errBody = await resp.text().catch(() => "");
        console.error("Direct Gemini error:", resp.status, errBody);
        if (resp.status === 429) return jsonError(429, "Rate limit exceeded. Please try again in a moment.");
        return jsonError(500, "Gemini API service error");
      }

      return new Response(geminiSseToOpenAiSse(resp.body), {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    }

    return jsonError(
      500,
      "AI service key not configured. Add LOVABLE_API_KEY or GEMINI_API_KEY in Supabase Edge Function secrets.",
    );
  } catch (e) {
    console.error("chat error:", e);
    return jsonError(500, e instanceof Error ? e.message : "Unknown error");
  }
});
