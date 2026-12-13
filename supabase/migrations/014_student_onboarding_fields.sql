-- ============================================================================
-- PGStay — Migration 014: Student Onboarding Fields & Secure Save RPC
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql (auth_role)
--   Requires 002_identity_tables.sql (profiles, students)
--   Requires 003_properties_and_verifications.sql (properties)
--
-- Scope:
--   1. Additive onboarding & emergency contact columns on public.students
--   2. Trigger-based validation for category, emergency contact, and
--      publicly discoverable current_property_id
--   3. Column-level UPDATE grant for new student onboarding columns
--   4. SECURITY DEFINER RPC public.save_student_onboarding() for atomic
--      step-by-step save & completion across profiles + students
--
-- Security & Privacy:
--   - Does NOT modify migrations 001-013 or weaken existing RLS policies
--   - Existing students_select_own_or_admin keeps emergency contact private
--     to the owning student and platform admins only (never exposed to owners
--     or other students)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Additive Columns on public.students
-- ----------------------------------------------------------------------------
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_category text,
  ADD COLUMN IF NOT EXISTS current_property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS current_hostel_name text,
  ADD COLUMN IF NOT EXISTS emergency_contact_name text,
  ADD COLUMN IF NOT EXISTS emergency_contact_phone text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'chk_students_onboarding_category'
       AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT chk_students_onboarding_category
      CHECK (
        onboarding_category IS NULL
        OR onboarding_category IN ('looking_for_new_hostel', 'registering_user')
      );
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_students_current_property_id
  ON public.students (current_property_id)
  WHERE current_property_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. Validation Trigger for Onboarding Integrity
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_student_onboarding()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_discoverable boolean;
BEGIN
  NEW.current_hostel_name := NULLIF(pg_catalog.btrim(COALESCE(NEW.current_hostel_name, '')), '');
  NEW.emergency_contact_name := NULLIF(pg_catalog.btrim(COALESCE(NEW.emergency_contact_name, '')), '');
  NEW.emergency_contact_phone := NULLIF(pg_catalog.btrim(COALESCE(NEW.emergency_contact_phone, '')), '');

  -- Normalize hostel fields when category is 'looking_for_new_hostel'
  IF NEW.onboarding_category = 'looking_for_new_hostel' THEN
    NEW.current_property_id := NULL;
    NEW.current_hostel_name := NULL;
  END IF;

  -- Prevent selecting arbitrary unpublished or unverified properties
  -- (only enforced on INSERT or when current_property_id changes, so later
  -- unpublishing a property does not break unrelated student profile updates)
  IF NEW.current_property_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.current_property_id IS DISTINCT FROM OLD.current_property_id) THEN
    SELECT p.is_publicly_discoverable
      INTO v_is_discoverable
      FROM public.properties p
     WHERE p.id = NEW.current_property_id;

    IF NOT COALESCE(v_is_discoverable, false) THEN
      RAISE EXCEPTION 'Selected current hostel must be a published, verified PGStay property.';
    END IF;
  END IF;

  -- Prevent direct PostgREST mutation of onboarding_completed outside save_student_onboarding()
  IF TG_OP = 'UPDATE'
     AND NEW.onboarding_completed IS DISTINCT FROM OLD.onboarding_completed
     AND pg_catalog.current_setting('pgstay.allow_onboarding_completion', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Onboarding completion status can only be updated via save_student_onboarding.';
  END IF;

  -- Enforce mandatory fields when marking onboarding_completed = true
  IF NEW.onboarding_completed THEN
    IF NEW.onboarding_category IS NULL THEN
      RAISE EXCEPTION 'Onboarding category is required to complete onboarding.';
    END IF;

    IF NEW.emergency_contact_name IS NULL OR NEW.emergency_contact_phone IS NULL THEN
      RAISE EXCEPTION 'Emergency contact name and phone are required to complete onboarding.';
    END IF;

    IF NEW.onboarding_category = 'registering_user'
       AND NEW.current_property_id IS NULL
       AND NEW.current_hostel_name IS NULL THEN
      RAISE EXCEPTION 'Please select your current hostel or enter its name to complete onboarding.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_student_onboarding() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_students_validate_onboarding ON public.students;
CREATE TRIGGER trg_students_validate_onboarding
  BEFORE INSERT OR UPDATE ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_student_onboarding();

-- ----------------------------------------------------------------------------
-- 3. Column-Level UPDATE Grant (Preserving Existing RLS)
-- ----------------------------------------------------------------------------
-- onboarding_completed is intentionally excluded from client UPDATE grants;
-- save_student_onboarding() is the sole permitted path to complete onboarding.
REVOKE UPDATE (onboarding_completed) ON public.students FROM PUBLIC, anon, authenticated;

GRANT UPDATE (
  onboarding_category,
  current_property_id,
  current_hostel_name,
  emergency_contact_name,
  emergency_contact_phone
) ON public.students TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Atomic Step-by-Step Save & Completion RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_student_onboarding(
  p_full_name text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_university text DEFAULT NULL,
  p_emergency_contact_name text DEFAULT NULL,
  p_emergency_contact_phone text DEFAULT NULL,
  p_onboarding_category text DEFAULT NULL,
  p_current_property_id uuid DEFAULT NULL,
  p_current_hostel_name text DEFAULT NULL,
  p_complete boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.auth_role();
  v_clean_name text := NULLIF(pg_catalog.btrim(COALESCE(p_full_name, '')), '');
  v_clean_phone text := NULLIF(pg_catalog.btrim(COALESCE(p_phone, '')), '');
  v_clean_uni text := NULLIF(pg_catalog.btrim(COALESCE(p_university, '')), '');
  v_clean_ec_name text := NULLIF(pg_catalog.btrim(COALESCE(p_emergency_contact_name, '')), '');
  v_clean_ec_phone text := NULLIF(pg_catalog.btrim(COALESCE(p_emergency_contact_phone, '')), '');
  v_clean_cat text := NULLIF(pg_catalog.btrim(COALESCE(p_onboarding_category, '')), '');
  v_clean_hostel text := NULLIF(pg_catalog.btrim(COALESCE(p_current_hostel_name, '')), '');
  v_student public.students;
  v_profile public.profiles;
BEGIN
  IF v_uid IS NULL OR v_role <> 'student' THEN
    RAISE EXCEPTION 'Only authenticated students can update student onboarding.';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF NOT FOUND OR v_profile.account_status <> 'Active' THEN
    RAISE EXCEPTION 'Active student profile not found.';
  END IF;

  IF COALESCE(p_complete, false) THEN
    IF COALESCE(v_clean_name, NULLIF(pg_catalog.btrim(v_profile.full_name), '')) IS NULL THEN
      RAISE EXCEPTION 'Full name is required to complete onboarding.';
    END IF;
    IF COALESCE(v_clean_phone, NULLIF(pg_catalog.btrim(COALESCE(v_profile.phone, '')), '')) IS NULL THEN
      RAISE EXCEPTION 'Phone number is required to complete onboarding.';
    END IF;
  END IF;

  -- Update profiles.full_name / phone if provided
  IF v_clean_name IS NOT NULL OR v_clean_phone IS NOT NULL THEN
    UPDATE public.profiles
       SET full_name = COALESCE(v_clean_name, full_name),
           phone = COALESCE(v_clean_phone, phone)
     WHERE id = v_uid;
  END IF;

  -- Authorize onboarding_completed transition exclusively within this transaction
  IF COALESCE(p_complete, false) THEN
    PERFORM pg_catalog.set_config('pgstay.allow_onboarding_completion', 'true', true);
  END IF;

  -- Update public.students onboarding fields
  UPDATE public.students
     SET university = COALESCE(v_clean_uni, university),
         emergency_contact_name = COALESCE(v_clean_ec_name, emergency_contact_name),
         emergency_contact_phone = COALESCE(v_clean_ec_phone, emergency_contact_phone),
         onboarding_category = COALESCE(v_clean_cat, onboarding_category),
         current_property_id = CASE
           WHEN v_clean_cat = 'looking_for_new_hostel' THEN NULL
           WHEN p_current_property_id IS NOT NULL THEN p_current_property_id
           WHEN v_clean_hostel IS NOT NULL THEN NULL
           ELSE current_property_id
         END,
         current_hostel_name = CASE
           WHEN v_clean_cat = 'looking_for_new_hostel' THEN NULL
           WHEN p_current_property_id IS NOT NULL THEN NULL
           WHEN v_clean_hostel IS NOT NULL THEN v_clean_hostel
           ELSE current_hostel_name
         END,
         onboarding_completed = CASE
           WHEN COALESCE(p_complete, false) THEN true
           ELSE onboarding_completed
         END
   WHERE user_id = v_uid
   RETURNING * INTO v_student;

  IF COALESCE(p_complete, false) THEN
    PERFORM pg_catalog.set_config('pgstay.allow_onboarding_completion', 'false', true);
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student identity record not found.';
  END IF;

  RETURN jsonb_build_object(
    'student_id', v_student.id,
    'student_code', v_student.student_code,
    'onboarding_completed', v_student.onboarding_completed,
    'onboarding_category', v_student.onboarding_category,
    'current_property_id', v_student.current_property_id,
    'current_hostel_name', v_student.current_hostel_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.save_student_onboarding(text, text, text, text, text, text, uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_student_onboarding(text, text, text, text, text, text, uuid, text, boolean) TO authenticated;
