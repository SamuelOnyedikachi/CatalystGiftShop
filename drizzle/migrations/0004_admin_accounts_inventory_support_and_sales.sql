CREATE TABLE public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.admin_users TO authenticated;
CREATE POLICY "Users can check their own admin membership"
  ON public.admin_users FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

ALTER TABLE public.products
  ADD COLUMN quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  ADD COLUMN image_urls text[] NOT NULL DEFAULT '{}',
  ADD COLUMN promotion_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN promotion_published_at timestamptz;
UPDATE public.products
SET quantity = CASE WHEN in_stock THEN 1 ELSE 0 END,
    image_urls = CASE WHEN image_url IS NULL THEN '{}'::text[] ELSE ARRAY[image_url] END,
    currency = 'NGN';

CREATE POLICY "Admins can view hidden products"
  ON public.products FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY "Admins can add products"
  ON public.products FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
CREATE POLICY "Admins can edit products"
  ON public.products FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins can remove products"
  ON public.products FOR DELETE TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admins can add categories"
  ON public.categories FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
CREATE POLICY "Admins can edit categories"
  ON public.categories FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admins can remove categories"
  ON public.categories FOR DELETE TO authenticated
  USING (public.is_admin());

CREATE POLICY "Admins can upload product images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
CREATE POLICY "Admins can update product images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());
CREATE POLICY "Admins can remove product images"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin());

CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_name text NOT NULL CHECK (char_length(sender_name) BETWEEN 1 AND 120),
  sender_email text NOT NULL CHECK (char_length(sender_email) BETWEEN 3 AND 254),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 160),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 5000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_messages_created_at_idx ON public.support_messages(created_at DESC);
CREATE INDEX support_messages_sender_email_created_at_idx ON public.support_messages(lower(sender_email), created_at DESC);
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.support_messages TO authenticated;
CREATE POLICY "Admins can read support messages"
  ON public.support_messages FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY "Admins can update support messages"
  ON public.support_messages FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.submit_support_message(
  p_sender_name text,
  p_sender_email text,
  p_subject text,
  p_message text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_email text := lower(trim(p_sender_email));
  message_id uuid;
BEGIN
  IF char_length(trim(p_sender_name)) NOT BETWEEN 1 AND 120
    OR char_length(normalized_email) NOT BETWEEN 3 AND 254
    OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR char_length(trim(p_subject)) NOT BETWEEN 3 AND 160
    OR char_length(trim(p_message)) NOT BETWEEN 10 AND 5000 THEN
    RAISE EXCEPTION 'Invalid support message';
  END IF;

  IF (
    SELECT count(*)
    FROM public.support_messages
    WHERE lower(sender_email) = normalized_email
      AND created_at > now() - interval '1 hour'
  ) >= 3 THEN
    RAISE EXCEPTION 'Message limit reached. Please try again later.';
  END IF;

  INSERT INTO public.support_messages (user_id, sender_name, sender_email, subject, message)
  VALUES (auth.uid(), trim(p_sender_name), normalized_email, trim(p_subject), trim(p_message))
  RETURNING id INTO message_id;

  RETURN message_id;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_support_message(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_support_message(text, text, text, text) TO anon, authenticated;

CREATE TABLE public.sales_payments (
  reference text PRIMARY KEY CHECK (char_length(reference) BETWEEN 1 AND 160),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  source text NOT NULL CHECK (source IN ('paystack', 'manual')),
  customer_email text CHECK (customer_email IS NULL OR char_length(customer_email) <= 254),
  paid_at timestamptz NOT NULL,
  reconciled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((source = 'paystack' AND reconciled_by IS NULL) OR (source = 'manual' AND reconciled_by IS NOT NULL))
);
CREATE INDEX sales_payments_paid_at_idx ON public.sales_payments(paid_at DESC);
ALTER TABLE public.sales_payments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.sales_payments TO authenticated;
CREATE POLICY "Admins can view sales payments"
  ON public.sales_payments FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY "Admins can reconcile confirmed payments"
  ON public.sales_payments FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND source = 'manual' AND reconciled_by = auth.uid());
