-- ============================================================================
-- PGStay — Migration 017: Server-Side One-Time OAuth Intent & Role Assignment
-- ============================================================================
-- Dependencies:
--   Requires 001_extensions_and_code_helpers.sql (pgcrypto)
--   Requires 002_identity_tables.sql (profiles, students, owners, triggers)
--   Requires 006_admissions_qr_attendance.sql (public.sha256_hex)
--   Requires 014_student_onboarding_fields.sql (onboarding_completed, onboarding_category)
--
-- Security Model:
--   1. public.oauth_registration_intents stores SHA-256 hashes of single-use,
--      short-lived (10-minute) server-generated intent tokens bound to either
--      'student' or 'owner'. Direct client access is completely revoked.
--   2. public.create_oauth_registration_intent(p_intended_role) issues a
--      256-bit random intent token before signInWithOAuth() is called.
--   3. public.assign_oauth_initial_role(p_intent_token) atomically validates,
--      consumes (one-time-use, bound to auth.uid()), and expires the intent,
--      and ONLY transitions to 'owner' when:
--        - Server-stored intent has intended_role = 'owner'
--        - auth.users initial signup provenance is 'google' with no password
--        - auth.identities has ONLY 'google' (blocks email/password & linked accounts)
--        - Profile is Active, currently 'student', created within 10 minutes
--        - Student onboarding has not started/completed & zero student activity exists.
-- ============================================================================

-- 1. Server-Side OAuth Registration Intents Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.oauth_registration_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  intended_role text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  consumed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),

  CONSTRAINT chk_oauth_intents_role CHECK (intended_role IN ('student', 'owner'))
);

CREATE INDEX IF NOT EXISTS idx_oauth_intents_expires_at
  ON public.oauth_registration_intents (expires_at);

CREATE INDEX IF NOT EXISTS idx_oauth_intents_consumed_by
  ON public.oauth_registration_intents (consumed_by)
  WHERE consumed_by IS NOT NULL;

ALTER TABLE public.oauth_registration_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.oauth_registration_intents FROM PUBLIC, anon, authenticated;

-- 2. Create Server-Side One-Time OAuth Registration Intent
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_oauth_registration_intent(
  p_intended_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role text := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_intended_role, '')));
  v_pgcrypto_schema text;
  v_raw_bytes bytea;
  v_token text;
  v_expires_at timestamptz := pg_catalog.now() + interval '10 minutes';
