# Email setup and sending rules

## What the site sends

- Account creation: a one-time welcome message after the account is confirmed.
- Sign-in: a security notice, capped at one per account per UTC day.
- Cart activity: one reminder per signed-in account per UTC day, not one message per item click.
- Successful Paystack charge: one receipt per Paystack reference. The signed webhook and email outbox make provider retries idempotent.
- New product: a store announcement is sent only to customers who opted in. A product is announced once automatically.
- Password reset and email confirmation: Supabase Auth owns these messages and their OTP/link templates.
- Checkout confirmation and delivery status: not available yet. Checkout currently passes the request to WhatsApp and uses a general Paystack link, so there is no saved order or delivery state to notify from.

## Provider configuration

Resend shows `catalystgiftshop.online` as Verified, and its DKIM and sending records show Verified in the domain view. Hostinger has a DMARC TXT record at `_dmarc` with `v=DMARC1; p=none`, which monitors alignment without enforcing rejection.

To route Supabase Auth confirmation and password-reset messages through Resend, set custom SMTP in Supabase Dashboard → Authentication → SMTP Settings:

- Host: `smtp.resend.com`
- Port: `465` (SSL) or `587` (STARTTLS)
- Username: `resend`
- Password: a Resend **Sending access** API key
- Sender email: `support@catalystgiftshop.online`
- Sender name: `Catalyst Gift Shop`

Keep the API key in the SMTP password field and Supabase Edge Function secrets only. Never put it in `.env`, browser code, source control, campaign content, or logs. Supabase custom SMTP credentials must be entered by the account owner in the dashboard.

## Deliverability practices

- Keep the marketing audience opt-in only, deduplicate addresses, include unsubscribe headers and a visible unsubscribe link.
- Keep transactional messages factual, expected, and separate from promotional content.
- Keep copy readable as plain text. Uploaded art is supporting content, never the whole message; video is a link because inboxes commonly block embedded playback.
- Don’t repeatedly retry a failed campaign without checking campaign history; a partial batch could otherwise send duplicates.
- Start with the private admin test send, then use a small opted-in audience before a larger campaign. Avoid sudden bulk sends from a new sending domain.
- Keep DMARC at monitoring (`p=none`) while checking reports; do not change it to quarantine/reject until all legitimate senders align.
- When a message lands in spam, open that message in Resend → Emails and check Deliverability Insights and the delivery event details. Fix any authentication or content warnings before sending to a larger group; ask the recipient to mark a wanted message as Not spam.
- Inbox placement cannot be guaranteed. Recipients’ providers, reputation, complaints, and address quality also affect spam filtering.
