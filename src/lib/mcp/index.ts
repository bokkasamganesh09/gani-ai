import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listConversations from "./tools/list-conversations";
import getConversation from "./tools/get-conversation";
import listTasks from "./tools/list-tasks";
import createTask from "./tools/create-task";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "ai-chat-hub",
  title: "AI Chat Hub",
  version: "0.1.0",
  instructions:
    "Tools for AI Chat Hub, a personal AI assistant. Read the user's chat history and manage their daily tasks.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listConversations, getConversation, listTasks, createTask],
});
