export interface Attachment {
  name: string;
  url: string;
  type: string; // mime type
  size: number;
}

export type Message = { role: "user" | "assistant"; content: string; created_at?: string; attachments?: Attachment[] };

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`;

import { extractPdfText } from "@/lib/pdfExtract";
import { extractDocxText } from "@/lib/docxExtract";
import { edgeFunctionHeaders, getRequiredAccessToken } from "@/lib/authSession";
import type { ReasoningEffort, ResponseMode } from "@/lib/aiModels";

/** Convert an image URL to a base64 data URI so the AI model can see it */
export async function imageUrlToBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch image: ${response.status}`);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/** Convert messages with attachments into multimodal content format for the AI */
async function toApiMessages(messages: Message[]) {
  return Promise.all(
    messages.map(async (msg) => {
      const imageAttachments = msg.attachments?.filter((a) => a.type.startsWith("image/")) ?? [];
      const pdfAttachments = msg.attachments?.filter((a) => a.type === "application/pdf") ?? [];
      const docxAttachments = msg.attachments?.filter((a) =>
        a.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
        a.type === "application/msword"
      ) ?? [];

      // Extract PDF text content
      let pdfContext = "";
      for (const pdf of pdfAttachments) {
        try {
          const text = await extractPdfText(pdf.url);
          pdfContext += `\n\n[PDF: ${pdf.name}]\n${text}`;
        } catch (e) {
          console.warn("Failed to extract PDF text:", pdf.name, e);
          pdfContext += `\n\n[PDF: ${pdf.name}] (Could not extract text)`;
        }
      }

      // Extract DOCX text content
      let docContext = "";
      for (const doc of docxAttachments) {
        try {
          const text = await extractDocxText(doc.url);
          docContext += `\n\n[Document: ${doc.name}]\n${text}`;
        } catch (e) {
          console.warn("Failed to extract DOCX text:", doc.name, e);
          docContext += `\n\n[Document: ${doc.name}] (Could not extract text)`;
        }
      }

      const userText = (msg.content || "") + pdfContext + docContext;

      if (imageAttachments.length === 0) {
        return { role: msg.role, content: userText || msg.content };
      }
      // Build multimodal content array with base64 images
      const parts: Array<{ type: string; text?: string; image_url?: { url: string } }> = [];
      for (const att of imageAttachments) {
        try {
          const base64 = await imageUrlToBase64(att.url);
          parts.push({ type: "image_url", image_url: { url: base64 } });
        } catch {
          parts.push({ type: "image_url", image_url: { url: att.url } });
        }
      }
      parts.push({ type: "text", text: userText || "What do you see in this image?" });
      return { role: msg.role, content: parts };
    })
  );
}

export async function streamChat({
  messages,
  onDelta,
  onDone,
  onError,
  signal,
  systemContext,
  model,
  effort,
  mode,
  customInstructions,
}: {
  messages: Message[];
  onDelta: (text: string) => void;
  onDone: () => void;
  onError: (error: string) => void;
  signal?: AbortSignal;
  systemContext?: string | null;
  model?: string;
  effort?: ReasoningEffort;
  mode?: ResponseMode;
  customInstructions?: string;
}) {
  try {
    const accessToken = await getRequiredAccessToken("Please sign in to chat with Gani-AI");
    const apiMessages = await toApiMessages(messages);
    const finalMessages = systemContext
      ? [{ role: "system", content: systemContext }, ...apiMessages]
      : apiMessages;
    const resp = await fetch(CHAT_URL, {
      method: "POST",
      headers: edgeFunctionHeaders(accessToken),
      body: JSON.stringify({
        messages: finalMessages,
        model,
        effort,
        mode,
        customInstructions,
      }),
      signal,
    });

    if (!resp.ok) {
      const data = await resp.json().catch(() => ({}));
      if (resp.status === 401) {
        onError(data.error || "Session expired. Please sign in again.");
        return;
      }
      onError(data.error || `Request failed (${resp.status})`);
      return;
    }

    if (!resp.body) {
      onError("No response body");
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIndex: number;
      while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        let line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);

        if (line.endsWith("\r")) line = line.slice(0, -1);
        if (line.startsWith(":") || line.trim() === "") continue;
        if (!line.startsWith("data: ")) continue;

        const jsonStr = line.slice(6).trim();
        if (jsonStr === "[DONE]") {
          onDone();
          return;
        }

        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content as string | undefined;
          if (content) onDelta(content);
        } catch {
          buffer = line + "\n" + buffer;
          break;
        }
      }
    }

    // Flush remaining
    if (buffer.trim()) {
      for (let raw of buffer.split("\n")) {
        if (!raw) continue;
        if (raw.endsWith("\r")) raw = raw.slice(0, -1);
        if (!raw.startsWith("data: ")) continue;
        const jsonStr = raw.slice(6).trim();
        if (jsonStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(jsonStr);
          const content = parsed.choices?.[0]?.delta?.content as string | undefined;
          if (content) onDelta(content);
        } catch { /* ignore */ }
      }
    }

    onDone();
  } catch (err) {
    if ((err as Error).name === "AbortError") return;
    onError((err as Error).message || "Connection error");
  }
}
