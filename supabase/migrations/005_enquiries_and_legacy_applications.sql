-- ============================================================================
-- PGStay — Migration 005: Enquiries & Historical Student Applications
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - public.set_updated_at()
--     - public.generate_pgs_code(text, text, text)
--     - public.auth_role()
--   Requires 002_identity_tables.sql:
--     - public.students
--     - public.owners
--   Requires 003_properties_and_verifications.sql:
--     - public.properties (with uq_properties_id_owner)
--
-- Scope:
--   1. public.enquiries (PGS-ENQ-XXXXXX, student-property-owner enquiries)
--   2. public.owner_enquiry_details (security-barrier view for owner-private notes)
--   3. public.student_applications (PGS-APP-XXXXXX, read-only historical records)
--   4. Code-generation triggers, lifecycle guards, & updated_at triggers
--   5. Row Level Security & least-privilege column grants
-- ============================================================================

-- 1. Enquiries Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_code text NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  property_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,

  preferred_room_type text NOT NULL,
  preferred_move_in_date date NOT NULL,
  student_phone text,
  phone_consent boolean NOT NULL DEFAULT false,
  message text,
  internal_owner_notes text,

  status text NOT NULL DEFAULT 'New',
  visit_date date,
  visit_time_slot text,
  visit_outcome text,
  timeline jsonb NOT NULL DEFAULT '[]'::jsonb,

  converted_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_enquiries_property_owner FOREIGN KEY (property_id, owner_id)
    REFERENCES public.properties (id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_enquiries_code UNIQUE (enquiry_code),
  CONSTRAINT chk_enquiries_code_format CHECK (enquiry_code ~ '^PGS-ENQ-[A-Z0-9]{6}$'),
  CONSTRAINT chk_enquiries_room_type_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(preferred_room_type)) > 0
  ),
  CONSTRAINT chk_enquiries_phone_consent CHECK (
    phone_consent = true OR student_phone IS NULL
  ),
  CONSTRAINT chk_enquiries_status CHECK (
    status IN (
      'New',
      'Awaiting Response',
      'Contacted',
      'Visit Scheduled',
      'Converted',
      'Closed'
    )
  ),
  CONSTRAINT chk_enquiries_visit_schedule_pair CHECK (
    (visit_date IS NULL) = (visit_time_slot IS NULL)
  ),
  CONSTRAINT chk_enquiries_visit_scheduled_requires_slot CHECK (
    status <> 'Visit Scheduled'
    OR (
      visit_date IS NOT NULL
      AND NULLIF(pg_catalog.btrim(COALESCE(visit_time_slot, '')), '') IS NOT NULL
    )
  ),
  CONSTRAINT chk_enquiries_timeline_array CHECK (
    pg_catalog.jsonb_typeof(timeline) = 'array'
  )
);

-- Concurrency-safe duplicate active enquiry protection per student + property
CREATE UNIQUE INDEX IF NOT EXISTS uq_enquiries_active_per_student_property
  ON public.enquiries (student_id, property_id)
  WHERE status IN ('New', 'Awaiting Response', 'Contacted', 'Visit Scheduled');

