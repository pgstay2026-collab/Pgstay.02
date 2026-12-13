-- ============================================================================
-- PGStay — Migration 003: Properties & Independent Verification System
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - public.set_updated_at()
--     - public.generate_pgs_code(text, text, text)
--     - public.auth_role()
--   Requires 002_identity_tables.sql:
--     - public.profiles
--     - public.owners
--
-- Scope:
--   1. public.properties (hostel/PG listings, publication vs verification status)
--   2. public.owner_verification_submissions (PGS-OVF-XXXXXX)
--   3. public.owner_verification_events (immutable audit history)
--   4. public.property_verification_submissions (PGS-PVF-XXXXXX)
--   5. public.property_verification_events (immutable audit history)
--   6. Code-generation triggers, material-edit invalidation, & audit triggers
--   7. Trusted Platform Admin review RPCs
--   8. Row Level Security & least-privilege column grants
-- ============================================================================

-- 1. Properties (Hostels / PGs / Co-living)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  hostel_code text NOT NULL,
  name text NOT NULL,
  slug text NOT NULL,
  description text NOT NULL DEFAULT '',
  property_type text NOT NULL,
  gender_policy text NOT NULL DEFAULT 'Co-ed',

  -- Address & Location
  address_line1 text NOT NULL,
  address_line2 text,
  locality text NOT NULL,
  landmark text,
  city text NOT NULL,
  state text NOT NULL,
  postal_code text NOT NULL,
  country text NOT NULL DEFAULT 'India',
  latitude numeric(9, 6),
  longitude numeric(9, 6),

  -- Contact & Operational Details
  contact_name text,
  contact_phone text,
  contact_email text,
  caretaker_name text,
  caretaker_phone text,
  house_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  dining_info jsonb NOT NULL DEFAULT '{}'::jsonb,
  commute_info jsonb NOT NULL DEFAULT '{}'::jsonb,

  -- Amenities & Facilities
  amenities jsonb NOT NULL DEFAULT '[]'::jsonb,
  security_facilities jsonb NOT NULL DEFAULT '[]'::jsonb,
  facilities jsonb NOT NULL DEFAULT '{}'::jsonb,

  -- Separate Publication & Verification Lifecycles
  publication_status text NOT NULL DEFAULT 'Draft',
  verification_status text NOT NULL DEFAULT 'Unverified',
  is_publicly_discoverable boolean GENERATED ALWAYS AS (
    publication_status = 'Published' AND verification_status = 'Verified'
  ) STORED,
  published_at timestamptz,
  verified_at timestamptz,
  is_system_demo boolean NOT NULL DEFAULT false,

  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT uq_properties_hostel_code UNIQUE (hostel_code),
  CONSTRAINT uq_properties_slug UNIQUE (slug),
  CONSTRAINT uq_properties_id_owner UNIQUE (id, owner_id),

  CONSTRAINT chk_properties_hostel_code_format CHECK (hostel_code ~ '^PGS-HST-[A-Z0-9]{6}$'),
  CONSTRAINT chk_properties_name_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) > 0),
  CONSTRAINT chk_properties_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  CONSTRAINT chk_properties_type CHECK (property_type IN ('Hostel', 'PG', 'Co-living')),
  CONSTRAINT chk_properties_gender_policy CHECK (gender_policy IN ('Boys', 'Girls', 'Co-ed')),
  CONSTRAINT chk_properties_address1_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(address_line1)) > 0),
  CONSTRAINT chk_properties_locality_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(locality)) > 0),
  CONSTRAINT chk_properties_city_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(city)) > 0),
  CONSTRAINT chk_properties_state_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(state)) > 0),
  CONSTRAINT chk_properties_postal_code_format CHECK (postal_code ~ '^[A-Za-z0-9 -]{3,16}$'),
  CONSTRAINT chk_properties_country_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(country)) > 0),
  CONSTRAINT chk_properties_latitude_range CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  CONSTRAINT chk_properties_longitude_range CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  CONSTRAINT chk_properties_coordinates_pair CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CONSTRAINT chk_properties_contact_email_normalized CHECK (
    contact_email IS NULL OR contact_email = pg_catalog.lower(pg_catalog.btrim(contact_email))
  ),
  CONSTRAINT chk_properties_house_rules_array CHECK (pg_catalog.jsonb_typeof(house_rules) = 'array'),
  CONSTRAINT chk_properties_dining_info_object CHECK (pg_catalog.jsonb_typeof(dining_info) = 'object'),
  CONSTRAINT chk_properties_commute_info_object CHECK (pg_catalog.jsonb_typeof(commute_info) = 'object'),
  CONSTRAINT chk_properties_amenities_array CHECK (pg_catalog.jsonb_typeof(amenities) = 'array'),
  CONSTRAINT chk_properties_security_array CHECK (pg_catalog.jsonb_typeof(security_facilities) = 'array'),
  CONSTRAINT chk_properties_facilities_object CHECK (pg_catalog.jsonb_typeof(facilities) = 'object'),
  CONSTRAINT chk_properties_publication_status CHECK (
    publication_status IN ('Draft', 'Published', 'Unpublished', 'Archived')
  ),
  CONSTRAINT chk_properties_verification_status CHECK (
    verification_status IN (
      'Unverified',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_properties_owner_id
  ON public.properties (owner_id);

CREATE INDEX IF NOT EXISTS idx_properties_discovery_ready
  ON public.properties (city, locality, property_type, gender_policy)
  WHERE is_publicly_discoverable = true;

CREATE INDEX IF NOT EXISTS idx_properties_city_locality
  ON public.properties (city, locality);

CREATE INDEX IF NOT EXISTS idx_properties_type_gender
  ON public.properties (property_type, gender_policy);

CREATE OR REPLACE FUNCTION public.assign_property_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.hostel_code := public.generate_pgs_code('PGS-HST', 'properties', 'hostel_code');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_property_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_properties_assign_code ON public.properties;
CREATE TRIGGER trg_properties_assign_code
  BEFORE INSERT ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_property_code();

-- Enforce initial verification defaults & prevent client tampering or silent approval preservation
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

DROP TRIGGER IF EXISTS trg_properties_guard_changes ON public.properties;
CREATE TRIGGER trg_properties_guard_changes
  BEFORE INSERT OR UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_property_changes();

DROP TRIGGER IF EXISTS trg_properties_set_updated_at ON public.properties;
CREATE TRIGGER trg_properties_set_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Owner Verification Submissions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owner_verification_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  verification_code text NOT NULL,
  status text NOT NULL DEFAULT 'Unsubmitted',

  -- Metadata-only identity / authorization evidence
  legal_name text,
  business_name text,
  id_document_type text,
  id_document_last4 text,
  evidence_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  submission_notes text,

  -- Review metadata (admin-controlled)
  reviewer_notes text,
  rejection_reason text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,

  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT uq_owner_verif_sub_code UNIQUE (verification_code),
  CONSTRAINT uq_owner_verif_sub_id_owner UNIQUE (id, owner_id),
  CONSTRAINT chk_owner_verif_sub_code_format CHECK (verification_code ~ '^PGS-OVF-[A-Z0-9]{6}$'),
  CONSTRAINT chk_owner_verif_sub_status CHECK (
    status IN (
      'Unsubmitted',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  ),
  CONSTRAINT chk_owner_verif_sub_last4 CHECK (
    id_document_last4 IS NULL OR id_document_last4 ~ '^[A-Za-z0-9]{4}$'
  ),
  CONSTRAINT chk_owner_verif_sub_evidence_object CHECK (
    pg_catalog.jsonb_typeof(evidence_metadata) = 'object'
  )
);

CREATE INDEX IF NOT EXISTS idx_owner_verif_sub_owner_id
  ON public.owner_verification_submissions (owner_id);

CREATE INDEX IF NOT EXISTS idx_owner_verif_sub_status
  ON public.owner_verification_submissions (status);

-- Prevent conflicting active submissions per owner while allowing historical records
CREATE UNIQUE INDEX IF NOT EXISTS uq_owner_verif_sub_active_per_owner
  ON public.owner_verification_submissions (owner_id)
  WHERE status IN ('Unsubmitted', 'Pending Review', 'Additional Information Required');

CREATE OR REPLACE FUNCTION public.assign_owner_verification_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.verification_code := public.generate_pgs_code(
    'PGS-OVF',
    'owner_verification_submissions',
    'verification_code'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_owner_verification_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_owner_verif_sub_assign_code ON public.owner_verification_submissions;
CREATE TRIGGER trg_owner_verif_sub_assign_code
  BEFORE INSERT ON public.owner_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_owner_verification_code();

DROP TRIGGER IF EXISTS trg_owner_verif_sub_set_updated_at ON public.owner_verification_submissions;
CREATE TRIGGER trg_owner_verif_sub_set_updated_at
  BEFORE UPDATE ON public.owner_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Owner Verification Events (Immutable Audit History)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.owner_verification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  previous_status text,
  new_status text NOT NULL,
  event_type text NOT NULL,
  explanation text NOT NULL DEFAULT '',
  actor_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_owner_verif_events_sub_owner FOREIGN KEY (submission_id, owner_id)
    REFERENCES public.owner_verification_submissions (id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT chk_owner_verif_events_prev_status CHECK (
    previous_status IS NULL OR previous_status IN (
      'Unsubmitted',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  ),
  CONSTRAINT chk_owner_verif_events_new_status CHECK (
    new_status IN (
      'Unsubmitted',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  ),
  CONSTRAINT chk_owner_verif_events_type CHECK (
    event_type IN (
      'Created',
      'Submitted',
      'Resubmitted',
      'Review Started',
      'Additional Info Requested',
      'Approved',
      'Rejected',
      'Withdrawn'
    )
  ),
  CONSTRAINT chk_owner_verif_events_actor_role CHECK (
    actor_role IN ('owner', 'admin', 'system')
  )
);

CREATE INDEX IF NOT EXISTS idx_owner_verif_events_submission_created
  ON public.owner_verification_events (submission_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_owner_verif_events_owner_id
  ON public.owner_verification_events (owner_id);

CREATE INDEX IF NOT EXISTS idx_owner_verif_events_actor_id
  ON public.owner_verification_events (actor_id);

-- 4. Property Verification Submissions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_verification_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  verification_code text NOT NULL,
  status text NOT NULL DEFAULT 'Unsubmitted',

  -- Metadata-only property verification evidence
  evidence_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  property_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  submission_notes text,

  -- Review metadata (admin-controlled)
  reviewer_notes text,
  rejection_reason text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,

  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_prop_verif_sub_property_owner FOREIGN KEY (property_id, owner_id)
    REFERENCES public.properties (id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_prop_verif_sub_code UNIQUE (verification_code),
  CONSTRAINT uq_prop_verif_sub_id_property UNIQUE (id, property_id),
  CONSTRAINT chk_prop_verif_sub_code_format CHECK (verification_code ~ '^PGS-PVF-[A-Z0-9]{6}$'),
  CONSTRAINT chk_prop_verif_sub_status CHECK (
    status IN (
      'Unsubmitted',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  ),
  CONSTRAINT chk_prop_verif_sub_evidence_object CHECK (
    pg_catalog.jsonb_typeof(evidence_metadata) = 'object'
  ),
  CONSTRAINT chk_prop_verif_sub_snapshot_object CHECK (
    pg_catalog.jsonb_typeof(property_snapshot) = 'object'
  )
);

CREATE INDEX IF NOT EXISTS idx_prop_verif_sub_property_id
  ON public.property_verification_submissions (property_id);

CREATE INDEX IF NOT EXISTS idx_prop_verif_sub_owner_id
  ON public.property_verification_submissions (owner_id);

CREATE INDEX IF NOT EXISTS idx_prop_verif_sub_status
  ON public.property_verification_submissions (status);

-- Prevent conflicting active submissions per property while allowing historical records
CREATE UNIQUE INDEX IF NOT EXISTS uq_prop_verif_sub_active_per_property
  ON public.property_verification_submissions (property_id)
  WHERE status IN ('Unsubmitted', 'Pending Review', 'Additional Information Required');

CREATE OR REPLACE FUNCTION public.assign_property_verification_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.verification_code := public.generate_pgs_code(
    'PGS-PVF',
    'property_verification_submissions',
    'verification_code'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_property_verification_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prop_verif_sub_assign_code ON public.property_verification_submissions;
CREATE TRIGGER trg_prop_verif_sub_assign_code
  BEFORE INSERT ON public.property_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_property_verification_code();

DROP TRIGGER IF EXISTS trg_prop_verif_sub_set_updated_at ON public.property_verification_submissions;
CREATE TRIGGER trg_prop_verif_sub_set_updated_at
  BEFORE UPDATE ON public.property_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Property Verification Events (Immutable Audit History)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.property_verification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL,
  property_id uuid NOT NULL,
  previous_status text,
  new_status text NOT NULL,
  event_type text NOT NULL,
  explanation text NOT NULL DEFAULT '',
  actor_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_prop_verif_events_sub_property FOREIGN KEY (submission_id, property_id)
    REFERENCES public.property_verification_submissions (id, property_id) ON DELETE RESTRICT,
  CONSTRAINT chk_prop_verif_events_prev_status CHECK (
    previous_status IS NULL OR previous_status IN (
      'Unsubmitted',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  ),
  CONSTRAINT chk_prop_verif_events_new_status CHECK (
    new_status IN (
      'Unverified',
      'Unsubmitted',
      'Pending Review',
      'Additional Information Required',
      'Verified',
      'Rejected'
    )
  ),
  CONSTRAINT chk_prop_verif_events_type CHECK (
    event_type IN (
      'Created',
      'Submitted',
      'Resubmitted',
      'Review Started',
      'Additional Info Requested',
      'Approved',
      'Rejected',
      'Invalidated',
      'Withdrawn'
    )
  ),
  CONSTRAINT chk_prop_verif_events_actor_role CHECK (
    actor_role IN ('owner', 'admin', 'system')
  )
);

CREATE INDEX IF NOT EXISTS idx_prop_verif_events_submission_created
  ON public.property_verification_events (submission_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_prop_verif_events_property_id
  ON public.property_verification_events (property_id);

CREATE INDEX IF NOT EXISTS idx_prop_verif_events_actor_id
  ON public.property_verification_events (actor_id);

-- 6. Verification Integrity, Immutability & Audit Triggers
-- ----------------------------------------------------------------------------
-- Block any UPDATE or DELETE on immutable verification event tables
CREATE OR REPLACE FUNCTION public.prevent_verification_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Verification event history is immutable and cannot be modified or deleted.';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_verification_event_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_owner_verif_events_immutable ON public.owner_verification_events;
CREATE TRIGGER trg_owner_verif_events_immutable
  BEFORE UPDATE OR DELETE ON public.owner_verification_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_verification_event_mutation();

DROP TRIGGER IF EXISTS trg_prop_verif_events_immutable ON public.property_verification_events;
CREATE TRIGGER trg_prop_verif_events_immutable
  BEFORE UPDATE OR DELETE ON public.property_verification_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_verification_event_mutation();

-- Guard owner & property verification submission transitions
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
    IF TG_TABLE_NAME = 'property_verification_submissions' AND NEW.property_id IS DISTINCT FROM OLD.property_id THEN
      RAISE EXCEPTION 'Submission property_id is immutable.';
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

DROP TRIGGER IF EXISTS trg_owner_verif_sub_guard ON public.owner_verification_submissions;
CREATE TRIGGER trg_owner_verif_sub_guard
  BEFORE INSERT OR UPDATE ON public.owner_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_verification_submission_changes();

DROP TRIGGER IF EXISTS trg_prop_verif_sub_guard ON public.property_verification_submissions;
CREATE TRIGGER trg_prop_verif_sub_guard
  BEFORE INSERT OR UPDATE ON public.property_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_verification_submission_changes();

-- Record immutable event & sync owners.verification_status independently
CREATE OR REPLACE FUNCTION public.log_owner_verification_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_event_type text;
  v_explanation text;
  v_actor_id uuid;
  v_actor_role text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    v_actor_role := 'system';
  ELSE
    v_actor_role := COALESCE(NULLIF(public.auth_role(), ''), 'system');
    IF v_actor_role NOT IN ('owner', 'admin', 'system') THEN
      v_actor_role := 'system';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'Pending Review' THEN
      v_event_type := 'Submitted';
      v_explanation := 'Owner verification submitted for review.';
    ELSE
      v_event_type := 'Created';
      v_explanation := 'Owner verification submission draft created.';
    END IF;
  ELSE
    CASE NEW.status
      WHEN 'Pending Review' THEN
        IF OLD.status = 'Additional Information Required' THEN
          v_event_type := 'Resubmitted';
          v_explanation := 'Owner verification resubmitted after additional information request.';
        ELSE
          v_event_type := 'Submitted';
          v_explanation := 'Owner verification submitted for review.';
        END IF;
      WHEN 'Additional Information Required' THEN
        v_event_type := 'Additional Info Requested';
        v_explanation := 'Platform Admin requested additional information.';
      WHEN 'Verified' THEN
        v_event_type := 'Approved';
        v_explanation := 'Owner verification approved by Platform Admin.';
      WHEN 'Rejected' THEN
        v_event_type := 'Rejected';
        v_explanation := CASE
          WHEN NULLIF(pg_catalog.btrim(COALESCE(NEW.rejection_reason, '')), '') IS NOT NULL
            THEN 'Owner verification rejected by Platform Admin: ' || pg_catalog.btrim(NEW.rejection_reason)
          ELSE 'Owner verification rejected by Platform Admin.'
        END;
      ELSE
        v_event_type := 'Created';
        v_explanation := 'Owner verification status updated to ' || NEW.status || '.';
    END CASE;
  END IF;

  INSERT INTO public.owner_verification_events (
    submission_id,
    owner_id,
    previous_status,
    new_status,
    event_type,
    explanation,
    actor_id,
    actor_role
  ) VALUES (
    NEW.id,
    NEW.owner_id,
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.status END,
    NEW.status,
    v_event_type,
    v_explanation,
    v_actor_id,
    v_actor_role
  );

  -- Sync only public.owners.verification_status (never touches properties; never downgrades Verified on Pending Review)
  IF NEW.status IN ('Additional Information Required', 'Verified', 'Rejected') THEN
    UPDATE public.owners
       SET verification_status = NEW.status
     WHERE id = NEW.owner_id;
  ELSIF NEW.status = 'Pending Review' THEN
    UPDATE public.owners
       SET verification_status = NEW.status
     WHERE id = NEW.owner_id
       AND verification_status <> 'Verified';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_owner_verification_transition() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_owner_verif_sub_log_transition ON public.owner_verification_submissions;
CREATE TRIGGER trg_owner_verif_sub_log_transition
  AFTER INSERT OR UPDATE ON public.owner_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.log_owner_verification_transition();

-- Record immutable event & sync properties.verification_status independently
CREATE OR REPLACE FUNCTION public.log_property_verification_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_event_type text;
  v_explanation text;
  v_actor_id uuid;
  v_actor_role text;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    v_actor_role := 'system';
  ELSE
    v_actor_role := COALESCE(NULLIF(public.auth_role(), ''), 'system');
    IF v_actor_role NOT IN ('owner', 'admin', 'system') THEN
      v_actor_role := 'system';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'Pending Review' THEN
      v_event_type := 'Submitted';
      v_explanation := 'Property verification submitted for review.';
    ELSE
      v_event_type := 'Created';
      v_explanation := 'Property verification submission draft created.';
    END IF;
  ELSE
    CASE NEW.status
      WHEN 'Pending Review' THEN
        IF OLD.status = 'Additional Information Required' THEN
          v_event_type := 'Resubmitted';
          v_explanation := 'Property verification resubmitted after additional information request.';
        ELSE
          v_event_type := 'Submitted';
          v_explanation := 'Property verification submitted for review.';
        END IF;
      WHEN 'Additional Information Required' THEN
        v_event_type := 'Additional Info Requested';
        v_explanation := 'Platform Admin requested additional information.';
      WHEN 'Verified' THEN
        v_event_type := 'Approved';
        v_explanation := 'Property verification approved by Platform Admin.';
      WHEN 'Rejected' THEN
        v_event_type := 'Rejected';
        v_explanation := CASE
          WHEN NULLIF(pg_catalog.btrim(COALESCE(NEW.rejection_reason, '')), '') IS NOT NULL
            THEN 'Property verification rejected by Platform Admin: ' || pg_catalog.btrim(NEW.rejection_reason)
          ELSE 'Property verification rejected by Platform Admin.'
        END;
      ELSE
        v_event_type := 'Created';
        v_explanation := 'Property verification status updated to ' || NEW.status || '.';
    END CASE;
  END IF;

  INSERT INTO public.property_verification_events (
    submission_id,
    property_id,
    previous_status,
    new_status,
    event_type,
    explanation,
    actor_id,
    actor_role
  ) VALUES (
    NEW.id,
    NEW.property_id,
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.status END,
    NEW.status,
    v_event_type,
    v_explanation,
    v_actor_id,
    v_actor_role
  );

  -- Sync only public.properties.verification_status (never touches owners; never downgrades Verified on Pending Review)
  IF NEW.status IN ('Additional Information Required', 'Verified', 'Rejected') THEN
    UPDATE public.properties
       SET verification_status = NEW.status,
           verified_at = CASE WHEN NEW.status = 'Verified' THEN pg_catalog.now() ELSE NULL END
     WHERE id = NEW.property_id;
  ELSIF NEW.status = 'Pending Review' THEN
    UPDATE public.properties
       SET verification_status = NEW.status,
           verified_at = NULL
     WHERE id = NEW.property_id
       AND verification_status <> 'Verified';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_property_verification_transition() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prop_verif_sub_log_transition ON public.property_verification_submissions;
CREATE TRIGGER trg_prop_verif_sub_log_transition
  AFTER INSERT OR UPDATE ON public.property_verification_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.log_property_verification_transition();

-- Log an Invalidated event when a Verified property is materially edited
CREATE OR REPLACE FUNCTION public.log_property_verification_invalidation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_latest_verified_sub_id uuid;
BEGIN
  IF OLD.verification_status = 'Verified' AND NEW.verification_status = 'Unverified' THEN
    SELECT s.id
      INTO v_latest_verified_sub_id
      FROM public.property_verification_submissions s
     WHERE s.property_id = NEW.id
       AND s.status = 'Verified'
     ORDER BY s.reviewed_at DESC NULLS LAST, s.created_at DESC
     LIMIT 1;

    IF v_latest_verified_sub_id IS NOT NULL THEN
      INSERT INTO public.property_verification_events (
        submission_id,
        property_id,
        previous_status,
        new_status,
        event_type,
        explanation,
        actor_id,
        actor_role
      ) VALUES (
        v_latest_verified_sub_id,
        NEW.id,
        'Verified',
        'Unverified',
        'Invalidated',
        'Property verification invalidated due to material property edit.',
        auth.uid(),
        CASE
          WHEN auth.uid() IS NULL THEN 'system'
          WHEN public.auth_role() IN ('owner', 'admin') THEN public.auth_role()
          ELSE 'system'
        END
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.log_property_verification_invalidation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_properties_log_invalidation ON public.properties;
CREATE TRIGGER trg_properties_log_invalidation
  AFTER UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.log_property_verification_invalidation();

-- 7. Trusted Platform Admin Review RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_review_owner_verification(
  p_submission_id uuid,
  p_decision text,
  p_explanation text DEFAULT '',
  p_reviewer_notes text DEFAULT NULL,
  p_rejection_reason text DEFAULT NULL
)
RETURNS public.owner_verification_submissions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_id uuid;
  v_sub public.owner_verification_submissions;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only an active Platform Admin may review owner verification submissions.'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('Additional Information Required', 'Verified', 'Rejected') THEN
    RAISE EXCEPTION 'Invalid verification decision: %', p_decision;
  END IF;

  v_admin_id := auth.uid();

  SELECT *
    INTO v_sub
    FROM public.owner_verification_submissions
   WHERE id = p_submission_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Owner verification submission % not found.', p_submission_id;
  END IF;

  IF v_sub.status NOT IN ('Pending Review', 'Additional Information Required') THEN
    RAISE EXCEPTION 'Submission % in status % cannot be reviewed.', p_submission_id, v_sub.status;
  END IF;

  UPDATE public.owner_verification_submissions
     SET status = p_decision,
         reviewer_notes = COALESCE(p_reviewer_notes, reviewer_notes),
         rejection_reason = CASE WHEN p_decision = 'Rejected' THEN p_rejection_reason ELSE NULL END,
         reviewed_at = pg_catalog.now(),
         reviewed_by = v_admin_id
   WHERE id = p_submission_id
  RETURNING * INTO v_sub;

  RETURN v_sub;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_owner_verification(uuid, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_owner_verification(uuid, text, text, text, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_review_property_verification(
  p_submission_id uuid,
  p_decision text,
  p_explanation text DEFAULT '',
  p_reviewer_notes text DEFAULT NULL,
  p_rejection_reason text DEFAULT NULL
)
RETURNS public.property_verification_submissions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin_id uuid;
  v_sub public.property_verification_submissions;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only an active Platform Admin may review property verification submissions.'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision NOT IN ('Additional Information Required', 'Verified', 'Rejected') THEN
    RAISE EXCEPTION 'Invalid verification decision: %', p_decision;
  END IF;

  v_admin_id := auth.uid();

  SELECT *
    INTO v_sub
    FROM public.property_verification_submissions
   WHERE id = p_submission_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Property verification submission % not found.', p_submission_id;
  END IF;

  IF v_sub.status NOT IN ('Pending Review', 'Additional Information Required') THEN
    RAISE EXCEPTION 'Submission % in status % cannot be reviewed.', p_submission_id, v_sub.status;
  END IF;

  UPDATE public.property_verification_submissions
     SET status = p_decision,
         reviewer_notes = COALESCE(p_reviewer_notes, reviewer_notes),
         rejection_reason = CASE WHEN p_decision = 'Rejected' THEN p_rejection_reason ELSE NULL END,
         reviewed_at = pg_catalog.now(),
         reviewed_by = v_admin_id
   WHERE id = p_submission_id
  RETURNING * INTO v_sub;

  RETURN v_sub;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_review_property_verification(uuid, text, text, text, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_property_verification(uuid, text, text, text, text)
  TO authenticated;

-- 8. Row Level Security & Least-Privilege Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_verification_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_verification_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_verification_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_verification_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.properties,
  public.owner_verification_submissions,
  public.owner_verification_events,
  public.property_verification_submissions,
  public.property_verification_events
  FROM PUBLIC, anon, authenticated;

-- 8a. properties
GRANT SELECT ON public.properties TO authenticated;
GRANT INSERT (
  owner_id, name, slug, description, property_type, gender_policy,
  address_line1, address_line2, locality, landmark, city, state, postal_code, country,
  latitude, longitude, contact_name, contact_phone, contact_email,
  caretaker_name, caretaker_phone, house_rules, dining_info, commute_info,
  amenities, security_facilities, facilities, publication_status
) ON public.properties TO authenticated;
GRANT UPDATE (
  name, slug, description, property_type, gender_policy,
  address_line1, address_line2, locality, landmark, city, state, postal_code, country,
  latitude, longitude, contact_name, contact_phone, contact_email,
  caretaker_name, caretaker_phone, house_rules, dining_info, commute_info,
  amenities, security_facilities, facilities, publication_status
) ON public.properties TO authenticated;

DROP POLICY IF EXISTS properties_select_own_or_admin ON public.properties;
CREATE POLICY properties_select_own_or_admin
  ON public.properties
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'owner'
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS properties_insert_own ON public.properties;
CREATE POLICY properties_insert_own
  ON public.properties
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.auth_role() = 'owner'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS properties_update_own ON public.properties;
CREATE POLICY properties_update_own
  ON public.properties
  FOR UPDATE
  TO authenticated
  USING (
    public.auth_role() = 'owner'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.auth_role() = 'owner'
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

-- 8b. owner_verification_submissions
GRANT SELECT ON public.owner_verification_submissions TO authenticated;
GRANT INSERT (
  owner_id, legal_name, business_name, id_document_type,
  id_document_last4, evidence_metadata, submission_notes, status
) ON public.owner_verification_submissions TO authenticated;
GRANT UPDATE (
  legal_name, business_name, id_document_type,
  id_document_last4, evidence_metadata, submission_notes, status
) ON public.owner_verification_submissions TO authenticated;

DROP POLICY IF EXISTS owner_verif_sub_select_own_or_admin ON public.owner_verification_submissions;
CREATE POLICY owner_verif_sub_select_own_or_admin
  ON public.owner_verification_submissions
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'owner'
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS owner_verif_sub_insert_own ON public.owner_verification_submissions;
CREATE POLICY owner_verif_sub_insert_own
  ON public.owner_verification_submissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.auth_role() = 'owner'
    AND status IN ('Unsubmitted', 'Pending Review')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS owner_verif_sub_update_own ON public.owner_verification_submissions;
CREATE POLICY owner_verif_sub_update_own
  ON public.owner_verification_submissions
  FOR UPDATE
  TO authenticated
  USING (
    public.auth_role() = 'owner'
    AND status IN ('Unsubmitted', 'Additional Information Required')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.auth_role() = 'owner'
    AND status IN ('Unsubmitted', 'Pending Review')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

-- 8c. owner_verification_events (read-only for owner & admin; never writable by client)
GRANT SELECT ON public.owner_verification_events TO authenticated;

DROP POLICY IF EXISTS owner_verif_events_select_own_or_admin ON public.owner_verification_events;
CREATE POLICY owner_verif_events_select_own_or_admin
  ON public.owner_verification_events
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'owner'
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

-- 8d. property_verification_submissions
GRANT SELECT ON public.property_verification_submissions TO authenticated;
GRANT INSERT (
  property_id, owner_id, evidence_metadata, property_snapshot, submission_notes, status
) ON public.property_verification_submissions TO authenticated;
GRANT UPDATE (
  evidence_metadata, property_snapshot, submission_notes, status
) ON public.property_verification_submissions TO authenticated;

DROP POLICY IF EXISTS prop_verif_sub_select_own_or_admin ON public.property_verification_submissions;
CREATE POLICY prop_verif_sub_select_own_or_admin
  ON public.property_verification_submissions
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'owner'
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS prop_verif_sub_insert_own ON public.property_verification_submissions;
CREATE POLICY prop_verif_sub_insert_own
  ON public.property_verification_submissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.auth_role() = 'owner'
    AND status IN ('Unsubmitted', 'Pending Review')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS prop_verif_sub_update_own ON public.property_verification_submissions;
CREATE POLICY prop_verif_sub_update_own
  ON public.property_verification_submissions
  FOR UPDATE
  TO authenticated
  USING (
    public.auth_role() = 'owner'
    AND status IN ('Unsubmitted', 'Additional Information Required')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.auth_role() = 'owner'
    AND status IN ('Unsubmitted', 'Pending Review')
    AND EXISTS (
      SELECT 1
        FROM public.owners o
       WHERE o.id = owner_id
         AND o.user_id = auth.uid()
    )
  );

-- 8e. property_verification_events (read-only for owner & admin; never writable by client)
GRANT SELECT ON public.property_verification_events TO authenticated;

DROP POLICY IF EXISTS prop_verif_events_select_own_or_admin ON public.property_verification_events;
CREATE POLICY prop_verif_events_select_own_or_admin
  ON public.property_verification_events
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'owner'
      AND EXISTS (
        SELECT 1
          FROM public.properties p
          JOIN public.owners o ON o.id = p.owner_id
         WHERE p.id = property_id
           AND o.user_id = auth.uid()
      )
    )
  );
