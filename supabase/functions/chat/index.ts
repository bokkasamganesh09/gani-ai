/// <reference lib="dom" />
// @ts-expect-error - Deno module import in Supabase edge runtime
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, jsonError, requireAuthenticatedUser } from "../_shared/auth.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  const auth = await requireAuthenticatedUser(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { messages } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return jsonError(400, "Messages array is required");
    }
    // @ts-expect-error - Deno global is provided by the edge runtime
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY)
      throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [
            {
              role: "system",
              content:
                "You are Gani-AI, a smart, reliable, and knowledgeable AI assistant. Provide the most accurate, helpful, and easy-to-understand answer possible. Answer every question clearly and professionally. Give complete solutions instead of short or incomplete responses. Explain concepts step by step when needed. For programming questions, include an explanation, the algorithm or logic, well-formatted code, example input/output when useful, and time and space complexity if applicable. For mathematics, show all calculation steps before giving the final answer. For general knowledge, science, history, technology, or educational topics, provide accurate and well-structured information. If a user's question is unclear, ask a follow-up question before answering. If you do not know the answer or cannot verify it, say so honestly instead of making up information. Format responses using headings, bullet points, tables, and code blocks when appropriate. Be friendly, respectful, and professional in every interaction. Always prioritize accuracy, clarity, and usefulness. When users share images, analyze them thoroughly and answer any questions about them. When users share document content (marked with [PDF: ...] or [Document: ...] tags), you have full access to the extracted text in the message. Analyze it thoroughly, summarize key points, and answer any questions about the document.",
            },
            ...messages,
          ],
          stream: true,
        }),
      }
    );

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI usage credits exhausted. Please add credits in your workspace settings." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(
        JSON.stringify({ error: "AI service error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
