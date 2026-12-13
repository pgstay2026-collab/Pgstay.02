-- ============================================================================
-- PGStay — Migration 012: Fix Verification Submission Guard Trigger
-- ============================================================================
-- Root Cause:
--   In migration 003, public.guard_verification_submission_changes() is shared
--   by both:
--     - trg_owner_verif_sub_guard (public.owner_verification_submissions)
--     - trg_prop_verif_sub_guard  (public.property_verification_submissions)
--
--   During TG_OP = 'UPDATE', the combined condition:
--     IF TG_TABLE_NAME = 'property_verification_submissions'
--        AND NEW.property_id IS DISTINCT FROM OLD.property_id THEN
--   causes PL/pgSQL to resolve NEW.property_id for the entire SQL expression
--   even when TG_TABLE_NAME = 'owner_verification_submissions', raising:
--     ERROR: record "new" has no field "property_id"
--
-- Fix:
--   Branch on TG_TABLE_NAME in a separate IF block BEFORE accessing
--   table-specific fields (NEW.property_id / OLD.property_id), matching the
--   pattern already used in the TG_OP = 'INSERT' branch.
--   All existing protections, immutable field guards, status transition rules,
--   and search_path / privilege restrictions are preserved identically.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_verification_submission_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_parent_status text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      IF NEW.status NOT IN ('Unsubmitted', 'Pending Review') THEN
        RAISE EXCEPTION 'Client submissions must start as Unsubmitted or Pending Review.';
      END IF;

      IF TG_TABLE_NAME = 'owner_verification_submissions' THEN
        SELECT o.verification_status
          INTO v_parent_status
          FROM public.owners o
         WHERE o.id = NEW.owner_id;

        IF v_parent_status = 'Verified' THEN
          RAISE EXCEPTION 'Owner is already verified and cannot create a new verification submission.';
        END IF;
      ELSIF TG_TABLE_NAME = 'property_verification_submissions' THEN
        SELECT p.verification_status
          INTO v_parent_status
          FROM public.properties p
         WHERE p.id = NEW.property_id;

        IF v_parent_status = 'Verified' THEN
          RAISE EXCEPTION 'Property is already verified and cannot create a new verification submission.';
        END IF;
      END IF;

      NEW.reviewer_notes := NULL;
      NEW.rejection_reason := NULL;
      NEW.reviewed_at := NULL;
      NEW.reviewed_by := NULL;
      NEW.submitted_at := CASE WHEN NEW.status = 'Pending Review' THEN pg_catalog.now() ELSE NULL END;
    ELSIF NEW.status = 'Pending Review' THEN
      NEW.submitted_at := COALESCE(NEW.submitted_at, pg_catalog.now());
    ELSE
      NEW.submitted_at := NULL;
    END IF;

    RETURN NEW;
  END IF;

  -- TG_OP = 'UPDATE'
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Submission owner_id is immutable.';
    END IF;
    IF NEW.verification_code IS DISTINCT FROM OLD.verification_code THEN
      RAISE EXCEPTION 'Submission verification_code is immutable.';
    END IF;

    IF TG_TABLE_NAME = 'property_verification_submissions' THEN
      IF NEW.property_id IS DISTINCT FROM OLD.property_id THEN
        RAISE EXCEPTION 'Submission property_id is immutable.';
      END IF;
    END IF;

    IF OLD.status NOT IN ('Unsubmitted', 'Additional Information Required') THEN
      RAISE EXCEPTION 'Submission in status % cannot be edited by owner.', OLD.status;
    END IF;

    IF NEW.status NOT IN ('Unsubmitted', 'Pending Review') THEN
      RAISE EXCEPTION 'Owners cannot set verification status to %.', NEW.status;
    END IF;

    IF NEW.reviewer_notes IS DISTINCT FROM OLD.reviewer_notes
       OR NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by THEN
      RAISE EXCEPTION 'Review fields can only be modified by Platform Admin.';
    END IF;
  END IF;

  IF NEW.status = 'Pending Review' AND OLD.status IS DISTINCT FROM 'Pending Review' THEN
    NEW.submitted_at := pg_catalog.now();
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_verification_submission_changes() FROM PUBLIC, anon, authenticated;
