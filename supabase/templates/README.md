# Supabase Email Template Configuration (6-Digit Signup OTP)

This directory contains the branded HTML email template for PGStay's six-digit signup OTP flow.

## Files

- `confirm_signup.html` — Email-client-compatible HTML template using `{{ .Token }}` for the 6-digit OTP.

## Required Supabase Dashboard Settings

1. **Email Templates → Confirm signup**
   - Open **Supabase Dashboard → Authentication → Email Templates → Confirm signup**.
   - Set an appropriate subject (e.g., `Your PGStay verification code`).
   - Paste the contents of `supabase/templates/confirm_signup.html` into the message body.
   - Ensure `{{ .Token }}` is present (and `{{ .ConfirmationURL }}` is removed).

2. **Providers → Email**
   - Open **Supabase Dashboard → Authentication → Providers → Email**.
   - Ensure **Confirm email** is enabled.
   - Verify **Email OTP Length** is set to `6`.
   - Set **Email OTP Expiration** to `3600` seconds (60 minutes, matching the template copy) or adjust the template text if you choose a different expiry.

3. **SMTP (Deferred)**
   - Custom SMTP (e.g., Resend) is not configured yet and will be added after domain purchase. Supabase's built-in email service can be used for initial testing within its rate limits.
