-- Marketing is opt-in only. Existing accounts start unsubscribed.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS marketing_email_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS email_unsubscribed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unsubscribe_token_idx
  ON public.users(email_unsubscribe_token);

-- Carry an explicit opt-in from the email sign-up form into the profile row.
-- Conflict updates intentionally do not overwrite an existing preference.
CREATE OR REPLACE FUNCTION public.sync_auth_user_to_public_users()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_opt_in boolean := lower(COALESCE(NEW.raw_user_meta_data ->> 'marketing_email_opt_in', 'false')) = 'true';
BEGIN
  INSERT INTO public.users (
    id, email, full_name, avatar_url, role, marketing_email_opt_in
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture'),
    'user',
    requested_opt_in
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, public.users.full_name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.users.avatar_url),
    updated_at = now();

  INSERT INTO public.user_roles (user_id, role)
  SELECT NEW.id, public.users.role
  FROM public.users
  WHERE public.users.id = NEW.id
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.unsubscribe_from_marketing(_token uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  changed integer;
BEGIN
  UPDATE public.users
  SET marketing_email_opt_in = false,
      email_unsubscribed_at = now(),
      updated_at = now()
  WHERE email_unsubscribe_token = _token
    AND marketing_email_opt_in = true;
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed = 1;
END;
$$;

REVOKE ALL ON FUNCTION public.unsubscribe_from_marketing(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.unsubscribe_from_marketing(uuid) TO anon, authenticated, service_role;

-- Let existing signed-in customers explicitly opt in or opt out from their account.
CREATE OR REPLACE FUNCTION public.set_marketing_email_preference(_opt_in boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.users
  SET marketing_email_opt_in = _opt_in,
      email_unsubscribed_at = CASE WHEN _opt_in THEN NULL ELSE now() END,
      updated_at = now()
  WHERE id = auth.uid();
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.set_marketing_email_preference(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_marketing_email_preference(boolean) TO authenticated;

CREATE TABLE IF NOT EXISTS public.email_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 160),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 8000),
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'partial', 'failed')),
  recipient_count integer NOT NULL DEFAULT 0 CHECK (recipient_count >= 0),
  sent_count integer NOT NULL DEFAULT 0 CHECK (sent_count >= 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  error_message text
);

CREATE INDEX IF NOT EXISTS email_campaigns_created_at_idx
  ON public.email_campaigns(created_at DESC);

ALTER TABLE public.email_campaigns ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.email_campaigns TO authenticated;
GRANT ALL ON public.email_campaigns TO service_role;

DROP POLICY IF EXISTS "Admins can view email campaigns" ON public.email_campaigns;
CREATE POLICY "Admins can view email campaigns"
  ON public.email_campaigns FOR SELECT TO authenticated
  USING (public.is_admin());
