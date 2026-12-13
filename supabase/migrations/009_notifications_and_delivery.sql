-- ============================================================================
-- PGStay — Migration 009: Persistent Notifications & Event-Driven Delivery
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - public.auth_role()
--   Requires 002_identity_tables.sql:
--     - public.profiles, public.students, public.owners
--   Requires 003_properties_and_verifications.sql:
--     - public.properties, public.owner_verification_events,
--       public.property_verification_events
--   Requires 005_enquiries_and_legacy_applications.sql:
--     - public.enquiries
--   Requires 006_admissions_qr_attendance.sql:
--     - public.admission_events
--   Requires 008_support_reports_and_admin_moderation.sql:
--     - public.platform_reports, public.platform_report_events,
--       public.admin_preferences, public.admin_moderation_events
--
-- Scope:
--   1. public.notifications table + user-latest & unread indexes
--   2. Row Level Security & least-privilege grants (own notifications only)
--   3. Private SECURITY DEFINER notification enqueue helper
--   4. Non-blocking AFTER INSERT / UPDATE triggers on existing event tables
--   5. User-scoped notification RPCs (list, unread count, mark read, mark all)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Notifications Table (public.notifications)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  notification_type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  entity_type text,
  entity_id uuid,
  action_url text,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_notifications_type_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(notification_type)) > 0
  ),
  CONSTRAINT chk_notifications_title_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(title)) > 0
  ),
  CONSTRAINT chk_notifications_message_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(message)) > 0
  ),
  CONSTRAINT chk_notifications_read_state CHECK (
    (is_read = false AND read_at IS NULL)
    OR (is_read = true AND read_at IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, created_at DESC)
  WHERE is_read = false;

-- ----------------------------------------------------------------------------
-- 2. Row Level Security & Least-Privilege Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;

-- Users (including admins) may only view their own notifications
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() IS NOT NULL
    AND user_id = auth.uid()
  );

