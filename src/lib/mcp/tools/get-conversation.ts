import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_conversation_messages",
  title: "Get conversation messages",
  description: "Read the messages of one of the signed-in user's conversations.",
  inputSchema: { conversation_id: z.string().uuid().describe("Conversation id from list_conversations.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ conversation_id }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { data, error } = await supabaseForUser(ctx)
      .from("messages")
      .select("role,content,created_at")
      .eq("conversation_id", conversation_id)
      .order("created_at", { ascending: true });
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const messages = (data ?? []).map((m) => ({ role: m.role, content: m.content, created_at: m.created_at }));
    return { content: [{ type: "text", text: JSON.stringify(messages) }], structuredContent: { messages } };
  },
});
