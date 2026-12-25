-- Prevent duplicate automatic new-product announcements when an admin UI retries.
ALTER TABLE public.email_campaigns
  ADD COLUMN IF NOT EXISTS campaign_key text;

CREATE UNIQUE INDEX IF NOT EXISTS email_campaigns_campaign_key_idx
  ON public.email_campaigns(campaign_key)
  WHERE campaign_key IS NOT NULL;
