import { supabase } from "@/integrations/supabase/client";
import type { Attachment } from "@/lib/chat";

const BUCKET = "chat-attachments";

export async function uploadFile(file: File): Promise<Attachment> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("You must be signed in to upload files");

  const ext = file.name.split(".").pop() || "bin";
  const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await supabase.storage.from(BUCKET).upload(path, file);
  if (error) throw error;

  // Use signed URL since bucket is now private
  const { data, error: urlError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, 60 * 60 * 24 * 7); // 7 days
  if (urlError || !data?.signedUrl) throw urlError || new Error("Failed to create signed URL");

  return {
    name: file.name,
    url: data.signedUrl,
    type: file.type,
    size: file.size,
  };
}

export const ACCEPTED_TYPES = "image/png,image/jpeg,image/gif,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword";
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
