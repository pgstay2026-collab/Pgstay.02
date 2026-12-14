-- ============================================================================
-- PGStay — Migration 018: Owner Submission & Admin-Only Publication Guard
-- ============================================================================
-- Dependencies:
--   Requires 003_properties_and_verifications.sql (properties,
--     guard_property_changes, property_verification_submissions)
--   Requires 008_support_reports_and_admin_moderation.sql
--     (admin_set_property_publication_status)
--
-- Scope:
--   1. Prevent authenticated owners/anon from setting or changing
--      public.properties.publication_status directly (publication is
--      controlled exclusively by Platform Admin via SECURITY DEFINER RPC).
--   2. Prevent duplicate pending/in-review property_verification_submissions
--      per property via a partial unique index.
-- ============================================================================

-- 1. Enforce Admin-only publication_status in guard_property_changes()
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_property_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_material_changed boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      NEW.verification_status := 'Unverified';
      NEW.verified_at := NULL;
      NEW.is_system_demo := false;
      NEW.publication_status := 'Draft';
      NEW.published_at := NULL;
    END IF;

    IF NEW.publication_status = 'Published' AND NEW.published_at IS NULL THEN
      NEW.published_at := pg_catalog.now();
    ELSIF NEW.publication_status <> 'Published' THEN
      NEW.published_at := NULL;
    END IF;

    RETURN NEW;
  END IF;

  -- TG_OP = 'UPDATE'
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Property owner_id cannot be reassigned.';
    END IF;
    IF NEW.hostel_code IS DISTINCT FROM OLD.hostel_code THEN
      RAISE EXCEPTION 'Property hostel_code is immutable.';
    END IF;
    IF NEW.verification_status IS DISTINCT FROM OLD.verification_status THEN
      RAISE EXCEPTION 'Property verification_status cannot be modified directly by client.';
    END IF;
    IF NEW.verified_at IS DISTINCT FROM OLD.verified_at THEN
      RAISE EXCEPTION 'Property verified_at cannot be modified directly by client.';
    END IF;
    IF NEW.publication_status IS DISTINCT FROM OLD.publication_status THEN
      RAISE EXCEPTION 'Property publication_status can only be changed by a Platform Admin.';
    END IF;
    IF NEW.is_system_demo IS DISTINCT FROM OLD.is_system_demo THEN
      RAISE EXCEPTION 'Property is_system_demo cannot be modified by client.';
    END IF;
  END IF;

  -- Track publication timestamp
  IF NEW.publication_status = 'Published' AND OLD.publication_status <> 'Published' AND NEW.published_at IS NULL THEN
    NEW.published_at := pg_catalog.now();
  END IF;

  -- Invalidate prior property verification on material edits
  IF OLD.verification_status = 'Verified' THEN
    v_material_changed := (
      NEW.name IS DISTINCT FROM OLD.name OR
      NEW.property_type IS DISTINCT FROM OLD.property_type OR
      NEW.gender_policy IS DISTINCT FROM OLD.gender_policy OR
      NEW.address_line1 IS DISTINCT FROM OLD.address_line1 OR
      NEW.address_line2 IS DISTINCT FROM OLD.address_line2 OR
      NEW.locality IS DISTINCT FROM OLD.locality OR
      NEW.city IS DISTINCT FROM OLD.city OR
      NEW.state IS DISTINCT FROM OLD.state OR
      NEW.postal_code IS DISTINCT FROM OLD.postal_code OR
      NEW.country IS DISTINCT FROM OLD.country OR
      NEW.latitude IS DISTINCT FROM OLD.latitude OR
      NEW.longitude IS DISTINCT FROM OLD.longitude OR
      NEW.amenities IS DISTINCT FROM OLD.amenities OR
      NEW.security_facilities IS DISTINCT FROM OLD.security_facilities OR
      NEW.facilities IS DISTINCT FROM OLD.facilities
    );

    IF v_material_changed THEN
      NEW.verification_status := 'Unverified';
      NEW.verified_at := NULL;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_property_changes() FROM PUBLIC, anon, authenticated;

-- 2. Prevent duplicate pending property verification submissions per property
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_prop_verif_sub_active_pending
  ON public.property_verification_submissions (property_id)
  WHERE status IN ('Pending Review', 'Additional Information Required');
