-- ============================================================================
-- PGStay — Migration 015: Student-Requested Visit Preferences
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql (auth_role)
--   Requires 002_identity_tables.sql (profiles, students, owners)
--   Requires 003_properties_and_verifications.sql (properties)
--   Requires 005_enquiries_and_legacy_applications.sql (enquiries)
--   Requires 011_enquiry_workflow_rpcs.sql (submit_student_enquiry, get_owner_enquiries)
--
-- Scope:
--   1. Additive nullable columns on public.enquiries:
--        - requested_visit_date date
--        - requested_visit_time_slot text
--   2. Constraints validating requested visit pair & approved time slots
--   3. Trigger preventing direct client INSERT/UPDATE of requested visit fields
--   4. Column-level SELECT grant (without INSERT/UPDATE grants)
--   5. Update submit_student_enquiry() & get_owner_enquiries() RPCs
--
-- Security:
--   - Does NOT modify migrations 001-014
--   - Keeps visit_date / visit_time_slot strictly for owner-confirmed visits
--   - Students and owners cannot mutate requested_visit_* after submission
--   - internal_owner_notes remains excluded from student-accessible columns
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Additive Columns & Constraints on public.enquiries
-- ----------------------------------------------------------------------------
ALTER TABLE public.enquiries
  ADD COLUMN IF NOT EXISTS requested_visit_date date,
  ADD COLUMN IF NOT EXISTS requested_visit_time_slot text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'chk_enquiries_requested_visit_pair'
       AND conrelid = 'public.enquiries'::regclass
  ) THEN
    ALTER TABLE public.enquiries
      ADD CONSTRAINT chk_enquiries_requested_visit_pair
      CHECK ((requested_visit_date IS NULL) = (requested_visit_time_slot IS NULL));
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'chk_enquiries_requested_visit_slot'
       AND conrelid = 'public.enquiries'::regclass
  ) THEN
    ALTER TABLE public.enquiries
      ADD CONSTRAINT chk_enquiries_requested_visit_slot
      CHECK (
        requested_visit_time_slot IS NULL
        OR requested_visit_time_slot IN (
          'Morning (10:00 AM – 12:00 PM)',
          'Afternoon (2:00 PM – 4:00 PM)',
          'Evening (5:00 PM – 7:00 PM)'
        )
      );
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. Trigger Guard: Immutable Requested Visit Preferences
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_requested_visit_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      NEW.requested_visit_date := NULL;
      NEW.requested_visit_time_slot := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.requested_visit_date IS DISTINCT FROM OLD.requested_visit_date
     OR NEW.requested_visit_time_slot IS DISTINCT FROM OLD.requested_visit_time_slot THEN
    RAISE EXCEPTION 'Requested visit preferences cannot be modified after submission.';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_requested_visit_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enquiries_guard_requested_visit ON public.enquiries;
CREATE TRIGGER trg_enquiries_guard_requested_visit
  BEFORE INSERT OR UPDATE ON public.enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_requested_visit_changes();

-- ----------------------------------------------------------------------------
-- 3. Column-Level Privileges (SELECT only; RPC-only write)
-- ----------------------------------------------------------------------------
REVOKE INSERT (requested_visit_date, requested_visit_time_slot)
  ON public.enquiries FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (requested_visit_date, requested_visit_time_slot)
  ON public.enquiries FROM PUBLIC, anon, authenticated;

GRANT SELECT (requested_visit_date, requested_visit_time_slot)
  ON public.enquiries TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Update submit_student_enquiry() to Accept Optional Requested Visit
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.submit_student_enquiry(uuid, text, date, boolean, text, text);
DROP FUNCTION IF EXISTS public.submit_student_enquiry(uuid, text, date, boolean, text, text, date, text);

CREATE OR REPLACE FUNCTION public.submit_student_enquiry(
  p_property_id uuid,
  p_preferred_room_type text,
  p_preferred_move_in_date date,
  p_phone_consent boolean DEFAULT false,
  p_student_phone text DEFAULT NULL,
  p_message text DEFAULT NULL,
  p_requested_visit_date date DEFAULT NULL,
  p_requested_visit_time_slot text DEFAULT NULL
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
  v_visit_slot text := NULLIF(pg_catalog.btrim(COALESCE(p_requested_visit_time_slot, '')), '');
  v_today_ist date := (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date;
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

  IF (p_requested_visit_date IS NULL) IS DISTINCT FROM (v_visit_slot IS NULL) THEN
    RAISE EXCEPTION 'Please provide both a preferred visit date and time slot, or leave both blank.';
  END IF;

  IF p_requested_visit_date IS NOT NULL THEN
    IF p_requested_visit_date < v_today_ist THEN
      RAISE EXCEPTION 'Preferred visit date cannot be in the past.';
    END IF;

    IF v_visit_slot NOT IN (
      'Morning (10:00 AM – 12:00 PM)',
      'Afternoon (2:00 PM – 4:00 PM)',
      'Evening (5:00 PM – 7:00 PM)'
    ) THEN
      RAISE EXCEPTION 'Please select an approved visit time slot.';
    END IF;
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

  INSERT INTO public.enquiries (
    student_id,
    property_id,
    owner_id,
    preferred_room_type,
    preferred_move_in_date,
    student_phone,
    phone_consent,
    message,
    requested_visit_date,
    requested_visit_time_slot,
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
    p_requested_visit_date,
    v_visit_slot,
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
    'requested_visit_date', v_created.requested_visit_date,
    'requested_visit_time_slot', v_created.requested_visit_time_slot,
    'status', v_created.status,
    'timeline', v_created.timeline,
    'created_at', v_created.created_at,
    'updated_at', v_created.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_student_enquiry(uuid, text, date, boolean, text, text, date, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_student_enquiry(uuid, text, date, boolean, text, text, date, text)
  TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Update get_owner_enquiries() to Include Requested Visit Preferences
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_owner_enquiries();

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
  requested_visit_date date,
  requested_visit_time_slot text,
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
    e.requested_visit_date,
    e.requested_visit_time_slot,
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

REVOKE ALL ON FUNCTION public.get_owner_enquiries() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_owner_enquiries() TO authenticated;