CREATE INDEX IF NOT EXISTS idx_enquiries_student_created
  ON public.enquiries (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_enquiries_owner_status_created
  ON public.enquiries (owner_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_enquiries_property_status
  ON public.enquiries (property_id, status);

CREATE OR REPLACE FUNCTION public.assign_enquiry_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.enquiry_code := public.generate_pgs_code('PGS-ENQ', 'enquiries', 'enquiry_code');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_enquiry_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enquiries_assign_code ON public.enquiries;
CREATE TRIGGER trg_enquiries_assign_code
  BEFORE INSERT ON public.enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_enquiry_code();

-- Guard enquiry lifecycle, phone consent privacy, server-managed timeline, and role-scoped updates
CREATE OR REPLACE FUNCTION public.guard_enquiry_changes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_role text;
  v_visit_changed boolean := false;
  v_event_title text;
  v_event_detail text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user IN ('authenticated', 'anon') THEN
      NEW.status := 'New';
      NEW.internal_owner_notes := NULL;
      NEW.visit_date := NULL;
      NEW.visit_time_slot := NULL;
      NEW.visit_outcome := NULL;
      NEW.converted_at := NULL;
      NEW.closed_at := NULL;
    END IF;

    IF NEW.phone_consent = false THEN
      NEW.student_phone := NULL;
    END IF;

    NEW.timeline := pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'id', 'eqt-' || gen_random_uuid()::text,
        'status', NEW.status,
        'title', 'Availability enquiry submitted',
        'detail', pg_catalog.format(
          'Requested %s for move-in %s.',
          NEW.preferred_room_type,
          NEW.preferred_move_in_date::text
        ),
        'timestamp', pg_catalog.to_char(pg_catalog.now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      )
    );

    RETURN NEW;
  END IF;

  -- TG_OP = 'UPDATE'
  v_role := public.auth_role();

  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.student_id IS DISTINCT FROM OLD.student_id THEN
      RAISE EXCEPTION 'Enquiry student_id cannot be reassigned.';
    END IF;
    IF NEW.property_id IS DISTINCT FROM OLD.property_id THEN
      RAISE EXCEPTION 'Enquiry property_id cannot be reassigned.';
    END IF;
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
      RAISE EXCEPTION 'Enquiry owner_id cannot be reassigned.';
    END IF;
    IF NEW.enquiry_code IS DISTINCT FROM OLD.enquiry_code THEN
      RAISE EXCEPTION 'Enquiry enquiry_code is immutable.';
    END IF;
    IF NEW.timeline IS DISTINCT FROM OLD.timeline THEN
      RAISE EXCEPTION 'Enquiry timeline is server-managed and cannot be modified directly.';
    END IF;
    IF NEW.converted_at IS DISTINCT FROM OLD.converted_at
       OR NEW.closed_at IS DISTINCT FROM OLD.closed_at THEN
      RAISE EXCEPTION 'Enquiry status timestamps cannot be modified directly by client.';
    END IF;

    IF OLD.status IN ('Converted', 'Closed') THEN
      IF NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Enquiry in terminal status % cannot transition to %.', OLD.status, NEW.status;
      END IF;
    END IF;

    IF v_role = 'student' THEN
      IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'Closed' THEN
        RAISE EXCEPTION 'Students may only close an active enquiry, not set status to %.', NEW.status;
      END IF;
      IF NEW.internal_owner_notes IS DISTINCT FROM OLD.internal_owner_notes THEN
        RAISE EXCEPTION 'Students cannot modify owner-private notes.';
      END IF;
      IF NEW.visit_date IS DISTINCT FROM OLD.visit_date
         OR NEW.visit_time_slot IS DISTINCT FROM OLD.visit_time_slot
         OR NEW.visit_outcome IS DISTINCT FROM OLD.visit_outcome THEN
        RAISE EXCEPTION 'Students cannot modify visit scheduling fields.';
      END IF;
    ELSIF v_role = 'owner' THEN
      IF NEW.preferred_room_type IS DISTINCT FROM OLD.preferred_room_type
         OR NEW.preferred_move_in_date IS DISTINCT FROM OLD.preferred_move_in_date
         OR NEW.student_phone IS DISTINCT FROM OLD.student_phone
         OR NEW.phone_consent IS DISTINCT FROM OLD.phone_consent
         OR NEW.message IS DISTINCT FROM OLD.message THEN
        RAISE EXCEPTION 'Owners cannot modify student-authored enquiry details.';
      END IF;
    END IF;
  END IF;

  -- Enforce allowed status transition matrix
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      (OLD.status = 'New' AND NEW.status IN ('Awaiting Response', 'Contacted', 'Visit Scheduled', 'Converted', 'Closed')) OR
      (OLD.status = 'Awaiting Response' AND NEW.status IN ('Contacted', 'Visit Scheduled', 'Converted', 'Closed')) OR
      (OLD.status = 'Contacted' AND NEW.status IN ('Visit Scheduled', 'Converted', 'Closed')) OR
      (OLD.status = 'Visit Scheduled' AND NEW.status IN ('Contacted', 'Converted', 'Closed'))
    ) THEN
      RAISE EXCEPTION 'Invalid enquiry status transition from % to %.', OLD.status, NEW.status;
    END IF;
  END IF;

  IF NEW.phone_consent = false THEN
    NEW.student_phone := NULL;
  END IF;

  IF NEW.status = 'Converted' AND OLD.status <> 'Converted' THEN
    NEW.converted_at := pg_catalog.now();
  END IF;

  IF NEW.status = 'Closed' AND OLD.status <> 'Closed' THEN
    NEW.closed_at := pg_catalog.now();
  END IF;

  v_visit_changed := (
    NEW.visit_date IS DISTINCT FROM OLD.visit_date
    OR NEW.visit_time_slot IS DISTINCT FROM OLD.visit_time_slot
    OR NEW.visit_outcome IS DISTINCT FROM OLD.visit_outcome
  );

  -- Append immutable server-generated timeline event on status or visit changes
  IF NEW.status IS DISTINCT FROM OLD.status OR v_visit_changed THEN
    IF NEW.status = 'Closed' THEN
      v_event_title := CASE WHEN v_role = 'student' THEN 'Closed by student' ELSE 'Enquiry closed by owner' END;
      v_event_detail := NULL;
    ELSIF NEW.status = 'Converted' THEN
      v_event_title := 'Enquiry marked as Converted';
      v_event_detail := NULL;
    ELSIF NEW.status = 'Visit Scheduled' AND (
      OLD.status <> 'Visit Scheduled'
      OR NEW.visit_date IS DISTINCT FROM OLD.visit_date
      OR NEW.visit_time_slot IS DISTINCT FROM OLD.visit_time_slot
    ) THEN
      v_event_title := 'Hostel visit scheduled';
      v_event_detail := pg_catalog.format('Scheduled for %s (%s).', NEW.visit_date::text, NEW.visit_time_slot);
    ELSIF NEW.visit_outcome IS DISTINCT FROM OLD.visit_outcome AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
      v_event_title := 'Visit outcome recorded';
      v_event_detail := NULLIF(pg_catalog.btrim(COALESCE(NEW.visit_outcome, '')), '');
    ELSE
      v_event_title := 'Status updated to ' || NEW.status;
      v_event_detail := NULL;
    END IF;

    NEW.timeline := COALESCE(OLD.timeline, '[]'::jsonb) || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_strip_nulls(
        pg_catalog.jsonb_build_object(
          'id', 'eqt-' || gen_random_uuid()::text,
          'status', NEW.status,
          'title', v_event_title,
          'detail', v_event_detail,
          'timestamp', pg_catalog.to_char(pg_catalog.now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        )
      )
    );
  ELSE
    NEW.timeline := OLD.timeline;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_enquiry_changes() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enquiries_guard_changes ON public.enquiries;
