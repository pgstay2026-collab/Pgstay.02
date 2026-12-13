-- ============================================================================
-- PGStay — Migration 006: QR Credentials, Onboarding, Admissions & Attendance
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql:
--     - extensions.pgcrypto (resolved dynamically)
--     - public.set_updated_at()
--     - public.generate_pgs_code(text, text, text)
--     - public.auth_role()
--   Requires 002_identity_tables.sql:
--     - public.profiles, public.students, public.owners
--   Requires 003_properties_and_verifications.sql:
--     - public.properties (with uq_properties_id_owner)
--   Requires 004_rooms_beds_and_integrity.sql:
--     - public.rooms (with uq_rooms_id_property_owner)
--     - public.beds (with active_admission_id, chk_beds_occupied_admission_invariant,
--                    uq_beds_active_admission_id, guard_bed_changes())
--
-- Scope:
--   1. Prerequisite composite unique key on public.beds
--   2. Internal crypto helpers (256-bit base64url secrets & SHA-256 hex hashing)
--   3. public.student_identity_qr_tokens (permanent student ID QR, hashed only)
--   4. public.admission_onboarding_proposals (PGS-ADM-XXXXXX, 48h expiry)
--   5. public.owner_admission_proposal_details (security_barrier owner/admin view)
--   6. public.admissions (PGS-RES-XXXXXX, single active admission per bed & student)
--   7. Composite FK from public.beds.active_admission_id -> public.admissions
--   8. public.admission_qr_tokens (student-only admission QR, hashed only)
--   9. public.admission_attendance_events (immutable daily Check-In / Check-Out)
--  10. public.admission_events (immutable audit log with typed QR FKs)
--  11. Row Level Security & least-privilege column grants
--  12. Hardened SECURITY DEFINER RPCs with canonical lock ordering
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Prerequisite Composite Unique Key on public.beds
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_catalog.pg_constraint
     WHERE conname = 'uq_beds_id_room_property_owner'
       AND conrelid = 'public.beds'::regclass
  ) THEN
    ALTER TABLE public.beds
      ADD CONSTRAINT uq_beds_id_room_property_owner
      UNIQUE (id, room_id, property_id, owner_id);
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Internal Crypto & Immutability Helpers (Private to Migration Owner)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_qr_secret()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pgcrypto_schema text;
  v_bytes bytea;
  v_b64 text;
BEGIN
  SELECT n.nspname
    INTO v_pgcrypto_schema
    FROM pg_catalog.pg_extension e
    JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
   WHERE e.extname = 'pgcrypto';

  IF v_pgcrypto_schema IS NULL THEN
    RAISE EXCEPTION 'Required extension pgcrypto is not installed.';
  END IF;

  EXECUTE pg_catalog.format('SELECT %I.gen_random_bytes(32)', v_pgcrypto_schema)
     INTO v_bytes;

  v_b64 := pg_catalog.replace(pg_catalog.encode(v_bytes, 'base64'), E'\n', '');
  RETURN pg_catalog.rtrim(pg_catalog.translate(v_b64, '+/', '-_'), '=');
END;
$$;