BEGIN
  IF v_role NOT IN ('student', 'owner') THEN
    RAISE EXCEPTION 'Invalid OAuth registration role.';
  END IF;

  SELECT n.nspname
    INTO v_pgcrypto_schema
    FROM pg_catalog.pg_extension e
    JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
   WHERE e.extname = 'pgcrypto';

  IF v_pgcrypto_schema IS NULL THEN
    RAISE EXCEPTION 'Required extension pgcrypto is not installed.';
  END IF;

  -- Opportunistic cleanup of expired intents
  DELETE FROM public.oauth_registration_intents
   WHERE expires_at < pg_catalog.now() - interval '1 hour';

  EXECUTE pg_catalog.format('SELECT %I.gen_random_bytes(32)', v_pgcrypto_schema)
     INTO v_raw_bytes;

  v_token := pg_catalog.encode(v_raw_bytes, 'hex');

  INSERT INTO public.oauth_registration_intents (
    token_hash,
    intended_role,
    expires_at
  )
  VALUES (
    public.sha256_hex(v_token),
    v_role,
    v_expires_at
  );

  RETURN jsonb_build_object(
    'intent_token', v_token,
    'expires_at', v_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_oauth_registration_intent(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_oauth_registration_intent(text) TO anon, authenticated;

-- 3. Consume Intent & Assign Initial Role (Hardened SECURITY DEFINER RPC)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_oauth_initial_role(
  p_intent_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_token text := NULLIF(pg_catalog.btrim(COALESCE(p_intent_token, '')), '');
  v_intent public.oauth_registration_intents;
  v_profile public.profiles;
  v_student public.students;
  v_has_prior_intent boolean;
  v_user_created_at timestamptz;
  v_initial_provider text;
  v_has_password boolean;
  v_has_google_identity boolean;
  v_has_non_google_identity boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF v_token IS NULL THEN
    RAISE EXCEPTION 'OAuth registration intent token is required.';
  END IF;

  -- Serialize all OAuth role-assignment attempts per authenticated user
  -- before acquiring row locks to prevent concurrent races and deadlocks.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('pgstay_oauth_role:' || v_uid::text, 0)
  );

  -- Lock and validate the server-side intent row
  SELECT *
    INTO v_intent
    FROM public.oauth_registration_intents
   WHERE token_hash = public.sha256_hex(v_token)
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid OAuth registration intent.';
  END IF;

  IF v_intent.consumed_at IS NOT NULL THEN
    RAISE EXCEPTION 'OAuth registration intent has already been used.';
  END IF;

  IF v_intent.expires_at <= pg_catalog.now() THEN
    RAISE EXCEPTION 'OAuth registration intent has expired.';
  END IF;

  -- Lock profile row for atomic inspection & transition
  SELECT *
    INTO v_profile
    FROM public.profiles
   WHERE id = v_uid
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account profile not found.';
  END IF;

  IF v_profile.account_status <> 'Active' THEN
    RAISE EXCEPTION 'Account is not active.';
  END IF;

  -- Check if this user has already consumed any prior OAuth registration intent
  SELECT EXISTS (
           SELECT 1
             FROM public.oauth_registration_intents i
            WHERE i.consumed_by = v_uid
         )
    INTO v_has_prior_intent;

  -- Consume the current intent immediately (one-time-use, bound to v_uid)
  UPDATE public.oauth_registration_intents
     SET consumed_at = pg_catalog.now(),
         consumed_by = v_uid
   WHERE id = v_intent.id;

  -- Prior intent, existing admin/owner, or student-intended OAuth: preserve current role
  IF v_has_prior_intent OR v_profile.role <> 'student' OR v_intent.intended_role <> 'owner' THEN
    RETURN jsonb_build_object(
      'role', v_profile.role,
      'assigned', false
    );
  END IF;

  -- Verify server-side Supabase Auth provenance:
  -- Only accounts originally created via Google OAuth (never email/password,
  -- and never existing email/password accounts that later linked Google) qualify.
  SELECT pg_catalog.lower(COALESCE(u.raw_app_meta_data ->> 'provider', '')),
         (NULLIF(pg_catalog.btrim(COALESCE(u.encrypted_password, '')), '') IS NOT NULL),
         u.created_at
    INTO v_initial_provider, v_has_password, v_user_created_at
    FROM auth.users u
   WHERE u.id = v_uid;

  IF NOT FOUND
     OR v_initial_provider <> 'google'
     OR v_has_password
     OR v_user_created_at < v_intent.created_at
     OR v_user_created_at > v_intent.created_at + interval '10 minutes' THEN
    RETURN jsonb_build_object(
      'role', v_profile.role,
      'assigned', false
    );
  END IF;

  SELECT EXISTS (
           SELECT 1
             FROM auth.identities i
            WHERE i.user_id = v_uid
              AND i.provider = 'google'
         ),
         EXISTS (
           SELECT 1
             FROM auth.identities i
            WHERE i.user_id = v_uid
              AND i.provider <> 'google'
         )
    INTO v_has_google_identity, v_has_non_google_identity;

  IF NOT v_has_google_identity OR v_has_non_google_identity THEN
    RETURN jsonb_build_object(
      'role', v_profile.role,
      'assigned', false
    );
  END IF;

  -- Only genuinely new accounts (created within 10 minutes) may transition
  IF v_profile.created_at < pg_catalog.now() - interval '10 minutes' THEN
    RETURN jsonb_build_object(
      'role', v_profile.role,
      'assigned', false
    );
  END IF;

  SELECT *
    INTO v_student
    FROM public.students
   WHERE user_id = v_uid
     FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'role', v_profile.role,
      'assigned', false
    );
  END IF;

  -- Never transition a student who has started or completed onboarding
  IF v_student.onboarding_completed OR v_student.onboarding_category IS NOT NULL THEN
    RETURN jsonb_build_object(
      'role', v_profile.role,
      'assigned', false
    );
  END IF;

  -- Never transition a student with any existing platform activity
  IF EXISTS (SELECT 1 FROM public.enquiries WHERE student_id = v_student.id)
     OR EXISTS (SELECT 1 FROM public.student_applications WHERE student_id = v_student.id)
     OR EXISTS (SELECT 1 FROM public.admission_onboarding_proposals WHERE student_id = v_student.id)
     OR EXISTS (SELECT 1 FROM public.admissions WHERE student_id = v_student.id)
     OR EXISTS (SELECT 1 FROM public.student_identity_qr_tokens WHERE student_id = v_student.id)
     OR EXISTS (SELECT 1 FROM public.admission_payments WHERE student_id = v_student.id) THEN
    RETURN jsonb_build_object(
      'role', v_profile.role,
      'assigned', false
    );
  END IF;

  -- Atomic transition:
  -- 1. Remove placeholder student row (satisfies fk_students_profile_role ON DELETE RESTRICT)
  DELETE FROM public.students
   WHERE id = v_student.id;

  -- 2. Update profile role to 'owner' (allowed inside SECURITY DEFINER since current_user <> 'authenticated')
  UPDATE public.profiles
     SET role = 'owner'
   WHERE id = v_uid;

  -- 3. Provision owner identity row (satisfies fk_owners_profile_role)
  INSERT INTO public.owners (user_id)
  VALUES (v_uid)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN jsonb_build_object(
    'role', 'owner',
    'assigned', true
  );
END;
$$;

REVOKE ALL ON FUNCTION public.assign_oauth_initial_role(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_oauth_initial_role(text) TO authenticated;
