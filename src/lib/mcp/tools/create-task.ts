import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "create_task",
  title: "Create daily task",
  description: "Add a new daily task for the signed-in user.",
  inputSchema: {
    title: z.string().trim().min(1).max(200).describe("Task title."),
    priority: z.enum(["low", "medium", "high"]).optional().describe("Task priority."),
    due_date: z.string().optional().describe("Due date as YYYY-MM-DD."),
    notes: z.string().max(2000).optional().describe("Optional notes."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async ({ title, priority, due_date, notes }, ctx) => {
    if (!ctx.isAuthenticated()) return { content: [{ type: "text", text: "Not authenticated" }], isError: true };
    const { data, error } = await supabaseForUser(ctx)
      .from("daily_tasks")
      .insert({ user_id: ctx.getUserId()!, title, priority, due_date, notes })
      .select("id,title,status,priority,due_date")
      .single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const task = { id: data.id, title: data.title, status: data.status, priority: data.priority, due_date: data.due_date };
    return { content: [{ type: "text", text: `Created task "${task.title}"` }], structuredContent: { task } };
  },
});