REVOKE ALL ON FUNCTION public.generate_qr_secret() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sha256_hex(p_raw text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_pgcrypto_schema text;
  v_hash text;
BEGIN
  IF p_raw IS NULL OR p_raw = '' THEN
    RAISE EXCEPTION 'Cannot hash empty input.';
  END IF;

  SELECT n.nspname
    INTO v_pgcrypto_schema
    FROM pg_catalog.pg_extension e
    JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
   WHERE e.extname = 'pgcrypto';

  IF v_pgcrypto_schema IS NULL THEN
    RAISE EXCEPTION 'Required extension pgcrypto is not installed.';
  END IF;

  EXECUTE pg_catalog.format(
    'SELECT pg_catalog.encode(%I.digest($1, ''sha256''), ''hex'')',
    v_pgcrypto_schema
  )
  INTO v_hash
  USING p_raw;

  RETURN v_hash;
END;
$$;

REVOKE ALL ON FUNCTION public.sha256_hex(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.prevent_admission_event_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'Audit and attendance event records are immutable and cannot be modified or deleted.';
END;
$$;

REVOKE ALL ON FUNCTION public.prevent_admission_event_mutation() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Permanent Student Identity QR Tokens
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_identity_qr_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  token_hash text NOT NULL,
  token_last4 text NOT NULL,
  status text NOT NULL DEFAULT 'Active',
  issued_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  revoked_at timestamptz,
  revoked_reason text,
  last_validated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT uq_student_identity_qr_token_hash UNIQUE (token_hash),
  CONSTRAINT chk_student_identity_qr_hash_hex CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  CONSTRAINT chk_student_identity_qr_last4 CHECK (token_last4 ~ '^[A-Za-z0-9_-]{4}$'),
  CONSTRAINT chk_student_identity_qr_status CHECK (status IN ('Active', 'Revoked')),
  CONSTRAINT chk_student_identity_qr_revoked_at CHECK (
    (status = 'Revoked') = (revoked_at IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_student_identity_qr_active
  ON public.student_identity_qr_tokens (student_id)
  WHERE status = 'Active';

CREATE INDEX IF NOT EXISTS idx_student_identity_qr_student_issued
  ON public.student_identity_qr_tokens (student_id, issued_at DESC);

DROP TRIGGER IF EXISTS trg_student_identity_qr_set_updated_at ON public.student_identity_qr_tokens;
CREATE TRIGGER trg_student_identity_qr_set_updated_at
  BEFORE UPDATE ON public.student_identity_qr_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Admission Onboarding Proposals (PGS-ADM-XXXXXX)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_onboarding_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text NOT NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  property_id uuid NOT NULL,
  room_id uuid NOT NULL,
  bed_id uuid NOT NULL,

  -- Snapshots for student-safe and historical display
  student_name text NOT NULL,
  student_university text NOT NULL,
  property_name text NOT NULL,
  room_number text NOT NULL,
  room_category text NOT NULL,
  bed_number text NOT NULL,

  -- Proposed terms
  check_in_date date NOT NULL,
  expected_check_out_date date,
  monthly_rent numeric(10, 2) NOT NULL,
  security_deposit numeric(10, 2) NOT NULL DEFAULT 0,
  payment_frequency text NOT NULL,
  initial_payment_status text NOT NULL,

  -- Owner-private notes (never granted on base table to clients)
  owner_notes text,

  -- Lifecycle
  status text NOT NULL DEFAULT 'Awaiting Student Confirmation',
  owner_initiated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  student_responded_at timestamptz,
  student_decline_reason text,
  finalized_at timestamptz,
  cancelled_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (pg_catalog.now() + interval '48 hours'),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_proposals_bed_scope FOREIGN KEY (bed_id, room_id, property_id, owner_id)
    REFERENCES public.beds (id, room_id, property_id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_proposals_reference_code UNIQUE (reference_code),
  CONSTRAINT chk_proposals_reference_code_format CHECK (reference_code ~ '^PGS-ADM-[A-Z0-9]{6}$'),
  CONSTRAINT chk_proposals_student_name_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(student_name)) > 0),
  CONSTRAINT chk_proposals_student_univ_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(student_university)) > 0),
  CONSTRAINT chk_proposals_property_name_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(property_name)) > 0),
  CONSTRAINT chk_proposals_room_number_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(room_number)) > 0),
  CONSTRAINT chk_proposals_room_category_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(room_category)) > 0),
  CONSTRAINT chk_proposals_bed_number_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(bed_number)) > 0),
  CONSTRAINT chk_proposals_checkout_after_checkin CHECK (
    expected_check_out_date IS NULL OR expected_check_out_date > check_in_date
  ),
  CONSTRAINT chk_proposals_monthly_rent_positive CHECK (monthly_rent > 0),
  CONSTRAINT chk_proposals_security_deposit_nonnegative CHECK (security_deposit >= 0),
  CONSTRAINT chk_proposals_payment_frequency CHECK (payment_frequency IN ('Monthly', 'Quarterly', 'Other')),
  CONSTRAINT chk_proposals_initial_payment_status CHECK (
    initial_payment_status IN ('Not Paid', 'Partially Paid', 'Paid')
  ),
  CONSTRAINT chk_proposals_status CHECK (
    status IN (
      'Awaiting Student Confirmation',
      'Student Confirmed',
      'Student Declined',
      'Finalized',
      'Expired',
      'Cancelled'
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_proposals_active_student_property
  ON public.admission_onboarding_proposals (student_id, property_id)
  WHERE status IN ('Awaiting Student Confirmation', 'Student Confirmed');

CREATE INDEX IF NOT EXISTS idx_proposals_student_created
  ON public.admission_onboarding_proposals (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_proposals_owner_status_created
  ON public.admission_onboarding_proposals (owner_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_proposals_bed_status
  ON public.admission_onboarding_proposals (bed_id, status);

CREATE OR REPLACE FUNCTION public.assign_proposal_reference_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.reference_code := public.generate_pgs_code(
    'PGS-ADM',
    'admission_onboarding_proposals',
    'reference_code'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_proposal_reference_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_proposals_assign_code ON public.admission_onboarding_proposals;
CREATE TRIGGER trg_proposals_assign_code
  BEFORE INSERT ON public.admission_onboarding_proposals
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_proposal_reference_code();

DROP TRIGGER IF EXISTS trg_proposals_set_updated_at ON public.admission_onboarding_proposals;
CREATE TRIGGER trg_proposals_set_updated_at
  BEFORE UPDATE ON public.admission_onboarding_proposals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Owner/Admin-only view exposing owner_notes without granting column SELECT to students
CREATE OR REPLACE VIEW public.owner_admission_proposal_details
WITH (security_barrier = true)
AS
SELECT
  p.id,
  p.reference_code,
  p.student_id,
  p.owner_id,
  p.property_id,
  p.room_id,
  p.bed_id,
  p.student_name,
  p.student_university,
  p.property_name,
  p.room_number,
  p.room_category,
  p.bed_number,
  p.check_in_date,
  p.expected_check_out_date,
  p.monthly_rent,
  p.security_deposit,
  p.payment_frequency,
  p.initial_payment_status,
  p.owner_notes,
  p.status,
  p.owner_initiated_at,
  p.student_responded_at,
  p.student_decline_reason,
  p.finalized_at,
  p.cancelled_at,
  p.expires_at,
  p.created_at,
  p.updated_at
FROM public.admission_onboarding_proposals p
WHERE public.auth_role() = 'admin'
   OR (
     public.auth_role() = 'owner'
     AND EXISTS (
       SELECT 1
         FROM public.owners o
        WHERE o.id = p.owner_id
          AND o.user_id = auth.uid()
     )
   );

-- ----------------------------------------------------------------------------
-- 5. Finalized Admissions (PGS-RES-XXXXXX)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admission_code text NOT NULL,
  proposal_id uuid NOT NULL REFERENCES public.admission_onboarding_proposals(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  owner_id uuid NOT NULL REFERENCES public.owners(id) ON DELETE RESTRICT,
  property_id uuid NOT NULL,
  room_id uuid NOT NULL,
  bed_id uuid NOT NULL,

  -- Historical snapshots preserved independently of future edits
  property_name text NOT NULL,
  property_area text NOT NULL,
  room_label text NOT NULL,
  bed_number text NOT NULL,

  -- Financial & stay terms
  monthly_rent numeric(10, 2) NOT NULL,
  security_deposit numeric(10, 2) NOT NULL DEFAULT 0,
  payment_frequency text NOT NULL,
  initial_payment_status text NOT NULL,
  check_in_date date NOT NULL,
  expected_check_out_date date,

  -- Admission lifecycle (distinct from daily attendance)
  status text NOT NULL DEFAULT 'Active',
  finalized_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  finalized_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  completed_at timestamptz,
  cancelled_at timestamptz,
  ended_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  end_reason text,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_admissions_bed_scope FOREIGN KEY (bed_id, room_id, property_id, owner_id)
    REFERENCES public.beds (id, room_id, property_id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_admissions_code UNIQUE (admission_code),
  CONSTRAINT uq_admissions_proposal UNIQUE (proposal_id),
  CONSTRAINT uq_admissions_id_bed_room_property_owner UNIQUE (id, bed_id, room_id, property_id, owner_id),
  CONSTRAINT uq_admissions_id_student_property_owner UNIQUE (id, student_id, property_id, owner_id),
  CONSTRAINT chk_admissions_code_format CHECK (admission_code ~ '^PGS-RES-[A-Z0-9]{6}$'),
  CONSTRAINT chk_admissions_property_name_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(property_name)) > 0),
  CONSTRAINT chk_admissions_property_area_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(property_area)) > 0),
  CONSTRAINT chk_admissions_room_label_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(room_label)) > 0),
  CONSTRAINT chk_admissions_bed_number_nonempty CHECK (pg_catalog.char_length(pg_catalog.btrim(bed_number)) > 0),
  CONSTRAINT chk_admissions_monthly_rent_positive CHECK (monthly_rent > 0),
  CONSTRAINT chk_admissions_security_deposit_nonnegative CHECK (security_deposit >= 0),
  CONSTRAINT chk_admissions_payment_frequency CHECK (payment_frequency IN ('Monthly', 'Quarterly', 'Other')),
  CONSTRAINT chk_admissions_initial_payment_status CHECK (
    initial_payment_status IN ('Not Paid', 'Partially Paid', 'Paid')
  ),
  CONSTRAINT chk_admissions_checkout_after_checkin CHECK (
    expected_check_out_date IS NULL OR expected_check_out_date > check_in_date
  ),
  CONSTRAINT chk_admissions_status CHECK (status IN ('Active', 'Completed', 'Cancelled')),
  CONSTRAINT chk_admissions_terminal_timestamps CHECK (
    (status = 'Active' AND completed_at IS NULL AND cancelled_at IS NULL)
    OR (status = 'Completed' AND completed_at IS NOT NULL AND cancelled_at IS NULL)
    OR (status = 'Cancelled' AND cancelled_at IS NOT NULL AND completed_at IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_admissions_active_per_bed
  ON public.admissions (bed_id)
  WHERE status = 'Active';

CREATE UNIQUE INDEX IF NOT EXISTS uq_admissions_active_per_student
  ON public.admissions (student_id)
  WHERE status = 'Active';

CREATE INDEX IF NOT EXISTS idx_admissions_student_finalized
  ON public.admissions (student_id, finalized_at DESC);

CREATE INDEX IF NOT EXISTS idx_admissions_owner_property_status
  ON public.admissions (owner_id, property_id, status);

CREATE OR REPLACE FUNCTION public.assign_admission_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.admission_code := public.generate_pgs_code(
    'PGS-RES',
    'admissions',
    'admission_code'
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_admission_code() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_admissions_assign_code ON public.admissions;
CREATE TRIGGER trg_admissions_assign_code
  BEFORE INSERT ON public.admissions
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_admission_code();

DROP TRIGGER IF EXISTS trg_admissions_set_updated_at ON public.admissions;
CREATE TRIGGER trg_admissions_set_updated_at
  BEFORE UPDATE ON public.admissions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Complete the deferred composite FK from Migration 004 public.beds
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_catalog.pg_constraint
     WHERE conname = 'fk_beds_active_admission_bed_scope'
       AND conrelid = 'public.beds'::regclass
  ) THEN
    ALTER TABLE public.beds
      ADD CONSTRAINT fk_beds_active_admission_bed_scope
      FOREIGN KEY (active_admission_id, id, room_id, property_id, owner_id)
      REFERENCES public.admissions (id, bed_id, room_id, property_id, owner_id)
      ON DELETE RESTRICT;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Admission-Specific QR Tokens (Student-Issued / Rotated Only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_qr_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admission_id uuid NOT NULL,
  student_id uuid NOT NULL,
  property_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  token_hash text NOT NULL,
  token_last4 text NOT NULL,
  status text NOT NULL DEFAULT 'Active',
  issued_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  revoked_at timestamptz,
  revoked_reason text,
  last_validated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_admission_qr_admission_scope FOREIGN KEY (admission_id, student_id, property_id, owner_id)
    REFERENCES public.admissions (id, student_id, property_id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT uq_admission_qr_token_hash UNIQUE (token_hash),
  CONSTRAINT uq_admission_qr_id_scope UNIQUE (id, admission_id, student_id, property_id, owner_id),
  CONSTRAINT chk_admission_qr_hash_hex CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  CONSTRAINT chk_admission_qr_last4 CHECK (token_last4 ~ '^[A-Za-z0-9_-]{4}$'),
  CONSTRAINT chk_admission_qr_status CHECK (status IN ('Active', 'Revoked')),
  CONSTRAINT chk_admission_qr_revoked_at CHECK (
    (status = 'Revoked') = (revoked_at IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_admission_qr_active_per_admission
  ON public.admission_qr_tokens (admission_id)
  WHERE status = 'Active';

CREATE INDEX IF NOT EXISTS idx_admission_qr_student_issued
  ON public.admission_qr_tokens (student_id, issued_at DESC);

DROP TRIGGER IF EXISTS trg_admission_qr_set_updated_at ON public.admission_qr_tokens;
CREATE TRIGGER trg_admission_qr_set_updated_at
  BEFORE UPDATE ON public.admission_qr_tokens
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Daily Attendance Events (Immutable Check-In / Check-Out)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_attendance_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admission_id uuid NOT NULL,
  student_id uuid NOT NULL,
  property_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  event_type text NOT NULL,
  verification_method text NOT NULL,
  qr_token_id uuid,
  recorded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  notes text,
  occurred_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT fk_attendance_admission_scope FOREIGN KEY (admission_id, student_id, property_id, owner_id)
    REFERENCES public.admissions (id, student_id, property_id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT fk_attendance_qr_token_scope FOREIGN KEY (qr_token_id, admission_id, student_id, property_id, owner_id)
    REFERENCES public.admission_qr_tokens (id, admission_id, student_id, property_id, owner_id) ON DELETE RESTRICT,
  CONSTRAINT chk_attendance_event_type CHECK (event_type IN ('Check-In', 'Check-Out')),
  CONSTRAINT chk_attendance_verification_method CHECK (
    verification_method IN ('Admission QR', 'Owner Manual')
  ),
  CONSTRAINT chk_attendance_method_qr_token CHECK (
    (verification_method = 'Admission QR' AND qr_token_id IS NOT NULL)
    OR (verification_method = 'Owner Manual' AND qr_token_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_attendance_admission_latest
  ON public.admission_attendance_events (admission_id, occurred_at DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_property_occurred
  ON public.admission_attendance_events (property_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_attendance_student_occurred
  ON public.admission_attendance_events (student_id, occurred_at DESC);

DROP TRIGGER IF EXISTS trg_attendance_events_immutable ON public.admission_attendance_events;
CREATE TRIGGER trg_attendance_events_immutable
  BEFORE UPDATE OR DELETE ON public.admission_attendance_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admission_event_mutation();

-- ----------------------------------------------------------------------------
-- 8. Immutable Audit Log (public.admission_events)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admission_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES public.students(id) ON DELETE RESTRICT,
  owner_id uuid REFERENCES public.owners(id) ON DELETE RESTRICT,
  property_id uuid REFERENCES public.properties(id) ON DELETE RESTRICT,
  proposal_id uuid REFERENCES public.admission_onboarding_proposals(id) ON DELETE RESTRICT,
  admission_id uuid REFERENCES public.admissions(id) ON DELETE RESTRICT,
  student_identity_qr_token_id uuid REFERENCES public.student_identity_qr_tokens(id) ON DELETE RESTRICT,
  admission_qr_token_id uuid REFERENCES public.admission_qr_tokens(id) ON DELETE RESTRICT,
  event_type text NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  actor_role text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_admission_events_single_qr_ref CHECK (
    NOT (student_identity_qr_token_id IS NOT NULL AND admission_qr_token_id IS NOT NULL)
  ),
  CONSTRAINT chk_admission_events_context_nonnull CHECK (
    student_id IS NOT NULL
    OR proposal_id IS NOT NULL
    OR admission_id IS NOT NULL
    OR student_identity_qr_token_id IS NOT NULL
    OR admission_qr_token_id IS NOT NULL
  ),
  CONSTRAINT chk_admission_events_type CHECK (
    event_type IN (
      'Identity QR Issued',
      'Identity QR Rotated',
      'Identity QR Revoked',
      'Identity QR Validated',
      'Proposal Created',
      'Student Confirmed',
      'Student Declined',
      'Proposal Cancelled',
      'Proposal Expired',
      'Admission Finalized',
      'Admission Completed',
      'Admission Cancelled',
      'Admission QR Issued',
      'Admission QR Rotated',
      'Admission QR Revoked',
      'Daily Check-In',
      'Daily Check-Out'
    )
  ),
  CONSTRAINT chk_admission_events_actor_role CHECK (
    actor_role IN ('student', 'owner', 'admin', 'system')
  ),
  CONSTRAINT chk_admission_events_metadata_object CHECK (
    pg_catalog.jsonb_typeof(metadata) = 'object'
  )
);

CREATE INDEX IF NOT EXISTS idx_admission_events_admission_created
  ON public.admission_events (admission_id, created_at DESC)
  WHERE admission_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admission_events_proposal_created
  ON public.admission_events (proposal_id, created_at DESC)
  WHERE proposal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admission_events_student_created
  ON public.admission_events (student_id, created_at DESC)
  WHERE student_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admission_events_identity_qr
  ON public.admission_events (student_identity_qr_token_id, created_at DESC)
  WHERE student_identity_qr_token_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_admission_events_admission_qr
  ON public.admission_events (admission_qr_token_id, created_at DESC)
  WHERE admission_qr_token_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_admission_events_immutable ON public.admission_events;
CREATE TRIGGER trg_admission_events_immutable
  BEFORE UPDATE OR DELETE ON public.admission_events
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_admission_event_mutation();

-- ----------------------------------------------------------------------------
-- 9. Row Level Security & Least-Privilege Grants
-- ----------------------------------------------------------------------------
ALTER TABLE public.student_identity_qr_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_onboarding_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_qr_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_attendance_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admission_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public.student_identity_qr_tokens,
  public.admission_onboarding_proposals,
  public.owner_admission_proposal_details,
  public.admissions,
  public.admission_qr_tokens,
  public.admission_attendance_events,
  public.admission_events
  FROM PUBLIC, anon, authenticated;

-- 9a. student_identity_qr_tokens (omit token_hash)
GRANT SELECT (
  id, student_id, token_last4, status, issued_at,
  revoked_at, revoked_reason, last_validated_at, created_at, updated_at
) ON public.student_identity_qr_tokens TO authenticated;

DROP POLICY IF EXISTS student_identity_qr_select_own_or_admin ON public.student_identity_qr_tokens;
CREATE POLICY student_identity_qr_select_own_or_admin
  ON public.student_identity_qr_tokens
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
  );

-- 9b. admission_onboarding_proposals (omit owner_notes) & owner view
GRANT SELECT (
  id, reference_code, student_id, owner_id, property_id, room_id, bed_id,
  student_name, student_university, property_name, room_number, room_category, bed_number,
  check_in_date, expected_check_out_date, monthly_rent, security_deposit,
  payment_frequency, initial_payment_status, status, owner_initiated_at,
  student_responded_at, student_decline_reason, finalized_at, cancelled_at,
  expires_at, created_at, updated_at
) ON public.admission_onboarding_proposals TO authenticated;

GRANT SELECT ON public.owner_admission_proposal_details TO authenticated;

DROP POLICY IF EXISTS proposals_select_scoped ON public.admission_onboarding_proposals;
CREATE POLICY proposals_select_scoped
  ON public.admission_onboarding_proposals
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

-- 9c. admissions
GRANT SELECT ON public.admissions TO authenticated;

DROP POLICY IF EXISTS admissions_select_scoped ON public.admissions;
CREATE POLICY admissions_select_scoped
  ON public.admissions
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

-- 9d. admission_qr_tokens (omit token_hash)
GRANT SELECT (
  id, admission_id, student_id, property_id, owner_id, token_last4,
  status, issued_at, revoked_at, revoked_reason, last_validated_at,
  created_at, updated_at
) ON public.admission_qr_tokens TO authenticated;

DROP POLICY IF EXISTS admission_qr_select_scoped ON public.admission_qr_tokens;
CREATE POLICY admission_qr_select_scoped
  ON public.admission_qr_tokens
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

-- 9e. admission_attendance_events
GRANT SELECT ON public.admission_attendance_events TO authenticated;

DROP POLICY IF EXISTS attendance_events_select_scoped ON public.admission_attendance_events;
CREATE POLICY attendance_events_select_scoped
  ON public.admission_attendance_events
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

-- 9f. admission_events
GRANT SELECT ON public.admission_events TO authenticated;

DROP POLICY IF EXISTS admission_events_select_scoped ON public.admission_events;
CREATE POLICY admission_events_select_scoped
  ON public.admission_events
  FOR SELECT
  TO authenticated
  USING (
    public.auth_role() = 'admin'
    OR (
      public.auth_role() = 'student'
      AND student_id IS NOT NULL
      AND EXISTS (
        SELECT 1
          FROM public.students s
         WHERE s.id = student_id
           AND s.user_id = auth.uid()
      )
    )
    OR (
      public.auth_role() = 'owner'
      AND owner_id IS NOT NULL
      AND EXISTS (
        SELECT 1
          FROM public.owners o
         WHERE o.id = owner_id
           AND o.user_id = auth.uid()
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 10. Hardened SECURITY DEFINER RPCs (Canonical Lock Order)
-- ----------------------------------------------------------------------------

-- 10a. Student: Issue or rotate permanent Student Identity QR
CREATE OR REPLACE FUNCTION public.issue_or_rotate_student_identity_qr(
  p_rotate boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_student public.students;
  v_existing public.student_identity_qr_tokens;
  v_secret text;
  v_hash text;
  v_last4 text;
  v_created public.student_identity_qr_tokens;
  v_event_type text;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'Only active students may manage a student identity QR.'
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

  SELECT *
    INTO v_existing
    FROM public.student_identity_qr_tokens t
   WHERE t.student_id = v_student.id
     AND t.status = 'Active'
     FOR UPDATE;

  IF FOUND AND NOT COALESCE(p_rotate, false) THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', true,
      'status', 'existing',
      'token_id', v_existing.id,
      'token_last4', v_existing.token_last4,
      'issued_at', v_existing.issued_at
    );
  END IF;

  IF FOUND THEN
    UPDATE public.student_identity_qr_tokens
       SET status = 'Revoked',
           revoked_at = pg_catalog.now(),
           revoked_reason = 'Rotated by student'
     WHERE id = v_existing.id;

    INSERT INTO public.admission_events (
      student_id, student_identity_qr_token_id, event_type, actor_id, actor_role, metadata
    ) VALUES (
      v_student.id,
      v_existing.id,
      'Identity QR Revoked',
      v_uid,
      'student',
      pg_catalog.jsonb_build_object('reason', 'Rotated by student', 'token_last4', v_existing.token_last4)
    );

    v_event_type := 'Identity QR Rotated';
  ELSE
    v_event_type := 'Identity QR Issued';
  END IF;

  v_secret := public.generate_qr_secret();
  v_hash := public.sha256_hex(v_secret);
  v_last4 := pg_catalog.right(v_secret, 4);

  INSERT INTO public.student_identity_qr_tokens (
    student_id, token_hash, token_last4, status
  ) VALUES (
    v_student.id, v_hash, v_last4, 'Active'
  )
  RETURNING * INTO v_created;

  INSERT INTO public.admission_events (
    student_id, student_identity_qr_token_id, event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_student.id,
    v_created.id,
    v_event_type,
    v_uid,
    'student',
    pg_catalog.jsonb_build_object('token_last4', v_last4)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'status', 'issued',
    'token_id', v_created.id,
    'token_last4', v_last4,
    'qr_payload', 'pgstay:id:v1:' || v_secret,
    'issued_at', v_created.issued_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.issue_or_rotate_student_identity_qr(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_or_rotate_student_identity_qr(boolean) TO authenticated;

-- 10b. Student: Revoke permanent Student Identity QR
CREATE OR REPLACE FUNCTION public.revoke_student_identity_qr(
  p_reason text DEFAULT 'Revoked by student'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_student public.students;
  v_existing public.student_identity_qr_tokens;
  v_reason text := COALESCE(NULLIF(pg_catalog.btrim(p_reason), ''), 'Revoked by student');
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'Only active students may revoke their student identity QR.'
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

  SELECT *
    INTO v_existing
    FROM public.student_identity_qr_tokens t
   WHERE t.student_id = v_student.id
     AND t.status = 'Active'
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('ok', false, 'status', 'none_active');
  END IF;

  UPDATE public.student_identity_qr_tokens
     SET status = 'Revoked',
         revoked_at = pg_catalog.now(),
         revoked_reason = v_reason
   WHERE id = v_existing.id;

  INSERT INTO public.admission_events (
    student_id, student_identity_qr_token_id, event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_student.id,
    v_existing.id,
    'Identity QR Revoked',
    v_uid,
    'student',
    pg_catalog.jsonb_build_object('reason', v_reason, 'token_last4', v_existing.token_last4)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'status', 'revoked',
    'token_id', v_existing.id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_student_identity_qr(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_student_identity_qr(text) TO authenticated;

-- 10c. Verified Owner: Validate Student Identity QR (returns minimal summary only)
CREATE OR REPLACE FUNCTION public.validate_student_identity_qr(
  p_raw_qr_payload text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner public.owners;
  v_has_verified_prop boolean;
  v_trimmed text;
  v_secret text;
  v_hash text;
  v_token public.student_identity_qr_tokens;
  v_student public.students;
  v_profile public.profiles;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only active hostel owners may validate student identity QRs.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_owner
    FROM public.owners o
   WHERE o.user_id = v_uid;

  IF NOT FOUND OR v_owner.verification_status IS DISTINCT FROM 'Verified' THEN
    RAISE EXCEPTION 'Owner identity verification is required before scanning student QRs.'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.properties p
     WHERE p.owner_id = v_owner.id
       AND p.verification_status = 'Verified'
  ) INTO v_has_verified_prop;

  IF NOT v_has_verified_prop THEN
    RAISE EXCEPTION 'At least one Verified property is required before scanning student QRs.'
      USING ERRCODE = '42501';
  END IF;

  v_trimmed := pg_catalog.btrim(COALESCE(p_raw_qr_payload, ''));
  IF v_trimmed NOT LIKE 'pgstay:id:v1:%' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'Invalid',
      'message', 'Unsupported QR format.'
    );
  END IF;

  v_secret := pg_catalog.substr(v_trimmed, pg_catalog.char_length('pgstay:id:v1:') + 1);
  IF v_secret !~ '^[A-Za-z0-9_-]{43}$' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'Invalid',
      'message', 'Malformed student identity QR credential.'
    );
  END IF;

  v_hash := public.sha256_hex(v_secret);

  SELECT *
    INTO v_token
    FROM public.student_identity_qr_tokens t
   WHERE t.token_hash = v_hash
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'Invalid',
      'message', 'Student identity QR credential not recognized.'
    );
  END IF;

  IF v_token.status = 'Revoked' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'Revoked',
      'message', 'This QR credential has been revoked. Ask the student to show their active Digital ID.'
    );
  END IF;

  SELECT * INTO v_student FROM public.students s WHERE s.id = v_token.student_id;
  SELECT * INTO v_profile FROM public.profiles p WHERE p.id = v_student.user_id;

  IF NOT FOUND OR v_profile.account_status IS DISTINCT FROM 'Active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'Invalid',
      'message', 'Student account is not active.'
    );
  END IF;

  UPDATE public.student_identity_qr_tokens
     SET last_validated_at = pg_catalog.now()
   WHERE id = v_token.id;

  INSERT INTO public.admission_events (
    student_id, owner_id, student_identity_qr_token_id, event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_student.id,
    v_owner.id,
    v_token.id,
    'Identity QR Validated',
    v_uid,
    'owner',
    pg_catalog.jsonb_build_object('token_last4', v_token.token_last4)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'status', 'Valid',
    'student', pg_catalog.jsonb_build_object(
      'student_id', v_student.id,
      'student_code', v_student.student_code,
      'full_name', v_profile.full_name,
      'university', v_student.university
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_student_identity_qr(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_student_identity_qr(text) TO authenticated;

-- 10d. Verified Owner: Create Admission Onboarding Proposal (48h expiry)
CREATE OR REPLACE FUNCTION public.create_admission_proposal(
  p_student_id uuid,
  p_property_id uuid,
  p_room_id uuid,
  p_bed_id uuid,
  p_check_in_date date,
  p_monthly_rent numeric,
  p_security_deposit numeric DEFAULT 0,
  p_payment_frequency text DEFAULT 'Monthly',
  p_initial_payment_status text DEFAULT 'Not Paid',
  p_expected_check_out_date date DEFAULT NULL,
  p_owner_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner public.owners;
  v_property public.properties;
  v_room public.rooms;
  v_bed public.beds;
  v_student public.students;
  v_student_profile public.profiles;
  v_existing public.admission_onboarding_proposals;
  v_created public.admission_onboarding_proposals;
  v_now timestamptz := pg_catalog.now();
  v_has_unexpired boolean := false;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only active hostel owners may create admission proposals.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_owner FROM public.owners o WHERE o.user_id = v_uid;
  IF NOT FOUND OR v_owner.verification_status IS DISTINCT FROM 'Verified' THEN
    RAISE EXCEPTION 'Owner verification must be approved before creating admission proposals.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_property FROM public.properties p WHERE p.id = p_property_id AND p.owner_id = v_owner.id;
  IF NOT FOUND OR v_property.verification_status IS DISTINCT FROM 'Verified' THEN
    RAISE EXCEPTION 'Property not found, not owned by you, or not Verified.'
      USING ERRCODE = '42501';
  END IF;

  IF p_check_in_date IS NULL THEN
    RAISE EXCEPTION 'Check-in date is required.';
  END IF;
  IF p_expected_check_out_date IS NOT NULL AND p_expected_check_out_date <= p_check_in_date THEN
    RAISE EXCEPTION 'Expected check-out date must be after check-in date.';
  END IF;
  IF p_monthly_rent IS NULL OR p_monthly_rent <= 0 THEN
    RAISE EXCEPTION 'Monthly rent must be greater than zero.';
  END IF;
  IF p_security_deposit IS NULL OR p_security_deposit < 0 THEN
    RAISE EXCEPTION 'Security deposit cannot be negative.';
  END IF;

  -- Lock #1: existing active proposals for (student, property) in deterministic order
  FOR v_existing IN
    SELECT *
      FROM public.admission_onboarding_proposals p
     WHERE p.student_id = p_student_id
       AND p.property_id = p_property_id
       AND p.status IN ('Awaiting Student Confirmation', 'Student Confirmed')
     ORDER BY p.id
       FOR UPDATE
  LOOP
    IF v_existing.expires_at <= v_now THEN
      UPDATE public.admission_onboarding_proposals
         SET status = 'Expired'
       WHERE id = v_existing.id;

      INSERT INTO public.admission_events (
        student_id, owner_id, property_id, proposal_id, event_type, actor_id, actor_role, metadata
      ) VALUES (
        v_existing.student_id, v_existing.owner_id, v_existing.property_id, v_existing.id,
        'Proposal Expired', v_uid, 'system',
        pg_catalog.jsonb_build_object('previous_status', v_existing.status)
      );
    ELSE
      v_has_unexpired := true;
    END IF;
  END LOOP;

  IF v_has_unexpired THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'ActiveProposalExists',
      'message', 'An active admission proposal already exists for this student at this property.'
    );
  END IF;

  -- Lock #2: student row (serializes concurrent proposal creations for the same student)
  SELECT * INTO v_student FROM public.students s WHERE s.id = p_student_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'StudentNotFound',
      'message', 'Target student not found.'
    );
  END IF;

  SELECT * INTO v_student_profile FROM public.profiles p WHERE p.id = v_student.user_id;
  IF NOT FOUND OR v_student_profile.account_status IS DISTINCT FROM 'Active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'StudentInactive',
      'message', 'Target student account is not active.'
    );
  END IF;

  -- Recheck active proposals after acquiring student lock
  v_has_unexpired := false;
  FOR v_existing IN
    SELECT *
      FROM public.admission_onboarding_proposals p
     WHERE p.student_id = p_student_id
       AND p.property_id = p_property_id
       AND p.status IN ('Awaiting Student Confirmation', 'Student Confirmed')
     ORDER BY p.id
       FOR UPDATE
  LOOP
    IF v_existing.expires_at <= v_now THEN
      UPDATE public.admission_onboarding_proposals
         SET status = 'Expired'
       WHERE id = v_existing.id;

      INSERT INTO public.admission_events (
        student_id, owner_id, property_id, proposal_id, event_type, actor_id, actor_role, metadata
      ) VALUES (
        v_existing.student_id, v_existing.owner_id, v_existing.property_id, v_existing.id,
        'Proposal Expired', v_uid, 'system',
        pg_catalog.jsonb_build_object('previous_status', v_existing.status)
      );
    ELSE
      v_has_unexpired := true;
    END IF;
  END LOOP;

  IF v_has_unexpired THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'ActiveProposalExists',
      'message', 'An active admission proposal already exists for this student at this property.'
    );
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.admissions a
     WHERE a.student_id = p_student_id
       AND a.status = 'Active'
  ) THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'StudentAlreadyAdmitted',
      'message', 'This student already has an active admission.'
    );
  END IF;

  -- Lock #3: bed & room validation
  SELECT * INTO v_room
    FROM public.rooms r
   WHERE r.id = p_room_id
     AND r.property_id = p_property_id
     AND r.owner_id = v_owner.id;

  IF NOT FOUND OR NOT v_room.is_active THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'RoomUnavailable',
      'message', 'Selected room was not found or is inactive.'
    );
  END IF;

  SELECT * INTO v_bed
    FROM public.beds b
   WHERE b.id = p_bed_id
     AND b.room_id = p_room_id
     AND b.property_id = p_property_id
     AND b.owner_id = v_owner.id
     FOR SHARE;

  IF NOT FOUND OR v_bed.status IS DISTINCT FROM 'Available' OR v_bed.active_admission_id IS NOT NULL THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'BedUnavailable',
      'message', 'Selected bed is not available for onboarding.'
    );
  END IF;

  INSERT INTO public.admission_onboarding_proposals (
    student_id, owner_id, property_id, room_id, bed_id,
    student_name, student_university, property_name, room_number, room_category, bed_number,
    check_in_date, expected_check_out_date, monthly_rent, security_deposit,
    payment_frequency, initial_payment_status, owner_notes,
    status, expires_at
  ) VALUES (
    v_student.id, v_owner.id, v_property.id, v_room.id, v_bed.id,
    v_student_profile.full_name, v_student.university, v_property.name,
    v_room.room_number, v_room.room_type || ' · ' || v_room.occupancy_type, v_bed.bed_number,
    p_check_in_date, p_expected_check_out_date, p_monthly_rent, p_security_deposit,
    p_payment_frequency, p_initial_payment_status, NULLIF(pg_catalog.btrim(COALESCE(p_owner_notes, '')), ''),
    'Awaiting Student Confirmation', v_now + interval '48 hours'
  )
  RETURNING * INTO v_created;

  INSERT INTO public.admission_events (
    student_id, owner_id, property_id, proposal_id, event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_created.student_id, v_created.owner_id, v_created.property_id, v_created.id,
    'Proposal Created', v_uid, 'owner',
    pg_catalog.jsonb_build_object(
      'reference_code', v_created.reference_code,
      'bed_id', v_created.bed_id,
      'expires_at', v_created.expires_at
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'proposal_id', v_created.id,
    'reference_code', v_created.reference_code,
    'status', v_created.status,
    'expires_at', v_created.expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_admission_proposal(uuid, uuid, uuid, uuid, date, numeric, numeric, text, text, date, text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_admission_proposal(uuid, uuid, uuid, uuid, date, numeric, numeric, text, text, date, text)
  TO authenticated;

-- 10e. Student: Confirm or Decline Admission Proposal (atomic lazy expiry)
CREATE OR REPLACE FUNCTION public.respond_to_admission_proposal(
  p_proposal_id uuid,
  p_decision text,
  p_decline_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_student public.students;
  v_prop public.admission_onboarding_proposals;
  v_bed public.beds;
  v_now timestamptz := pg_catalog.now();
  v_new_status text;
  v_event_type text;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'Only active students may respond to admission proposals.'
      USING ERRCODE = '42501';
  END IF;

  IF p_decision IS NULL OR (p_decision IS DISTINCT FROM 'confirm' AND p_decision IS DISTINCT FROM 'decline') THEN
    RAISE EXCEPTION 'Invalid decision: %. Must be confirm or decline.', p_decision;
  END IF;

  -- Lock #1: proposal
  SELECT * INTO v_prop
    FROM public.admission_onboarding_proposals p
   WHERE p.id = p_proposal_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admission proposal not found.';
  END IF;

  -- Lock #2: student
  SELECT * INTO v_student
    FROM public.students s
   WHERE s.id = v_prop.student_id
     AND s.user_id = v_uid
     FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Access denied for this admission proposal.'
      USING ERRCODE = '42501';
  END IF;

  IF v_prop.status IN ('Awaiting Student Confirmation', 'Student Confirmed') AND v_prop.expires_at <= v_now THEN
    UPDATE public.admission_onboarding_proposals
       SET status = 'Expired'
     WHERE id = v_prop.id;

    INSERT INTO public.admission_events (
      student_id, owner_id, property_id, proposal_id, event_type, actor_id, actor_role, metadata
    ) VALUES (
      v_prop.student_id, v_prop.owner_id, v_prop.property_id, v_prop.id,
      'Proposal Expired', v_uid, 'system',
      pg_catalog.jsonb_build_object('previous_status', v_prop.status)
    );

    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'Expired',
      'message', 'This admission proposal has expired and can no longer be answered.'
    );
  END IF;

  IF v_prop.status IS DISTINCT FROM 'Awaiting Student Confirmation' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', v_prop.status,
      'message', 'This admission proposal cannot be answered in status ' || v_prop.status || '.'
    );
  END IF;

  IF p_decision = 'confirm' THEN
    IF EXISTS (
      SELECT 1
        FROM public.admissions a
       WHERE a.student_id = v_student.id
         AND a.status = 'Active'
    ) THEN
      RAISE EXCEPTION 'You already have an active admission.';
    END IF;

    -- Lock #3: bed live check
    SELECT * INTO v_bed
      FROM public.beds b
     WHERE b.id = v_prop.bed_id
       FOR SHARE;

    IF NOT FOUND OR v_bed.status IS DISTINCT FROM 'Available' OR v_bed.active_admission_id IS NOT NULL THEN
      RETURN pg_catalog.jsonb_build_object(
        'ok', false,
        'status', 'BedUnavailable',
        'message', 'The proposed bed is no longer available.'
      );
    END IF;

    v_new_status := 'Student Confirmed';
    v_event_type := 'Student Confirmed';
  ELSE
    v_new_status := 'Student Declined';
    v_event_type := 'Student Declined';
  END IF;

  UPDATE public.admission_onboarding_proposals
     SET status = v_new_status,
         student_responded_at = v_now,
         student_decline_reason = CASE
           WHEN p_decision = 'decline' THEN NULLIF(pg_catalog.btrim(COALESCE(p_decline_reason, '')), '')
           ELSE NULL
         END
   WHERE id = v_prop.id;

  INSERT INTO public.admission_events (
    student_id, owner_id, property_id, proposal_id, event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_prop.student_id, v_prop.owner_id, v_prop.property_id, v_prop.id,
    v_event_type, v_uid, 'student',
    pg_catalog.jsonb_build_object('reference_code', v_prop.reference_code)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'proposal_id', v_prop.id,
    'status', v_new_status,
    'responded_at', v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.respond_to_admission_proposal(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_admission_proposal(uuid, text, text) TO authenticated;

-- 10f. Owner: Cancel Admission Proposal
CREATE OR REPLACE FUNCTION public.cancel_admission_proposal(
  p_proposal_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner public.owners;
  v_prop public.admission_onboarding_proposals;
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only active hostel owners may cancel admission proposals.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_owner FROM public.owners o WHERE o.user_id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Owner identity record not found.';
  END IF;

  SELECT * INTO v_prop
    FROM public.admission_onboarding_proposals p
   WHERE p.id = p_proposal_id
     AND p.owner_id = v_owner.id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admission proposal not found or access denied.';
  END IF;

  IF v_prop.status NOT IN ('Awaiting Student Confirmation', 'Student Confirmed') THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', v_prop.status,
      'message', 'Proposal in status ' || v_prop.status || ' cannot be cancelled.'
    );
  END IF;

  UPDATE public.admission_onboarding_proposals
     SET status = 'Cancelled',
         cancelled_at = v_now
   WHERE id = v_prop.id;

  INSERT INTO public.admission_events (
    student_id, owner_id, property_id, proposal_id, event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_prop.student_id, v_prop.owner_id, v_prop.property_id, v_prop.id,
    'Proposal Cancelled', v_uid, 'owner',
    pg_catalog.jsonb_build_object('reference_code', v_prop.reference_code)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'proposal_id', v_prop.id,
    'status', 'Cancelled',
    'cancelled_at', v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_admission_proposal(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_admission_proposal(uuid) TO authenticated;

-- 10g. Verified Owner: Finalize Confirmed Proposal -> Create Admission & Occupy Bed
CREATE OR REPLACE FUNCTION public.finalize_admission(
  p_proposal_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner public.owners;
  v_property public.properties;
  v_room public.rooms;
  v_prop public.admission_onboarding_proposals;
  v_student public.students;
  v_bed public.beds;
  v_admission public.admissions;
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only active hostel owners may finalize admissions.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_owner FROM public.owners o WHERE o.user_id = v_uid;
  IF NOT FOUND OR v_owner.verification_status IS DISTINCT FROM 'Verified' THEN
    RAISE EXCEPTION 'Owner verification must be approved before finalizing an admission.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock #1: proposal
  SELECT * INTO v_prop
    FROM public.admission_onboarding_proposals p
   WHERE p.id = p_proposal_id
     AND p.owner_id = v_owner.id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admission proposal not found or access denied.';
  END IF;

  -- Atomic lazy expiration for BOTH Awaiting Student Confirmation and Student Confirmed
  IF v_prop.status IN ('Awaiting Student Confirmation', 'Student Confirmed') AND v_prop.expires_at <= v_now THEN
    UPDATE public.admission_onboarding_proposals
       SET status = 'Expired'
     WHERE id = v_prop.id;

    INSERT INTO public.admission_events (
      student_id, owner_id, property_id, proposal_id, event_type, actor_id, actor_role, metadata
    ) VALUES (
      v_prop.student_id, v_prop.owner_id, v_prop.property_id, v_prop.id,
      'Proposal Expired', v_uid, 'system',
      pg_catalog.jsonb_build_object('previous_status', v_prop.status)
    );

    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', 'Expired',
      'message', 'This admission proposal has expired and cannot be finalized.'
    );
  END IF;

  IF v_prop.status IS DISTINCT FROM 'Student Confirmed' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', v_prop.status,
      'message', 'Only a Student Confirmed proposal can be finalized.'
    );
  END IF;

  -- Lock #2: student (serializes concurrent active admission creation for this student)
  SELECT * INTO v_student
    FROM public.students s
   WHERE s.id = v_prop.student_id
     FOR UPDATE;

  IF EXISTS (
    SELECT 1
      FROM public.admissions a
     WHERE a.student_id = v_student.id
       AND a.status = 'Active'
  ) THEN
    RAISE EXCEPTION 'Student already has an active admission.';
  END IF;

  -- Lock #3: bed (acquired before room to match beds -> rooms lock order in sync_room_capacity_from_beds)
  SELECT * INTO v_bed
    FROM public.beds b
   WHERE b.id = v_prop.bed_id
     AND b.room_id = v_prop.room_id
     AND b.property_id = v_prop.property_id
     AND b.owner_id = v_prop.owner_id
     FOR UPDATE;

  IF NOT FOUND OR v_bed.status IS DISTINCT FROM 'Available' OR v_bed.active_admission_id IS NOT NULL THEN
    RAISE EXCEPTION 'Selected bed is no longer available for finalization.';
  END IF;

  -- Lock #4: property (validates ownership and Verified status)
  SELECT * INTO v_property
    FROM public.properties p
   WHERE p.id = v_prop.property_id
     AND p.owner_id = v_owner.id
     FOR SHARE;
  IF NOT FOUND OR v_property.verification_status IS DISTINCT FROM 'Verified' THEN
    RAISE EXCEPTION 'Property not found, not owned by you, or no longer Verified.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock #5: room (acquired after bed lock; validates ownership, property scope, and active status)
  SELECT * INTO v_room
    FROM public.rooms r
   WHERE r.id = v_prop.room_id
     AND r.property_id = v_prop.property_id
     AND r.owner_id = v_owner.id
     FOR SHARE;
  IF NOT FOUND OR NOT v_room.is_active THEN
    RAISE EXCEPTION 'Proposal room was not found, does not belong to this property/owner, or is inactive.';
  END IF;

  -- Insert finalized admission (does NOT issue admission QR secret to owner)
  INSERT INTO public.admissions (
    proposal_id, student_id, owner_id, property_id, room_id, bed_id,
    property_name, property_area, room_label, bed_number,
    monthly_rent, security_deposit, payment_frequency, initial_payment_status,
    check_in_date, expected_check_out_date, status, finalized_at, finalized_by
  ) VALUES (
    v_prop.id, v_prop.student_id, v_prop.owner_id, v_prop.property_id, v_prop.room_id, v_prop.bed_id,
    v_property.name, v_property.locality,
    'Room ' || v_prop.room_number || ' · Bed ' || v_prop.bed_number,
    v_prop.bed_number,
    v_prop.monthly_rent, v_prop.security_deposit, v_prop.payment_frequency, v_prop.initial_payment_status,
    v_prop.check_in_date, v_prop.expected_check_out_date, 'Active', v_now, v_uid
  )
  RETURNING * INTO v_admission;

  UPDATE public.admission_onboarding_proposals
     SET status = 'Finalized',
         finalized_at = v_now
   WHERE id = v_prop.id;

  -- Satisfies Migration 004 chk_beds_occupied_admission_invariant & guard_bed_changes() (current_user = function owner)
  UPDATE public.beds
     SET status = 'Occupied',
         active_admission_id = v_admission.id
   WHERE id = v_bed.id;

  INSERT INTO public.admission_events (
    student_id, owner_id, property_id, proposal_id, admission_id, event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_admission.student_id, v_admission.owner_id, v_admission.property_id, v_prop.id, v_admission.id,
    'Admission Finalized', v_uid, 'owner',
    pg_catalog.jsonb_build_object(
      'admission_code', v_admission.admission_code,
      'bed_id', v_admission.bed_id
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'admission_id', v_admission.id,
    'admission_code', v_admission.admission_code,
    'status', v_admission.status,
    'finalized_at', v_admission.finalized_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_admission(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_admission(uuid) TO authenticated;

-- 10h. Student Only: Issue or Rotate Admission-Specific QR
CREATE OR REPLACE FUNCTION public.issue_or_rotate_admission_qr(
  p_admission_id uuid,
  p_rotate boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_student public.students;
  v_adm public.admissions;
  v_existing public.admission_qr_tokens;
  v_secret text;
  v_hash text;
  v_last4 text;
  v_created public.admission_qr_tokens;
  v_event_type text;
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'Only active students may issue or rotate an admission QR.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_student FROM public.students s WHERE s.user_id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student identity record not found.';
  END IF;

  -- Lock #1: admission
  SELECT * INTO v_adm
    FROM public.admissions a
   WHERE a.id = p_admission_id
     AND a.student_id = v_student.id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admission not found or access denied.'
      USING ERRCODE = '42501';
  END IF;

  IF v_adm.status IS DISTINCT FROM 'Active' THEN
    RAISE EXCEPTION 'Admission QR can only be issued or rotated for an Active admission.';
  END IF;

  -- Lock #2: active admission QR token
  SELECT * INTO v_existing
    FROM public.admission_qr_tokens t
   WHERE t.admission_id = v_adm.id
     AND t.status = 'Active'
     FOR UPDATE;

  IF FOUND AND NOT COALESCE(p_rotate, false) THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', true,
      'status', 'existing',
      'token_id', v_existing.id,
      'token_last4', v_existing.token_last4,
      'issued_at', v_existing.issued_at
    );
  END IF;

  IF FOUND THEN
    UPDATE public.admission_qr_tokens
       SET status = 'Revoked',
           revoked_at = pg_catalog.now(),
           revoked_reason = 'Rotated by student'
     WHERE id = v_existing.id;

    INSERT INTO public.admission_events (
      student_id, owner_id, property_id, admission_id, admission_qr_token_id,
      event_type, actor_id, actor_role, metadata
    ) VALUES (
      v_adm.student_id, v_adm.owner_id, v_adm.property_id, v_adm.id, v_existing.id,
      'Admission QR Revoked', v_uid, 'student',
      pg_catalog.jsonb_build_object('reason', 'Rotated by student', 'token_last4', v_existing.token_last4)
    );

    v_event_type := 'Admission QR Rotated';
  ELSE
    v_event_type := 'Admission QR Issued';
  END IF;

  v_secret := public.generate_qr_secret();
  v_hash := public.sha256_hex(v_secret);
  v_last4 := pg_catalog.right(v_secret, 4);

  INSERT INTO public.admission_qr_tokens (
    admission_id, student_id, property_id, owner_id, token_hash, token_last4, status
  ) VALUES (
    v_adm.id, v_adm.student_id, v_adm.property_id, v_adm.owner_id, v_hash, v_last4, 'Active'
  )
  RETURNING * INTO v_created;

  INSERT INTO public.admission_events (
    student_id, owner_id, property_id, admission_id, admission_qr_token_id,
    event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_adm.student_id, v_adm.owner_id, v_adm.property_id, v_adm.id, v_created.id,
    v_event_type, v_uid, 'student',
    pg_catalog.jsonb_build_object('token_last4', v_last4)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'status', 'issued',
    'token_id', v_created.id,
    'token_last4', v_last4,
    'qr_payload', 'pgstay:adm:v1:' || v_secret,
    'issued_at', v_created.issued_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.issue_or_rotate_admission_qr(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.issue_or_rotate_admission_qr(uuid, boolean) TO authenticated;

-- 10i. Verified Owner: Record Daily Check-In / Check-Out (Strict Alternation)
CREATE OR REPLACE FUNCTION public.record_admission_attendance(
  p_event_type text,
  p_raw_admission_qr text DEFAULT NULL,
  p_admission_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_owner public.owners;
  v_property public.properties;
  v_trimmed_qr text;
  v_secret text;
  v_hash text;
  v_target_admission_id uuid;
  v_adm public.admissions;
  v_token public.admission_qr_tokens;
  v_method text;
  v_last_event_type text;
  v_expected_event text;
  v_att public.admission_attendance_events;
  v_audit_event_type text;
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF public.auth_role() IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'Only active hostel owners may record daily attendance.'
      USING ERRCODE = '42501';
  END IF;

  IF p_event_type IS NULL OR (p_event_type IS DISTINCT FROM 'Check-In' AND p_event_type IS DISTINCT FROM 'Check-Out') THEN
    RAISE EXCEPTION 'Invalid attendance event type: %', p_event_type;
  END IF;

  IF (p_raw_admission_qr IS NULL AND p_admission_id IS NULL)
     OR (p_raw_admission_qr IS NOT NULL AND p_admission_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Provide exactly one of p_raw_admission_qr or p_admission_id.';
  END IF;

  SELECT * INTO v_owner FROM public.owners o WHERE o.user_id = v_uid;
  IF NOT FOUND OR v_owner.verification_status IS DISTINCT FROM 'Verified' THEN
    RAISE EXCEPTION 'Owner verification must be approved before recording attendance.'
      USING ERRCODE = '42501';
  END IF;

  IF p_raw_admission_qr IS NOT NULL THEN
    v_method := 'Admission QR';
    v_trimmed_qr := pg_catalog.btrim(p_raw_admission_qr);
    IF v_trimmed_qr NOT LIKE 'pgstay:adm:v1:%' THEN
      RAISE EXCEPTION 'Unsupported admission QR format.';
    END IF;
    v_secret := pg_catalog.substr(v_trimmed_qr, pg_catalog.char_length('pgstay:adm:v1:') + 1);
    IF v_secret !~ '^[A-Za-z0-9_-]{43}$' THEN
      RAISE EXCEPTION 'Malformed admission QR credential.';
    END IF;
    v_hash := public.sha256_hex(v_secret);

    -- Unlocked lookup to resolve target admission_id before acquiring locks in canonical order
    SELECT t.admission_id
      INTO v_target_admission_id
      FROM public.admission_qr_tokens t
     WHERE t.token_hash = v_hash;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Admission QR credential not recognized.';
    END IF;
  ELSE
    v_method := 'Owner Manual';
    v_target_admission_id := p_admission_id;
  END IF;

  -- Lock #1: admissions (canonical order: admissions -> admission_qr_tokens)
  SELECT * INTO v_adm
    FROM public.admissions a
   WHERE a.id = v_target_admission_id
     FOR UPDATE;

  IF NOT FOUND OR v_adm.owner_id IS DISTINCT FROM v_owner.id THEN
    RAISE EXCEPTION 'Admission not found or access denied.'
      USING ERRCODE = '42501';
  END IF;

  IF v_adm.status IS DISTINCT FROM 'Active' THEN
    RAISE EXCEPTION 'Attendance cannot be recorded for an admission in status %.', v_adm.status;
  END IF;

  SELECT * INTO v_property FROM public.properties p WHERE p.id = v_adm.property_id;
  IF NOT FOUND OR v_property.verification_status IS DISTINCT FROM 'Verified' THEN
    RAISE EXCEPTION 'Property must be Verified to record attendance.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock #2: admission_qr_tokens (if QR method) and revalidate after lock acquisition
  IF v_method = 'Admission QR' THEN
    SELECT * INTO v_token
      FROM public.admission_qr_tokens t
     WHERE t.token_hash = v_hash
       AND t.admission_id = v_adm.id
       FOR UPDATE;

    IF NOT FOUND
       OR v_token.status IS DISTINCT FROM 'Active'
       OR v_token.student_id IS DISTINCT FROM v_adm.student_id
       OR v_token.property_id IS DISTINCT FROM v_adm.property_id
       OR v_token.owner_id IS DISTINCT FROM v_adm.owner_id THEN
      RAISE EXCEPTION 'Admission QR credential is revoked or no longer valid for this admission.';
    END IF;
  END IF;

  -- Strict Check-In / Check-Out alternation under admissions FOR UPDATE lock
  SELECT e.event_type
    INTO v_last_event_type
    FROM public.admission_attendance_events e
   WHERE e.admission_id = v_adm.id
   ORDER BY e.occurred_at DESC, e.created_at DESC, e.id DESC
   LIMIT 1;

  IF v_last_event_type IS NULL OR v_last_event_type = 'Check-Out' THEN
    v_expected_event := 'Check-In';
  ELSE
    v_expected_event := 'Check-Out';
  END IF;

  IF p_event_type IS DISTINCT FROM v_expected_event THEN
    RAISE EXCEPTION 'Invalid attendance sequence: expected % next, got %.', v_expected_event, p_event_type;
  END IF;

  INSERT INTO public.admission_attendance_events (
    admission_id, student_id, property_id, owner_id,
    event_type, verification_method, qr_token_id, recorded_by, notes, occurred_at
  ) VALUES (
    v_adm.id, v_adm.student_id, v_adm.property_id, v_adm.owner_id,
    p_event_type, v_method, CASE WHEN v_method = 'Admission QR' THEN v_token.id ELSE NULL END,
    v_uid, NULLIF(pg_catalog.btrim(COALESCE(p_notes, '')), ''), v_now
  )
  RETURNING * INTO v_att;

  IF v_method = 'Admission QR' THEN
    UPDATE public.admission_qr_tokens
       SET last_validated_at = v_now
     WHERE id = v_token.id;
  END IF;

  v_audit_event_type := CASE WHEN p_event_type = 'Check-In' THEN 'Daily Check-In' ELSE 'Daily Check-Out' END;

  INSERT INTO public.admission_events (
    student_id, owner_id, property_id, admission_id, admission_qr_token_id,
    event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_adm.student_id, v_adm.owner_id, v_adm.property_id, v_adm.id,
    CASE WHEN v_method = 'Admission QR' THEN v_token.id ELSE NULL END,
    v_audit_event_type, v_uid, 'owner',
    pg_catalog.jsonb_build_object('verification_method', v_method, 'attendance_event_id', v_att.id)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'attendance_event_id', v_att.id,
    'admission_id', v_adm.id,
    'event_type', v_att.event_type,
    'verification_method', v_att.verification_method,
    'occurred_at', v_att.occurred_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_admission_attendance(text, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_admission_attendance(text, text, uuid, text) TO authenticated;

-- 10j. Owner or Admin: Complete or Cancel Admission & Release Bed
CREATE OR REPLACE FUNCTION public.complete_or_cancel_admission(
  p_admission_id uuid,
  p_action text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_role text := public.auth_role();
  v_owner public.owners;
  v_adm public.admissions;
  v_bed public.beds;
  v_token public.admission_qr_tokens;
  v_new_status text;
  v_event_type text;
  v_now timestamptz := pg_catalog.now();
  v_reason text := NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '');
BEGIN
  IF v_role IS DISTINCT FROM 'owner' AND v_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only an active owner or Platform Admin may complete or cancel an admission.'
      USING ERRCODE = '42501';
  END IF;

  IF p_action IS NULL OR (p_action IS DISTINCT FROM 'complete' AND p_action IS DISTINCT FROM 'cancel') THEN
    RAISE EXCEPTION 'Invalid action: %. Must be complete or cancel.', p_action;
  END IF;

  -- Lock #1: admissions
  SELECT * INTO v_adm
    FROM public.admissions a
   WHERE a.id = p_admission_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Admission not found.';
  END IF;

  IF v_role = 'owner' THEN
    SELECT * INTO v_owner FROM public.owners o WHERE o.user_id = v_uid;
    IF NOT FOUND OR v_adm.owner_id IS DISTINCT FROM v_owner.id THEN
      RAISE EXCEPTION 'Access denied for this admission.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_adm.status IS DISTINCT FROM 'Active' THEN
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'status', v_adm.status,
      'message', 'Admission in status ' || v_adm.status || ' cannot be modified.'
    );
  END IF;

  -- Lock #2: beds
  SELECT * INTO v_bed
    FROM public.beds b
   WHERE b.id = v_adm.bed_id
     FOR UPDATE;

  IF NOT FOUND OR v_bed.active_admission_id IS DISTINCT FROM v_adm.id THEN
    RAISE EXCEPTION 'Bed occupancy state is inconsistent with admission %.', v_adm.id;
  END IF;

  -- Lock #3: active admission QR tokens
  SELECT * INTO v_token
    FROM public.admission_qr_tokens t
   WHERE t.admission_id = v_adm.id
     AND t.status = 'Active'
     FOR UPDATE;

  v_new_status := CASE WHEN p_action = 'complete' THEN 'Completed' ELSE 'Cancelled' END;
  v_event_type := CASE WHEN p_action = 'complete' THEN 'Admission Completed' ELSE 'Admission Cancelled' END;

  -- Release bed (satisfies chk_beds_occupied_admission_invariant)
  UPDATE public.beds
     SET status = 'Available',
         active_admission_id = NULL
   WHERE id = v_bed.id;

  UPDATE public.admissions
     SET status = v_new_status,
         completed_at = CASE WHEN v_new_status = 'Completed' THEN v_now ELSE NULL END,
         cancelled_at = CASE WHEN v_new_status = 'Cancelled' THEN v_now ELSE NULL END,
         ended_by = v_uid,
         end_reason = v_reason
   WHERE id = v_adm.id;

  IF v_token.id IS NOT NULL THEN
    UPDATE public.admission_qr_tokens
       SET status = 'Revoked',
           revoked_at = v_now,
           revoked_reason = 'Admission ' || v_new_status
     WHERE id = v_token.id;

    INSERT INTO public.admission_events (
      student_id, owner_id, property_id, admission_id, admission_qr_token_id,
      event_type, actor_id, actor_role, metadata
    ) VALUES (
      v_adm.student_id, v_adm.owner_id, v_adm.property_id, v_adm.id, v_token.id,
      'Admission QR Revoked', v_uid, v_role,
      pg_catalog.jsonb_build_object('reason', 'Admission ' || v_new_status, 'token_last4', v_token.token_last4)
    );
  END IF;

  INSERT INTO public.admission_events (
    student_id, owner_id, property_id, admission_id,
    event_type, actor_id, actor_role, metadata
  ) VALUES (
    v_adm.student_id, v_adm.owner_id, v_adm.property_id, v_adm.id,
    v_event_type, v_uid, v_role,
    pg_catalog.jsonb_build_object('admission_code', v_adm.admission_code, 'reason', v_reason)
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'admission_id', v_adm.id,
    'status', v_new_status,
    'ended_at', v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_or_cancel_admission(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_or_cancel_admission(uuid, text, text) TO authenticated;

-- ============================================================================
-- Post-Migration Verification Queries (Run Manually After Applying)
-- ============================================================================
-- 1. Verify composite constraints on beds, admissions, admission_qr_tokens, and attendance:
--    SELECT conrelid::regclass, conname, pg_get_constraintdef(oid)
--      FROM pg_constraint
--     WHERE conname IN (
--       'uq_beds_id_room_property_owner',
--       'fk_beds_active_admission_bed_scope',
--       'fk_proposals_bed_scope',
--       'fk_admissions_bed_scope',
--       'uq_admissions_id_bed_room_property_owner',
--       'uq_admissions_id_student_property_owner',
--       'uq_admission_qr_id_scope',
--       'fk_attendance_qr_token_scope',
--       'chk_attendance_method_qr_token'
--     );
--
-- 2. Verify RLS is enabled on all 6 new tables:
--    SELECT relname, relrowsecurity
--      FROM pg_class
--     WHERE relnamespace = 'public'::regnamespace
--       AND relname IN (
--         'student_identity_qr_tokens', 'admission_onboarding_proposals',
--         'admissions', 'admission_qr_tokens',
--         'admission_attendance_events', 'admission_events'
--       );
--
-- 3. Verify authenticated has zero INSERT/UPDATE/DELETE grants & no token_hash/owner_notes SELECT:
--    SELECT table_name, privilege_type
--      FROM information_schema.table_privileges
--     WHERE grantee = 'authenticated'
--       AND table_name IN (
--         'student_identity_qr_tokens', 'admission_onboarding_proposals',
--         'admissions', 'admission_qr_tokens',
--         'admission_attendance_events', 'admission_events'
--       );
--
--    SELECT table_name, column_name
--      FROM information_schema.column_privileges
--     WHERE grantee = 'authenticated'
--       AND column_name IN ('token_hash', 'owner_notes');
--
-- 4. Verify SECURITY DEFINER RPCs have search_path="":
--    SELECT proname, prosecdef, proconfig
--      FROM pg_proc
--     WHERE pronamespace = 'public'::regnamespace
--       AND proname IN (
--         'generate_qr_secret', 'sha256_hex',
--         'issue_or_rotate_student_identity_qr', 'revoke_student_identity_qr',
--         'validate_student_identity_qr', 'create_admission_proposal',
--         'respond_to_admission_proposal', 'cancel_admission_proposal',
--         'finalize_admission', 'issue_or_rotate_admission_qr',
--         'record_admission_attendance', 'complete_or_cancel_admission'
--       );
