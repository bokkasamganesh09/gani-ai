import type { Message } from "@/lib/chat";
import type { Conversation } from "@/lib/conversations";

const MAX_CONTEXT_LENGTH = 12000;

interface ConversationMemoryOptions {
  conversations: Conversation[];
  loadMessages: (conversationId: string) => Promise<Message[]>;
  activeConversationId?: string | null;
  maxConversations?: number;
  maxMessagesPerConversation?: number;
}

export async function buildConversationMemory({
  conversations,
  loadMessages,
  activeConversationId,
  maxConversations = 8,
  maxMessagesPerConversation = 6,
}: ConversationMemoryOptions): Promise<string | null> {
  const previousConversations = conversations
    .filter((conversation) => conversation.id !== activeConversationId)
    .slice(0, maxConversations);

  const blocks = await Promise.all(
    previousConversations.map(async (conversation) => {
      try {
        const messages = await loadMessages(conversation.id);
        const recentMessages = messages
          .filter((message) => message.content.trim())
          .slice(-maxMessagesPerConversation);

        if (recentMessages.length === 0) return null;

        const transcript = recentMessages
          .map((message) => `${message.role === "user" ? "User" : "Gani-AI"}: ${message.content.slice(0, 700)}`)
          .join("\n");
        return `Conversation: ${conversation.title}\n${transcript}`;
      } catch {
        return null;
      }
    }),
  );

  const memory = blocks.filter((block): block is string => Boolean(block)).join("\n\n");
  if (!memory) return null;

  return [
    "Relevant memory from the user's previous conversations. Use it to connect the current request to earlier work, preferences, unfinished tasks, and learning goals. Do not mention this memory unless it helps answer the user or they ask what you remember.",
    "",
    memory.slice(0, MAX_CONTEXT_LENGTH),
  ].join("\n");
}