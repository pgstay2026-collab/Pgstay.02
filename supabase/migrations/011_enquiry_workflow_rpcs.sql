-- ============================================================================
-- PGStay — Migration 011: Enquiry Workflow RPCs
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - public.auth_role()
--   Requires 002_identity_tables.sql:
--     - public.profiles, public.students, public.owners
--   Requires 003_properties_and_verifications.sql:
--     - public.properties (is_publicly_discoverable, publication_status,
--                          verification_status)
--   Requires 005_enquiries_and_legacy_applications.sql:
--     - public.enquiries, assign_enquiry_code(), guard_enquiry_changes()
--   Requires 009_notifications_and_delivery.sql:
--     - trg_enquiries_notify
--
-- Scope:
--   1. public.submit_student_enquiry(...) — student-only enquiry submission
--      resolving student_id and owner_id server-side
--   2. public.get_owner_enquiries() — owner/admin-scoped enquiry list joining
--      property metadata and student contact/profile details safely
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Student Only: Submit Enquiry for a Publicly Discoverable Property
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_student_enquiry(
  p_property_id uuid,
  p_preferred_room_type text,
  p_preferred_move_in_date date,
  p_phone_consent boolean DEFAULT false,
  p_student_phone text DEFAULT NULL,
  p_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_student public.students;
  v_property public.properties;
  v_existing_code text;
  v_room_type text := NULLIF(pg_catalog.btrim(COALESCE(p_preferred_room_type, '')), '');
  v_message text := NULLIF(pg_catalog.btrim(COALESCE(p_message, '')), '');
  v_raw_phone text := NULLIF(pg_catalog.btrim(COALESCE(p_student_phone, '')), '');
  v_phone_consent boolean := COALESCE(p_phone_consent, false) AND (v_raw_phone IS NOT NULL);
  v_student_phone text := CASE WHEN COALESCE(p_phone_consent, false) AND v_raw_phone IS NOT NULL THEN v_raw_phone ELSE NULL END;
  v_created public.enquiries;
BEGIN
  IF v_uid IS NULL OR public.auth_role() IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'Only active students may submit property enquiries.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_student
    FROM public.students s
   WHERE s.user_id = v_uid
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student identity record not found.';
  END IF;

  IF p_property_id IS NULL THEN
    RAISE EXCEPTION 'Property ID is required.';
  END IF;

  IF v_room_type IS NULL THEN
    RAISE EXCEPTION 'Preferred room type is required.';
  END IF;

  IF p_preferred_move_in_date IS NULL THEN
    RAISE EXCEPTION 'Preferred move-in date is required.';
  END IF;

  SELECT *
    INTO v_property
    FROM public.properties p
   WHERE p.id = p_property_id
     AND p.is_publicly_discoverable = true
     AND p.publication_status = 'Published'
     AND p.verification_status = 'Verified';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected property was not found or is not publicly discoverable.';
  END IF;

  SELECT e.enquiry_code
    INTO v_existing_code
    FROM public.enquiries e
   WHERE e.student_id = v_student.id
     AND e.property_id = v_property.id
     AND e.status IN ('New', 'Awaiting Response', 'Contacted', 'Visit Scheduled')
   LIMIT 1;

  IF v_existing_code IS NOT NULL THEN
    RAISE EXCEPTION 'You already have an active enquiry (%) for %.', v_existing_code, v_property.name;
  END IF;

  -- trg_enquiries_assign_code, trg_enquiries_guard_changes, and trg_enquiries_notify
  -- handle enquiry_code, timeline initialization, and owner notification.
  INSERT INTO public.enquiries (
    student_id,
    property_id,
    owner_id,
    preferred_room_type,
    preferred_move_in_date,
    student_phone,
    phone_consent,
    message,
    status
  ) VALUES (
    v_student.id,
    v_property.id,
    v_property.owner_id,
    v_room_type,
    p_preferred_move_in_date,
    v_student_phone,
    v_phone_consent,
    v_message,
    'New'
  )
  RETURNING * INTO v_created;

  RETURN pg_catalog.jsonb_build_object(
    'id', v_created.id,
    'enquiry_code', v_created.enquiry_code,
    'student_id', v_created.student_id,
    'property_id', v_created.property_id,
    'property_name', v_property.name,
    'preferred_room_type', v_created.preferred_room_type,
    'preferred_move_in_date', v_created.preferred_move_in_date,
    'student_phone', v_created.student_phone,
    'phone_consent', v_created.phone_consent,
    'message', v_created.message,
    'status', v_created.status,
    'timeline', v_created.timeline,
    'created_at', v_created.created_at,
    'updated_at', v_created.updated_at
  );
END;
$$;

COMMENT ON FUNCTION public.submit_student_enquiry(uuid, text, date, boolean, text, text) IS
  'Submits a student enquiry for a Published + Verified property, resolving student_id and owner_id server-side.';

REVOKE ALL ON FUNCTION public.submit_student_enquiry(uuid, text, date, boolean, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_student_enquiry(uuid, text, date, boolean, text, text)
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Owner or Admin: List Scoped Enquiries with Property & Student Details
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_owner_enquiries()
RETURNS TABLE (
  id uuid,
  enquiry_code text,
  student_id uuid,
  student_code text,
  student_name text,
  student_email text,
  student_phone text,
  phone_consent boolean,
  property_id uuid,
  property_name text,
  hostel_code text,
  owner_id uuid,
  preferred_room_type text,
  preferred_move_in_date date,
  message text,
  internal_owner_notes text,
  status text,
  visit_date date,
  visit_time_slot text,
  visit_outcome text,
  timeline jsonb,
  converted_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.auth_role();
  v_owner_id uuid;
BEGIN
  IF v_uid IS NULL OR (v_role IS DISTINCT FROM 'owner' AND v_role IS DISTINCT FROM 'admin') THEN
    RAISE EXCEPTION 'Only active hostel owners or Platform Admins may access owner enquiries.'
      USING ERRCODE = '42501';
  END IF;

  IF v_role = 'owner' THEN
    SELECT o.id
      INTO v_owner_id
      FROM public.owners o
     WHERE o.user_id = v_uid;

    IF v_owner_id IS NULL THEN
      RAISE EXCEPTION 'Owner identity record not found.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    e.id,
    e.enquiry_code,
    e.student_id,
    s.student_code,
    sp.full_name AS student_name,
    sp.email AS student_email,
    CASE WHEN e.phone_consent THEN e.student_phone ELSE NULL END AS student_phone,
    e.phone_consent,
    e.property_id,
    p.name AS property_name,
    p.hostel_code,
    e.owner_id,
    e.preferred_room_type,
    e.preferred_move_in_date,
    e.message,
    e.internal_owner_notes,
    e.status,
    e.visit_date,
    e.visit_time_slot,
    e.visit_outcome,
    e.timeline,
    e.converted_at,
    e.closed_at,
    e.created_at,
    e.updated_at
  FROM public.enquiries e
  JOIN public.properties p ON p.id = e.property_id
  JOIN public.students s ON s.id = e.student_id
  JOIN public.profiles sp ON sp.id = s.user_id
  WHERE (v_role = 'admin' OR e.owner_id = v_owner_id)
  ORDER BY e.created_at DESC;
END;
$$;

COMMENT ON FUNCTION public.get_owner_enquiries() IS
  'Returns enquiries scoped to the authenticated owner (or all enquiries for Platform Admin), joining property and student contact details.';

REVOKE ALL ON FUNCTION public.get_owner_enquiries() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_owner_enquiries() TO authenticated;
