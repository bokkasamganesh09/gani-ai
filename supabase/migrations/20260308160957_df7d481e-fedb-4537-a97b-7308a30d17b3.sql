
DROP POLICY IF EXISTS "Users manage own conversations" ON public.conversations;
DROP POLICY IF EXISTS "Users manage own messages" ON public.messages;

CREATE POLICY "Allow all access to conversations"
  ON public.conversations FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow all access to messages"
  ON public.messages FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);