-- ----------------------------------------------------------------------------
-- 3. Private Notification Enqueue Helper (Trusted Internal Use Only)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enqueue_notification(
  p_user_id uuid,
  p_notification_type text,
  p_title text,
  p_message text,
  p_entity_type text DEFAULT NULL,
  p_entity_id uuid DEFAULT NULL,
  p_action_url text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (
    user_id, notification_type, title, message, entity_type, entity_id, action_url
  )
  SELECT
    p.id,
    p_notification_type,
    p_title,
    p_message,
    p_entity_type,
    p_entity_id,
    p_action_url
  FROM public.profiles p
  WHERE p.id = p_user_id
    AND p.account_status = 'Active';
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'Notification enqueue failed for user % (%): %', p_user_id, p_notification_type, SQLERRM;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_notification(uuid, text, text, text, text, uuid, text)
  FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Event-Driven Notification Triggers (Non-Blocking)
-- ----------------------------------------------------------------------------

-- 4a. Enquiries: New enquiry -> Owner; Status change -> Student
CREATE OR REPLACE FUNCTION public.notify_on_enquiry_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_user_id uuid;
  v_student_user_id uuid;
  v_property_name text;
BEGIN
  SELECT p.name INTO v_property_name
    FROM public.properties p
   WHERE p.id = NEW.property_id;

  IF TG_OP = 'INSERT' THEN
    SELECT o.user_id INTO v_owner_user_id
      FROM public.owners o
     WHERE o.id = NEW.owner_id;

    PERFORM public.enqueue_notification(
      v_owner_user_id,
      'enquiry_received',
      'New Student Enquiry',
      'You received a new enquiry (' || NEW.enquiry_code || ') for ' || COALESCE(v_property_name, 'your property') || '.',
      'enquiry',
      NEW.id,
      '/owner/applications'
    );
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    SELECT s.user_id INTO v_student_user_id
      FROM public.students s
     WHERE s.id = NEW.student_id;

    PERFORM public.enqueue_notification(
      v_student_user_id,
      'enquiry_status_updated',
      'Enquiry Status Updated',
      'Your enquiry (' || NEW.enquiry_code || ') for ' || COALESCE(v_property_name, 'the property') || ' is now ' || NEW.status || '.',
      'enquiry',
      NEW.id,
      '/student/enquiries'
    );
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_on_enquiry_change failed for enquiry %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_on_enquiry_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enquiries_notify ON public.enquiries;
CREATE TRIGGER trg_enquiries_notify
  AFTER INSERT OR UPDATE OF status ON public.enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_enquiry_change();

-- 4b. Admission, Proposal & Attendance Events (public.admission_events)
CREATE OR REPLACE FUNCTION public.notify_on_admission_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_student_user_id uuid;
  v_owner_user_id uuid;
BEGIN
  IF NEW.student_id IS NOT NULL THEN
    SELECT s.user_id INTO v_student_user_id
      FROM public.students s
     WHERE s.id = NEW.student_id;
  END IF;

  IF NEW.owner_id IS NOT NULL THEN
    SELECT o.user_id INTO v_owner_user_id
      FROM public.owners o
     WHERE o.id = NEW.owner_id;
  END IF;

  IF NEW.event_type = 'Proposal Created' THEN
    PERFORM public.enqueue_notification(
      v_student_user_id,
      'proposal_received',
      'New Admission Proposal',
      'You received a new admission proposal. Review and confirm before it expires.',
      'proposal',
      NEW.proposal_id,
      CASE WHEN NEW.proposal_id IS NOT NULL THEN '/student/admission-offers/' || NEW.proposal_id::text ELSE '/student/admission-offers' END
    );

  ELSIF NEW.event_type = 'Proposal Expired' THEN
    PERFORM public.enqueue_notification(
      v_student_user_id,
      'proposal_expired',
      'Admission Proposal Expired',
      'An admission proposal has expired.',
      'proposal',
      NEW.proposal_id,
      '/student/admission-offers'
    );
    PERFORM public.enqueue_notification(
      v_owner_user_id,
      'proposal_expired',
      'Admission Proposal Expired',
      'An admission proposal has expired before finalization.',
      'proposal',
      NEW.proposal_id,
      '/owner/admissions'
    );

  ELSIF NEW.event_type = 'Student Confirmed' THEN
    PERFORM public.enqueue_notification(
      v_owner_user_id,
      'proposal_confirmed',
      'Proposal Confirmed by Student',
      'A student confirmed your admission proposal. You can now finalize the admission.',
      'proposal',
      NEW.proposal_id,
      '/owner/admissions'
    );

  ELSIF NEW.event_type = 'Student Declined' THEN
    PERFORM public.enqueue_notification(
      v_owner_user_id,
      'proposal_declined',
      'Proposal Declined by Student',
      'A student declined your admission proposal.',
      'proposal',
      NEW.proposal_id,
      '/owner/admissions'
    );

  ELSIF NEW.event_type = 'Admission Finalized' THEN
    PERFORM public.enqueue_notification(
      v_student_user_id,
      'admission_finalized',
      'Admission Finalized',
      'Your hostel admission has been finalized and your bed is now assigned.',
      'admission',
      NEW.admission_id,
      '/student/admissions'
    );

  ELSIF NEW.event_type = 'Admission Completed' THEN
    PERFORM public.enqueue_notification(
      v_student_user_id,
      'admission_completed',
      'Admission Completed',
      'Your hostel admission has been marked as completed.',
      'admission',
      NEW.admission_id,
      '/student/admissions'
    );

  ELSIF NEW.event_type = 'Admission Cancelled' THEN
    PERFORM public.enqueue_notification(
      v_student_user_id,
      'admission_cancelled',
      'Admission Cancelled',
      'Your hostel admission has been cancelled.',
      'admission',
      NEW.admission_id,
      '/student/admissions'
    );
    IF NEW.actor_role = 'admin' THEN
      PERFORM public.enqueue_notification(
        v_owner_user_id,
        'admission_cancelled_by_admin',
        'Admission Cancelled by Admin',
        'A Platform Admin cancelled an active admission at your property.',
        'admission',
        NEW.admission_id,
        '/owner/admissions'
      );
    END IF;

  ELSIF NEW.event_type IN ('Daily Check-In', 'Daily Check-Out') THEN
    PERFORM public.enqueue_notification(
      v_student_user_id,
      'attendance_recorded',
      NEW.event_type || ' Recorded',
      'Your ' || pg_catalog.lower(NEW.event_type) || ' was recorded.',
      'attendance',
      NEW.admission_id,
      '/student/admissions'
    );
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_on_admission_event failed for event %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_on_admission_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_admission_events_notify ON public.admission_events;
CREATE TRIGGER trg_admission_events_notify
  AFTER INSERT ON public.admission_events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_admission_event();

-- 4c. Owner Verification Events -> Admins (on submit) / Owner (on decision)
CREATE OR REPLACE FUNCTION public.notify_on_owner_verification_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_user_id uuid;
  v_admin record;
BEGIN
  IF NEW.event_type IN ('Submitted', 'Resubmitted') THEN
    FOR v_admin IN
      SELECT p.id
        FROM public.profiles p
       WHERE p.role = 'admin'
         AND p.account_status = 'Active'
    LOOP
      PERFORM public.enqueue_notification(
        v_admin.id,
        'owner_verification_submitted',
        'New Owner Verification Submission',
        'An owner verification submission is awaiting review.',
        'owner_verification',
        NEW.submission_id,
        '/admin/verification'
      );
    END LOOP;

  ELSIF NEW.event_type IN ('Approved', 'Rejected', 'Additional Info Requested') THEN
    SELECT o.user_id INTO v_owner_user_id
      FROM public.owners o
     WHERE o.id = NEW.owner_id;

    PERFORM public.enqueue_notification(
      v_owner_user_id,
      'owner_verification_decided',
      'Owner Verification ' || NEW.new_status,
      'Your owner verification status is now ' || NEW.new_status || '.',
      'owner_verification',
      NEW.submission_id,
      '/owner/verification'
    );
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_on_owner_verification_event failed for event %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_on_owner_verification_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_owner_verif_events_notify ON public.owner_verification_events;
CREATE TRIGGER trg_owner_verif_events_notify
  AFTER INSERT ON public.owner_verification_events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_owner_verification_event();

-- 4d. Property Verification Events -> Admins (on submit) / Owner (on decision or invalidation)
CREATE OR REPLACE FUNCTION public.notify_on_property_verification_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_user_id uuid;
  v_property_name text;
  v_admin record;
BEGIN
  SELECT p.name, o.user_id
    INTO v_property_name, v_owner_user_id
    FROM public.properties p
    JOIN public.owners o ON o.id = p.owner_id
   WHERE p.id = NEW.property_id;

  IF NEW.event_type IN ('Submitted', 'Resubmitted') THEN
    FOR v_admin IN
      SELECT p.id
        FROM public.profiles p
       WHERE p.role = 'admin'
         AND p.account_status = 'Active'
    LOOP
      PERFORM public.enqueue_notification(
        v_admin.id,
        'property_verification_submitted',
        'New Property Verification Submission',
        COALESCE(v_property_name, 'A property') || ' was submitted for verification review.',
        'property_verification',
        NEW.submission_id,
        '/admin/verification'
      );
    END LOOP;

  ELSIF NEW.event_type IN ('Approved', 'Rejected', 'Additional Info Requested') THEN
    PERFORM public.enqueue_notification(
      v_owner_user_id,
      'property_verification_decided',
      'Property Verification ' || NEW.new_status,
      COALESCE(v_property_name, 'Your property') || ' verification status is now ' || NEW.new_status || '.',
      'property_verification',
      NEW.property_id,
      '/owner/properties/' || NEW.property_id::text
    );

  ELSIF NEW.event_type = 'Invalidated' THEN
    PERFORM public.enqueue_notification(
      v_owner_user_id,
      'property_reverification_required',
      'Property Requires Re-Verification',
      COALESCE(v_property_name, 'Your property') || ' was edited and requires re-verification before public listing.',
      'property',
      NEW.property_id,
      '/owner/properties/' || NEW.property_id::text
    );
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_on_property_verification_event failed for event %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_on_property_verification_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prop_verif_events_notify ON public.property_verification_events;
CREATE TRIGGER trg_prop_verif_events_notify
  AFTER INSERT ON public.property_verification_events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_property_verification_event();

-- 4e. Platform Report Events -> Admins (respecting alert_on_new_reports) / Reporter (on status update)
CREATE OR REPLACE FUNCTION public.notify_on_platform_report_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_reporter_user_id uuid;
  v_category text;
  v_admin record;
BEGIN
  IF NEW.event_type = 'Report Submitted' THEN
    SELECT r.category INTO v_category
      FROM public.platform_reports r
     WHERE r.id = NEW.report_id;

    FOR v_admin IN
      SELECT p.id
        FROM public.profiles p
        LEFT JOIN public.admin_preferences ap ON ap.user_id = p.id
       WHERE p.role = 'admin'
         AND p.account_status = 'Active'
         AND COALESCE(ap.alert_on_new_reports, true) = true
    LOOP
      PERFORM public.enqueue_notification(
        v_admin.id,
        'platform_report_submitted',
        'New Platform Report',
        'A new report (' || COALESCE(v_category, 'Listing concern') || ') requires review.',
        'report',
        NEW.report_id,
        '/admin/reports'
      );
    END LOOP;

  ELSIF NEW.event_type IN ('Report Under Review', 'Report Resolved', 'Report Dismissed') THEN
    SELECT r.reporter_user_id INTO v_reporter_user_id
      FROM public.platform_reports r
     WHERE r.id = NEW.report_id;

    PERFORM public.enqueue_notification(
      v_reporter_user_id,
      'platform_report_updated',
      'Report Status Updated',
      'Your submitted report status is now ' || pg_catalog.replace(NEW.event_type, 'Report ', '') || '.',
      'report',
      NEW.report_id,
      '/profile'
    );
  END IF;

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_on_platform_report_event failed for event %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_on_platform_report_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_platform_report_events_notify ON public.platform_report_events;
CREATE TRIGGER trg_platform_report_events_notify
  AFTER INSERT ON public.platform_report_events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_platform_report_event();

-- 4f. Admin Property Moderation Events -> Owner
CREATE OR REPLACE FUNCTION public.notify_on_admin_moderation_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_user_id uuid;
  v_property_name text;
BEGIN
  SELECT p.name, o.user_id
    INTO v_property_name, v_owner_user_id
    FROM public.properties p
    JOIN public.owners o ON o.id = p.owner_id
   WHERE p.id = NEW.property_id;

  PERFORM public.enqueue_notification(
    v_owner_user_id,
    'property_moderated_by_admin',
    'Property Moderation Action: ' || NEW.action,
    COALESCE(v_property_name, 'Your property') || ' status was updated to ' || NEW.action || ' by Platform Admin.',
    'property',
    NEW.property_id,
    '/owner/properties/' || NEW.property_id::text
  );

  RETURN NEW;
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'notify_on_admin_moderation_event failed for event %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_on_admin_moderation_event() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_admin_moderation_events_notify ON public.admin_moderation_events;
CREATE TRIGGER trg_admin_moderation_events_notify
  AFTER INSERT ON public.admin_moderation_events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_admin_moderation_event();

-- ----------------------------------------------------------------------------
-- 5. User-Scoped Notification RPCs
-- ----------------------------------------------------------------------------

-- 5a. Get My Notifications
CREATE OR REPLACE FUNCTION public.get_my_notifications(
  p_limit integer DEFAULT 30,
  p_offset integer DEFAULT 0,
  p_unread_only boolean DEFAULT false
)
RETURNS SETOF public.notifications
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR public.auth_role() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to view notifications.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT n.*
    FROM public.notifications n
   WHERE n.user_id = v_uid
     AND (NOT COALESCE(p_unread_only, false) OR n.is_read = false)
   ORDER BY n.created_at DESC
   LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 30), 100))
   OFFSET GREATEST(0, COALESCE(p_offset, 0));
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_notifications(integer, integer, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_notifications(integer, integer, boolean) TO authenticated;

-- 5b. Get My Unread Notification Count
CREATE OR REPLACE FUNCTION public.get_my_unread_notification_count()
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_count integer;
BEGIN
  IF v_uid IS NULL OR public.auth_role() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to view notification count.'
      USING ERRCODE = '42501';
  END IF;

  SELECT pg_catalog.count(*)::integer
    INTO v_count
    FROM public.notifications n
   WHERE n.user_id = v_uid
     AND n.is_read = false;

  RETURN COALESCE(v_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_unread_notification_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_unread_notification_count() TO authenticated;

-- 5c. Mark One Notification Read
CREATE OR REPLACE FUNCTION public.mark_notification_read(
  p_notification_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_notif public.notifications;
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF v_uid IS NULL OR public.auth_role() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to update notifications.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.notifications n
     SET is_read = true,
         read_at = COALESCE(n.read_at, v_now)
   WHERE n.id = p_notification_id
     AND n.user_id = v_uid
  RETURNING * INTO v_notif;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'message', 'Notification not found.'
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'notification_id', v_notif.id,
    'is_read', v_notif.is_read,
    'read_at', v_notif.read_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notification_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_read(uuid) TO authenticated;

-- 5d. Mark All Notifications Read
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_now timestamptz := pg_catalog.now();
  v_updated integer;
BEGIN
  IF v_uid IS NULL OR public.auth_role() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to update notifications.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.notifications n
     SET is_read = true,
         read_at = v_now
   WHERE n.user_id = v_uid
     AND n.is_read = false;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'updated_count', v_updated,
    'read_at', v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_all_notifications_read() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;