CREATE TRIGGER trg_enquiries_guard_changes
  BEFORE INSERT OR UPDATE ON public.enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_enquiry_changes();

DROP TRIGGER IF EXISTS trg_enquiries_set_updated_at ON public.enquiries;
CREATE TRIGGER trg_enquiries_set_updated_at
  BEFORE UPDATE ON public.enquiries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Owner/Admin-only view exposing internal_owner_notes without granting column SELECT on enquiries to students
CREATE OR REPLACE VIEW public.owner_enquiry_details
WITH (security_barrier = true)
AS
SELECT
  e.id,
  e.enquiry_code,
  e.student_id,
  e.property_id,
  e.owner_id,
  e.preferred_room_type,
  e.preferred_move_in_date,
  e.student_phone,
  e.phone_consent,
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
WHERE public.auth_role() = 'admin'
   OR (
     public.auth_role() = 'owner'
     AND EXISTS (
       SELECT 1
         FROM public.owners o
        WHERE o.id = e.owner_id
          AND o.user_id = auth.uid()
     )
   );

-- 2. Historical Student Applications Table (Read-Only Compatibility)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_code text NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  property_id uuid NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,

  -- Historical student & property/room snapshots (preserved independently of mutable records)
  student_name text NOT NULL,
  student_email text NOT NULL,
  property_name text NOT NULL,
  property_area text,
  room_tier_id text,
  room_tier_name text NOT NULL,
  university text NOT NULL,
  course_program text,
  academic_year text,
  monthly_rent numeric(10, 2) NOT NULL DEFAULT 0,
  preferred_move_in text,
  message_to_owner text,

  status text NOT NULL,
  timeline jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_demo boolean NOT NULL DEFAULT false,

  submitted_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_student_apps_property_owner FOREIGN KEY (property_id, owner_id)
    REFERENCES public.properties (id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_student_apps_code UNIQUE (application_code),
  CONSTRAINT chk_student_apps_code_format CHECK (application_code ~ '^PGS-APP-[A-Z0-9]{6}$'),
  CONSTRAINT chk_student_apps_student_name_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(student_name)) > 0
  ),
  CONSTRAINT chk_student_apps_student_email_normalized CHECK (
    student_email = pg_catalog.lower(pg_catalog.btrim(student_email))
  ),
  CONSTRAINT chk_student_apps_property_name_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(property_name)) > 0
  ),
  CONSTRAINT chk_student_apps_university_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(university)) > 0
  ),
  CONSTRAINT chk_student_apps_room_tier_nonempty CHECK (
    pg_catalog.char_length(pg_catalog.btrim(room_tier_name)) > 0
  ),
  CONSTRAINT chk_student_apps_rent_nonnegative CHECK (monthly_rent >= 0),
  CONSTRAINT chk_student_apps_status CHECK (
    status IN (
      'Pending',
      'Under Review',
      'Additional Information Required',
      'Approved',
      'Rejected',
      'Withdrawn'
    )
  ),
  CONSTRAINT chk_student_apps_timeline_array CHECK (
    pg_catalog.jsonb_typeof(timeline) = 'array'
  )
);

