
-- Add user_id to conversations
ALTER TABLE public.conversations ADD COLUMN user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

-- Update existing rows (optional, will be null for old data)
-- Drop old permissive policies
DROP POLICY IF EXISTS "Anyone can manage conversations" ON public.conversations;
DROP POLICY IF EXISTS "Anyone can manage messages" ON public.messages;

-- Conversations: users can only CRUD their own
CREATE POLICY "Users manage own conversations"
  ON public.conversations FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Messages: users can only CRUD messages in their own conversations
CREATE POLICY "Users manage own messages"
  ON public.messages FOR ALL
  TO authenticated
  USING (conversation_id IN (SELECT id FROM public.conversations WHERE user_id = auth.uid()))
  WITH CHECK (conversation_id IN (SELECT id FROM public.conversations WHERE user_id = auth.uid()));
