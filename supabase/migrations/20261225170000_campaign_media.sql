-- Public assets are required for images/video links to load in email clients.
-- Upload and delete remain restricted to admins.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campaign-assets',
  'campaign-assets',
  true,
  26214400,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Campaign assets are publicly readable" ON storage.objects;
CREATE POLICY "Campaign assets are publicly readable"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'campaign-assets');

DROP POLICY IF EXISTS "Admins upload campaign assets" ON storage.objects;
CREATE POLICY "Admins upload campaign assets"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'campaign-assets' AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete campaign assets" ON storage.objects;
CREATE POLICY "Admins delete campaign assets"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'campaign-assets' AND public.is_admin());

ALTER TABLE public.email_campaigns
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS video_url text;

ALTER TABLE public.email_campaigns
  DROP CONSTRAINT IF EXISTS email_campaigns_image_url_https_check,
  ADD CONSTRAINT email_campaigns_image_url_https_check
    CHECK (image_url IS NULL OR image_url ~ '^https://'),
  DROP CONSTRAINT IF EXISTS email_campaigns_video_url_https_check,
  ADD CONSTRAINT email_campaigns_video_url_https_check
    CHECK (video_url IS NULL OR video_url ~ '^https://');
