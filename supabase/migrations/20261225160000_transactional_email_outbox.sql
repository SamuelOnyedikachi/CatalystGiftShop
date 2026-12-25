-- Durable idempotency and retry state for transactional email events.
CREATE TABLE IF NOT EXISTS public.transactional_email_outbox (
  event_key text PRIMARY KEY CHECK (char_length(event_key) BETWEEN 1 AND 240),
  event_type text NOT NULL CHECK (event_type IN (
    'welcome', 'sign_in_notice', 'cart_added', 'payment_receipt',
    'checkout_requested', 'delivery_status'
  )),
  recipient_email text NOT NULL CHECK (char_length(recipient_email) BETWEEN 3 AND 254),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sending', 'sent', 'failed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

ALTER TABLE public.transactional_email_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.transactional_email_outbox FROM anon, authenticated;
GRANT ALL ON public.transactional_email_outbox TO service_role;

CREATE OR REPLACE FUNCTION public.claim_transactional_email(
  _event_key text,
  _event_type text,
  _recipient_email text,
  _payload jsonb DEFAULT '{}'::jsonb
)
RETURNS SETOF public.transactional_email_outbox
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.transactional_email_outbox (event_key, event_type, recipient_email, payload)
  VALUES (_event_key, _event_type, lower(trim(_recipient_email)), COALESCE(_payload, '{}'::jsonb))
  ON CONFLICT (event_key) DO NOTHING;

  RETURN QUERY
    UPDATE public.transactional_email_outbox AS event
    SET status = 'sending',
        attempt_count = event.attempt_count + 1,
        updated_at = now(),
        last_error = NULL
    WHERE event.event_key = _event_key
      AND (
        event.status IN ('queued', 'failed')
        OR (event.status = 'sending' AND event.updated_at < now() - interval '10 minutes')
      )
    RETURNING event.*;
END;
$$;

CREATE OR REPLACE FUNCTION public.finish_transactional_email(
  _event_key text,
  _success boolean,
  _error text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.transactional_email_outbox
  SET status = CASE WHEN _success THEN 'sent' ELSE 'failed' END,
      sent_at = CASE WHEN _success THEN now() ELSE sent_at END,
      last_error = CASE WHEN _success THEN NULL ELSE left(COALESCE(_error, 'Email send failed'), 1000) END,
      updated_at = now()
  WHERE event_key = _event_key;
$$;

REVOKE ALL ON FUNCTION public.claim_transactional_email(text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_transactional_email(text, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_transactional_email(text, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_transactional_email(text, boolean, text) TO service_role;
