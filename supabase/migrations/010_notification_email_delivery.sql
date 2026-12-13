-- ============================================================================
-- PGStay — Migration 010: Notification Email Delivery Tracking & RPCs
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql (public.set_updated_at)
--   Requires 002_identity_tables.sql (public.profiles)
--   Requires 008_support_reports_and_admin_moderation.sql (public.admin_preferences)
--   Requires 009_notifications_and_delivery.sql (public.notifications)
--
-- Scope:
--   1. Create dedicated service_role-only public.notification_email_deliveries
--      table so public.notifications and 009's get_my_notifications() remain
--      100% unaltered and never leak internal email diagnostics to clients.
--   2. Automatically seed Pending delivery rows via AFTER INSERT trigger on
--      public.notifications (plus backfill for pre-existing notifications).
--   3. Provide service_role-only SECURITY DEFINER RPCs for atomic claiming
--      (with stale Processing lease recovery), delivery result recording, and
--      pending/retry batch listing.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Dedicated Email Delivery State Table (service_role Only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_email_deliveries (
  notification_id uuid PRIMARY KEY REFERENCES public.notifications(id) ON DELETE CASCADE,
  email_status text NOT NULL DEFAULT 'Pending',
  email_attempts integer NOT NULL DEFAULT 0,
  email_last_attempt_at timestamptz,
  email_sent_at timestamptz,
  resend_email_id text,
  email_error text,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_notification_email_deliveries_status CHECK (
    email_status IN ('Pending', 'Processing', 'Sent', 'Failed', 'Skipped')
  ),
  CONSTRAINT chk_notification_email_deliveries_attempts CHECK (
    email_attempts >= 0
  )
);

CREATE INDEX IF NOT EXISTS idx_notification_email_deliveries_pending
  ON public.notification_email_deliveries (created_at ASC)
  WHERE email_status IN ('Pending', 'Failed', 'Processing');

DROP TRIGGER IF EXISTS trg_notification_email_deliveries_set_updated_at
  ON public.notification_email_deliveries;
CREATE TRIGGER trg_notification_email_deliveries_set_updated_at
  BEFORE UPDATE ON public.notification_email_deliveries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Strict service_role-only access: zero client policies, all client privileges revoked
ALTER TABLE public.notification_email_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notification_email_deliveries FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_email_deliveries TO service_role;

-- ----------------------------------------------------------------------------
-- 2. Auto-Seed Pending Delivery Row on Notification Insert (+ Backfill)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.init_notification_email_delivery()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.notification_email_deliveries (notification_id, email_status)
  VALUES (NEW.id, 'Pending')
  ON CONFLICT (notification_id) DO NOTHING;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'init_notification_email_delivery failed for notification %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.init_notification_email_delivery()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_notifications_init_email_delivery ON public.notifications;
CREATE TRIGGER trg_notifications_init_email_delivery
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.init_notification_email_delivery();

INSERT INTO public.notification_email_deliveries (notification_id, email_status)
SELECT n.id, 'Pending'
  FROM public.notifications n
ON CONFLICT (notification_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Service-Role Email Delivery RPCs (SECURITY DEFINER)
-- ----------------------------------------------------------------------------

-- 3a. Atomically claim a Pending, retryable Failed, or stale Processing notification
CREATE OR REPLACE FUNCTION public.claim_notification_email_delivery(
  p_notification_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_notif public.notifications%ROWTYPE;
  v_delivery public.notification_email_deliveries%ROWTYPE;
  v_profile_id uuid := NULL;
  v_profile_email text := NULL;
  v_profile_full_name text := NULL;
  v_profile_role text := NULL;
  v_profile_account_status text := NULL;
  v_raw_admin_contact text := NULL;
  v_admin_contact_email text := NULL;
  v_alert_on_new_reports boolean := true;
  v_recipient_email text := NULL;
  v_skip_reason text := NULL;
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF p_notification_id IS NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'claimed', false,
      'status', 'NotFound',
      'reason', 'Notification ID is required.'
    );
  END IF;

  SELECT n.*
    INTO v_notif
    FROM public.notifications n
   WHERE n.id = p_notification_id;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'claimed', false,
      'status', 'NotFound',
      'notification_id', p_notification_id,
      'reason', 'Notification not found.'
    );
  END IF;

  INSERT INTO public.notification_email_deliveries (notification_id, email_status)
  VALUES (v_notif.id, 'Pending')
  ON CONFLICT (notification_id) DO NOTHING;

  SELECT d.*
    INTO v_delivery
    FROM public.notification_email_deliveries d
   WHERE d.notification_id = v_notif.id
     FOR UPDATE;

  IF v_delivery.email_status IN ('Sent', 'Skipped') THEN
    RETURN pg_catalog.jsonb_build_object(
      'claimed', false,
      'status', 'AlreadyProcessed',
      'notification_id', v_notif.id,
      'email_status', v_delivery.email_status,
      'email_attempts', v_delivery.email_attempts,
      'reason', 'Notification is already ' || v_delivery.email_status || '.'
    );
  END IF;

  IF v_delivery.email_status = 'Processing' THEN
    IF v_delivery.email_last_attempt_at IS NOT NULL
       AND v_delivery.email_last_attempt_at >= v_now - interval '5 minutes' THEN
      RETURN pg_catalog.jsonb_build_object(
        'claimed', false,
        'status', 'AlreadyProcessed',
        'notification_id', v_notif.id,
        'email_status', v_delivery.email_status,
        'email_attempts', v_delivery.email_attempts,
        'reason', 'Notification is currently Processing.'
      );
    ELSIF v_delivery.email_attempts >= 3 THEN
      RETURN pg_catalog.jsonb_build_object(
        'claimed', false,
        'status', 'MaxAttemptsReached',
        'notification_id', v_notif.id,
        'email_status', v_delivery.email_status,
        'email_attempts', v_delivery.email_attempts,
        'reason', 'Maximum email delivery attempts (3) reached.'
      );
    END IF;
  END IF;

  IF v_delivery.email_status = 'Failed' AND v_delivery.email_attempts >= 3 THEN
    RETURN pg_catalog.jsonb_build_object(
      'claimed', false,
      'status', 'MaxAttemptsReached',
      'notification_id', v_notif.id,
      'email_status', v_delivery.email_status,
      'email_attempts', v_delivery.email_attempts,
      'reason', 'Maximum email delivery attempts (3) reached.'
    );
  END IF;

  SELECT p.id, p.email, p.full_name, p.role, p.account_status
    INTO v_profile_id, v_profile_email, v_profile_full_name, v_profile_role, v_profile_account_status
    FROM public.profiles p
   WHERE p.id = v_notif.user_id;

  IF v_profile_role = 'admin' THEN
    SELECT ap.contact_email, COALESCE(ap.alert_on_new_reports, true)
      INTO v_raw_admin_contact, v_alert_on_new_reports
      FROM public.admin_preferences ap
     WHERE ap.user_id = v_notif.user_id;

    IF NOT FOUND THEN
      v_raw_admin_contact := NULL;
      v_alert_on_new_reports := true;
    END IF;

    v_raw_admin_contact := NULLIF(pg_catalog.btrim(COALESCE(v_raw_admin_contact, '')), '');
    IF v_raw_admin_contact IS NOT NULL
       AND v_raw_admin_contact ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
      v_admin_contact_email := v_raw_admin_contact;
    ELSE
      v_admin_contact_email := NULL;
    END IF;

    v_recipient_email := COALESCE(
      v_admin_contact_email,
      NULLIF(pg_catalog.btrim(COALESCE(v_profile_email, '')), '')
    );
  ELSE
    v_recipient_email := NULLIF(pg_catalog.btrim(COALESCE(v_profile_email, '')), '');
  END IF;

  IF v_notif.notification_type = 'attendance_recorded' THEN
    v_skip_reason := 'Attendance notifications are in-app only.';
  ELSIF v_profile_id IS NULL OR v_profile_account_status IS DISTINCT FROM 'Active' THEN
    v_skip_reason := 'Recipient account is not active.';
  ELSIF v_profile_role = 'admin'
    AND v_notif.notification_type = 'platform_report_submitted'
    AND COALESCE(v_alert_on_new_reports, true) = false THEN
    v_skip_reason := 'Admin disabled new platform report alerts.';
  ELSIF v_recipient_email IS NULL THEN
    v_skip_reason := 'Recipient email address is missing.';
  END IF;

  IF v_skip_reason IS NOT NULL THEN
    UPDATE public.notification_email_deliveries
       SET email_status = 'Skipped',
           email_last_attempt_at = v_now,
           email_error = v_skip_reason
     WHERE notification_id = v_notif.id;

    RETURN pg_catalog.jsonb_build_object(
      'claimed', false,
      'status', 'Skipped',
      'notification_id', v_notif.id,
      'email_status', 'Skipped',
      'email_attempts', v_delivery.email_attempts,
      'reason', v_skip_reason
    );
  END IF;

  UPDATE public.notification_email_deliveries
     SET email_status = 'Processing',
         email_attempts = email_attempts + 1,
         email_last_attempt_at = v_now,
         email_error = NULL
   WHERE notification_id = v_notif.id
  RETURNING * INTO v_delivery;

  RETURN pg_catalog.jsonb_build_object(
    'claimed', true,
    'status', 'Processing',
    'notification', pg_catalog.jsonb_build_object(
      'id', v_notif.id,
      'user_id', v_notif.user_id,
      'notification_type', v_notif.notification_type,
      'title', v_notif.title,
      'message', v_notif.message,
      'entity_type', v_notif.entity_type,
      'entity_id', v_notif.entity_id,
      'action_url', v_notif.action_url,
      'created_at', v_notif.created_at,
      'email_attempts', v_delivery.email_attempts
    ),
    'recipient', pg_catalog.jsonb_build_object(
      'email', v_recipient_email,
      'full_name', v_profile_full_name,
      'role', v_profile_role,
      'account_status', v_profile_account_status,
      'admin_contact_email', CASE WHEN v_profile_role = 'admin' THEN v_admin_contact_email ELSE NULL END,
      'alert_on_new_reports', CASE WHEN v_profile_role = 'admin' THEN COALESCE(v_alert_on_new_reports, true) ELSE NULL END
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_notification_email_delivery(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notification_email_delivery(uuid)
  TO service_role;

-- 3b. Record final delivery outcome ('Sent', 'Failed', or 'Skipped')
CREATE OR REPLACE FUNCTION public.record_notification_email_result(
  p_notification_id uuid,
  p_status text,
  p_resend_email_id text DEFAULT NULL,
  p_error text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_delivery public.notification_email_deliveries%ROWTYPE;
  v_now timestamptz := pg_catalog.now();
  v_clean_resend_id text := NULLIF(pg_catalog.btrim(COALESCE(p_resend_email_id, '')), '');
  v_clean_error text := NULLIF(pg_catalog.btrim(COALESCE(p_error, '')), '');
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('Sent', 'Failed', 'Skipped') THEN
    RAISE EXCEPTION 'Invalid email delivery result status: %', p_status;
  END IF;

  IF p_notification_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.notifications n WHERE n.id = p_notification_id
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'message', 'Notification not found.'
    );
  END IF;

  INSERT INTO public.notification_email_deliveries (notification_id, email_status)
  VALUES (p_notification_id, 'Pending')
  ON CONFLICT (notification_id) DO NOTHING;

  UPDATE public.notification_email_deliveries
     SET email_status = p_status,
         email_sent_at = CASE
           WHEN p_status = 'Sent' THEN COALESCE(email_sent_at, v_now)
           ELSE email_sent_at
         END,
         resend_email_id = COALESCE(v_clean_resend_id, resend_email_id),
         email_error = CASE
           WHEN p_status = 'Sent' THEN NULL
           ELSE v_clean_error
         END
   WHERE notification_id = p_notification_id
  RETURNING * INTO v_delivery;

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'notification_id', v_delivery.notification_id,
    'email_status', v_delivery.email_status,
    'email_attempts', v_delivery.email_attempts,
    'email_sent_at', v_delivery.email_sent_at,
    'resend_email_id', v_delivery.resend_email_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_notification_email_result(uuid, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_notification_email_result(uuid, text, text, text)
  TO service_role;

-- 3c. List Pending, retryable Failed, or stale Processing notification IDs oldest-first
CREATE OR REPLACE FUNCTION public.list_pending_notification_emails(
  p_limit integer DEFAULT 25
)
RETURNS TABLE (
  id uuid,
  notification_type text,
  email_status text,
  email_attempts integer,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.now();
BEGIN
  RETURN QUERY
  SELECT
    n.id,
    n.notification_type,
    COALESCE(d.email_status, 'Pending') AS email_status,
    COALESCE(d.email_attempts, 0) AS email_attempts,
    n.created_at
  FROM public.notifications n
  LEFT JOIN public.notification_email_deliveries d
    ON d.notification_id = n.id
  WHERE d.notification_id IS NULL
     OR d.email_status = 'Pending'
     OR (d.email_status = 'Failed' AND d.email_attempts < 3)
     OR (
       d.email_status = 'Processing'
       AND (d.email_last_attempt_at IS NULL OR d.email_last_attempt_at < v_now - interval '5 minutes')
       AND d.email_attempts < 3
     )
  ORDER BY n.created_at ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 25), 100));
END;
$$;

REVOKE ALL ON FUNCTION public.list_pending_notification_emails(integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_pending_notification_emails(integer)
  TO service_role;
