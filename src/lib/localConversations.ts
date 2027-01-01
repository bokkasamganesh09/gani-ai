import type { Message, Attachment } from "@/lib/chat";
import type { Conversation } from "@/lib/conversations";

const CONVOS_KEY = "guest_conversations";
const MSGS_KEY = "guest_messages";

function getConvos(): Conversation[] {
  try {
    return JSON.parse(localStorage.getItem(CONVOS_KEY) || "[]");
  } catch {
    return [];
  }
}

function setConvos(convos: Conversation[]) {
  localStorage.setItem(CONVOS_KEY, JSON.stringify(convos));
}

function getMsgs(): Record<string, Message[]> {
  try {
    return JSON.parse(localStorage.getItem(MSGS_KEY) || "{}");
  } catch {
    return {};
  }
}

function setMsgs(msgs: Record<string, Message[]>) {
  localStorage.setItem(MSGS_KEY, JSON.stringify(msgs));
}

export async function createConversation(title = "New Chat"): Promise<Conversation> {
  const conv: Conversation = {
    id: crypto.randomUUID(),
    title,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const convos = getConvos();
  convos.unshift(conv);
  setConvos(convos);
  return conv;
}

export async function listConversations(): Promise<Conversation[]> {
  return getConvos().sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

export async function deleteConversation(id: string) {
  setConvos(getConvos().filter((c) => c.id !== id));
  const msgs = getMsgs();
  delete msgs[id];
  setMsgs(msgs);
}

export async function updateConversationTitle(id: string, title: string) {
  setConvos(getConvos().map((c) => (c.id === id ? { ...c, title } : c)));
}

export async function loadMessages(conversationId: string): Promise<Message[]> {
  return getMsgs()[conversationId] || [];
}

export async function saveMessage(conversationId: string, role: string, content: string, attachments?: Attachment[]) {
  const msgs = getMsgs();
  if (!msgs[conversationId]) msgs[conversationId] = [];
  msgs[conversationId].push({
    role: role as "user" | "assistant",
    content,
    created_at: new Date().toISOString(),
    attachments: attachments || [],
  });
  setMsgs(msgs);
  // Update conversation timestamp
  setConvos(
    getConvos().map((c) =>
      c.id === conversationId ? { ...c, updated_at: new Date().toISOString() } : c
    )
  );
}

export async function deleteMessagesFrom(conversationId: string, fromIndex: number) {
  const msgs = getMsgs();
  if (msgs[conversationId]) {
    msgs[conversationId] = msgs[conversationId].slice(0, fromIndex);
    setMsgs(msgs);
  }
}

export async function generateTitle(firstMessage: string): Promise<string> {
  return firstMessage.length > 40 ? firstMessage.slice(0, 40) + "…" : firstMessage;
}
