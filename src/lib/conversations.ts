import { supabase } from "@/integrations/supabase/client";
import type { Message, Attachment } from "@/lib/chat";

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

async function requireUserId(): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    throw new Error("You must be signed in to manage conversations");
  }
  return user.id;
}

export async function createConversation(title = "New Chat"): Promise<Conversation> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("conversations")
    .insert({ title, user_id: userId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function listConversations(): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function deleteConversation(id: string) {
  const { error } = await supabase.from("conversations").delete().eq("id", id);
  if (error) throw error;
}

export async function updateConversationTitle(id: string, title: string) {
  const { error } = await supabase
    .from("conversations")
    .update({ title })
    .eq("id", id);
  if (error) throw error;
}

export async function loadMessages(conversationId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("role, content, created_at, attachments")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((m) => ({
    role: m.role as Message["role"],
    content: m.content,
    created_at: m.created_at,
    attachments: (m.attachments as unknown as Attachment[] | null) || [],
  })) as Message[];
}

export async function saveMessage(conversationId: string, role: string, content: string, attachments?: Attachment[]) {
  const payload: Record<string, unknown> = {
    conversation_id: conversationId,
    role,
    content,
    attachments: attachments || [],
  };
  const { error } = await supabase
    .from("messages")
    .insert(payload as never);
  if (error) throw error;
  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
}

export async function deleteMessagesFrom(conversationId: string, fromIndex: number) {
  const { data, error } = await supabase
    .from("messages")
    .select("id")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  const idsToDelete = (data ?? []).slice(fromIndex).map((m: { id: string }) => m.id);
  if (idsToDelete.length > 0) {
    const { error: delError } = await supabase
      .from("messages")
      .delete()
      .in("id", idsToDelete);
    if (delError) throw delError;
  }
}

export async function generateTitle(firstMessage: string): Promise<string> {
  return firstMessage.length > 40 ? firstMessage.slice(0, 40) + "…" : firstMessage;
}
