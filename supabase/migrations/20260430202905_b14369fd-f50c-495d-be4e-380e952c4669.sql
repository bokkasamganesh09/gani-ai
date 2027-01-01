-- Drop overly permissive storage policies that allow any user to read/upload any file
DROP POLICY IF EXISTS "Anyone can upload chat attachments" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read chat attachments" ON storage.objects;