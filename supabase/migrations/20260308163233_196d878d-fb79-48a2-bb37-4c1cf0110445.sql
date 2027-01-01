
DROP POLICY IF EXISTS "Allow all access to conversations" ON public.conversations;
DROP POLICY IF EXISTS "Allow all access to messages" ON public.messages;

CREATE POLICY "Public access conversations"
  ON public.conversations FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Public access messages"
  ON public.messages FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);
