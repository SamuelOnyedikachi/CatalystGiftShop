# Bulk mailing setup (Resend)

The admin mailing screen sends campaigns through Resend. It only selects customers who explicitly opted in; existing accounts remain opted out until the customer opts in from **Sign in → Email preferences**. The sign-up form also has an optional, unchecked marketing consent box.

## One-time setup

1. Create a Resend account and add `catalystgiftshop.online` under **Domains**.
2. Add the DNS records Resend gives you to the Hostinger DNS zone for the domain. Keep existing website records. Wait for Resend to show the domain as verified.
3. Create a Resend API key with sending access. Keep the key private.
4. In the Supabase project that serves the production website, apply the new migration and deploy both Edge Functions:

   ```sh
   supabase link --project-ref <production-project-ref>
   supabase db push
   supabase functions deploy admin-mailing
   supabase functions deploy marketing-unsubscribe
   ```

   Confirm the production project ref in Supabase before linking. The local `supabase/config.toml` project ID may not match the project used by the production site.

5. In Supabase **Edge Functions → Secrets**, set:

   - `RESEND_API_KEY` — the private Resend key
   - `RESEND_FROM_EMAIL` — a sender on the verified domain, for example `Catalyst Gift Shop <support@catalystgiftshop.online>`
   - `APP_URL` — `https://www.catalystgiftshop.online`

## Supabase account emails

Bulk campaigns already use `RESEND_FROM_EMAIL` and Catalyst-hosted unsubscribe links. For Supabase signup confirmations, configure Supabase Auth to send through Resend SMTP and update the confirmation email template so its button points to the app route instead of `{{ .ConfirmationURL }}`:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Confirm your email</a>
```

The app route verifies the token hash with Supabase, then clears the token from the browser address bar. Keep `{{ .TokenHash }}` and the matching `type` parameter in the template. Google OAuth still uses Supabase’s callback host on the free plan; this email-template change does not change Google’s consent screen.

For Resend SMTP, use host `smtp.resend.com`, port `465` (SSL) or `587` (STARTTLS), username `resend`, and the Resend API key as the SMTP password. Set the sender to a verified address such as `Catalyst Gift Shop <support@catalystgiftshop.online>`.

   Supabase already provides `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions. Do not add those or the Resend key to the browser `.env` file.

6. Sign into the production site as an admin, open **Admin → Mailing**, and use **Preview recipients** before sending. The count includes only opted-in customers with valid email addresses.

## Sending behavior

- Resend accepts batches of up to 100 emails; the Edge Function sends larger lists in sequential batches and records the campaign result in `email_campaigns`.
- Each message includes a visible unsubscribe link and a one-click unsubscribe header. The one-click endpoint updates the customer's preference immediately.
- A failed or partial campaign is recorded. Check campaign history before retrying so customers do not receive duplicates.
- This setup uses Resend's email batch endpoint and the app's consent list. It does not require a separate Resend contact segment or sync job.

## Consent and recipients

Only customers who explicitly subscribe are eligible. Existing customer records default to opted out. They can opt in by signing in and opening **Email preferences**. Unsubscribed customers are excluded from later campaigns.