CREATE INDEX IF NOT EXISTS idx_student_apps_student_submitted
  ON public.student_applications (student_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_apps_owner_status
  ON public.student_applications (owner_id, status);

CREATE INDEX IF NOT EXISTS idx_student_apps_property_id
  ON public.student_applications (property_id);

CREATE OR REPLACE FUNCTION public.assign_student_application_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.application_code := public.generate_pgs_code(
    'PGS-APP',
    'student_applications',
    'application_code'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_student_application_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_student_apps_assign_code ON public.student_applications;
CREATE TRIGGER trg_student_apps_assign_code
  BEFORE INSERT ON public.student_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_student_application_code();

CREATE OR REPLACE FUNCTION public.guard_student_application_readonly()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    RAISE EXCEPTION 'Historical student_applications records are read-only and cannot be submitted or modified by clients.';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_student_application_readonly() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_student_apps_readonly ON public.student_applications;
CREATE TRIGGER trg_student_apps_readonly
  BEFORE INSERT OR UPDATE OR DELETE ON public.student_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_student_application_readonly();

DROP TRIGGER IF EXISTS trg_student_apps_set_updated_at ON public.student_applications;
CREATE TRIGGER trg_student_apps_set_updated_at
  BEFORE UPDATE ON public.student_applications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Row Level Security & Least-Privilege Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_applications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.enquiries, public.owner_enquiry_details, public.student_applications
  FROM PUBLIC, anon, authenticated;

-- 3a. enquiries: column-level SELECT excludes internal_owner_notes
GRANT SELECT (
  id, enquiry_code, student_id, property_id, owner_id,
  preferred_room_type, preferred_move_in_date, student_phone, phone_consent,
  message, status, visit_date, visit_time_slot, visit_outcome,
  timeline, converted_at, closed_at, created_at, updated_at
) ON public.enquiries TO authenticated;

GRANT INSERT (
  student_id, property_id, owner_id,
  preferred_room_type, preferred_move_in_date, student_phone, phone_consent,
  message
) ON public.enquiries TO authenticated;

GRANT UPDATE (
  preferred_room_type, preferred_move_in_date, student_phone, phone_consent,
  message, internal_owner_notes, status, visit_date, visit_time_slot,
  visit_outcome
) ON public.enquiries TO authenticated;

GRANT SELECT ON public.owner_enquiry_details TO authenticated;

DROP POLICY IF EXISTS enquiries_select_scoped ON public.enquiries;
CREATE POLICY enquiries_select_scoped
  ON public.enquiries
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'student'
      AND EXISTS (
        SELECT 1
          FROM public.students s
         WHERE s.id = student_id
           AND s.user_id = auth.uid()
      )
    )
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

-- Narrow helper for enquiries_insert_student RLS (students have no direct SELECT on public.properties)
CREATE OR REPLACE FUNCTION public.is_property_discoverable_for_owner(
  p_property_id uuid,
  p_owner_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.properties p
     WHERE p.id = p_property_id
       AND p.owner_id = p_owner_id
       AND p.publication_status = 'Published'
       AND p.verification_status = 'Verified'
  );
$$;

REVOKE ALL ON FUNCTION public.is_property_discoverable_for_owner(uuid, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_property_discoverable_for_owner(uuid, uuid)
  TO authenticated;

DROP POLICY IF EXISTS enquiries_insert_student ON public.enquiries;
CREATE POLICY enquiries_insert_student
  ON public.enquiries
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.auth_role() = 'student'
    AND EXISTS (
      SELECT 1
        FROM public.students s
       WHERE s.id = student_id
         AND s.user_id = auth.uid()
    )
    AND public.is_property_discoverable_for_owner(property_id, owner_id)
  );

DROP POLICY IF EXISTS enquiries_update_student_or_owner ON public.enquiries;
CREATE POLICY enquiries_update_student_or_owner
  ON public.enquiries
  FOR UPDATE
  TO authenticated
  USING (
    (
      public.auth_role() = 'student'
      AND status IN ('New', 'Awaiting Response', 'Contacted', 'Visit Scheduled')
      AND EXISTS (
        SELECT 1
          FROM public.students s
         WHERE s.id = student_id
           AND s.user_id = auth.uid()
      )
    )
    OR (
      public.auth_role() = 'owner'
      AND status IN ('New', 'Awaiting Response', 'Contacted', 'Visit Scheduled')
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    (
      public.auth_role() = 'student'
      AND status IN ('New', 'Awaiting Response', 'Contacted', 'Visit Scheduled', 'Closed')
      AND EXISTS (
        SELECT 1
          FROM public.students s
         WHERE s.id = student_id
           AND s.user_id = auth.uid()
      )
    )
    OR (
      public.auth_role() = 'owner'
      AND status IN ('New', 'Awaiting Response', 'Contacted', 'Visit Scheduled', 'Converted', 'Closed')
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

-- 3b. student_applications: strictly read-only for scoped authenticated users
GRANT SELECT ON public.student_applications TO authenticated;

DROP POLICY IF EXISTS student_apps_select_scoped ON public.student_applications;
CREATE POLICY student_apps_select_scoped
  ON public.student_applications
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'student'
      AND EXISTS (
        SELECT 1
          FROM public.students s
         WHERE s.id = student_id
           AND s.user_id = auth.uid()
      )
    )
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
